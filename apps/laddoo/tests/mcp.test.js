import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("an AI can teach and forget skills through the packaged runtime", async () => {
  const electron = createRequire(import.meta.url)("electron");
  const env = {
    ELECTRON_RUN_AS_NODE: "1",
    LADDOO_DATA: mkdtempSync(join(tmpdir(), "laddoo-mcp-")),
  };
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: electron,
      args: [join(import.meta.dirname, "../src/app/mcp.js")],
      env,
    }),
  );
  const call = async (name, args = {}) =>
    client.callTool({ name, arguments: args });
  try {
    assert.deepEqual(
      (await client.listTools()).tools.map((tool) => tool.name).sort(),
      ["forget_skill", "list_skills", "teach_skill"],
    );
    assert.match(
      (
        await call("teach_skill", {
          name: "Lunch",
          say: ["lunch time"],
          steps: [{ do: "timer", value: "30" }],
        })
      ).content[0].text,
      /lunch time/,
    );
    assert.equal(
      JSON.parse((await call("list_skills")).content[0].text).length,
      3,
    );
    assert.equal(
      (
        await call("teach_skill", {
          name: "Bad",
          say: ["x"],
          steps: [{ do: "shell", value: "rm" }],
        })
      ).isError,
      true,
    );
    assert.equal(
      (
        await call("teach_skill", {
          name: "Bad",
          say: ["x"],
          steps: [{ do: "timer", value: "soon" }],
        })
      ).isError,
      true,
    );
    await call("forget_skill", { name: "Lunch" });
    assert.equal(
      JSON.parse((await call("list_skills")).content[0].text).length,
      2,
    );
  } finally {
    await client.close();
  }
});
