import { dogs } from "../core/dogs.js";
import { stepKinds, teachPrompt } from "../core/skills.js";
import { icon } from "../ui/icons.js";
import { number, remove, slide, tabs } from "../ui/motion.js";
import { toast } from "../ui/toast.js";

const portraits = import.meta.glob("../assets/*.webp", {
  eager: true,
  import: "default",
});
const { laddoo } = window;
const stage = document.getElementById("stage");
let state = await laddoo.state();
let current = 0;
let refresh = () => {};

document.getElementById("title").textContent = `${state.brand.name}'s kennel`;

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "html") node.innerHTML = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child !== null));
  return node;
}

const press = (label, act, extra = "") =>
  make(
    "button",
    { type: "button", className: `btn small wn-press ${extra}`, onclick: act },
    make("span", {}, label),
  );
const copy = async (text, message) => {
  await laddoo.copy(text);
  toast(message);
};
const clock = (seconds) => {
  const whole = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(whole / 3600);
  const rest = `${String(Math.floor(whole / 60) % 60).padStart(h ? 2 : 1, "0")}:${String(whole % 60).padStart(2, "0")}`;
  return h ? `${h}:${rest}` : rest;
};

function syncList(list, items, keyOf, build, empty) {
  const known = new Map(
    [...list.children]
      .filter((row) => row.dataset.key)
      .map((row) => [row.dataset.key, row]),
  );
  for (const [key, row] of known)
    if (!items.some((item) => keyOf(item) === key)) {
      row.remove();
      known.delete(key);
    }
  list.querySelector("[data-empty]")?.remove();
  items.forEach((item, index) => {
    let row = known.get(keyOf(item));
    if (!row) {
      row = build(item, index);
      row.dataset.key = keyOf(item);
    }
    const place = list.children[index];
    if (place !== row) list.insertBefore(row, place ?? null);
  });
  if (!items.length)
    list.append(make("li", { "data-empty": "", className: "muted" }, empty));
}

function dropButton(label, list, row, save, undoSave, message) {
  return make("button", {
    type: "button",
    className: "icon-btn wn-press",
    "aria-label": label,
    html: icon("close"),
    onclick: () => {
      const undo = remove(list(), row());
      save();
      toast(message, () => {
        undo();
        undoSave();
      });
    },
  });
}

function todayView() {
  const glasses = make("span", {});
  const goal = make("small", {});
  const water = make(
    "div",
    { className: "panel water" },
    make("h2", {}, "Water bowl"),
    make("p", { className: "big" }, glasses, goal),
    make(
      "div",
      { className: "row" },
      press("I drank one", () => laddoo.water(1)),
      press("Undo one", () => laddoo.water(-1), "line"),
    ),
  );
  const screenTime = make("span", {});
  const streak = make("p", { className: "muted" });
  const screen = make(
    "div",
    { className: "panel" },
    make("h2", {}, "Screen time today"),
    make("p", { className: "big" }, screenTime),
    streak,
  );
  const list = make("ul", { className: "wn-list" });
  const field = make("input", {
    className: "field",
    id: "remind",
    placeholder: "Remind me in 20 minutes to stretch",
    "aria-label": "New timer or reminder",
  });
  const form = make(
    "form",
    {
      className: "row",
      onsubmit: (event) => {
        event.preventDefault();
        if (field.value.trim()) laddoo.run(field.value);
        field.value = "";
      },
    },
    field,
    make(
      "button",
      { className: "btn small wn-press" },
      make("span", {}, "Add"),
    ),
  );
  field.style.flex = "1 1 240px";
  const draw = () => {
    number(glasses, String(state.day.glasses));
    goal.textContent = `of ${state.settings.goal} glasses`;
    water.style.setProperty(
      "--level",
      Math.min(1, state.day.glasses / state.settings.goal),
    );
    const minutes = Math.floor(state.day.activeSeconds / 60);
    number(
      screenTime,
      `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`,
    );
    streak.textContent = `${Math.floor(state.day.streakSeconds / 60)} minutes since your last break of five minutes or more.`;
    syncList(
      list,
      state.timers,
      (timer) => timer.id,
      (timer) => {
        const left = make("span", { className: "count", "data-at": timer.at });
        const row = make(
          "li",
          {},
          make("div", {}, make("b", {}, timer.label), left),
        );
        row.append(
          dropButton(
            `Cancel ${timer.label}`,
            () => list,
            () => row,
            () => laddoo.cancelTimer(timer.id),
            () => laddoo.restoreTimer(timer),
            "Timer cancelled",
          ),
        );
        return row;
      },
      "No timers running.",
    );
    tick();
  };
  const tick = () =>
    list.querySelectorAll("[data-at]").forEach((node) => {
      node.textContent = `${clock((node.dataset.at - Date.now()) / 1000)} left`;
    });
  const beat = setInterval(
    () => (list.isConnected ? tick() : clearInterval(beat)),
    1000,
  );
  return {
    draw,
    node: make(
      "section",
      { "aria-label": "Today" },
      make("div", { className: "two" }, water, screen),
      make(
        "div",
        { className: "panel" },
        make("h2", {}, "Timers and reminders"),
        form,
        list,
      ),
    ),
  };
}

function dogsView() {
  const grid = make(
    "div",
    { className: "dogs" },
    ...dogs.map((dog) =>
      make(
        "button",
        {
          type: "button",
          className: "wn-press",
          "data-id": dog.id,
          onclick: () => laddoo.setDog(dog.id),
        },
        make("img", {
          src: portraits[`../assets/${dog.id}.webp`],
          alt: `${dog.name}, a ${dog.breed}`,
          width: 360,
          height: 360,
        }),
        make("h3", {}, dog.name),
        make("p", { className: "muted" }, `${dog.breed}. ${dog.mood}.`),
      ),
    ),
  );
  return {
    draw: () =>
      [...grid.children].forEach((button) =>
        button.setAttribute("aria-pressed", button.dataset.id === state.dog),
      ),
    node: make(
      "section",
      { "aria-label": "Dogs" },
      make("h2", {}, "Who lives on your desktop?"),
      grid,
    ),
  };
}

function skillsView() {
  const list = make("ul", { className: "wn-list" });
  const source = make("textarea", {
    className: "field",
    id: "skill",
    "aria-label": "Skill to teach",
    placeholder: "Paste the skill your AI wrote",
  });
  const error = make("p", { className: "error", role: "alert" });
  const teach = async () => {
    const result = await laddoo.teach(source.value);
    error.textContent = result.error ?? "";
    if (result.skill) {
      source.value = "";
      toast(`Learned "${result.skill.name}"`);
    }
  };
  const draw = () =>
    syncList(
      list,
      state.skills,
      (skill) => JSON.stringify(skill),
      (skill) => {
        const row = make(
          "li",
          {},
          make(
            "div",
            {},
            make("b", {}, `“${skill.say[0]}”`),
            make(
              "div",
              { className: "steps" },
              ...skill.steps.map((step) =>
                make(
                  "span",
                  { title: stepKinds[step.do] },
                  `${step.do} ${step.value}${step.do === "timer" ? " min" : ""}`,
                ),
              ),
            ),
          ),
          press("Try", () => laddoo.run(skill.say[0]), "line"),
        );
        row.append(
          dropButton(
            `Forget ${skill.name}`,
            () => list,
            () => row,
            () => laddoo.forget(skill.name),
            () => laddoo.restoreSkill(skill, state.skills.length),
            "Skill forgotten",
          ),
        );
        return row;
      },
      "No skills yet. Teach him one below.",
    );
  const connect = make(
    "div",
    { className: "panel" },
    make("h2", {}, "Let Claude teach him"),
    make(
      "p",
      {},
      "Claude can add and remove skills. It can't see your screen, notes or timers through this.",
    ),
    make(
      "div",
      { className: "row" },
      press("Copy Claude Code command", () =>
        copy(state.connect.command, "Command copied. Paste it in Terminal."),
      ),
      press(
        "Copy Claude Desktop config",
        () => copy(state.connect.config, "Config copied"),
        "line",
      ),
    ),
  );
  const paste = make(
    "div",
    { className: "panel" },
    make("h2", {}, "Or use any AI chat"),
    make(
      "p",
      {},
      "Copy the prompt, answer its questions, then paste the skill here.",
    ),
    press("Copy the prompt", () => copy(teachPrompt, "Prompt copied"), "line"),
    source,
    error,
    press("Teach him", teach),
  );
  return {
    draw,
    node: make(
      "section",
      { "aria-label": "Skills" },
      make(
        "div",
        { className: "panel" },
        make("h2", {}, "Skills he knows"),
        list,
      ),
      make("div", { className: "two" }, connect, paste),
    ),
  };
}

function notesView() {
  const list = make("div", { style: "display:grid;gap:20px" });
  const toggle = press("Start notes", () =>
    laddoo.run(
      state.notes.some((note) => !note.ended) ? "stop notes" : "start notes",
    ),
  );
  const text = (note) =>
    note.lines
      .map(
        (line) =>
          `${new Date(line.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}  ${line.text}`,
      )
      .join("\n");
  const draw = () => {
    toggle.firstChild.textContent = state.notes.some((note) => !note.ended)
      ? "Stop notes"
      : "Start notes";
    list.replaceChildren(
      ...state.notes.map((note, index) =>
        make(
          "div",
          { className: "panel" },
          make(
            "h2",
            {},
            new Date(note.started).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            }),
          ),
          make(
            "p",
            { className: "note" },
            text(note) || (note.ended ? "Nothing was heard." : "Listening."),
          ),
          make(
            "div",
            { className: "row" },
            press("Copy", () => copy(text(note), "Notes copied"), "line"),
            press(
              "Delete",
              () => {
                laddoo.deleteNote(note.id);
                toast("Notes deleted", () => laddoo.restoreNote(note, index));
              },
              "line",
            ),
          ),
        ),
      ),
    );
    if (!state.notes.length)
      list.append(
        make(
          "p",
          { className: "muted" },
          "No notes yet. Press start, or say “start meeting notes”.",
        ),
      );
  };
  return {
    draw,
    node: make(
      "section",
      { "aria-label": "Notes" },
      make(
        "div",
        { className: "row", style: "justify-content:space-between" },
        make(
          "div",
          {},
          make("h2", {}, "Meeting notes"),
          make(
            "p",
            { className: "muted" },
            "Written on this computer from your microphone. With headphones on, he hears only you.",
          ),
        ),
        toggle,
      ),
      list,
    ),
  };
}

function settingsView() {
  const minutes = [
    [0, "Never"],
    [30, "Every 30 minutes"],
    [60, "Every hour"],
    [90, "Every 90 minutes"],
    [120, "Every 2 hours"],
  ];
  const choose = (key, options) =>
    make(
      "select",
      {
        className: "field",
        id: key,
        onchange: (event) => laddoo.setSetting(key, event.target.value),
      },
      ...options.map(([value, label]) => make("option", { value }, label)),
    );
  const flip = (key) =>
    make("input", {
      type: "checkbox",
      role: "switch",
      id: key,
      onchange: (event) => laddoo.setSetting(key, event.target.checked),
    });
  const write = (key, props) =>
    make("input", {
      className: "field",
      id: key,
      onchange: (event) => laddoo.setSetting(key, event.target.value),
      ...props,
    });
  const rows = [
    [
      "city",
      "Your city, for weather",
      write("city", { placeholder: "New Delhi", maxLength: 60 }),
    ],
    ["waterEvery", "Water reminders", choose("waterEvery", minutes)],
    [
      "goal",
      "Glasses a day",
      write("goal", { type: "number", min: 1, max: 20 }),
    ],
    ["breakAfter", "Break reminders", choose("breakAfter", minutes)],
    [
      "listen",
      "Hearing",
      choose("listen", [
        ["off", `Only when I press ${state.talkKey}`],
        ["name", `When I say “Hey ${state.brand.name}”`],
      ]),
    ],
    ["bark", "He barks when he talks", flip("bark")],
    ["wander", "He may walk around", flip("wander")],
    ["launchAtLogin", "Start with the computer", flip("launchAtLogin")],
  ];
  const controls = rows.map(([key, , control]) => [key, control]);
  const draw = () =>
    controls.forEach(([key, control]) => {
      if (control === document.activeElement && control.type !== "checkbox")
        return;
      if (control.type === "checkbox") control.checked = state.settings[key];
      else control.value = state.settings[key];
    });
  return {
    draw,
    node: make(
      "section",
      { "aria-label": "Settings" },
      make(
        "div",
        { className: "panel" },
        ...rows.map(([key, label, control]) =>
          make(
            "div",
            { className: "setting" },
            make("label", { htmlFor: key }, label),
            control,
          ),
        ),
      ),
      make(
        "p",
        { className: "muted" },
        "Your notes, skills and settings stay on this computer. He goes online for weather, for links you ask him to open, and once to download his hearing.",
      ),
    ),
  };
}

const views = [todayView, dogsView, skillsView, notesView, settingsView];
function show(index, direction) {
  current = index;
  const { node, draw } = views[index]();
  refresh = draw;
  slide(stage, node, direction || 1);
  draw();
  scrollTo(0, 0);
}

tabs(document.getElementById("tabs"), show);
show(current, 0);
laddoo.onState((next) => {
  state = next;
  refresh();
});
