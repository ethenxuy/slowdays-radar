/* SlowDays Radar browser runtime — original implementation of MVP Profile 0.3.
 *
 * What it does (spec sections 3.1, 3.2, 4, 5):
 *  - Fetches agent-manifest.json, selects the network by exact name, resolves
 *    its hocon field and fetches the resolved .network.json.
 *  - Validates BEFORE any model call: JSON shape, metadata, unique agent
 *    names, function.description + JSON-Schema parameters on every agent,
 *    front_man exists, every local tool reference resolves, max_steps finite.
 *    Invalid input fails closed with a visible error.
 *  - Runs the agent loop against an OpenAI-compatible router:
 *    POST <router>/chat/completions with the visitor's key as a Bearer token.
 *    Agent-to-agent delegation is a tool call to the named agent; registered
 *    site actions are offered as website_<name> tools.
 *  - Validates action arguments against each action's JSON Schema (subset:
 *    type, required, enum, min/max, minItems, additionalProperties:false).
 *    "irreversible" actions run only after a browser confirmation owned by
 *    this runtime; a declined confirmation is reported as cancelled and the
 *    action is never retried automatically.
 *  - Peer policy: this site's manifest is closed (allowed_peers is empty), so
 *    any peer-network URL in a network is refused. The peer loader below still
 *    implements the section 3.2 steps (exact-name manifest match, consent card
 *    naming the origin) for networks whose policy allows the origin.
 *  - BYOK: the key lives only in this origin's localStorage profile, is sent
 *    only to the chosen router, and never appears in URLs, prompts, action
 *    arguments, traces or peer requests. "Delete setup" removes the profile.
 *  - No-key local mode: if no key is saved, the runtime answers deterministically
 *    from the site actions alone (search + glossary/checklist lookup). This is
 *    labelled in the UI as local mode; it is not an LLM and invents nothing.
 *  - Execution is bounded: max_steps from the network (hard cap 25), one
 *    delegation depth of 4, and every step is written to the on-page trace.
 */
"use strict";

const HARD_MAX_STEPS = 25;
const MAX_DEPTH = 4;
const PROFILE_KEY = "slowdays-radar.byok.v1";

const Runtime = {
  trace: [],
  actions: new Map(),
  manifest: null,
  network: null,
  networkName: null,

  log(kind, text) {
    this.trace.push({ kind, text, at: new Date().toISOString() });
    if (typeof window !== "undefined" && window.SlowDaysUI) window.SlowDaysUI.renderTrace(this.trace);
  },

  /* ---------- validation (fail closed, before any model call) ---------- */
  validateNetwork(network, frontMan) {
    const errors = [];
    if (!network || typeof network !== "object") errors.push("network is not an object");
    if (!network.metadata || typeof network.metadata.description !== "string" || !network.metadata.description)
      errors.push("metadata.description is missing");
    if (!Array.isArray(network.tools) || network.tools.length < 2)
      errors.push("tools must list at least two agents (spec section 6: two-agent network)");
    const names = new Set();
    for (const agent of network.tools || []) {
      if (!agent.name) errors.push("an agent has no name");
      if (names.has(agent.name)) errors.push("duplicate agent name: " + agent.name);
      names.add(agent.name);
      if (!agent.function || typeof agent.function.description !== "string" || !agent.function.description)
        errors.push("agent " + agent.name + ": function.description is missing");
      const p = agent.function && agent.function.parameters;
      if (!p || p.type !== "object" || typeof p.properties !== "object")
        errors.push("agent " + agent.name + ": function.parameters must be a JSON Schema object");
      if (typeof agent.instructions !== "string" || !agent.instructions)
        errors.push("agent " + agent.name + ": instructions are missing");
      if (!Array.isArray(agent.tools)) errors.push("agent " + agent.name + ": tools must be an array");
    }
    if (!names.has(frontMan)) errors.push("front_man '" + frontMan + "' is not an agent in the network");
    for (const agent of network.tools || []) {
      for (const tool of agent.tools || []) {
        if (typeof tool === "string" && !/^https?:\/\//.test(tool) && !names.has(tool))
          errors.push("agent " + agent.name + ": unknown local tool/agent '" + tool + "'");
      }
    }
    const steps = network.max_steps;
    if (!Number.isInteger(steps) || steps < 1 || steps > HARD_MAX_STEPS)
      errors.push("max_steps must be an integer between 1 and " + HARD_MAX_STEPS);
    return errors;
  },

  validateArgs(schema, args, path) {
    const at = path || "args";
    if (!schema || typeof schema !== "object") return null;
    if (schema.type === "object") {
      if (!args || typeof args !== "object" || Array.isArray(args)) return at + " must be an object";
      for (const req of schema.required || []) if (!(req in args)) return at + "." + req + " is required";
      if (schema.additionalProperties === false)
        for (const k of Object.keys(args)) if (!(schema.properties || {})[k]) return at + "." + k + " is not allowed";
      for (const [k, sub] of Object.entries(schema.properties || {})) {
        if (k in args) { const e = this.validateArgs(sub, args[k], at + "." + k); if (e) return e; }
      }
    }
    if (schema.type === "string" && typeof args !== "string") return at + " must be a string";
    if (schema.type === "integer" && !Number.isInteger(args)) return at + " must be an integer";
    if (schema.type === "array") {
      if (!Array.isArray(args)) return at + " must be an array";
      if (schema.minItems && args.length < schema.minItems) return at + " is too short";
      if (schema.items) for (let i = 0; i < args.length; i++) { const e = this.validateArgs(schema.items, args[i], at + "[" + i + "]"); if (e) return e; }
    }
    if (schema.enum && !schema.enum.includes(args)) return at + " must be one of: " + schema.enum.join(", ");
    if (typeof schema.minimum === "number" && typeof args === "number" && args < schema.minimum) return at + " is below its minimum";
    if (typeof schema.maximum === "number" && typeof args === "number" && args > schema.maximum) return at + " is above its maximum";
    return null;
  },

  /* ---------- loading (spec section 3.2 steps, same-site case) ---------- */
  async load(manifestUrl, networkName) {
    const res = await fetch(manifestUrl);
    if (!res.ok) throw new Error("agent-manifest.json: HTTP " + res.status);
    this.manifest = await res.json();
    const entry = (this.manifest.networks || []).find((n) => n.name === networkName);
    if (!entry) throw new Error("No network named '" + networkName + "' in agent-manifest.json (exact match required)");
    this.networkName = entry.name;
    const netUrl = new URL(entry.hocon, new URL(manifestUrl, location.href));
    const netRes = await fetch(netUrl);
    if (!netRes.ok) throw new Error(entry.hocon + ": HTTP " + netRes.status);
    this.network = await netRes.json();
    const errors = this.validateNetwork(this.network, entry.front_man);
    if (errors.length) throw new Error("Invalid network: " + errors.join("; "));
    this.frontMan = entry.front_man;
    this.log("load", "Loaded network '" + entry.name + "', front agent '" + entry.front_man + "', " + this.network.tools.length + " agents, max_steps " + this.network.max_steps + ". Validation passed.");
    return entry;
  },

  /* Peer loader: implements section 3.2, gated by this site's closed policy. */
  async loadPeer(peerUrl, consentFn) {
    const u = new URL(peerUrl);
    const allowed = (this.manifest.allowed_peers || []).includes(u.origin) && this.manifest.peer_policy && this.manifest.peer_policy.mode !== "closed";
    if (!allowed) throw new Error("Peer origin refused by policy: " + u.origin + " (peer_policy is closed; fail closed)");
    const name = u.pathname.split("/").filter(Boolean).pop();
    const base = new URL(".", peerUrl).href;
    if (consentFn) { const ok = await consentFn(u.origin, name); if (!ok) throw new Error("The user declined contact with " + u.origin); }
    const mRes = await fetch(new URL("agent-manifest.json", base));
    if (!mRes.ok) throw new Error("peer agent-manifest.json: HTTP " + mRes.status);
    const m = await mRes.json();
    const entry = (m.networks || []).find((n) => n.name === name);
    if (!entry) throw new Error("Peer has no network named '" + name + "'");
    const nRes = await fetch(new URL(entry.hocon, base));
    const net = await nRes.json();
    const errors = this.validateNetwork(net, entry.front_man);
    if (errors.length) throw new Error("Invalid peer network: " + errors.join("; "));
    return { entry, network: net };
  },

  /* ---------- BYOK profile ---------- */
  loadProfile() { try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || null; } catch { return null; } },
  saveProfile(p) { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); },
  deleteProfile() { localStorage.removeItem(PROFILE_KEY); },

  expand(instructions, agent) {
    const reps = (this.network.commondefs && this.network.commondefs.replacement_strings) || {};
    let out = instructions || "";
    for (const [k, v] of Object.entries(reps)) out = out.split("{" + k + "}").join(v);
    return out;
  },

  modelTools(agent) {
    const tools = [];
    for (const t of agent.tools || []) {
      if (typeof t === "string" && !/^https?:\/\//.test(t)) {
        const target = this.network.tools.find((a) => a.name === t);
        if (target) tools.push({ type: "function", function: { name: target.name, description: target.function.description, parameters: target.function.parameters } });
      }
    }
    for (const [name, a] of this.actions) {
      if ((this.manifest.actions.agentTools || []).includes(name))
        tools.push({ type: "function", function: { name: "website_" + name, description: a.description, parameters: a.inputSchema } });
    }
    return tools;
  },

  async runAction(name, args) {
    const action = this.actions.get(name);
    if (!action) return { error: "unknown action " + name };
    const err = this.validateArgs(action.inputSchema, args || {});
    if (err) { this.log("error", "Action " + name + " refused: " + err); return { error: err }; }
    if (action.effect === "irreversible") {
      const ok = window.confirm("Confirm this action?\n\n" + name + "\n" + JSON.stringify(args || {}) + "\n\nThis is marked irreversible. The runtime, not the model, asks you.");
      if (!ok) { this.log("consent", "Visitor declined irreversible action " + name + "; nothing ran."); return { status: "cancelled" }; }
    }
    this.log("action", "website_" + name + " (" + action.effect + ") " + JSON.stringify(args || {}));
    const result = action.execute(args || {});
    if (name === "export_shortlist" && result && result.ok && result.text) {
      const blob = new Blob([result.text], { type: "text/plain" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "slowdays-radar-shortlist.txt"; a.click();
      URL.revokeObjectURL(a.href);
    }
    if (window.SlowDaysUI) window.SlowDaysUI.renderPage();
    return { status: "succeeded", result };
  },

  /* ---------- LLM agent loop ---------- */
  async runAgent(agentName, request, profile, depth, budget) {
    const agent = this.network.tools.find((a) => a.name === agentName);
    if (!agent) throw new Error("unknown agent " + agentName);
    if (depth > MAX_DEPTH) throw new Error("delegation depth limit reached");
    const messages = [
      { role: "system", content: this.expand(agent.instructions, agent) },
      { role: "user", content: request }
    ];
    const tools = this.modelTools(agent);
    while (budget.steps > 0) {
      budget.steps -= 1;
      const res = await fetch(profile.baseUrl.replace(/\/$/, "") + "/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + profile.apiKey },
        body: JSON.stringify({ model: profile.model, messages, tools: tools.length ? tools : undefined, tool_choice: tools.length ? "auto" : undefined })
      });
      if (!res.ok) throw new Error("LLM HTTP " + res.status + ": " + (await res.text()).slice(0, 300));
      const data = await res.json();
      const msg = data.choices && data.choices[0] && data.choices[0].message;
      if (!msg) throw new Error("LLM returned no message");
      messages.push(msg);
      if (!msg.tool_calls || !msg.tool_calls.length) return msg.content || "";
      for (const call of msg.tool_calls) {
        const fname = call.function.name;
        let args = {};
        try { args = JSON.parse(call.function.arguments || "{}"); } catch { args = {}; }
        let result;
        if (fname.startsWith("website_")) {
          result = await this.runAction(fname.slice("website_".length), args);
        } else if (this.network.tools.some((a) => a.name === fname)) {
          this.log("delegate", agentName + " -> " + fname);
          const text = await this.runAgent(fname, String(args.request || ""), profile, depth + 1, budget);
          result = { status: "succeeded", result: text };
        } else {
          result = { error: "unknown tool " + fname };
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
    }
    throw new Error("Step budget exhausted (max_steps " + this.network.max_steps + "); stopped, fail closed.");
  },

  /* ---------- no-key local mode (deterministic, actions only) ---------- */
  async runLocal(request) {
    const stateTool = this.actions.get("get_radar_state");
    const searchTool = this.actions.get("search_entries");
    if (!stateTool || !searchTool) throw new Error("site actions are not registered");
    const q = request.toLowerCase();
    this.log("local", "No key saved: answering from site data only (local mode, no LLM).");
    const s = stateTool.execute({});
    if (q.includes("checklist") || q.includes("should i check") || q.includes("before i"))
      return "Local mode (no LLM): the launch-safety checklist is:\n" + s.checklist.map((c, i) => (i + 1) + ". **" + c.title + "** — " + c.detail).join("\n");
    const found = searchTool.execute({ query: "" }).entries
      .filter((e) => (e.name + " " + e.summary).toLowerCase().split(/[^a-z0-9]+/).some((w) => w.length > 3 && q.includes(w)));
    if (found.length) return "Local mode (no LLM): matching worked examples:\n" + found.map((e) => "- **" + e.name + "** — teaching score " + e.teachingScore + "/100. " + e.summary).join("\n");
    const g = s.glossary.find((x) => q.includes(x.term.toLowerCase().split(" ")[0]));
    if (g) return "Local mode (no LLM): **" + g.term + "** — " + g.meaning + " How to check: " + g.check;
    return "Local mode (no LLM): I can show the checklist, explain a glossary term (try “honeypot” or “mint function”), or list the worked examples. For full answers, add your own API key in AI model settings — this site never pays for or receives your key beyond your chosen provider.";
  },

  async ask(request) {
    this.trace = [];
    const profile = this.loadProfile();
    try {
      if (!profile || !profile.apiKey) return await this.runLocal(request);
      this.log("llm", "Router " + profile.baseUrl + ", model " + profile.model + " (key stays in this browser, sent only to that router).");
      return await this.runAgent(this.frontMan, request, profile, 0, { steps: this.network.max_steps });
    } catch (e) {
      this.log("error", String(e.message || e));
      throw e;
    }
  }
};

window.SlowDaysRuntime = Runtime;
