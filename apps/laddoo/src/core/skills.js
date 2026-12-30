export const stepKinds = {
  open: "Open an app or website",
  search: "Search Google",
  youtube: "Find on YouTube",
  timer: "Start a timer (minutes)",
  remind: 'Remind me ("in 10 minutes to stretch")',
  trick: "Do a trick (sit, jump, spin, dance)",
  say: "Say something",
};

const text = (value, limit) =>
  typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, " ")
        .trim()
        .slice(0, limit)
    : "";

export function checkSkill(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return { error: "A skill must be a JSON object." };
  const name = text(raw.name, 60);
  const say = (Array.isArray(raw.say) ? raw.say : [raw.say])
    .map((phrase) => text(phrase, 80))
    .filter(Boolean)
    .slice(0, 8);
  if (!name) return { error: "The skill needs a name." };
  if (!say.length)
    return { error: 'The skill needs at least one phrase in "say".' };
  if (!Array.isArray(raw.steps) || !raw.steps.length)
    return { error: "The skill needs at least one step." };
  if (raw.steps.length > 10)
    return { error: "A skill can have at most 10 steps." };
  const steps = [];
  for (const [index, step] of raw.steps.entries()) {
    const kind = text(step?.do, 20);
    const value = text(String(step?.value ?? ""), 200);
    if (!Object.hasOwn(stepKinds, kind))
      return {
        error: `Step ${index + 1} uses "${kind}". Allowed: ${Object.keys(stepKinds).join(", ")}.`,
      };
    if (!value) return { error: `Step ${index + 1} needs a value.` };
    if (kind === "timer" && !(Number(value) > 0 && Number(value) <= 1440))
      return {
        error: `Step ${index + 1}: a timer takes minutes from 1 to 1440.`,
      };
    steps.push({ do: kind, value });
  }
  return { skill: { name, say, reply: text(raw.reply, 140), steps } };
}

export function parseSkill(source) {
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start < 0 || end < start)
    return { error: "I couldn't find a skill in that text." };
  try {
    return checkSkill(JSON.parse(source.slice(start, end + 1)));
  } catch {
    return { error: "That skill isn't valid JSON." };
  }
}

export const upsertSkill = (list, skill) => [
  ...list.filter(
    (item) => item.name.toLowerCase() !== skill.name.toLowerCase(),
  ),
  skill,
];

export const starterSkills = [
  {
    name: "Start work",
    say: ["start my work", "start work"],
    reply: "Work mode. Tail down, head down.",
    steps: [
      { do: "open", value: "Figma" },
      { do: "youtube", value: "lofi beats" },
      { do: "timer", value: "45" },
    ],
  },
  {
    name: "Tea time",
    say: ["tea time", "chai time"],
    reply: "Kettle on. I'll call you.",
    steps: [
      { do: "timer", value: "4" },
      { do: "trick", value: "dance" },
    ],
  },
];

export const teachPrompt = `You are writing a skill for my desktop dog. First ask me what I do every day on my computer. Then reply with one JSON object and nothing else, in this shape:
{"name":"Start work","say":["start my work"],"reply":"Work mode.","steps":[{"do":"open","value":"Figma"},{"do":"timer","value":"45"}]}
"do" must be one of: ${Object.keys(stepKinds).join(", ")}. A timer value is minutes. Use at most 10 steps.`;
