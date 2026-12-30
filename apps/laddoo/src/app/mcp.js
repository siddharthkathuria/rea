import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { brand } from "../core/brand.js";
import { checkSkill, stepKinds, upsertSkill } from "../core/skills.js";
import { openSkills } from "./store.js";

const folder = process.env.LADDOO_DATA;
if (!folder) {
  process.stderr.write(
    "LADDOO_DATA must point to the app's data folder. Copy the command from the Skills tab.\n",
  );
  process.exit(1);
}

const skills = openSkills(folder);
const reply = (text, isError = false) => ({
  content: [{ type: "text", text }],
  isError,
});
const server = new McpServer(
  { name: "laddoo", version: "0.1.0" },
  {
    instructions: `Teaches skills to ${brand.name}, a desktop dog. A skill is a phrase the person says and up to 10 steps. Ask what they do every day, then save one skill for each routine. Skills cannot send, delete or read anything.`,
  },
);

server.registerTool(
  "list_skills",
  {
    title: "List skills",
    description: "List the skills the dog already knows.",
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => reply(JSON.stringify(skills.list(), null, 2)),
);

server.registerTool(
  "teach_skill",
  {
    title: "Teach a skill",
    description: "Save a skill. A skill with the same name is replaced.",
    inputSchema: {
      name: z.string().describe("Short name, such as Start work"),
      say: z
        .array(z.string())
        .describe('Phrases that start the skill, such as "start my work"'),
      reply: z
        .string()
        .optional()
        .describe("What the dog says when the skill starts"),
      steps: z
        .array(
          z.object({ do: z.enum(Object.keys(stepKinds)), value: z.string() }),
        )
        .describe(
          Object.entries(stepKinds)
            .map(([kind, about]) => `${kind}: ${about}`)
            .join("; "),
        ),
    },
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async (input) => {
    const { skill, error } = checkSkill(input);
    if (error) return reply(error, true);
    skills.save(upsertSkill(skills.list(), skill));
    return reply(`Saved. The person can now say "${skill.say[0]}".`);
  },
);

server.registerTool(
  "forget_skill",
  {
    title: "Forget a skill",
    description: "Remove a skill by name.",
    inputSchema: { name: z.string() },
    annotations: {
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  async ({ name }) => {
    const list = skills.list();
    const left = list.filter(
      (item) => item.name.toLowerCase() !== name.toLowerCase(),
    );
    if (left.length === list.length)
      return reply(`There is no skill called "${name}".`, true);
    skills.save(left);
    return reply(`Forgot "${name}".`);
  },
);

await server.connect(new StdioServerTransport());
