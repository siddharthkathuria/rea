const assert = require("node:assert/strict");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const url = pathToFileURL(join(__dirname, "../dist/site/index.html")).href;
const shots = process.env.SHOTS;

async function open(browser, options) {
  const page = await browser.newPage(options);
  page.problems = [];
  page.on("pageerror", (error) => page.problems.push(error.message));
  await page.goto(url);
  page.words = (part) =>
    page.locator("#say p").filter({ hasText: part }).waitFor();
  page.ask = async (text) => {
    await page.locator("#ask").fill(text);
    await page.locator("#ask").press("Enter");
  };
  return page;
}

async function desktop(browser) {
  const page = await open(browser, { viewport: { width: 1280, height: 800 } });
  await page.ask("set a timer for 2 seconds and open example.com");
  await page.locator(".win", { hasText: "example.com" }).waitFor();
  await page.words("Time's up");
  await page.ask("message Aman that cake is ready");
  assert.equal(
    await page.locator(".win", { hasText: "Draft for Aman" }).count(),
    0,
  );
  await page.getByRole("button", { name: "Show the draft" }).click();
  await page.locator(".win", { hasText: "Draft for Aman" }).waitFor();
  await page.ask("turn on dark mode");
  await page.locator(".desk.is-dark").waitFor();
  await page.ask("<img src=x onerror=alert(1)>");
  await page.words("don't know that trick");
  if (shots) {
    await page.locator("#desk").scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.locator("#desk").screenshot({ path: join(shots, "desk.png") });
  }

  await page.getByRole("button", { name: "Remove morning raga" }).click();
  assert.equal(await page.locator("#steps > li:not(.wn-ghost)").count(), 2);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  assert.deepEqual(
    await page.locator("#steps > li:not(.wn-ghost) b").allTextContents(),
    ["Gmail", "morning raga", "25 minutes"],
  );
  await page.getByRole("button", { name: /Move Gmail/ }).press("ArrowDown");
  assert.deepEqual(
    await page.locator("#steps > li:not(.wn-ghost) b").allTextContents(),
    ["morning raga", "Gmail", "25 minutes"],
  );
  await page.locator("#kind").selectOption("timer");
  await page.locator("#value").fill("soon");
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByText(/timer takes minutes/i).waitFor();
  await page.locator("#phrase").fill("deep focus");
  await page.getByRole("button", { name: "Try it on the desktop" }).click();
  await page.words("Morning mode");

  await page.getByRole("button", { name: /Biscuit/ }).click();
  assert.equal(
    await page
      .getByRole("button", { name: /Biscuit/ })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await page.getByRole("button", { name: "Throw the ball" }).click();
  await page.waitForTimeout(700);
  if (shots) await page.screenshot({ path: join(shots, "fetch.png") });
  for (let count = 0; count < 9; count += 1)
    await page.locator("#drink").click();
  assert.equal(await page.locator("#glasses .wn-sr").textContent(), "8");
  await page.getByText("Is he always listening?").click();
  await page.getByText(/microphone is off until/).waitFor();
  assert.deepEqual(page.problems, []);
}

async function phone(browser) {
  const page = await open(browser, {
    viewport: { width: 360, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
  await page.waitForTimeout(500);
  if (shots) await page.screenshot({ path: join(shots, "phone.png") });
  await page.locator("#dock button", { hasText: "Price" }).tap();
  await page.waitForFunction(
    () =>
      Math.abs(document.getElementById("price").getBoundingClientRect().top) <
      120,
    null,
    { timeout: 5000 },
  );
  assert.deepEqual(page.problems, []);
}

async function calm(browser) {
  const page = await open(browser, {
    viewport: { width: 768, height: 900 },
    reducedMotion: "reduce",
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
  assert.equal(await page.locator(".rise").count(), 0);
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement.className),
    "skip",
  );
  assert.deepEqual(page.problems, []);
}

async function without3d(browser) {
  const page = await browser.newPage();
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto(url);
  await page
    .getByAltText("Laddoo, a small tan dog with a red collar")
    .waitFor();
  await page.getByText("Is he always listening?").waitFor();
  assert.deepEqual(problems, []);
}

async function main() {
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    await Promise.all(
      [desktop, phone, calm, without3d].map((check) => check(browser)),
    );
    console.log("Website checks passed");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
