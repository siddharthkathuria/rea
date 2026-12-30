const { contextBridge, ipcRenderer } = require("electron");

const ask =
  (channel) =>
  (...args) =>
    ipcRenderer.invoke(channel, ...args);
const on = (channel) => (listener) => {
  const handler = (_event, value) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
};

contextBridge.exposeInMainWorld("laddoo", {
  state: ask("state"),
  run: ask("run"),
  confirm: ask("confirm"),
  water: ask("water"),
  setDog: ask("set-dog"),
  setSetting: ask("set-setting"),
  cancelTimer: ask("cancel-timer"),
  restoreTimer: ask("restore-timer"),
  teach: ask("teach"),
  forget: ask("forget"),
  restoreSkill: ask("restore-skill"),
  addLine: ask("add-line"),
  deleteNote: ask("delete-note"),
  restoreNote: ask("restore-note"),
  copy: ask("copy"),
  hover: ask("hover"),
  drag: ask("drag"),
  openKennel: ask("open-kennel"),
  onState: on("state"),
  onSay: on("say"),
  onTrick: on("trick"),
  onWalk: on("walk"),
  onListen: on("listen"),
  onAsk: on("ask"),
});
