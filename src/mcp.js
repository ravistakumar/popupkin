// A small MCP server over standard input and output: one JSON message per line.
// It speaks the stateless 2026-07-28 revision and the older ones that start with "initialize".
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { parseRecipe, RecipeError } from "./core/recipe.js";
import { GUIDE, EXAMPLE } from "./core/prompt.js";
import { saveCard, snapshot, version } from "./node.js";

const MODERN = ["2026-07-28"], LEGACY = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const KEY = "io.modelcontextprotocol/";
const serverInfo = { name: "popupkin", version };
const instructions = "Makes real paper pop-up cards, and works out every fold, hidden strip and glue tab so that nothing tears, bumps or sticks out. Call popup_guide once to learn the recipe format, write a recipe, then call make_popup. It returns a picture of the cover and of the open card: look at it, and improve the recipe if something looks wrong.";
const DAY = 86400000;

export const TOOLS = [
  {
    name: "popup_guide", title: "How to design a pop-up card",
    description: "Returns the recipe format for make_popup, with an example. Read it before writing the first recipe.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "make_popup", title: "Make a pop-up card",
    description: "Works out the folds and glue tabs of a paper pop-up card, checks that it opens and closes properly, and saves an HTML page to open, watch and print. Returns the file path and a picture of the card, or what has to change. Never replaces an existing file.",
    inputSchema: {
      type: "object",
      properties: {
        recipe: { type: "object", description: "The recipe: { name, line, kind, table, cover, wall, floor, figures: [{ name, height, x, depth, parts }] }. See popup_guide.", properties: { name: { type: "string" }, line: { type: "string" }, kind: { type: "string", enum: ["stage", "flat"] }, table: { type: "string" }, cover: { type: "object" }, wall: { type: "object" }, floor: { type: "object" }, figures: { type: "array", items: { type: "object" } } } },
        folder: { type: "string", description: "Absolute path of the folder to save in. Default: a folder called popupkin in the user's home folder." },
      },
      required: ["recipe"], additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

const say = (text, isError = false) => ({ content: [{ type: "text", text }], isError });
const withPicture = (answer, recipe) => { answer.content.push({ type: "image", data: snapshot(parseRecipe(recipe)).toString("base64"), mimeType: "image/png" }); return answer; };
const list = (l) => l.map((x) => `- ${x}`).join("\n");
function call(name, args) {
  if (name === "popup_guide") return say(`${GUIDE}\n\nEXAMPLE\n${EXAMPLE}`);
  const folder = args?.folder ?? path.join(os.homedir(), "popupkin");
  if (/^[\\/]{2}/.test(folder)) return say('"folder" should be on this computer, not a network address.', true); // on Windows, opening one signs in to that server
  if (typeof folder !== "string" || !path.isAbsolute(folder)) return say('"folder" should be an absolute path.', true);
  try {
    const r = saveCard(args?.recipe, folder);
    if (!r.works) return withPicture(say(`It won't fold properly yet. Change the recipe and call make_popup again:\n${list(r.problems)}\nThis is how it would look:`, true), args.recipe);
    return withPicture(say(`${r.name} is ready: ${r.figures} ${r.figures === 1 ? "figure" : "figures"}, opens to ${r.opens} degrees. Nothing tears, bumps or sticks out.
Page to open and print: ${r.html}
The cover, and the open card:`), args.recipe);
  } catch (e) {
    if (e instanceof RecipeError) return say(`The recipe has mistakes. Fix them and call make_popup again:\n${list(e.problems)}`, true);
    if (e.code) return say(`The page couldn't be saved in ${folder}: ${e.message}`, true);
    throw e;
  }
}

// Returns the reply to one message, or null when none is due.
export function handle(m) {
  const id = m?.id, fail = (code, message, data) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data && { data }) } });
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0") return fail(-32600, "Invalid request");
  if (typeof m.method !== "string" || id === undefined) return null; // a notification, or a reply we never asked for
  const asked = m.params?._meta?.[`${KEY}protocolVersion`], modern = asked !== undefined || m.method === "server/discover";
  if (modern && !MODERN.includes(asked)) {
    return asked === undefined ? fail(-32602, `Missing _meta["${KEY}protocolVersion"]`) : fail(-32022, "Unsupported protocol version", { supported: [...MODERN, ...LEGACY], requested: asked });
  }
  if (modern && typeof m.params._meta[`${KEY}clientCapabilities`] !== "object") return fail(-32602, `Missing _meta["${KEY}clientCapabilities"]`);
  const reply = (result, cache) => ({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete", ...result, ...(cache && { ttlMs: DAY, cacheScope: "public" }), _meta: { [`${KEY}serverInfo`]: serverInfo } } : result });
  switch (m.method) {
    case "server/discover": return reply({ supportedVersions: [...MODERN, ...LEGACY], capabilities: { tools: {} }, instructions }, true);
    case "initialize": return reply({ protocolVersion: LEGACY.includes(m.params?.protocolVersion) ? m.params.protocolVersion : LEGACY[0], capabilities: { tools: {} }, serverInfo, instructions });
    case "ping": return reply({});
    case "tools/list": return reply({ tools: TOOLS }, true);
    case "tools/call":
      if (!TOOLS.some((t) => t.name === m.params?.name)) return fail(-32602, `Unknown tool: ${m.params?.name}`);
      try { return reply(call(m.params.name, m.params.arguments)); } catch (e) { console.error(e); return fail(-32603, "popupkin failed on this recipe. Try a simpler one."); }
    default: return fail(-32601, `Unknown method: ${m.method}`);
  }
}

export function serve() {
  readline.createInterface({ input: process.stdin }).on("line", (line) => {
    if (!line.trim()) return;
    let message;
    try { message = JSON.parse(line); } catch { process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}\n'); return; }
    const reply = handle(message);
    if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
  });
}
