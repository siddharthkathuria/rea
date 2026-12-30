import { barkFor } from "../core/bark.js";
import { think } from "../core/brain.js";
import { sayDuration } from "../core/time.js";
import { DogStage } from "../ui/dog3d.js";
import { icon } from "../ui/icons.js";

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const clock = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export function openDesk({ breed, skills, voice, onWater }) {
  const $ = (id) => document.getElementById(id);
  const [desk, windows, say, barApp, barTimer, barTime] = [
    "desk",
    "windows",
    "say",
    "bar-app",
    "bar-timer",
    "bar-time",
  ].map($);
  const stage = new DogStage($("pet"), {
    breed,
    view: 1.3,
    height: 1.06,
    ground: false,
  });
  const { dog } = stage;
  const sound = $("bar-sound");
  sound.innerHTML = icon("sound");
  sound.onclick = () => {
    voice.mute(voice.on);
    sound.setAttribute("aria-pressed", voice.on);
    voice.play("reply");
  };
  const started = Date.now();
  let layer = 1;
  let timers = [];
  let hide;

  function speak(text, options = [], sticky = false) {
    say.firstElementChild.textContent = text;
    say.lastElementChild.replaceChildren(
      ...options.map(([label, act]) =>
        Object.assign(el("button", "wn-press", label), {
          type: "button",
          onclick: () => {
            say.classList.remove("is-on");
            act?.();
          },
        }),
      ),
    );
    say.classList.add("is-on");
    if (!dog.action) dog.play("talk");
    voice.play(barkFor({ text, sticky, confirm: options.length > 0 }));
    clearTimeout(hide);
    if (!options.length)
      hide = setTimeout(
        () => say.classList.remove("is-on"),
        3200 + text.length * 60,
      );
  }

  function openWindow(title, fill) {
    const box = el("div", "win");
    const top = el("header");
    const close = Object.assign(el("button"), {
      type: "button",
      ariaLabel: `Close ${title}`,
      innerHTML: icon("close"),
      onclick: () => box.remove(),
    });
    const body = el("div");
    top.append(el("span", "", title), close);
    box.append(top, body);
    fill(body);
    const count = windows.children.length;
    if (count > 3) windows.firstElementChild.remove();
    const wide = desk.clientWidth > 760;
    box.style.left = wide ? `${4 + (count % 3) * 7}%` : "16px";
    box.style.top = wide
      ? `${64 + (count % 3) * 72}px`
      : `${46 + (count % 2) * 16}px`;
    box.style.zIndex = layer;
    layer = (layer % 5) + 1;
    windows.append(box);
    barApp.textContent = title;
    if (!stage.calm.matches)
      box.animate(
        { opacity: [0, 1], transform: ["translateY(24px) scale(.94)", "none"] },
        { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" },
      );
  }

  const lines = (body, widths) =>
    widths.forEach((width) => {
      const bar = el("div", "fake");
      bar.style.width = `${width}%`;
      body.append(bar);
    });
  const card = (title, big, note) =>
    openWindow(title, (body) => {
      body.append(el("p", "huge", big), el("p", "", note));
    });

  const handlers = {
    open_app: ({ name }) =>
      openWindow(name, (body) => {
        body.append(el("p", "", `${name} would open here.`));
        lines(body, [92, 70, 84]);
      }),
    open_url: ({ label, url }) =>
      openWindow(label, (body) => {
        body.append(el("p", "", new URL(url).hostname));
        lines(body, [88, 96, 60]);
      }),
    directions: ({ place }) =>
      openWindow(place, (body) => {
        body.innerHTML =
          '<svg class="map" viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#cfe9c9" d="M0 0h360v150H0z"/><path stroke="#fff" stroke-width="16" fill="none" d="M-10 110C80 90 120 40 200 60s110 50 180 20M90-10v170M260-10v170"/><path stroke="#cf2a28" stroke-width="6" stroke-linecap="round" stroke-dasharray="1 13" fill="none" d="M24 104c70-20 110-62 176-44s70 34 96 28"/><circle cx="296" cy="88" r="12" fill="#cf2a28"/></svg>';
        body.append(
          el("p", "", `The real app opens Google Maps for ${place}.`),
        );
      }),
    message: ({ to, text }) =>
      openWindow(`Draft for ${to}`, (body) => {
        body.append(
          el("p", "huge", text),
          el(
            "p",
            "",
            "The real app opens WhatsApp with this text. You pick the chat and press send.",
          ),
        );
        body.firstChild.style.fontSize = "28px";
      }),
    timer: ({ seconds, label }) => {
      timers.push({ at: Date.now() + seconds * 1000, label, seconds });
    },
    weather: ({ place, day }) => {
      card(
        `${place ?? "Your city"} ${day ? "tomorrow" : "today"}`,
        "14 to 26°",
        "Sample forecast. The real app checks live weather.",
      );
      return "Clear skies in this sample. Good walking weather.";
    },
    dark: ({ on }) => {
      desk.classList.toggle("is-dark", on);
    },
    notes: ({ on }) => {
      if (on)
        openWindow("Meeting notes", (body) => {
          body.append(
            el(
              "p",
              "",
              "The real app writes down what your microphone hears. Sample:",
            ),
            el("p", "", "10:02  Let's ship the new menu on Monday."),
            el("p", "", "10:04  Aman checks the photos first."),
          );
        });
    },
    water: ({ glasses }) => onWater(glasses),
    screen_time: () =>
      `You've been on this page for ${sayDuration(Math.max(1, (Date.now() - started) / 1000))}.`,
    learn: () =>
      "In the app I read the skill from your clipboard. Here, build one below.",
    trick: ({ name }) => {
      dog.play(name === "fetch" ? "spin" : name);
    },
    say: ({ text }) => text,
  };

  function perform(actions) {
    const replies = actions
      .map((action) => handlers[action.type]?.(action))
      .filter(Boolean);
    if (replies.length) speak(replies.join(" "));
  }

  function run(text) {
    const plan = think(text, { skills: skills() });
    if (dog.want.sleep) dog.play("jump");
    if (plan.confirm)
      speak(plan.say, [
        ["Show the draft", () => perform(plan.do)],
        ["Drop it", () => speak("Okay, dropped it.")],
      ]);
    else {
      speak(plan.say);
      perform(plan.do);
    }
  }

  setInterval(() => {
    const now = Date.now();
    barTime.textContent = new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    const due = timers.filter((timer) => timer.at <= now);
    timers = timers
      .filter((timer) => timer.at > now)
      .sort((a, b) => a.at - b.at);
    barTimer.hidden = !timers.length;
    if (timers.length)
      barTimer.textContent = clock(Math.ceil((timers[0].at - now) / 1000));
    if (due.length) {
      dog.play("bark");
      speak(
        `Woof! Time's up: ${due.map((timer) => (timer.label === "Timer" ? sayDuration(timer.seconds) : timer.label)).join(", ")}.`,
        [
          [
            "Good boy",
            () => {
              dog.play("dance");
              voice.play("happy");
            },
          ],
        ],
        true,
      );
    }
  }, 250);

  $("go").innerHTML = icon("send");
  $("command").addEventListener("submit", (event) => {
    event.preventDefault();
    const field = $("ask");
    if (field.value.trim()) run(field.value);
    field.value = "";
  });
  desk.addEventListener("pointermove", (event) => {
    const box = stage.canvas.getBoundingClientRect();
    dog.look(
      (event.clientX - box.x - box.width / 2) / 300,
      (box.y + box.height * 0.4 - event.clientY) / 300,
    );
  });
  stage.canvas.addEventListener("click", () => dog.play("spin"));
  openWindow("Desk list", (body) => {
    for (const task of [
      "Send the invoice",
      "Water the plants",
      "Call the bank",
    ])
      body.append(el("p", "", task));
  });
  barApp.textContent = "Laddoo";
  speak("Type something, or tap a suggestion below.");
  return { run, dog };
}
