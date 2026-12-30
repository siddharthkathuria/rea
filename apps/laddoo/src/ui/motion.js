const OUT = "cubic-bezier(.22,1,.36,1)",
  calm = matchMedia("(prefers-reduced-motion:reduce)");
export const still = () =>
  calm.matches || document.documentElement.dataset.motion === "off";
const run = (el, frames, o) =>
  el.animate(frames, {
    easing: OUT,
    fill: "backwards",
    ...o,
    ...(still() && { duration: 0, delay: 0 }),
  });

export function tabs(list, onChange) {
  const all = [...list.querySelectorAll("[role=tab]")],
    ind = list.querySelector(".wn-ind");
  let cur = Math.max(
    0,
    all.findIndex((t) => t.ariaSelected === "true"),
  );
  const place = (jump) => {
    const t = all[cur];
    if (jump) ind.style.transition = "none";
    Object.assign(ind.style, {
      width: t.offsetWidth + "px",
      height: t.offsetHeight + "px",
      transform: `translate(${t.offsetLeft}px,${t.offsetTop}px)`,
    });
    if (jump) {
      ind.offsetWidth;
      ind.style.transition = "";
    }
  };
  const pick = (i) => {
    const dir = Math.sign(i - cur);
    if (!dir) return;
    cur = i;
    all.forEach((t, n) => {
      t.ariaSelected = String(n === i);
      t.tabIndex = n === i ? 0 : -1;
    });
    place();
    onChange?.(i, dir);
  };
  all.forEach((t, n) => {
    t.tabIndex = n === cur ? 0 : -1;
    t.onclick = () => pick(n);
  });
  list.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) {
      const n = (cur + d + all.length) % all.length;
      pick(n);
      all[n].focus();
    }
  };
  place(true);
  let first = true;
  new ResizeObserver(() => (first ? (first = false) : place(true))).observe(
    list,
  );
}

export function slide(stage, next, dir) {
  const old = stage.querySelector(":scope>:not(.is-out)"),
    w = stage.clientWidth;
  stage.querySelectorAll(":scope>.is-out").forEach((n) => n.remove());
  const x = old ? new DOMMatrix(getComputedStyle(old).transform).m41 : 0;
  stage.append(next);
  if (!old) return;
  old.classList.add("is-out");
  old.inert = true;
  run(
    old,
    { transform: [`translateX(${x}px)`, `translateX(${-dir * w}px)`] },
    { duration: 420, fill: "both" },
  ).onfinish = () => old.remove();
  run(
    next,
    { transform: [`translateX(${x + dir * w}px)`, "none"] },
    { duration: 420 },
  );
}

export function number(el, text) {
  let box = el.querySelector(".wn-num"),
    sr = el.querySelector(".wn-sr");
  if (!box) {
    el.textContent = "";
    sr = Object.assign(document.createElement("span"), { className: "wn-sr" });
    box = Object.assign(document.createElement("span"), {
      className: "wn-num",
      ariaHidden: "true",
    });
    el.append(sr, box);
  }
  sr.textContent = text;
  const ch = [...text],
    col = [...box.children],
    same = col.length;
  while (box.children.length > ch.length) box.firstChild.remove();
  while (box.children.length < ch.length)
    box.prepend(document.createElement("i"));
  ch.forEach((c, n) => {
    const i = box.children[n],
      digit = /\d/.test(c);
    if (!digit) {
      i.textContent = c;
      return;
    }
    let b = i.querySelector("b");
    if (!b) {
      i.innerHTML =
        "<b>" +
        [..."0123456789"].map((d) => `<span>${d}</span>`).join("") +
        "</b>";
      b = i.firstChild;
      if (same) b.offsetWidth;
    }
    b.style.transitionDelay = n * 40 + "ms";
    b.style.transform = `translateY(${-c * 10}%)`;
  });
}

export function expander(grid, panel, { media, body }) {
  let from,
    anims = [],
    open = false;
  const frames = () => {
    const p = panel.getBoundingClientRect(),
      c = from.getBoundingClientRect(),
      a = from.querySelector("[data-media]").getBoundingClientRect();
    anims.forEach((x) => x.cancel());
    const m = media.getBoundingClientRect(),
      s = Math.max(a.width / m.width, a.height / m.height);
    const dx = a.x + a.width / 2 - m.x - m.width / 2,
      dy = a.y + a.height / 2 - m.y - m.height / 2;
    anims = [
      run(
        panel,
        {
          clipPath: [
            `inset(${c.top - p.top}px ${p.right - c.right}px ${p.bottom - c.bottom}px ${c.left - p.left}px round 14px)`,
            "inset(0 round 14px)",
          ],
        },
        { duration: 480, fill: "both" },
      ),
      run(
        media,
        { transform: [`translate(${dx}px,${dy}px) scale(${s})`, "none"] },
        { duration: 480, fill: "both" },
      ),
      run(body, { opacity: [0, 0, 1] }, { duration: 480, fill: "both" }),
    ];
  };
  const busy = () => anims[0]?.playState === "running";
  const done = () => {
    if (!open) {
      panel.hidden = true;
      anims.forEach((x) => x.cancel());
      anims = [];
    }
  };
  return {
    open(card) {
      if (open) return;
      open = true;
      const back = busy() && card === from;
      from = card;
      panel.hidden = false;
      grid.inert = true;
      if (back) anims.forEach((x) => x.reverse());
      else frames();
      anims[0].onfinish = done;
      panel.querySelector("[data-close]").focus({ preventScroll: true });
    },
    close() {
      if (!open) return;
      open = false;
      grid.inert = false;
      if (!busy()) frames();
      anims.forEach((x) => x.reverse());
      anims[0].onfinish = done;
      from.focus({ preventScroll: true });
    },
  };
}

export function magnetic(btn, { reach = 70, pull = 0.3, max = 18 } = {}) {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  const label = btn.querySelector("span"),
    cap = (v) => Math.max(-max, Math.min(max, v * pull));
  addEventListener(
    "pointermove",
    (e) => {
      const r = btn.getBoundingClientRect(),
        [tx = 0, ty = 0] = (
          getComputedStyle(btn).translate.match(/-?[\d.]+/g) || []
        ).map(Number);
      const x = e.clientX - (r.x + r.width / 2 - tx),
        y = e.clientY - (r.y + r.height / 2 - ty);
      const near =
        !still() &&
        Math.abs(x) < btn.offsetWidth / 2 + reach &&
        Math.abs(y) < btn.offsetHeight / 2 + reach;
      btn.classList.toggle("is-near", near);
      btn.style.translate = near ? `${cap(x)}px ${cap(y)}px` : "";
      if (label)
        label.style.translate = near
          ? `${cap(x) * 0.35}px ${cap(y) * 0.35}px`
          : "";
    },
    { passive: true },
  );
}

export function spotlight(group) {
  group.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || still()) return;
    group.classList.add("is-lit");
    for (const c of group.children) {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--x", e.clientX - r.x + "px");
      c.style.setProperty("--y", e.clientY - r.y + "px");
    }
  };
  group.onpointerleave = () => group.classList.remove("is-lit");
}

const live = new WeakMap(),
  rows = (l) =>
    [...l.children].filter((r) => !r.classList.contains("wn-ghost"));
export function flip(
  list,
  change,
  { skip, lift = false, stagger = 0, duration = 450 } = {},
) {
  const was = new Map(
      rows(list).map((r) => [r, r.getBoundingClientRect().top]),
    ),
    h = list.offsetHeight;
  for (const r of [list, ...was.keys()]) {
    live.get(r)?.cancel();
    if (r !== skip) r.classList.remove("is-up");
  }
  change();
  rows(list).forEach((r, n) => {
    if (r === skip || !was.has(r)) return;
    const dy = was.get(r) - r.getBoundingClientRect().top;
    if (!dy) return;
    const up = lift && dy > 0;
    r.classList.toggle("is-up", up);
    const a = run(
      r,
      { transform: [`translateY(${dy}px)`, "none"] },
      { duration, delay: n * stagger },
    );
    live.set(r, a);
    a.onfinish = () => r.classList.remove("is-up");
  });
  if (list.offsetHeight !== h)
    live.set(
      list,
      run(list, { height: [h + "px", list.offsetHeight + "px"] }, { duration }),
    );
}
export const sort = (list, compare) =>
  flip(list, () => list.append(...rows(list).sort(compare)), {
    lift: true,
    stagger: 25,
  });

export function reorder(list, onDrop) {
  const swap = (row, d) => {
    const n = d < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!n) return false;
    flip(list, () => (d < 0 ? row.after(n) : row.before(n)), {
      skip: row,
      duration: 220,
    });
    return true;
  };
  list.onpointerdown = (e) => {
    const hd = e.target.closest(".wn-handle");
    if (!hd || e.button) return;
    const row = hd.closest(".wn-list>*"),
      y0 = e.pageY,
      top0 = row.offsetTop,
      mid = (n) => n.offsetTop + n.offsetHeight / 2;
    hd.setPointerCapture(e.pointerId);
    row.classList.add("is-up", "is-drag");
    hd.onpointermove = (m) => {
      const top = top0 + m.pageY - y0;
      let p, n;
      while ((p = row.previousElementSibling) && top < mid(p)) swap(row, -1);
      while ((n = row.nextElementSibling) && top + row.offsetHeight > mid(n))
        swap(row, 1);
      row.style.translate = `0 ${top - row.offsetTop}px`;
    };
    hd.onlostpointercapture = () => {
      hd.onpointermove = hd.onlostpointercapture = null;
      row.classList.remove("is-drag");
      row.style.translate = "";
      setTimeout(
        () =>
          row.classList.contains("is-drag") || row.classList.remove("is-up"),
        still() ? 0 : 300,
      );
      onDrop?.(rows(list));
    };
  };
  list.addEventListener("keydown", (e) => {
    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key],
      hd = e.target.closest(".wn-handle");
    if (d && hd) {
      e.preventDefault();
      const row = hd.closest(".wn-list>*");
      const y = row.getBoundingClientRect().top;
      if (swap(row, d)) {
        run(
          row,
          {
            transform: [
              `translateY(${y - row.getBoundingClientRect().top}px)`,
              "none",
            ],
          },
          { duration: 220 },
        );
        onDrop?.(rows(list));
      }
    }
  });
}

export function remove(list, row) {
  const at = rows(list).indexOf(row),
    g = row.cloneNode(true);
  Object.assign(g.style, {
    position: "absolute",
    top: row.offsetTop + "px",
    left: row.offsetLeft + "px",
    width: row.offsetWidth + "px",
    margin: 0,
  });
  g.classList.add("wn-ghost");
  g.inert = true;
  flip(list, () => row.remove());
  list.append(g);
  run(
    g,
    { transform: ["none", "translateX(-60%)"], opacity: [1, 0] },
    { duration: 260, fill: "both" },
  ).onfinish = () => g.remove();
  return () => {
    flip(list, () => list.insertBefore(row, rows(list)[at] ?? null));
    run(
      row,
      { transform: ["translateX(-60%)", "none"], opacity: [0, 1] },
      { duration: 450 },
    );
    run(
      row,
      {
        boxShadow: [
          "inset 0 0 0 2px transparent",
          "inset 0 0 0 2px var(--accent)",
          "inset 0 0 0 2px transparent",
        ],
      },
      { duration: 1100, delay: 350, easing: "ease" },
    );
  };
}
