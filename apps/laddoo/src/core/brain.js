import { brand } from "./brand.js";
import { findClock, findDuration, sayDuration } from "./time.js";

const roasts = [
  "Forty tabs open and you still asked me. Honoured, honestly.",
  "Your desktop has more loose files than my bed has fur.",
  "You renamed it final_v7. We both know v8 is coming.",
  "I nap eighteen hours a day and I still finish more.",
  "You typed that with two fingers. I have four paws and no excuse either.",
];
const greetings = [
  "Woof. What are we doing?",
  "Hello! Is that a biscuit?",
  "Present. Tail ready.",
];
const tricks = {
  sit: "sit",
  jump: "jump",
  spin: "spin",
  "roll over": "spin",
  "play dead": "sleep",
  sleep: "sleep",
  "go to sleep": "sleep",
  bark: "bark",
  speak: "bark",
  dance: "dance",
  "good boy": "dance",
  "good girl": "dance",
  "good dog": "dance",
  "wake up": "jump",
  fetch: "fetch",
};
const sites = {
  youtube: "https://www.youtube.com",
  gmail: "https://mail.google.com",
  google: "https://www.google.com",
  whatsapp: "https://web.whatsapp.com",
  instagram: "https://www.instagram.com",
  github: "https://github.com",
  "google docs": "https://docs.google.com",
  "google meet": "https://meet.google.com",
  linkedin: "https://www.linkedin.com",
  maps: "https://www.google.com/maps",
  "google maps": "https://www.google.com/maps",
  netflix: "https://www.netflix.com",
};
const verbs =
  "open|launch|start|stop|end|set|remind|message|text|tell|turn|switch|search|find|play|take me|directions|navigate|show|log|add|roast|weather|will it|sit|jump|spin|bark|dance|sleep|fetch";
const joiner = new RegExp(
  `(?:\\s*,\\s*(?:and\\s+)?(?:then\\s+)?|\\s+and then\\s+|\\s+and\\s+|\\s+then\\s+)(?=(?:${verbs})\\b)`,
  "i",
);

const pick = (list, random) => list[Math.floor(random() * list.length)];
const tidy = (text) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.?!,]+$/, "")
    .trim();
const title = (text) =>
  text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
const encode = (text) => encodeURIComponent(text);

export function stripWake(text) {
  const name = brand.wake.map((word) => word.replace(/ /g, "\\s+")).join("|");
  const match = new RegExp(
    `^\\W*(?:(?:hey|hi|hay|ok|okay|a|hello)\\W+)?(?:${name})\\b\\W*`,
    "i",
  ).exec(text);
  return match
    ? { woken: true, text: text.slice(match[0].length).trim() }
    : { woken: false, text: text.trim() };
}

const stripPug = (text) =>
  text.replace(
    /^\W*(?:(?:hey|hi|ok|okay|hello)\W+google\b\W*|google\s*[,:!]\s*)(?=\w)/i,
    "",
  );

const rules = [
  [
    /^(?:roast me|insult me|make fun of me)$/i,
    (_, c) => ({
      say: pick(roasts, c.random),
      do: [{ type: "trick", name: "bark" }],
    }),
  ],
  [
    /^(?:hi|hey|hello|namaste|good (?:morning|evening|afternoon))\b.*$/i,
    (_, c) => ({
      say: pick(greetings, c.random),
      do: [{ type: "trick", name: "dance" }],
    }),
  ],
  [
    /^(?:please )?(sit|jump|spin|roll over|play dead|sleep|go to sleep|bark|speak|dance|fetch|wake up|good (?:boy|girl|dog))$/i,
    (m) => ({
      say:
        {
          sit: "Sitting. Professionally.",
          sleep: "Five more minutes.",
          bark: "Woof!",
          fetch: "Ball! Ball! Ball!",
        }[tricks[m[1].toLowerCase()]] ?? "Did you see that?",
      do: [{ type: "trick", name: tricks[m[1].toLowerCase()] }],
    }),
  ],
  [
    /^(?:start|begin|take|open)\s+(?:the\s+|my\s+)?(?:meeting\s+)?notes?$/i,
    () => ({
      say: "Ears up. I'm writing it down.",
      do: [{ type: "notes", on: true }],
    }),
  ],
  [
    /^(?:stop|end|finish|close)\s+(?:the\s+|my\s+)?(?:meeting\s+)?notes?$/i,
    () => ({ say: "Notes saved.", do: [{ type: "notes", on: false }] }),
  ],
  [
    /^(?:i\s+)?(?:drank|had|log|add)\s+(?:a|an|one|(\d+))?\s*(?:glass(?:es)?(?:\s+of)?\s*)?water$/i,
    (m) => ({
      say: "Good human. Bowl topped up.",
      do: [{ type: "water", glasses: Math.min(12, Number(m[1] ?? 1)) }],
    }),
  ],
  [
    /^(?:how much|show|what(?:'s| is))\s+(?:is\s+)?(?:my\s+)?screen\s*time.*$/i,
    () => ({
      say: "Let me check how long you've been sitting.",
      do: [{ type: "screen_time" }],
    }),
  ],
  [
    /^(?:turn|switch)\s+(on|off)\s+(?:the\s+)?dark\s*mode$|^(?:turn|switch)\s+(?:the\s+)?dark\s*mode\s+(on|off)$|^(dark|light)\s+mode$/i,
    (m) => {
      const on =
        (
          m[1] ??
          m[2] ??
          (m[3]?.toLowerCase() === "dark" ? "on" : "off")
        ).toLowerCase() === "on";
      return {
        say: on ? "Lights out." : "Lights on.",
        do: [{ type: "dark", on }],
      };
    },
  ],
  [
    /^(?:message|text|whatsapp|tell)\s+([\p{L}'-]+)\s+(?:that\s+|saying\s+|to say\s+)?(.+)$/iu,
    (m) => ({
      say: `Draft for ${title(m[1])}. Shall I open it in WhatsApp?`,
      do: [
        {
          type: "message",
          to: title(m[1]),
          text: m[2][0].toUpperCase() + m[2].slice(1),
        },
      ],
      confirm: true,
    }),
  ],
  [
    /^(?:take me to|directions to|navigate to|show me the way to|how do i get to)\s+(.+)$/i,
    (m) => ({
      say: `Nose down. Sniffing out ${title(m[1])}.`,
      do: [{ type: "directions", place: title(m[1]) }],
    }),
  ],
  [
    /^(?:will it rain|is it (?:going to rain|raining)|(?:what(?:'s| is) the |how(?:'s| is) the |show (?:me )?the |check the )?weather)\b(.*)$/i,
    (m) => {
      const place =
        /\b(?:in|at|for)\s+(?!today|tomorrow)([\p{L} .'-]+?)(?:\s+(?:today|tomorrow))?$/iu.exec(
          m[1],
        )?.[1];
      return {
        say: "Sniffing the air.",
        do: [
          {
            type: "weather",
            place: place ? title(place) : null,
            day: /tomorrow/i.test(m[1]) ? 1 : 0,
          },
        ],
      };
    },
  ],
  [
    /^(?:search|look up|google)\s+(?:for\s+)?(.+?)(?:\s+on\s+(youtube|google))?$/i,
    (m) => search(m[1], m[2]),
  ],
  [
    /^(?:play|find)\s+(.+?)(?:\s+on\s+youtube)?$/i,
    (m) => search(m[1], "youtube"),
  ],
  [/^(?:open|launch|start)\s+(.+)$/i, (m) => open(m[1])],
];

function search(query, site) {
  const video = site?.toLowerCase() === "youtube";
  const url = video
    ? `https://www.youtube.com/results?search_query=${encode(query)}`
    : `https://www.google.com/search?q=${encode(query)}`;
  return {
    say: `Fetching ${query}.`,
    do: [
      {
        type: "open_url",
        url,
        label: `${video ? "YouTube" : "Google"}: ${query}`,
      },
    ],
  };
}

function open(raw) {
  const name = tidy(raw.replace(/^(?:the|my)\s+/i, "").replace(/\s+app$/i, ""));
  const site = sites[name.toLowerCase()];
  if (site)
    return {
      say: `Opening ${title(name)}.`,
      do: [{ type: "open_url", url: site, label: title(name) }],
    };
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(name))
    return {
      say: `Opening ${name}.`,
      do: [{ type: "open_url", url: `https://${name}`, label: name }],
    };
  return {
    say: `Opening ${title(name)}.`,
    do: [{ type: "open_app", name: title(name) }],
  };
}

function timed(text, now) {
  const reminder = /^remind me\b/i.test(text);
  if (!reminder && !/\b(?:timer|alarm)\b/i.test(text)) return null;
  const when = findDuration(text) ?? findClock(text, now);
  if (!when)
    return {
      say: reminder
        ? 'When? Try "remind me in 10 minutes to call mum".'
        : 'For how long? Try "set a timer for 25 minutes".',
      do: [],
    };
  if (!reminder)
    return {
      say: `Timer set for ${sayDuration(when.seconds)}.`,
      do: [{ type: "timer", seconds: when.seconds, label: "Timer" }],
    };
  const task =
    tidy(
      text
        .replace(/^remind me/i, "")
        .replace(
          new RegExp(
            `\\b(?:in|after)?\\s*${when.match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
            "i",
          ),
          " ",
        )
        .replace(/^\s*(?:to|about|that)\s+/i, ""),
    ) || "that thing";
  return {
    say: `I'll bark in ${sayDuration(when.seconds)}: ${task}.`,
    do: [{ type: "timer", seconds: when.seconds, label: task }],
  };
}

function one(text, context) {
  const found = timed(text, context.now);
  if (found) return found;
  for (const [pattern, answer] of rules) {
    const match = pattern.exec(text);
    if (match) return answer(match, context);
  }
  return null;
}

export function think(
  input,
  { skills = [], now = new Date(), random = Math.random } = {},
) {
  const text = tidy(
    stripPug(stripWake(String(input).slice(0, 400)).text),
  );
  if (!text) return { say: "I'm listening.", do: [], understood: true };
  const context = { now, random };
  const skill = skills.find((item) =>
    item.say.some(
      (phrase) => tidy(phrase).toLowerCase() === text.toLowerCase(),
    ),
  );
  if (skill)
    return {
      say: skill.reply || `${skill.name}. On it.`,
      do: skill.steps.flatMap((step) => stepToActions(step, context)),
      understood: true,
      skill: skill.name,
    };
  if (/^learn (?:this|a|that) skill$/i.test(text))
    return {
      say: "Reading it from your clipboard.",
      do: [{ type: "learn" }],
      understood: true,
    };
  const answers = text.split(joiner).map((part) => one(tidy(part), context));
  const whole = answers.every(Boolean) ? answers : [one(text, context)];
  if (!whole[0])
    return {
      say: "I don't know that trick yet. You can teach me in the Kennel.",
      do: [{ type: "trick", name: "tilt" }],
      understood: false,
    };
  return {
    say: whole.map((item) => item.say).join(" "),
    do: whole.flatMap((item) => item.do),
    confirm: whole.some((item) => item.confirm),
    understood: true,
  };
}

export function stepToActions(
  step,
  context = { now: new Date(), random: Math.random },
) {
  const makers = {
    open: () => open(step.value).do,
    search: () => search(step.value, "google").do,
    youtube: () => search(step.value, "youtube").do,
    timer: () => [
      {
        type: "timer",
        seconds: Math.round(Number(step.value) * 60),
        label: "Timer",
      },
    ],
    remind: () => timed(`remind me ${step.value}`, context.now)?.do ?? [],
    trick: () => [{ type: "trick", name: tricks[step.value] ?? "jump" }],
    say: () => [{ type: "say", text: step.value }],
  };
  return makers[step.do]?.() ?? [];
}
