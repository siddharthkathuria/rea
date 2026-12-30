const unsure = /\?\s*$|^(?:I (?:don't|didn't|can't|couldn't)|macOS didn't)/;

export const barkFor = ({ text = "", sticky, confirm, water }) => {
  if (sticky || water) return "alert";
  if (confirm || unsure.test(text)) return "ask";
  return "reply";
};

export const patterns = {
  reply: [{ at: 0, pitch: 1, volume: 0.75 }],
  ask: [{ at: 0, pitch: 1.18, volume: 0.55 }],
  happy: [
    { at: 0, pitch: 1.06, volume: 0.75 },
    { at: 0.32, pitch: 1.12, volume: 0.75 },
  ],
  alert: [
    { at: 0, pitch: 1, volume: 1 },
    { at: 0.48, pitch: 1.02, volume: 1 },
    { at: 1.1, pitch: 0.98, volume: 1 },
  ],
};
