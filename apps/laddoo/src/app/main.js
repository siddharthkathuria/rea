import { randomUUID } from "node:crypto";
import { watch } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  app,
  BrowserWindow,
  clipboard,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  Notification,
  powerMonitor,
  protocol,
  screen,
  session,
  shell,
  systemPreferences,
  Tray,
} from "electron";
import { think } from "../core/brain.js";
import { brand } from "../core/brand.js";
import { tickScreen, today } from "../core/day.js";
import { dogs } from "../core/dogs.js";
import { checkSkill, parseSkill, upsertSkill } from "../core/skills.js";
import { sayDuration } from "../core/time.js";
import { forecast } from "../core/weather.js";
import { openApp, safeUrl, setDarkMode } from "./desktop.js";
import { openSkills, openStore } from "./store.js";

const here = dirname(fileURLToPath(import.meta.url));
const pages = join(here, "../../dist/app");
const mac = process.platform === "darwin";
const talkKey = "Alt+Space";
const typeKey = "Alt+Shift+Space";
const size = { width: 380, height: 470 };

let pet;
let kennel;
let tray;
let store;
let skills;
let walkTimer;
let pending = null;
let lastWater = Date.now();

protocol.registerSchemesAsPrivileged([
  {
    scheme: "laddoo",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      codeCache: true,
    },
  },
]);
if (process.env.LADDOO_DATA) app.setPath("userData", process.env.LADDOO_DATA);
if (!app.requestSingleInstanceLock()) app.quit();

const view = () => ({
  ...store.state,
  skills: skills.list(),
  brand,
  platform: process.platform,
  talkKey: mac ? "⌥ Space" : "Alt Space",
  typeKey: mac ? "⌥ ⇧ Space" : "Alt Shift Space",
  connect: connection(),
});
const windows = () =>
  [pet, kennel].filter((window) => window && !window.isDestroyed());
const push = () => {
  const value = view();
  windows().forEach((window) => window.webContents.send("state", value));
};
const commit = () => {
  store.save();
  push();
};
const tellPet = (channel, value) => {
  if (pet && !pet.isDestroyed()) pet.webContents.send(channel, value);
};
const say = (text, extra = {}) => tellPet("say", { text, ...extra });

function connection() {
  const script = join(here, "mcp.js");
  const env = {
    ELECTRON_RUN_AS_NODE: "1",
    LADDOO_DATA: app.getPath("userData"),
  };
  const quote = (text) => `"${text.replace(/["\\$`]/g, "\\$&")}"`;
  return {
    config: JSON.stringify(
      {
        mcpServers: {
          laddoo: { command: process.execPath, args: [script], env },
        },
      },
      null,
      2,
    ),
    command: `claude mcp add --scope user laddoo -e ELECTRON_RUN_AS_NODE=1 -e ${quote(`LADDOO_DATA=${env.LADDOO_DATA}`)} -- ${quote(process.execPath)} ${quote(script)}`,
  };
}

function servePages() {
  protocol.handle("laddoo", async (request) => {
    const path = normalize(
      join(pages, decodeURIComponent(new URL(request.url).pathname)),
    );
    if (!path.startsWith(pages + sep))
      return new Response("Not found", { status: 404 });
    try {
      return await net.fetch(pathToFileURL(path).href);
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

function guard(window) {
  window.webContents.setWindowOpenHandler(({ url }) => {
    const safe = safeUrl(url);
    if (safe) shell.openExternal(safe);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event) => event.preventDefault());
}

const webPreferences = {
  preload: join(here, "preload.cjs"),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  spellcheck: false,
  backgroundThrottling: false,
  autoplayPolicy: "no-user-gesture-required",
};

function home() {
  const { workArea } = screen.getPrimaryDisplay();
  return {
    x: workArea.x + workArea.width - size.width - 24,
    y: workArea.y + workArea.height - size.height,
  };
}

function openPet() {
  pet = new BrowserWindow({
    ...size,
    ...home(),
    transparent: true,
    frame: false,
    resizable: false,
    hasShadow: false,
    skipTaskbar: true,
    fullscreenable: false,
    maximizable: false,
    show: false,
    title: brand.name,
    webPreferences,
  });
  pet.setAlwaysOnTop(true, "floating");
  pet.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (process.platform !== "linux")
    pet.setIgnoreMouseEvents(true, { forward: true });
  guard(pet);
  pet.loadURL("laddoo://app/pet.html");
  pet.once("ready-to-show", () => pet.showInactive());
  pet.webContents.once("did-finish-load", () => fireDue(true));
}

function openKennel() {
  if (kennel && !kennel.isDestroyed()) {
    kennel.show();
    kennel.focus();
    return;
  }
  kennel = new BrowserWindow({
    width: 920,
    height: 700,
    minWidth: 420,
    minHeight: 520,
    title: `${brand.name}'s kennel`,
    backgroundColor: "#bfe6f7",
    titleBarStyle: mac ? "hiddenInset" : "default",
    autoHideMenuBar: true,
    webPreferences: { ...webPreferences, backgroundThrottling: true },
  });
  guard(kennel);
  kennel.loadURL("laddoo://app/kennel.html");
}

function buildMenu() {
  const template = [
    {
      label: `Talk to ${brand.name}`,
      accelerator: talkKey,
      click: () => tellPet("listen"),
    },
    { label: "Type to him", accelerator: typeKey, click: openInput },
    { label: "Open the kennel", click: openKennel },
    { type: "separator" },
    {
      label: "I drank a glass of water",
      click: () => perform([{ type: "water", glasses: 1 }]),
    },
    {
      label: "Come back to the corner",
      click: () => pet.setPosition(home().x, home().y),
    },
    {
      label: "Hide or show",
      click: () => (pet.isVisible() ? pet.hide() : pet.showInactive()),
    },
    { type: "separator" },
    { label: `Quit ${brand.name}`, click: () => app.quit() },
  ];
  tray = new Tray(
    nativeImage
      .createFromPath(join(pages, "tray.png"))
      .resize({ width: 18, height: 18 }),
  );
  tray.setToolTip(brand.name);
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function openInput() {
  pet.show();
  pet.setIgnoreMouseEvents(false);
  tellPet("ask");
}

function addTimer({ seconds, label }) {
  store.state.timers.push({
    id: randomUUID(),
    label,
    at: Date.now() + seconds * 1000,
    length: seconds,
  });
  store.state.timers.sort((a, b) => a.at - b.at);
}

function notify(title, body) {
  if (Notification.isSupported())
    new Notification({ title, body, silent: false }).show();
}

function fireDue(late = false) {
  const now = Date.now();
  const due = store.state.timers.filter((timer) => timer.at <= now);
  if (!due.length) return;
  store.state.timers = store.state.timers.filter((timer) => timer.at > now);
  commit();
  const names = due
    .map((timer) =>
      timer.label === "Timer"
        ? `your ${sayDuration(timer.length)} timer`
        : timer.label,
    )
    .join(", ");
  tellPet("trick", "bark");
  say(late ? `While I was asleep: ${names}.` : `Woof! Time's up: ${names}.`, {
    sticky: true,
  });
  notify(late ? "While I was asleep" : "Time's up", names);
}

const handlers = {
  open_app: async ({ name }) =>
    (await openApp(name)) ? null : `I couldn't find an app called ${name}.`,
  open_url: async ({ url }) => {
    const safe = safeUrl(url);
    if (!safe) return "I only open secure web addresses.";
    await shell.openExternal(safe);
    return null;
  },
  directions: ({ place }) =>
    handlers.open_url({
      url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`,
    }),
  message: ({ text }) =>
    handlers.open_url({
      url: `https://wa.me/?text=${encodeURIComponent(text)}`,
    }),
  timer: async (action) => {
    addTimer(action);
    return null;
  },
  water: async ({ glasses }) => {
    store.state.day = today(store.state.day);
    store.state.day.glasses = Math.max(
      0,
      Math.min(30, store.state.day.glasses + glasses),
    );
    lastWater = Date.now();
    return null;
  },
  dark: async ({ on }) =>
    (await setDarkMode(on))
      ? null
      : mac
        ? "macOS didn't let me. Allow me under System Settings, Privacy, Automation."
        : "I can only switch dark mode on a Mac.",
  screen_time: async () => {
    const { activeSeconds, streakSeconds } = today(store.state.day);
    return `${sayDuration(Math.max(60, activeSeconds))} today, ${sayDuration(Math.max(60, streakSeconds))} without a break.`;
  },
  weather: async ({ place, day }) => {
    const spot = place ?? store.state.settings.city;
    if (!spot) return "Which city? Tell me in the kennel, under Settings.";
    try {
      return (await forecast({ place: spot, day })).say;
    } catch {
      return "I can't reach the weather right now.";
    }
  },
  notes: async ({ on }) => {
    const open = store.state.notes.find((note) => !note.ended);
    if (on && !open)
      store.state.notes.unshift({
        id: randomUUID(),
        started: Date.now(),
        ended: null,
        lines: [],
      });
    if (!on && open) open.ended = Date.now();
    return on || open ? null : "I wasn't taking notes.";
  },
  learn: async () => {
    const { skill, error } = parseSkill(clipboard.readText());
    if (error) return error;
    skills.save(upsertSkill(skills.list(), skill));
    return `Learned "${skill.name}". Say "${skill.say[0]}".`;
  },
  trick: async ({ name }) => {
    tellPet("trick", name);
    return null;
  },
  say: async ({ text }) => text,
};

async function perform(actions) {
  const replies = [];
  for (const action of actions) {
    const handler = Object.hasOwn(handlers, action.type)
      ? handlers[action.type]
      : null;
    const reply = handler ? await handler(action) : null;
    if (reply) replies.push(reply);
  }
  commit();
  if (replies.length) say(replies.join(" "));
}

async function runText(text) {
  const plan = think(text, { skills: skills.list() });
  if (plan.confirm) {
    pending = { id: randomUUID(), actions: plan.do };
    const draft = plan.do.find((action) => action.type === "message");
    say(plan.say, { confirm: pending.id, draft: draft.text });
    return;
  }
  say(plan.say);
  await perform(plan.do);
}

const settingRules = {
  city: (value) => String(value).trim().slice(0, 60),
  waterEvery: (value) =>
    [0, 30, 60, 90, 120].includes(Number(value)) ? Number(value) : null,
  breakAfter: (value) =>
    [0, 30, 60, 90, 120].includes(Number(value)) ? Number(value) : null,
  goal: (value) =>
    Number(value) >= 1 && Number(value) <= 20
      ? Math.round(Number(value))
      : null,
  wander: (value) => Boolean(value),
  bark: (value) => Boolean(value),
  listen: (value) => (["off", "name"].includes(value) ? value : null),
  launchAtLogin: (value) => Boolean(value),
};

const restore = (key, item, index) => {
  if (!item?.id || store.state[key].some((known) => known.id === item.id))
    return;
  store.state[key].splice(index, 0, item);
  commit();
};

const calls = {
  state: () => view(),
  run: (text) => runText(String(text)),
  confirm: async (id, yes) => {
    const plan = pending;
    if (!plan || plan.id !== id) return;
    pending = null;
    if (!yes) {
      say("Okay, dropped it.");
      return;
    }
    say("Opening WhatsApp. You pick the chat and press send.");
    await perform(plan.actions);
  },
  water: (glasses) =>
    perform([{ type: "water", glasses: glasses > 0 ? 1 : -1 }]),
  "set-dog": (id) => {
    if (dogs.some((dog) => dog.id === id)) {
      store.state.dog = id;
      commit();
    }
  },
  "set-setting": async (key, value) => {
    const next = Object.hasOwn(settingRules, key)
      ? settingRules[key](value)
      : null;
    if (next === null) return;
    if (
      key === "listen" &&
      next === "name" &&
      mac &&
      !(await systemPreferences.askForMediaAccess("microphone"))
    )
      return;
    store.state.settings[key] = next;
    if (key === "launchAtLogin")
      app.setLoginItemSettings({ openAtLogin: next });
    if (key === "wander") scheduleWalk();
    commit();
  },
  "cancel-timer": (id) => {
    store.state.timers = store.state.timers.filter((timer) => timer.id !== id);
    commit();
  },
  "restore-timer": (timer) => {
    if (timer?.at > Date.now())
      restore(
        "timers",
        timer,
        store.state.timers.filter((item) => item.at < timer.at).length,
      );
  },
  teach: (source) => {
    const { skill, error } = parseSkill(String(source).slice(0, 20000));
    if (error) return { error };
    skills.save(upsertSkill(skills.list(), skill));
    push();
    return { skill };
  },
  forget: (name) => {
    skills.save(skills.list().filter((skill) => skill.name !== name));
    push();
  },
  "restore-skill": (raw, index) => {
    const { skill } = checkSkill(raw);
    const list = skills.list();
    if (!skill || list.some((item) => item.name === skill.name)) return;
    list.splice(index, 0, skill);
    skills.save(list);
    push();
  },
  "add-line": (text) => {
    const note = store.state.notes.find((item) => !item.ended);
    if (note && note.lines.length < 5000) {
      note.lines.push({ at: Date.now(), text: String(text).slice(0, 1000) });
      commit();
    }
  },
  "delete-note": (id) => {
    store.state.notes = store.state.notes.filter((note) => note.id !== id);
    commit();
  },
  "restore-note": (note, index) => restore("notes", note, index),
  copy: (text) => clipboard.writeText(String(text)),
  hover: (over) => {
    if (process.platform !== "linux")
      pet.setIgnoreMouseEvents(!over, { forward: true });
  },
  drag: (dx, dy) => {
    const [x, y] = pet.getPosition();
    const { workArea } = screen.getDisplayNearestPoint({
      x: x + size.width / 2,
      y: y + size.height / 2,
    });
    const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
    pet.setPosition(
      clamp(
        Math.round(x + Number(dx)),
        workArea.x - 90,
        workArea.x + workArea.width - size.width + 90,
      ),
      clamp(
        Math.round(y + Number(dy)),
        workArea.y,
        workArea.y + workArea.height - size.height,
      ),
    );
  },
  "open-kennel": () => openKennel(),
};

function scheduleWalk() {
  clearTimeout(walkTimer);
  if (!store.state.settings.wander) return;
  walkTimer = setTimeout(walk, 90000 + Math.random() * 150000);
}

function walk() {
  const [startX, y] = pet.getPosition();
  const { workArea } = screen.getDisplayNearestPoint({ x: startX, y });
  const room = workArea.width - size.width;
  const target = workArea.x + Math.round(room * (0.35 + Math.random() * 0.65));
  const distance = target - startX;
  if (!pet.isVisible() || pet.isFocused() || Math.abs(distance) < 80) {
    scheduleWalk();
    return;
  }
  const length = (Math.abs(distance) / 110) * 1000;
  const begin = Date.now();
  let expected = startX;
  tellPet("walk", Math.sign(distance));
  const step = setInterval(() => {
    const [now, top] = pet.getPosition();
    const progress = Math.min(1, (Date.now() - begin) / length);
    if (progress === 1 || Math.abs(now - expected) > 3) {
      clearInterval(step);
      tellPet("walk", 0);
      scheduleWalk();
      return;
    }
    expected = Math.round(startX + distance * progress);
    pet.setPosition(expected, top);
  }, 16);
}

function watchTheDay() {
  let last = Date.now();
  let saved = Date.now();
  setInterval(() => {
    const now = Date.now();
    const elapsed = Math.min(5, Math.round((now - last) / 1000));
    last = now;
    fireDue();
    const { settings } = store.state;
    const idleSeconds = powerMonitor.getSystemIdleTime();
    const result = tickScreen(today(store.state.day), {
      idleSeconds,
      elapsed,
      breakAfter: settings.breakAfter * 60,
    });
    store.state.day = result.day;
    if (result.nudge) {
      tellPet("trick", "spin");
      say(`${sayDuration(settings.breakAfter * 60)} straight. Walk me?`, {
        sticky: true,
      });
    } else if (
      settings.waterEvery &&
      now - lastWater > settings.waterEvery * 60000 &&
      idleSeconds < 60 &&
      result.day.glasses < settings.goal
    ) {
      lastWater = now;
      tellPet("trick", "tilt");
      say("My bowl's full. Is yours? Water break.", {
        water: true,
        sticky: true,
      });
    }
    if (now - saved > 30000) {
      saved = now;
      commit();
    }
  }, 1000);
}

app.on("second-instance", openKennel);
app.on("activate", openKennel);
app.on("window-all-closed", () => {});
app.on("before-quit", () => store?.save());
app.on("will-quit", () => globalShortcut.unregisterAll());

app.whenReady().then(() => {
  const folder = app.getPath("userData");
  store = openStore(folder);
  skills = openSkills(folder);
  servePages();
  session.defaultSession.setPermissionRequestHandler(
    (contents, permission, done) =>
      done(permission === "media" && contents === pet?.webContents),
  );
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission) =>
      permission === "media" && contents === pet?.webContents,
  );
  for (const [channel, call] of Object.entries(calls)) {
    ipcMain.handle(channel, (event, ...args) => {
      if (!event.senderFrame?.url.startsWith("laddoo://app/"))
        throw new Error("Unknown sender");
      return call(...args);
    });
  }
  if (mac) app.dock.hide();
  openPet();
  buildMenu();
  const taken = [
    [
      talkKey,
      () => {
        pet.showInactive();
        tellPet("listen");
      },
    ],
    [typeKey, openInput],
  ]
    .filter(([key, action]) => !globalShortcut.register(key, action))
    .map(([key]) => key);
  if (taken.length)
    pet.webContents.once("did-finish-load", () =>
      say(`Another app already uses ${taken.join(" and ")}. Click me instead.`),
    );
  let settle;
  watch(folder, (_event, file) => {
    if (file === "skills.json") {
      clearTimeout(settle);
      settle = setTimeout(push, 150);
    }
  });
  watchTheDay();
  scheduleWalk();
  if (process.argv.includes("--kennel")) openKennel();
});
