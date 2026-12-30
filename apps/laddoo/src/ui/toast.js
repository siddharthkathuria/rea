let box;
let timer;

export function toast(text, undo) {
  if (!box) {
    box = Object.assign(document.createElement("div"), {
      className: "toast",
      role: "status",
    });
    box.append(
      document.createElement("span"),
      Object.assign(document.createElement("button"), {
        type: "button",
        textContent: "Undo",
        className: "wn-press",
      }),
    );
    document.body.append(box);
    box.offsetWidth;
  }
  const [label, button] = box.children;
  label.textContent = text;
  button.hidden = !undo;
  button.onclick = () => {
    box.classList.remove("is-on");
    undo?.();
  };
  box.classList.add("is-on");
  clearTimeout(timer);
  timer = setTimeout(() => box.classList.remove("is-on"), undo ? 6000 : 3200);
}
