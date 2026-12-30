export const TURNS = 24;
export const SIDE = 20;
const FRONT = 2;
const STEP = (Math.PI * 2) / TURNS;

export function turnFrame(angle, last) {
  const exact = FRONT - angle / STEP;
  const near = Math.round(exact);
  if (last !== undefined) {
    const gap = exact - last - Math.round((exact - last) / TURNS) * TURNS;
    if (Math.abs(gap) < 0.62) return last;
  }
  return ((near % TURNS) + TURNS) % TURNS;
}

export function pose({ sit, sleep, walk, angle, stride, turning }) {
  const flip = Math.sin(angle) < 0;
  if (sleep > 0.5) return { name: "sleep", flip };
  if (sit > 0.5 && !turning) return { name: "sit", flip };
  if (walk > 0.5 && Math.abs(Math.sin(angle)) > 0.75) {
    if (Math.floor(stride / Math.PI) % 2) return { name: "walk", flip };
    return { name: "side", flip };
  }
  return null;
}
