import { brand } from "../core/brand.js";
import { dogs } from "../core/dogs.js";
import { checkSkill, starterSkills, stepKinds } from "../core/skills.js";
import { Bark } from "../ui/bark.js";
import { bendBar } from "../ui/bendbar.js";
import { icon } from "../ui/icons.js";
import {
  magnetic,
  number,
  remove,
  reorder,
  slide,
  spotlight,
} from "../ui/motion.js";
import { toast } from "../ui/toast.js";
import { openDesk } from "./desk.js";
import { openPark } from "./park.js";

const voice = new Bark("laddoo");
const portraits = import.meta.glob("../assets/*.webp", {
  eager: true,
  import: "default",
});
const face = (id) => portraits[`../assets/${id}.webp`];
const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const jump = (id) =>
  $(id).scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });

let glasses = 3;
function pour(count) {
  glasses = Math.max(0, Math.min(8, count));
  number($("glasses"), String(glasses));
  $("level").style.transform =
    `translate(${glasses * 40}px, ${200 - glasses * 17.5}px)`;
}

let skill = {
  name: "Start my morning",
  say: ["start my morning"],
  reply: "Morning mode. Stretch first.",
  steps: [
    { do: "open", value: "Gmail" },
    { do: "youtube", value: "morning raga" },
    { do: "timer", value: "25" },
  ],
};

let park;
let desk;
try {
  park = openPark($("park"), "laddoo");
  desk = openDesk({
    voice,
    breed: "laddoo",
    skills: () => [skill, ...starterSkills],
    onWater: (count) => pour(glasses + count),
  });
} catch {
  document.documentElement.classList.add("no-3d");
  const still = Object.assign(new Image(), {
    src: face("laddoo"),
    alt: "Laddoo, a small tan dog with a red collar",
  });
  still.style.cssText =
    "position:absolute;right:12%;bottom:4%;width:min(46%,420px)";
  $("park").replaceWith(still);
  $("throw").hidden = true;
  $("say").firstElementChild.textContent =
    "This browser can't draw the 3D dog. Try another browser to play with him.";
  $("say").classList.add("is-on");
}

$("pack").append(
  ...dogs.map((dog, index) => {
    const button = Object.assign(document.createElement("button"), {
      type: "button",
      className: "wn-press",
    });
    button.setAttribute("aria-pressed", index === 0);
    const picture = Object.assign(new Image(360, 360), {
      src: face(dog.id),
      alt: "",
    });
    button.append(
      picture,
      Object.assign(document.createElement("b"), { textContent: dog.name }),
      Object.assign(document.createElement("span"), { textContent: dog.breed }),
    );
    button.onclick = () => {
      [...$("pack").children].forEach((other) =>
        other.setAttribute("aria-pressed", other === button),
      );
      for (const pet of [park?.dog, desk?.dog]) {
        pet?.setBreed(dog.id);
        pet?.play("jump");
      }
      voice.breed = dog.id;
      voice.play("happy");
      toast(`${dog.name}: ${dog.mood.toLowerCase()}`);
    };
    return button;
  }),
);

const chips = [
  "Open YouTube and set a timer for 10 seconds",
  "Will it rain tomorrow in Jaipur?",
  "Message Aman that cake is ready",
  "Turn on dark mode",
  "Take me to Lodhi Garden",
  "Start meeting notes",
  "I drank a glass of water",
  "Start my morning",
  "Dance",
  "Roast me",
];
$("chips").append(
  ...chips.map((text) =>
    Object.assign(document.createElement("button"), {
      type: "button",
      className: "wn-press",
      textContent: text,
      onclick: () => desk?.run(text),
    }),
  ),
);

const tricks = [
  [
    "Open things",
    "Open Figma and set a timer for 25 minutes",
    "Apps, sites and searches. Join two requests with “and” and he does both.",
    "biscuit",
  ],
  [
    "Remember for you",
    "Remind me at 5:30 pm to call the bank",
    "He barks three times when it's time. If your computer was off, he tells you what you missed.",
    "kaalu",
  ],
  [
    "Draft a message",
    "Message Aman that cake is ready",
    "He writes it and shows it to you. Nothing opens until you say yes, and you press send.",
    "moti",
  ],
  [
    "Find the way",
    "Take me to Lodhi Garden",
    "Opens directions in Google Maps.",
    "sheru",
  ],
  [
    "Smell the weather",
    "Will it rain tomorrow in Jaipur?",
    "Tomorrow's low, high and chance of rain, in one sentence.",
    "laddoo",
  ],
  [
    "Take notes",
    "Start meeting notes",
    "He writes down what your microphone hears, on your own computer.",
    "kaju",
  ],
];
const list = $("trick-list");
const buttons = tricks.map(([title], index) => {
  const button = Object.assign(document.createElement("button"), {
    type: "button",
    textContent: title,
  });
  button.setAttribute("role", "tab");
  button.onclick = () => showTrick(index);
  return button;
});
list.append(...buttons);
let trick = -1;
function showTrick(index) {
  if (index === trick) return;
  const [, sentence, about, id] = tricks[index];
  const panel = Object.assign(document.createElement("div"), {
    className: "trick",
  });
  const foot = Object.assign(document.createElement("div"), {
    className: "foot",
  });
  const go = Object.assign(document.createElement("button"), {
    type: "button",
    className: "btn ball wn-press",
    innerHTML: "<span>Show me</span>",
    onclick: () => {
      jump("try");
      desk?.run(sentence);
    },
  });
  foot.append(
    go,
    Object.assign(new Image(360, 360), { src: face(id), alt: "" }),
  );
  panel.append(
    Object.assign(document.createElement("q"), {
      textContent: `“${sentence}”`,
    }),
    Object.assign(document.createElement("p"), { textContent: about }),
    foot,
  );
  slide($("trick-stage"), panel, index > trick ? 1 : -1);
  trick = index;
  buttons.forEach((button, at) => {
    button.setAttribute("aria-selected", at === index);
    button.tabIndex = at === index ? 0 : -1;
  });
}
list.addEventListener("keydown", (event) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = (trick + step + tricks.length) % tricks.length;
  showTrick(next);
  buttons[next].focus();
});
showTrick(0);

pour(glasses);
$("drink").onclick = () => {
  pour(glasses + 1);
  if (glasses === 8) toast("Bowl full. Good human.");
};
$("empty").onclick = () => {
  const before = glasses;
  pour(0);
  toast("Bowl emptied", () => pour(before));
};

const paw =
  '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="16" rx="5.2" ry="4.4"/><ellipse cx="4.8" cy="10.6" rx="2" ry="2.7"/><ellipse cx="9.2" cy="6.4" rx="2.1" ry="2.9"/><ellipse cx="14.8" cy="6.4" rx="2.1" ry="2.9"/><ellipse cx="19.2" cy="10.6" rx="2" ry="2.7"/></svg>';
$("lane").innerHTML = Array.from({ length: 7 }, () => `<i>${paw}</i>`).join("");
function plan() {
  const minutes = Number($("stretch").value);
  $("stretch-out").textContent = `${minutes} minutes`;
  [...$("lane").children].forEach((node, index) => {
    const at = (index + 1) * minutes;
    node.style.left = `${Math.min(97, (at / 240) * 100)}%`;
    node.classList.toggle("off", at >= 240);
  });
}
$("stretch").oninput = plan;
plan();

$("kind").append(
  ...Object.entries(stepKinds).map(
    ([value, label]) => new Option(label.replace(/ \(.*/, ""), value),
  ),
);
const hints = {
  open: "Figma",
  search: "train times",
  youtube: "lofi beats",
  timer: "25",
  remind: "in 10 minutes to stretch",
  trick: "dance",
  say: "Good morning",
};
$("kind").onchange = () => {
  $("value").placeholder = hints[$("kind").value];
};
const steps = $("steps");
function addRow(step) {
  const row = document.createElement("li");
  row.step = step;
  const words = document.createElement("span");
  words.append(
    Object.assign(document.createElement("small"), {
      textContent: stepKinds[step.do].replace(/ \(.*/, ""),
    }),
    Object.assign(document.createElement("b"), {
      textContent: step.do === "timer" ? `${step.value} minutes` : step.value,
    }),
  );
  const handle = Object.assign(document.createElement("button"), {
    type: "button",
    className: "wn-handle",
    ariaLabel: `Move ${step.value}. Use the arrow keys.`,
    innerHTML: icon("grip"),
  });
  const drop = Object.assign(document.createElement("button"), {
    type: "button",
    ariaLabel: `Remove ${step.value}`,
    innerHTML: icon("close"),
  });
  drop.onclick = () => {
    const undo = remove(steps, row);
    read();
    toast("Step removed", () => {
      undo();
      read();
    });
  };
  row.append(handle, words, drop);
  steps.append(row);
}
function read() {
  const phrase = $("phrase").value.trim();
  skill = {
    ...skill,
    name: phrase ? phrase[0].toUpperCase() + phrase.slice(1) : "",
    say: [phrase],
    steps: [...steps.children]
      .filter((row) => row.step && !row.classList.contains("wn-ghost"))
      .map((row) => row.step),
  };
  const { error } = checkSkill(skill);
  $("step-error").textContent = error ?? "";
  return !error;
}
skill.steps.forEach(addRow);
reorder(steps, read);
$("phrase").oninput = read;
$("add-step").onsubmit = (event) => {
  event.preventDefault();
  const step = { do: $("kind").value, value: $("value").value.trim() };
  const { error } = checkSkill({ name: "x", say: ["x"], steps: [step] });
  if (error) {
    $("step-error").textContent = error.replace(/^Step 1:? (.)/, (_, letter) =>
      letter === "n" ? "This step n" : letter.toUpperCase(),
    );
    return;
  }
  if (skill.steps.length === 10) {
    $("step-error").textContent = "A skill can have at most 10 steps.";
    return;
  }
  addRow(step);
  $("value").value = "";
  read();
};
$("run-skill").onclick = () => {
  if (!read()) return;
  jump("try");
  desk?.run(skill.say[0]);
};
$("copy-skill").onclick = async () => {
  if (!read()) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(skill, null, 2));
    toast("Skill copied. Paste it in the app, under Skills.");
  } catch {
    toast("Your browser blocked copying.");
  }
};

$("amount").textContent = brand.price;
$("sample").hidden = !brand.priceIsSample;
$("sale").textContent = brand.checkoutUrl ? "" : "Not on sale yet.";
if (brand.checkoutUrl) {
  $("buy").href = brand.checkoutUrl;
  $("buy").firstElementChild.textContent = "Bring him home";
}
$("includes").innerHTML = [
  "All seven dogs",
  "Every trick on this page",
  "As many skills as you teach him",
  "Voice that runs on your computer",
  "No account and no monthly fee",
]
  .map(
    (text, index) =>
      `<li style="--i:${index}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5"/></svg>${text}</li>`,
  )
  .join("");

const questions = [
  [
    "Is he always listening?",
    "No. The microphone is off until you press the talk key. If you switch on “Hey Laddoo” in Settings, he listens for his name and ignores the rest. While meeting notes are on, he writes down what he hears.",
  ],
  [
    "Which computers does he work on?",
    "He's built for the Mac first. The same app can be packaged for Windows, where dark mode isn't available yet.",
  ],
  [
    "Does he work without internet?",
    "Timers, reminders, notes, water and screen time do. So does his hearing, after one download. Weather, maps and websites need a connection.",
  ],
  ["Which languages does he understand?", "English for now."],
  [
    "Can he send a message on his own?",
    "No. He opens WhatsApp with the text filled in. You choose the chat and press send.",
  ],
  [
    "Can an AI control my computer through him?",
    "No. An AI can only add, list or remove skills, and a skill can only use the seven steps in the builder above.",
  ],
];
$("questions").append(
  ...questions.map(([question, answer]) => {
    const box = Object.assign(document.createElement("details"), {
      name: "faq",
    });
    const summary = Object.assign(document.createElement("summary"), {
      textContent: question,
    });
    summary.insertAdjacentHTML("beforeend", icon("plus"));
    box.append(
      summary,
      Object.assign(document.createElement("p"), { textContent: answer }),
    );
    return box;
  }),
);

$("throw").onclick = () => park?.fetch();
$("park")?.addEventListener("click", (event) =>
  park?.fetch(park.toWorld(event.clientX)),
);
addEventListener(
  "pointermove",
  (event) => {
    if (event.pointerType === "mouse" && scrollY < innerHeight)
      park?.lookAt(event.clientX, event.clientY);
  },
  { passive: true },
);
document
  .querySelectorAll("[data-magnet]")
  .forEach((button) => magnetic(button));
spotlight($("pack"));

const top = $("top");
const drift = [...document.querySelectorAll("[data-drift]")];
let last = 0;
function onScroll() {
  const y = Math.max(0, scrollY);
  top.classList.toggle("is-solid", y > 60);
  if (Math.abs(y - last) > 6) {
    top.classList.toggle("is-away", y > last && y > 300);
    last = y;
  }
  if (!calm.matches && y < innerHeight)
    drift.forEach((node) => {
      node.style.translate = `0 ${(y / innerHeight) * node.dataset.drift}px`;
    });
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

const places = [
  ["home", "Home", "home"],
  ["try", "Try", "play"],
  ["tricks", "Tricks", "star"],
  ["price", "Price", "tag"],
];
const dock = $("dock");
dock.innerHTML = places
  .map(
    ([, label, name]) => `<button type="button">${icon(name)}${label}</button>`,
  )
  .join("");
let steering = 0;
const bar = bendBar(
  dock,
  (index) => {
    if (!steering) jump(places[index][0]);
  },
  { depth: 15 },
);
const spot = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const index = places.findIndex(([id]) => id === entry.target.id);
      if (index < 0 || !dock.clientWidth) return;
      steering = 1;
      bar.select(index);
      steering = 0;
    }),
  { rootMargin: "-45% 0px -50%" },
);
document
  .querySelectorAll("main > section")
  .forEach((section) => spot.observe(section));

if (!calm.matches) {
  const reveal = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        entry.target.classList.remove("is-out");
        reveal.unobserve(entry.target);
      }),
    { threshold: 0.12 },
  );
  document
    .querySelectorAll(
      "main > section:not(.hero) h2, .head p, .board, .glass, .card, .privacy .two > div",
    )
    .forEach((node) => {
      if (node.getBoundingClientRect().top < innerHeight) return;
      node.classList.add("rise");
      reveal.observe(node);
    });
  document
    .querySelectorAll(".privacy .two > div")
    .forEach((node, index) =>
      node.style.setProperty("--wait", `${index * 0.09}s`),
    );
  const ticket = document.querySelector(".ticket");
  ticket.classList.add("is-out");
  reveal.observe(ticket);
}
