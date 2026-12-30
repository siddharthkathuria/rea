import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { freshDay } from "../core/day.js";
import { checkSkill, starterSkills } from "../core/skills.js";

const defaults = () => ({
  dog: "laddoo",
  timers: [],
  notes: [],
  day: freshDay(),
  settings: {
    city: "",
    waterEvery: 60,
    breakAfter: 60,
    goal: 8,
    wander: true,
    bark: true,
    listen: "off",
    launchAtLogin: false,
  },
});

function read(path, fallback) {
  let source;
  try {
    source = readFileSync(path, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
  try {
    return JSON.parse(source);
  } catch {
    renameSync(path, `${path}.broken-${Date.now()}`);
    return fallback;
  }
}

function write(path, value) {
  const draft = `${path}.${process.pid}.tmp`;
  writeFileSync(draft, JSON.stringify(value, null, 2), { mode: 0o600 });
  renameSync(draft, path);
}

export function openStore(folder) {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, "state.json");
  const base = defaults();
  const saved = read(path, {});
  const state = {
    ...base,
    ...saved,
    settings: { ...base.settings, ...saved.settings },
  };
  return { state, save: () => write(path, state) };
}

export function openSkills(folder) {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, "skills.json");
  return {
    path,
    list() {
      const saved = read(path, null);
      if (!Array.isArray(saved)) return starterSkills;
      return saved.map((item) => checkSkill(item).skill).filter(Boolean);
    },
    save: (skills) => write(path, skills),
  };
}
