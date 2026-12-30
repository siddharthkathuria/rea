const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { _electron } = require("playwright");

const root = join(__dirname, "..");
const shots = process.env.SHOTS;
const voice = process.env.VOICE_WAV;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function until(check, what, limit = 8000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    if (await check()) return;
    await pause(80);
  }
  throw new Error(`Timed out: ${what}`);
}

async function main() {
  const folder = mkdtempSync(join(tmpdir(), "laddoo-"));
  writeFileSync(
    join(folder, "state.json"),
    JSON.stringify({
      timers: [
        {
          id: "old",
          label: "water the plants",
          at: Date.now() - 1000,
          length: 60,
        },
      ],
    }),
  );
  const flags = voice
    ? [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        `--use-file-for-fake-audio-capture=${voice}%noloop`,
        ...(process.env.HTTPS_PROXY
          ? [
              `--proxy-server=${process.env.HTTPS_PROXY}`,
              "--ignore-certificate-errors",
            ]
          : []),
      ]
    : [];
  const app = await _electron.launch({
    executablePath: require(join(root, "node_modules/electron")),
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      ...flags,
      process.env.APP_PATH ?? root,
      "--kennel",
    ],
    env: { ...process.env, LADDOO_DATA: folder },
  });
  try {
    await until(() => app.windows().length === 2, "both windows");
    const find = (name) =>
      app.windows().find((page) => page.url().endsWith(name));
    const pet = find("pet.html");
    const kennel = find("kennel.html");
    const problems = [];
    for (const page of [pet, kennel])
      page.on("pageerror", (error) => problems.push(error.message));
    await app.evaluate(({ shell }) => {
      globalThis.opened = [];
      shell.openExternal = async (url) => {
        globalThis.opened.push(url);
      };
    });
    const opened = () => app.evaluate(() => globalThis.opened);
    const words = () => pet.locator("#words").textContent();
    const run = (text) =>
      pet.evaluate((value) => window.laddoo.run(value), text);
    const state = () => pet.evaluate(() => window.laddoo.state());

    await until(
      async () =>
        (await words()).includes("water the plants") ||
        (await words()).includes("I'm Laddoo"),
      "first words",
    );
    assert.equal(
      (await state()).timers.length,
      0,
      "a missed timer is reported once and cleared",
    );

    await run("open youtube and set a timer for 2 seconds");
    assert.deepEqual(await opened(), ["https://www.youtube.com/"]);
    assert.equal((await state()).timers.length, 1);
    await until(
      async () => (await words()).includes("Time's up"),
      "timer fires",
    );

    await run("message Aman that cake is ready");
    assert.equal(
      (await opened()).length,
      1,
      "nothing opens before the person agrees",
    );
    await pet.getByRole("button", { name: "Drop it" }).click();
    await run("message Aman that cake is ready");
    if (shots) {
      await pause(500);
      await pet.screenshot({
        path: join(shots, "pet-confirm.png"),
        omitBackground: true,
      });
    }
    await pet.getByRole("button", { name: "Open WhatsApp" }).click();
    await until(async () => (await opened()).length === 2, "draft opens");
    assert.equal((await opened())[1], "https://wa.me/?text=Cake%20is%20ready");

    await pet.evaluate(() => {
      window.barks = 0;
      const { start } = AudioBufferSourceNode.prototype;
      AudioBufferSourceNode.prototype.start = function (...when) {
        window.barks += 1;
        return start.apply(this, when);
      };
    });
    const barks = () => pet.evaluate(() => window.barks);
    await pause(2200);
    await run("sit");
    await until(async () => (await barks()) === 1, "one bark for an answer");
    await pause(900);
    await kennel.evaluate(() => window.laddoo.setSetting("bark", false));
    await until(async () => !(await state()).settings.bark, "barks go off");
    await run("jump");
    await pause(700);
    assert.equal(await barks(), 1, "no bark when barks are off");
    await kennel.evaluate(() => window.laddoo.setSetting("bark", true));
    await until(async () => (await state()).settings.bark, "barks come back");
    await run("set a timer for 1 second");
    await until(async () => (await barks()) >= 5, "three barks for a timer");
    await pause(1800);

    await run("I drank a glass of water");
    assert.equal((await state()).day.glasses, 1);
    await run("open Nonexistent Thing");
    await until(
      async () => (await words()).includes("couldn't find an app"),
      "missing app is admitted",
    );

    await kennel
      .getByRole("textbox", { name: "New timer or reminder" })
      .fill("remind me in 20 minutes to stretch");
    await kennel.getByRole("button", { name: "Add" }).click();
    await kennel.getByText("stretch", { exact: true }).waitFor();
    await kennel.getByRole("button", { name: "Cancel stretch" }).click();
    await until(
      async () => (await state()).timers.length === 0,
      "timer cancelled",
    );
    await kennel.getByRole("button", { name: "Undo", exact: true }).click();
    await until(
      async () => (await state()).timers.length === 1,
      "timer restored",
    );
    if (shots) {
      await pause(1200);
      await kennel.screenshot({ path: join(shots, "kennel-today.png") });
    }

    await kennel.getByRole("tab", { name: "Dogs" }).click();
    await kennel.getByRole("button", { name: /Biscuit/ }).click();
    await until(async () => (await state()).dog === "biscuit", "dog changes");
    if (shots) {
      await pause(900);
      await kennel.screenshot({ path: join(shots, "kennel-dogs.png") });
      await pet.screenshot({
        path: join(shots, "pet-biscuit.png"),
        omitBackground: true,
      });
    }

    await kennel.getByRole("button", { name: /Real-life Pug/ }).click();
    await until(async () => (await state()).dog === "pug", "photo dog lives");
    if (shots) {
      await pause(1500);
      await kennel.screenshot({ path: join(shots, "kennel-pug.png") });
      await pet.screenshot({
        path: join(shots, "pet-pug.png"),
        omitBackground: true,
      });
    }

    await kennel.getByRole("tab", { name: "Skills" }).click();
    const box = kennel.getByRole("textbox", { name: "Skill to teach" });
    await box.fill(
      '{"name":"Bad","say":["x"],"steps":[{"do":"delete","value":"all"}]}',
    );
    await kennel.getByRole("button", { name: "Teach him" }).click();
    await kennel.getByText(/Allowed:/).waitFor();
    await box.fill(
      '{"name":"Lunch","say":["lunch time"],"steps":[{"do":"timer","value":"30"}]}',
    );
    await kennel.getByRole("button", { name: "Teach him" }).click();
    await kennel.getByText("“lunch time”").waitFor();
    if (shots) {
      await pause(900);
      await kennel.screenshot({
        path: join(shots, "kennel-skills.png"),
        fullPage: true,
      });
    }
    assert.equal(
      JSON.parse(readFileSync(join(folder, "skills.json"), "utf8")).length,
      3,
    );

    await kennel.getByRole("tab", { name: "Settings" }).click();
    await kennel.getByLabel("Glasses a day").fill("10");
    await kennel.getByLabel("Glasses a day").blur();
    await until(
      async () => (await state()).settings.goal === 10,
      "setting saved",
    );
    await pet.evaluate(() => window.laddoo.setSetting("goal", 9999));
    assert.equal((await state()).settings.goal, 10);
    if (shots) {
      await pause(700);
      await kennel.screenshot({ path: join(shots, "kennel-settings.png") });
    }

    if (voice) {
      await run("start meeting notes");
      await until(
        async () => (await state()).notes[0].lines.length > 0,
        "speech becomes notes",
        120000,
      );
      console.log(
        "Heard:",
        (await state()).notes[0].lines.map((line) => line.text).join(" | "),
      );
      await run("stop notes");
      await kennel.getByRole("tab", { name: "Notes" }).click();
      if (shots) {
        await pause(700);
        await kennel.screenshot({ path: join(shots, "kennel-notes.png") });
      }
    }
    assert.deepEqual(problems, []);
    console.log("Desktop app checks passed");
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
