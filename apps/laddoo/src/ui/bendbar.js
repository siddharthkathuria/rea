const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function spring(k, c, paint, x = 0) {
  let v = 0,
    goal = x,
    raf = 0,
    last = 0;
  const tick = (now) => {
    const h = clamp((now - last) / 1000, 0, 0.032) / 4;
    last = now;
    for (let i = 0; i < 4; i++) {
      v += (k * (goal - x) - c * v) * h;
      x += v * h;
    }
    if (Math.abs(goal - x) < 0.05 && Math.abs(v) < 2) {
      x = goal;
      v = 0;
      raf = 0;
    } else raf = requestAnimationFrame(tick);
    paint(x);
  };
  const s = {
    get x() {
      return x;
    },
    jump(n) {
      cancelAnimationFrame(raf);
      raf = 0;
      v = 0;
      x = goal = n;
      paint(x);
    },
    to(n, speed = v, stiff = k, damp = c) {
      goal = n;
      v = speed;
      k = stiff;
      c = damp;
      if (still.matches) return s.jump(n);
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    },
  };
  return s;
}

let barCount = 0;
export function bendBar(nav, onSelect, { depth = 16, start = 0 } = {}) {
  const tabs = [...nav.querySelectorAll("button")],
    PAD = 28,
    id = `gm-rim-${++barCount}`;
  nav.insertAdjacentHTML(
    "afterbegin",
    `<span class="gm-glass gm-dark"></span><svg aria-hidden="true"><defs>
    <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
    </defs><path stroke="url(#${id})"/></svg><span class="gm-lens"></span>`,
  );
  const glass = nav.querySelector(".gm-glass"),
    rim = nav.querySelector("path"),
    lens = nav.querySelector(".gm-lens");
  let W = 0,
    H = 0,
    mid = [],
    now = start,
    down = false;
  const paint = () => {
    if (!W) return;
    const bell = (x) => amp.x * Math.exp(-(((x - dip.x) / (W * 0.15)) ** 2));
    const r = H / 2,
      pts = [],
      put = (x, y) =>
        pts.push(
          `${x.toFixed(1)} ${(PAD + y + bell(x) * (0.7 + (0.3 * y) / H)).toFixed(2)}`,
        );
    for (let x = r; x < W - r; x += 4) put(x, 0);
    for (let a = -90; a <= 90; a += 9)
      put(
        W - r + r * Math.cos((a * Math.PI) / 180),
        r + r * Math.sin((a * Math.PI) / 180),
      );
    for (let x = W - r; x > r; x -= 4) put(x, H);
    for (let a = 90; a <= 270; a += 9)
      put(
        r + r * Math.cos((a * Math.PI) / 180),
        r + r * Math.sin((a * Math.PI) / 180),
      );
    const d = `M${pts.join("L")}Z`;
    glass.style.clipPath = `path("${d}")`;
    rim.setAttribute("d", d);
    lens.style.transform = `translate(${at.x}px,${bell(at.x) * 0.85}px)`;
    tabs.forEach(
      (t, i) => (t.style.transform = `translateY(${bell(mid[i]) * 0.85}px)`),
    );
  };
  const amp = spring(260, 13, paint),
    dip = spring(500, 40, paint),
    at = spring(420, 34, paint);
  const near = (x) =>
    mid.reduce(
      (b, m, i) => (Math.abs(m - x) < Math.abs(mid[b] - x) ? i : b),
      0,
    );
  const select = (i) => {
    at.to(mid[i]);
    if (i === now) return;
    now = i;
    mark();
    onSelect?.(i);
  };
  const mark = () =>
    tabs.forEach((t, i) =>
      i === now
        ? t.setAttribute("aria-current", "page")
        : t.removeAttribute("aria-current"),
    );
  const local = (e) =>
    clamp(e.clientX - nav.getBoundingClientRect().left, mid[0], mid.at(-1));
  nav.addEventListener("pointerdown", (e) => {
    if (e.button || !e.isPrimary) return;
    down = true;
    nav.setPointerCapture(e.pointerId);
    const x = local(e);
    if (Math.abs(amp.x) < 2) dip.jump(x);
    else dip.to(x);
    at.to(x);
    if (!still.matches) amp.to(depth);
  });
  nav.addEventListener("pointermove", (e) => {
    if (down) {
      const x = local(e);
      dip.to(x);
      at.to(x);
    }
  });
  const up = (e) => {
    if (!down) return;
    down = false;
    amp.to(0);
    const i = e.type === "pointerup" ? near(local(e)) : now;
    dip.to(mid[i]);
    select(i);
  };
  nav.addEventListener("pointerup", up);
  nav.addEventListener("pointercancel", up);
  nav.addEventListener("click", (e) => {
    const i = tabs.indexOf(e.target.closest("button"));
    if (i < 0 || i === now) return;
    dip.jump(mid[i]);
    if (!still.matches) amp.to(0, 260);
    select(i);
  });
  new ResizeObserver(() => {
    W = nav.clientWidth;
    H = nav.clientHeight;
    mid = tabs.map((t) => t.offsetLeft + t.offsetWidth / 2);
    dip.jump(mid[now]);
    at.jump(mid[now]);
  }).observe(nav);
  mark();
  return { select };
}
