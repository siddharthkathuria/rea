import assert from "node:assert/strict";
import { test } from "node:test";
import { barkFor, patterns } from "../src/core/bark.js";
import { stripWake, think } from "../src/core/brain.js";
import { tickScreen, freshDay, today } from "../src/core/day.js";
import {
  checkSkill,
  parseSkill,
  starterSkills,
  upsertSkill,
} from "../src/core/skills.js";
import { findClock, findDuration } from "../src/core/time.js";
import { pose, turnFrame } from "../src/core/turn.js";
import { forecast } from "../src/core/weather.js";

const act = (text, options) => think(text, { random: () => 0, ...options }).do;

test("wake word is removed, including common mishearings", () => {
  assert.deepEqual(stripWake("Hey Laddoo, sit"), { woken: true, text: "sit" });
  assert.deepEqual(stripWake("Hey, laddu. Open Figma"), {
    woken: true,
    text: "Open Figma",
  });
  assert.equal(stripWake("open ladder").woken, false);
});

test("opens apps, sites and bare domains", () => {
  assert.deepEqual(act("open Figma"), [{ type: "open_app", name: "Figma" }]);
  assert.equal(act("open youtube")[0].url, "https://www.youtube.com");
  assert.equal(act("open example.com/a")[0].url, "https://example.com/a");
});

test("runs two requests from one sentence without splitting names", () => {
  assert.deepEqual(
    act("Hey Laddoo, open Figma and set a timer for 45 minutes").map(
      (a) => a.type,
    ),
    ["open_app", "timer"],
  );
  assert.deepEqual(act("search for salt and pepper").length, 1);
});

test("timers and reminders", () => {
  assert.equal(act("set a timer for one hour and 5 minutes")[0].seconds, 3900);
  assert.equal(act("set a timer for half an hour")[0].seconds, 1800);
  assert.deepEqual(act("remind me in 10 minutes to call mum"), [
    { type: "timer", seconds: 600, label: "call mum" },
  ]);
  assert.deepEqual(act("remind me to stretch in 5 minutes"), [
    { type: "timer", seconds: 300, label: "stretch" },
  ]);
  assert.deepEqual(
    act("remind me at 5:30 pm to leave", { now: new Date(2026, 0, 1, 17, 0) }),
    [{ type: "timer", seconds: 1800, label: "leave" }],
  );
  assert.deepEqual(act("set a timer"), []);
  assert.equal(findDuration("nothing here"), null);
  assert.equal(findClock("at 4", new Date(2026, 0, 1, 15, 0)).seconds, 3600);
});

test("messages always ask first", () => {
  const plan = think("message aman that cake is ready");
  assert.equal(plan.confirm, true);
  assert.deepEqual(plan.do, [
    { type: "message", to: "Aman", text: "Cake is ready" },
  ]);
});

test("weather, directions, dark mode, water and notes", () => {
  assert.deepEqual(act("will it rain tomorrow in new delhi"), [
    { type: "weather", place: "New Delhi", day: 1 },
  ]);
  assert.deepEqual(act("will it rain in Pune tomorrow?"), [
    { type: "weather", place: "Pune", day: 1 },
  ]);
  assert.deepEqual(act("what's the weather"), [
    { type: "weather", place: null, day: 0 },
  ]);
  assert.equal(act("take me to Lodhi Garden")[0].place, "Lodhi Garden");
  assert.deepEqual(act("turn on dark mode"), [{ type: "dark", on: true }]);
  assert.deepEqual(act("i drank 2 glasses of water"), [
    { type: "water", glasses: 2 },
  ]);
  assert.deepEqual(act("start meeting notes"), [{ type: "notes", on: true }]);
  assert.deepEqual(act("stop notes"), [{ type: "notes", on: false }]);
});

test("unknown requests are admitted", () =>
  assert.equal(think("quantum flux please").understood, false));

test("skills run their steps", () => {
  assert.deepEqual(
    act("start my work", { skills: starterSkills }).map((a) => a.type),
    ["open_app", "open_url", "timer"],
  );
});

test("skills are checked before they are saved", () => {
  assert.match(
    checkSkill({ name: "x", say: "x", steps: [{ do: "delete", value: "all" }] })
      .error,
    /Allowed/,
  );
  assert.match(
    checkSkill({
      name: "x",
      say: "x",
      steps: [{ do: "constructor", value: "a" }],
    }).error,
    /Allowed/,
  );
  assert.match(
    checkSkill({ name: "x", say: "x", steps: [{ do: "timer", value: "-2" }] })
      .error,
    /minutes/,
  );
  assert.equal(
    parseSkill(
      "Here you go:\n```json\n" + JSON.stringify(starterSkills[1]) + "\n```",
    ).skill.name,
    "Tea time",
  );
  assert.match(parseSkill("no").error, /find/);
  assert.equal(
    upsertSkill(starterSkills, { ...starterSkills[0], reply: "New" }).length,
    2,
  );
});

test("screen time counts only active minutes and nudges once per stretch", () => {
  let day = { ...freshDay("2026-01-01"), streakSeconds: 3595 };
  let result = tickScreen(day, {
    idleSeconds: 0,
    elapsed: 5,
    breakAfter: 3600,
  });
  assert.equal(result.nudge, true);
  result = tickScreen(result.day, {
    idleSeconds: 0,
    elapsed: 5,
    breakAfter: 3600,
  });
  assert.equal(result.nudge, false);
  assert.equal(
    tickScreen(result.day, { idleSeconds: 90, elapsed: 5, breakAfter: 3600 })
      .day.activeSeconds,
    result.day.activeSeconds,
  );
  assert.equal(
    tickScreen(result.day, { idleSeconds: 400, elapsed: 5, breakAfter: 3600 })
      .day.streakSeconds,
    0,
  );
  assert.equal(today({ key: "2020-01-01", glasses: 4 }).glasses, 0);
});

test("weather reads the forecast and survives an unknown place", async () => {
  const fake = (replies) => async () => ({
    ok: true,
    json: async () => replies.shift(),
  });
  const daily = {
    temperature_2m_max: [20, 23.4],
    temperature_2m_min: [9, 11.6],
    precipitation_probability_max: [0, 70],
  };
  assert.equal(
    (
      await forecast(
        { place: "Delhi", day: 1 },
        fake([
          { results: [{ name: "Delhi", latitude: 1, longitude: 2 }] },
          { daily },
        ]),
      )
    ).say,
    "Delhi tomorrow: 12 to 23°, 70% chance of rain. Take an umbrella.",
  );
  assert.match(
    (await forecast({ place: "Zzz" }, fake([{}]))).say,
    /couldn't find/,
  );
});

test("a photo dog shows the picture for the way he faces", () => {
  const quarter = Math.PI / 2;
  assert.equal(turnFrame(0), 2);
  assert.equal(turnFrame(quarter), 20);
  assert.equal(turnFrame(-quarter), 8);
  assert.equal(turnFrame(Math.PI), 14);
  assert.equal(turnFrame(0.14, 2), 2);
  assert.equal(turnFrame(0.2, 2), 1);
  assert.equal(turnFrame(0.6, 23), 0);
});

test("a photo dog lies down, sits and strides the way he faces", () => {
  const still = { sit: 0, sleep: 0, walk: 0, angle: 1.4, stride: 0 };
  assert.equal(pose(still), null);
  assert.deepEqual(pose({ ...still, sleep: 1, angle: -1 }), {
    name: "sleep",
    flip: true,
  });
  assert.deepEqual(pose({ ...still, sit: 1 }), { name: "sit", flip: false });
  assert.equal(pose({ ...still, sit: 1, turning: true }), null);
  assert.equal(pose({ ...still, walk: 1, stride: 1 }).name, "side");
  assert.equal(pose({ ...still, walk: 1, stride: 4 }).name, "walk");
  assert.equal(pose({ ...still, walk: 1, angle: 0.2 }), null);
});

test("the pug named Google never gets in the way of Google", () => {
  assert.match(act("google pugs")[0].url, /google\.com\/search\?q=pugs$/);
  assert.equal(act("open google")[0].url, "https://www.google.com");
  assert.match(act("open google maps")[0].url, /google\.com\/maps$/);
  for (const text of ["Hey Google, sit", "Google, sit", "ok google sit"])
    assert.deepEqual(act(text), act("sit"));
});

test("each bark means something", () => {
  assert.equal(barkFor({ text: "Opening Figma." }), "reply");
  assert.equal(barkFor({ text: "Which city?" }), "ask");
  assert.equal(barkFor({ text: "I don't know that trick yet." }), "ask");
  assert.equal(barkFor({ text: "Draft ready.", confirm: "1" }), "ask");
  assert.equal(barkFor({ text: "Time's up.", sticky: true }), "alert");
  assert.equal(barkFor({ text: "Water?", water: true }), "alert");
  assert.equal(patterns.alert.length, 3);
});
