export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const freshDay = (key = dayKey()) => ({
  key,
  glasses: 0,
  activeSeconds: 0,
  streakSeconds: 0,
});

export const today = (day, now = new Date()) =>
  day?.key === dayKey(now) ? day : freshDay(dayKey(now));

export function tickScreen(day, { idleSeconds, elapsed, breakAfter }) {
  if (idleSeconds >= 300)
    return { day: { ...day, streakSeconds: 0 }, nudge: false };
  if (idleSeconds >= 60) return { day, nudge: false };
  const streakSeconds = day.streakSeconds + elapsed;
  const nudge =
    breakAfter > 0 &&
    Math.floor(streakSeconds / breakAfter) >
      Math.floor(day.streakSeconds / breakAfter);
  return {
    day: { ...day, activeSeconds: day.activeSeconds + elapsed, streakSeconds },
    nudge,
  };
}
