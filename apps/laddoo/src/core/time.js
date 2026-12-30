const words = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  "forty five": 45,
  "forty-five": 45,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
  half: 0.5,
};
const numberPattern = `\\d+(?:\\.\\d+)?|${Object.keys(words)
  .sort((a, b) => b.length - a.length)
  .join("|")}`;
const unitPattern = "seconds?|secs?|minutes?|mins?|hours?|hrs?";
const durationPattern = new RegExp(
  `\\b(${numberPattern})(?:\\s+an?)?[\\s-]*(${unitPattern})\\b(?:\\s+(?:and\\s+)?(${numberPattern})\\s*(${unitPattern})\\b)?`,
  "i",
);

const amount = (text) =>
  /^\d/.test(text) ? Number(text) : words[text.toLowerCase()];
const scale = (unit) => (/^s/i.test(unit) ? 1 : /^m/i.test(unit) ? 60 : 3600);

export function findDuration(text) {
  const match = durationPattern.exec(text);
  if (!match) return null;
  const seconds =
    amount(match[1]) * scale(match[2]) +
    (match[3] ? amount(match[3]) * scale(match[4]) : 0);
  return seconds > 0 && seconds <= 86400 * 7
    ? { seconds: Math.round(seconds), match: match[0] }
    : null;
}

export function findClock(text, now = new Date()) {
  const match =
    /\bat\s+(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?(?=\s|$|,|\.)/i.exec(text);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  const half = match[3]?.toLowerCase()[0];
  if (half && (hour < 1 || hour > 12)) return null;
  if (half === "p" && hour < 12) hour += 12;
  if (half === "a" && hour === 12) hour = 0;
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target <= now && !half && hour < 12) {
    const later = new Date(target);
    later.setHours(hour + 12);
    if (later > now)
      return { seconds: Math.round((later - now) / 1000), match: match[0] };
  }
  if (target <= now) target.setDate(target.getDate() + 1);
  return { seconds: Math.round((target - now) / 1000), match: match[0] };
}

export function sayDuration(seconds) {
  const units = [
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];
  const parts = [];
  let rest = Math.round(seconds);
  for (const [name, size] of units) {
    const count = Math.floor(rest / size);
    rest -= count * size;
    if (count) parts.push(`${count} ${name}${count === 1 ? "" : "s"}`);
  }
  return parts.slice(0, 2).join(" ") || "0 seconds";
}
