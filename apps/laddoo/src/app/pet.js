import { barkFor } from "../core/bark.js";
import { stripWake } from "../core/brain.js";
import { Bark } from "../ui/bark.js";
import { DogStage } from "../ui/dog3d.js";
import { Ears } from "../ui/ears.js";
import { icon } from "../ui/icons.js";

const { laddoo } = window;
const $ = (id) => document.getElementById(id);
const [canvas, bubble, words, draft, choices, form, input, mic] = [
  "dog",
  "bubble",
  "words",
  "draft",
  "choices",
  "ask",
  "text",
  "mic",
].map($);
mic.innerHTML = icon("mic");
$("send").innerHTML = icon("send");

let state = await laddoo.state();
const stage = new DogStage(canvas, {
  breed: state.dog,
  view: 1.3,
  height: 1.06,
  ground: false,
});
const { dog } = stage;
const voice = new Bark(state.dog);
let hide;
let nap;
let mode = "off";
let wokenUntil = 0;
let listenEnd;

function wake() {
  clearTimeout(nap);
  if (dog.want.sleep) dog.play("jump");
  nap = setTimeout(() => dog.play("sleep"), 6 * 60000);
}

const writing = () => state.notes.some((note) => !note.ended);

function bark(kind) {
  voice.mute(!state.settings.bark || writing());
  voice.play(kind);
}

function speak({ text, sticky, confirm, draft: message, water, hush }) {
  wake();
  const kind = barkFor({ text, sticky, confirm, water });
  if (!dog.action) dog.play(kind === "alert" ? "bark" : "talk");
  if (!hush) bark(kind);
  words.textContent = text;
  draft.hidden = !message;
  draft.textContent = message ?? "";
  const button = (label, act, main) => {
    const node = Object.assign(document.createElement("button"), {
      type: "button",
      textContent: label,
      className: `wn-press${main ? " yes" : ""}`,
    });
    node.onclick = () => {
      quiet();
      act?.();
    };
    return node;
  };
  const list = confirm
    ? [
        button("Open WhatsApp", () => laddoo.confirm(confirm, true), true),
        button("Drop it", () => laddoo.confirm(confirm, false)),
      ]
    : water
      ? [
          button(
            "I drank one",
            () => {
              dog.play("dance");
              laddoo.water(1);
            },
            true,
          ),
          button("Later"),
        ]
      : sticky
        ? [
            button(
              "Good boy",
              () => {
                dog.play("dance");
                bark("happy");
              },
              true,
            ),
          ]
        : [];
  choices.replaceChildren(...list);
  bubble.classList.add("is-on");
  clearTimeout(hide);
  if (!list.length) hide = setTimeout(quiet, 2600 + text.length * 55);
}

function quiet() {
  clearTimeout(hide);
  bubble.classList.remove("is-on");
}

function openAsk(focus = true) {
  wake();
  form.classList.add("is-on");
  laddoo.hover(true);
  if (focus) input.focus();
}

function closeAsk() {
  form.classList.remove("is-on");
  input.blur();
  if (mode === "once") listenOff();
}

const ears = new Ears({
  onProgress: (part) => {
    if (part < 1)
      speak({
        text: `Learning to hear. ${Math.round(part * 100)}% of a one-time download.`,
        hush: true,
      });
  },
  onLevel: (loud) =>
    mic.style.setProperty("--loud", 1 + Math.min(0.55, loud * 6)),
});
ears.deaf = () => Date.now() < voice.until;

function listenOff() {
  clearTimeout(listenEnd);
  mode = "off";
  mic.setAttribute("aria-pressed", "false");
  mic.style.setProperty("--loud", 1);
  ears.close();
  tune();
}

async function onPhrase(audio) {
  const single = mode === "once";
  const notes = writing();
  if (single) {
    listenOff();
    speak({ text: "Let me think.", hush: true });
  }
  try {
    const heard = await ears.hear(audio);
    if (!heard) {
      if (single) speak({ text: "I didn't catch that. Say it again?" });
      return;
    }
    if (single) {
      closeAsk();
      laddoo.run(heard);
      return;
    }
    const { woken, text } = stripWake(heard);
    if (woken || Date.now() < wokenUntil) {
      wokenUntil = text ? 0 : Date.now() + 8000;
      if (text) laddoo.run(text);
      else {
        dog.play("tilt");
        speak({ text: "I'm listening." });
      }
    } else if (notes) laddoo.addLine(heard);
  } catch {
    speak({
      text: "My ears need a one-time download first. Check the internet and try again.",
    });
  }
}

async function listen(next) {
  if (mode === next) return;
  mode = next;
  try {
    await ears.open(onPhrase);
  } catch {
    mode = "off";
    mic.setAttribute("aria-pressed", "false");
    speak({
      text: "I can't use the microphone. Allow it in your system settings, or type to me.",
    });
  }
}

function listenOnce() {
  if (mode === "once") {
    listenOff();
    return;
  }
  openAsk();
  dog.play("tilt");
  mic.setAttribute("aria-pressed", "true");
  listen("once");
  clearTimeout(listenEnd);
  listenEnd = setTimeout(() => {
    if (mode === "once") listenOff();
  }, 15000);
}

function tune() {
  if (mode === "once") return;
  const wanted =
    state.settings.listen === "name" || writing();
  if (wanted && mode === "off") listen("always");
  if (!wanted && mode === "always") listenOff();
}

let press = null;
canvas.addEventListener("pointerdown", (event) => {
  if (event.button) return;
  press = { x: event.screenX, y: event.screenY, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!press) return;
  const dx = event.screenX - press.x;
  const dy = event.screenY - press.y;
  if (!press.moved && Math.hypot(dx, dy) < 5) return;
  press = { x: event.screenX, y: event.screenY, moved: true };
  laddoo.drag(dx, dy);
});
canvas.addEventListener("pointerup", () => {
  const moved = press?.moved;
  press = null;
  if (moved) {
    dog.play("jump");
    return;
  }
  if (form.classList.contains("is-on")) closeAsk();
  else openAsk();
});
canvas.addEventListener("pointercancel", () => {
  press = null;
});
canvas.addEventListener("dblclick", () => laddoo.openKennel());

let over = true;
addEventListener("mousemove", (event) => {
  dog.look((event.clientX - 190) / 260, (330 - event.clientY) / 260);
  const box = canvas.getBoundingClientRect();
  const onDog =
    ((event.clientX - box.x - 150) / 105) ** 2 +
      ((event.clientY - box.y - 160) / 135) ** 2 <
    1;
  const onPanel = [bubble, form].some(
    (panel) =>
      panel.classList.contains("is-on") &&
      panel.contains(document.elementFromPoint(event.clientX, event.clientY)),
  );
  const next = Boolean(press) || onDog || onPanel;
  if (next !== over) {
    over = next;
    laddoo.hover(next);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  closeAsk();
  laddoo.run(text);
});
mic.addEventListener("click", listenOnce);
addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeAsk();
    quiet();
  }
});
addEventListener("blur", () => {
  if (!input.value && mode !== "once") closeAsk();
});

laddoo.onState((next) => {
  const fresh = next.dog !== state.dog;
  state = next;
  if (fresh) {
    stage.dog.setBreed(next.dog);
    voice.breed = next.dog;
    dog.play("jump");
    bark("happy");
  }
  tune();
});
laddoo.onSay(speak);
laddoo.onTrick((name) => {
  wake();
  dog.play(name === "fetch" ? "spin" : name);
});
laddoo.onWalk((direction) => {
  dog.walk(direction !== 0);
  dog.face(direction ? direction * 1.35 : 0.5);
});
laddoo.onListen(listenOnce);
laddoo.onAsk(() => openAsk());

tune();
wake();
setTimeout(
  () =>
    speak({
      text: `I'm ${state.brand.name}. Click me, or press ${state.talkKey}.`,
    }),
  700,
);
