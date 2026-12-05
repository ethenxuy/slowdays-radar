#!/usr/bin/env node
/* SlowDays Radar — conformance self-check for MVP Profile 0.3.
   Original validator, written from docs/worldwide_agentic_web_mvp_spec.md
   sections 2, 3.3, 3.1, 4 and 6. Usage:
     node tools/validate.mjs [siteDir]           -> check local files
     node tools/validate.mjs --url https://.../  -> check a live site the same way a peer would
   Prints WARNING:/ERROR: lines and exits 1 on any error. */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const urlMode = args[0] === "--url";
const base = urlMode ? args[1].replace(/\/?$/, "/") : (args[0] || "site");
let errors = 0, warnings = 0;
const err = (m) => { errors++; console.log("ERROR: " + m); };
const warn = (m) => { warnings++; console.log("WARNING: " + m); };
const ok = (m) => console.log("OK: " + m);

async function get(rel) {
  if (urlMode) {
    const res = await fetch(new URL(rel, base));
    const text = await res.text();
    return { status: res.status, cors: res.headers.get("access-control-allow-origin"), text };
  }
  const p = path.join(base, rel);
  if (!existsSync(p)) return { status: 0, cors: null, text: "" };
  return { status: 200, cors: "(local file)", text: await readFile(p, "utf8") };
}
function parseJson(rel, text) {
  try { return JSON.parse(text); } catch (e) { err(rel + " is not valid JSON: " + e.message); return null; }
}
function noSecrets(rel, text) {
  if (/(sk-[A-Za-z0-9]{16,}|api[_-]?key\s*[:=]\s*["'][^"']{12,}["']|BEGIN [A-Z ]*PRIVATE KEY)/.test(text))
    err(rel + " appears to contain a credential — published files must never contain keys (spec 4/5)");
}

/* --- minimum public files, spec 3.3 --- */
const manifestRes = await get("agent-manifest.json");
if (manifestRes.status !== 200) err("agent-manifest.json not reachable (status " + manifestRes.status + ")");
if (urlMode && manifestRes.cors !== "*") err("agent-manifest.json lacks Access-Control-Allow-Origin: * (got: " + manifestRes.cors + ")");
const manifest = manifestRes.status === 200 ? parseJson("agent-manifest.json", manifestRes.text) : null;
if (manifest) noSecrets("agent-manifest.json", manifestRes.text);

let network = null, entry = null;
if (manifest) {
  if (!Array.isArray(manifest.networks) || !manifest.networks.length) err("manifest.networks must list at least one network");
  entry = (manifest.networks || [])[0];
  for (const f of ["name", "front_man", "hocon"]) if (!entry || !entry[f]) err("manifest network is missing '" + f + "'");
  if (!manifest.llm_router || !manifest.llm_router.base_url) err("manifest.llm_router.base_url is missing (top-site router metadata, spec 3.3)");
  if (!manifest.peer_policy) err("manifest.peer_policy is missing");
  if (!manifest.actions || !Array.isArray(manifest.actions.agentTools) || !manifest.actions.agentTools.length)
    err("manifest.actions.agentTools must list the site actions");
  if (manifest.actions) {
    for (const rel of [manifest.actions.module, manifest.actions.bridge]) {
      if (!rel) continue;
      const r = await get(rel.replace(/^\.\//, ""));
      if (r.status !== 200) err("manifest-declared file not reachable: " + rel);
    }
  }
  if (entry) {
    const netRel = entry.hocon.replace(/^\.\//, "");
    const netRes = await get(netRel);
    if (netRes.status !== 200) err("network definition not reachable at manifest hocon path: " + entry.hocon);
    if (urlMode && netRes.cors !== "*") err("network definition lacks Access-Control-Allow-Origin: *");
    if (netRes.status === 200) {
      network = parseJson(netRel, netRes.text);
      noSecrets(netRel, netRes.text);
      if (/\$\{|^\s*include\s/im.test(netRes.text)) err("network definition is not fully resolved (contains a substitution or include)");
    }
  }
}

/* --- network content, spec 2.1/2.2 --- */
if (network && entry) {
  if (!network.metadata || !network.metadata.description) err("network.metadata.description is missing");
  if (!Array.isArray(network.tools) || network.tools.length < 2) err("network.tools must list at least two agents (spec section 6)");
  const names = new Set();
  for (const a of network.tools || []) {
    if (!a.name) err("an agent has no name");
    if (names.has(a.name)) err("duplicate agent name: " + a.name);
    names.add(a.name);
    if (!a.function || !a.function.description) err("agent " + a.name + ": function.description missing");
    const p = a.function && a.function.parameters;
    if (!p || p.type !== "object" || !p.properties || !Array.isArray(p.required)) err("agent " + a.name + ": function.parameters must be a JSON Schema object with properties and required");
    if (!a.instructions) err("agent " + a.name + ": instructions missing");
    if (!Array.isArray(a.tools)) err("agent " + a.name + ": tools must be an array");
  }
  if (!names.has(entry.front_man)) err("front_man '" + entry.front_man + "' is not an agent in the network");
  for (const a of network.tools || []) for (const t of a.tools || [])
    if (typeof t === "string" && !/^https?:\/\//.test(t) && !names.has(t)) err("agent " + a.name + ": unresolved local tool reference '" + t + "'");
  if (!Number.isInteger(network.max_steps) || network.max_steps < 1) err("network.max_steps must be a positive integer (bounded execution, spec 3.1)");
  if (!network.llm_config || !network.llm_config.model_name) warn("network.llm_config.model_name hint is absent (allowed, but examples carry one)");
  const delegation = (network.tools || []).some((a) => (a.tools || []).some((t) => names.has(t) && t !== a.name));
  if (!delegation) err("no agent delegates to another agent (spec section 6 expects an internal agent call)");
  else ok("network has " + names.size + " agents; front agent '" + entry.front_man + "'; internal delegation present");
}

/* --- links.json, spec 3.3 --- */
const linksRes = await get("links.json");
if (linksRes.status !== 200) err("links.json not reachable");
else {
  const links = parseJson("links.json", linksRes.text);
  if (links && (links.version !== 1 || typeof links.networks !== "object")) err("links.json must be {version:1, networks:{...}}");
  if (links && entry && !(entry.name in (links.networks || {}))) err("links.json has no entry for network '" + entry.name + "'");
}

/* --- runtime + interface --- */
const runtimeRes = await get("runtime/runtime.js");
if (runtimeRes.status !== 200) err("runtime/runtime.js not reachable (Devpost requires a browser runtime file)");
else if (!/chat\/completions/.test(runtimeRes.text)) warn("runtime does not reference an OpenAI-compatible chat/completions call");
const indexRes = await get("index.html");
if (indexRes.status !== 200) err("index.html not reachable");
else {
  if (!indexRes.text.includes("runtime/runtime.js")) err("index.html does not load the runtime file");
  if (!indexRes.text.includes("AI model settings")) err("index.html has no LLM/key configuration interface");
}
const mcpRes = await get("agent-mcp.json");
if (mcpRes.status !== 200) warn("agent-mcp.json absent (present in all spec examples; not in the 3.3 table)");

console.log(errors ? "FAILED: " + errors + " error(s), " + warnings + " warning(s)" : "PASSED: conformance self-check clean (" + warnings + " warning(s))");
process.exit(errors ? 1 : 0);
