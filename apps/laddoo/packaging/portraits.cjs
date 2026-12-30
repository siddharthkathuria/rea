const { chromium } = require("playwright");
const { writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const assets = join(__dirname, "../src/assets");

async function main() {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage();
  await page.goto(process.argv[2]);
  const shots = await page.evaluate(async () => {
    const { DogStage } = await import("/src/ui/dog3d.js");
    const { dogs } = await import("/src/core/dogs.js");
    const canvas = Object.assign(document.createElement("canvas"), { style: "width:360px;height:360px" });
    document.body.append(canvas);
    const stage = new DogStage(canvas, { view: 1.3, height: 1.05, ground: false });
    stage.shown = false;
    return dogs.filter((dog) => !dog.photo).map(({ id }) => [id, stage.portrait(id, 360)]);
  });
  mkdirSync(assets, { recursive: true });
  for (const [id, url] of shots) writeFileSync(join(assets, `${id}.webp`), Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
}

main();
