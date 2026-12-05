# SPEC NOTES — Cognizant Open Agentic Web Challenge

Sources read directly (2026-12-05):
- Official rules: https://cognizant-agenticweb.devpost.com/rules (fetched via browser, 460 lines)
- Spec repo: https://github.com/cognizant-ai-labs/agentic-web — README.md,
  docs/worldwide_agentic_web_mvp_spec.md (MVP Profile 0.3, 18 Nov 2026),
  docs/quickstart.md, docs/providers/providers.md, docs/agentic_websites.md,
  and the Marrow Point examples' published files (agent-manifest.json,
  *.network.json, links.json, agent-mcp.json, site-actions.js) — read as text only.
- NOTE on the cloned repo: a system security notice flagged the clone as
  execution-risk content. No code, script, runtime file or test from that clone
  was run, copied, imported or reused. This project’s runtime and validator are
  original code written from the spec text. That is also cleaner for the rules’
  “original work” requirement; the spec itself says an implementation conforms
  when it produces/consumes the same public artifacts and observable behaviours,
  regardless of internal libraries.

## Deadline / prizes (from the official rules, §1 and §8)
- Submission Period: 11 Nov 2026 20:00 PT – 11 Jan 2027 08:00 PT.
  08:00 PT = 16:00 UTC = **12 Jan 2027 00:00 Asia/Shanghai (CST)** — the deadline
  in the task brief is the same instant in Shanghai time.
- Judging: 11 Jan 2027 10:00 PT – 18 Jan 2027 17:00 PT. Winners ~19 Jan 2027.
- “NO PURCHASE OR PAYMENT NECESSARY TO ENTER OR WIN.”
- Prizes: 1st $5,000 + $1,500 Otari credits; 2nd $3,000 + $750; 3rd $2,000 + $500;
  Employee Prize $250 Otari credits only (employee entrants are eligible only for that).
- Eligibility (§3): age of majority where you reside; NOT open to residents of
  Brazil, Quebec, Russia, Crimea, Cuba, Iran, North Korea or other comprehensively
  OFAC-sanctioned countries. **China is not in the exclusion list.**
- All submission materials must be in English (or with an English translation).

## What Devpost requires (§4, Submission Requirements) — exact checklist
1. URL of the public open agentic website, containing:
   a. a publicly accessible conforming `.json` file describing an agent network
      and its capabilities;
   b. a `runtime` file that can run the agent network in the browser;
   c. an interface that allows users or agents to interact with the agent network;
   d. OPTIONAL interface to configure LLMs/keys (we include it anyway — spec §4);
   e. the network should be able to interact with the website, optionally with
      other agentic websites, and/or be called by other agentic websites.
2. Text description explaining features and functionality.
3. Demo video: < 2 minutes (judges not required to watch beyond 2 min), shows the
   project running in a browser, includes **the Entrant explaining the project**,
   uploaded to YouTube, publicly visible, link on the submission form, no
   third-party trademarks / copyrighted music without permission.
4. One or more screenshots of the website.
5. Project must be publicly accessible, run consistently in a current browser,
   and function as depicted. Free of charge, no restriction, for judging until
   the judging period ends.

## MVP Profile 0.3 conformance — exact requirements used for the build

### Spec version
README FAQ: “Which spec version does the challenge use? MVP Profile 0.2 or 0.3.
They are the same apart from fixed links and typos.” We target **0.3**.

### §3.3 Minimum public files (the normative table)
| Resource | Required content | Hosting rule |
|---|---|---|
| `agent-manifest.json` | ≥1 network with `name`, `front_man`, `hocon`; top-site LLM router metadata; peer policy; optional brand, MCP, linking, deployment, action, theme, coded-tool metadata | Public GET from the derived site base; **CORS enabled for callers** |
| Network definition | Resolved document conforming to the Neuro SAN agent-network schema, serialized as JSON for browser loading | HTTP(S) location declared by the manifest; public GET. Cross-origin publishers MUST permit browser access via CORS |
| `links.json` | `{"version":1,"networks":{"<network>":{"<symbolic>":"<peer network URL>"}}}` — publisher-owned default peer bindings | Public GET |
| Optional coded-tool bundle | Self-contained JS module + optional SRI digest in manifest | Public GET; if executed, isolated Web Worker — **we ship none** |

- Convention (not a requirement): resolved network file is named
  `<network>.network.json`; runtimes locate it via the manifest’s `hocon` field.
- Peer URL convention (§3.2): `https://peer.example/agents/transit` = network
  `transit` listed in `https://peer.example/agents/agent-manifest.json`; the final
  path component is the network name, the preceding path is the site base.
  Exact-name match or fail — never substitute another network.
- Optional discovery: `.well-known/nsdeploy/` files are explicitly NOT required;
  a site MAY also publish an A2A card at `/.well-known/agent-card.json`.
  We ship both as extras, clearly marked optional.
- Production MUST use HTTPS (loopback HTTP only for local dev).
- `agent-mcp.json` (seen in every example): `{"protocol":"nsdeploy-agent-mcp/v1",
  "network":..., "front_man":..., "available":false, "reason":"static bundle…"}`.

### §2.1 / §2.2 Network definition (`.network.json`)
- Data-only, fully resolved: no HOCON `include`, no `${…}` substitutions, no local
  file paths or environment variables. JSON is a valid HOCON serialization.
- Top level (as in all published examples): `metadata`, `tools` (the agent list),
  plus optional `llm_config`, `max_steps`, `commondefs`, `cruse`, `link_labels`.
- `metadata.description` — short description (identity/metadata: stable network
  name, short description, front agent name — the name itself lives in the manifest).
- Each agent in `tools[]` MUST have:
  - `name` — unique within the network;
  - `function.description` — what it does, for callers;
  - `function.parameters` — JSON-Schema object for its inputs (examples use
    `{type:"object", properties:{request:{type:"string",…}}, required:["request"]}`);
  - `instructions` — LLM instructions (role, grounding, constraints) when it uses an LLM;
  - `tools` — list of agents/capabilities it may call: local agent names, published
    peer-network URLs, or MCP descriptors `{url, tools:[…]}`. Empty list = none.
- Model settings are hints only; the caller’s active router/model policy wins for peers.
- Private context (`sly_data`) is deny-by-default across site boundaries; a network
  MUST explicitly name any field that may pass. We declare none → nothing passes.
- §6 interoperability demo expects: a **two-agent** network published from an
  ordinary HTTPS host; an internal agent call; at least one grounded capability via
  MCP **or a registered local site action**. We ship three agents and four actions.

### Manifest shape (from spec §3.3 + the published examples, verbatim field names)
```json
{
  "brand": "…",
  "networks": [{ "name": "slowdays_radar", "front_man": "slowdays_radar_assistant",
                 "hocon": "./slowdays_radar.network.json", "description": "…",
                 "tags": ["agentified-website"], "sample_queries": ["…"] }],
  "llm_router": { "base_url": "https://api.otari.ai/api/v1", "mock": false,
                  "byok_router": "https://api.otari.ai/api/v1" },
  "allowed_peers": [],
  "peer_policy": { "mode": "closed", "deny_origins": [], "note": "…" },
  "agent_mcp": { "protocol": "nsdeploy-agent-mcp/v1", "network": "…",
                 "front_man": "…", "available": false, "reason": "…" },
  "theme": { "primary": "#…" },
  "linking": { "protocol": "nsdeploy-link/v1",
               "exports": [{ "network": "…", "front_man": "…",
                             "aliases": ["…"], "url": "slowdays_radar" }],
               "imports": [], "link_updates": { "mode": "browser-local" } },
  "deployment": { "mode": "static", "self_contained_runtime": true,
                  "browser_mock": false, "direct_byok": true,
                  "direct_mcp_requires_cors": true, "public_mcp_facade": false },
  "actions": { "version": 1, "module": "./site-actions.js",
               "bridge": "./bridge/action-bridge.html",
               "agentTools": ["get_radar_state", "search_entries",
                              "build_shortlist", "export_shortlist"] }
}
```

### §3.1 Minimum runtime behaviour (our runtime implements each line)
- Parse and validate BEFORE any model call; reject malformed networks, duplicate
  or missing agent references, invalid front agent.
- Run the agent loop: model calls (OpenAI-compatible `POST <router>/chat/completions`,
  `Authorization: Bearer <key>`), tool calls, agent-to-agent delegation, error
  propagation, bounded history.
- Site actions: registered with name, purpose, JSON Schema, effect (`read` /
  `write` / `irreversible`) and handler; runtime validates arguments against the
  schema; **write/irreversible actions are confirmed by the runtime (browser
  dialog), never by the model**; model-visible names are `website_<name>`.
- Report outcomes accurately; never repeat a write whose outcome is unknown.
- Bound execution: finite `max_steps` (we use 12, from the network file), depth and
  time limits; fail closed with a visible error.

### §3.2 Peer loading protocol
Reference by URL → fetch peer `agent-manifest.json` → exact network-name match →
resolve its `hocon` → fetch + validate → run **locally in the caller’s browser** on
the caller’s router/key (peer never receives the key, peer manifest cannot change
the router) → consent card naming the external origin BEFORE first contact, per hop
→ private context does not cross unless explicitly allowed. Our network lists no
peer tools and `peer_policy.mode` is `"closed"` with `allowed_peers: []`, so the
runtime must refuse every peer origin — the fail-closed case, which is conforming.
Other sites calling US is supported via `linking.exports` + `bridge/`.

### §4 Pluggable inference / BYOK
- Site MAY publish a default router/model; visitor BYOK is optional-if-offered, but
  if offered the user MUST be able to enter router base URL, model and credential.
- Key stays in the browser, is sent ONLY to the chosen router, and MUST NOT appear
  in URLs, manifests, network files, prompts, action arguments, traces or peer requests.
- Examples default to hosted Otari `https://api.otari.ai/api/v1` with model
  `alibaba/qwen3.8-flash`; OpenAI / OpenRouter / Anthropic / LiteLLM / Ollama are
  listed alternatives (providers.md). Static sites call the router directly (CORS).
- A missing key when the router requires one MUST stop the call with a clear setup
  error. Our runtime also offers a clearly-labelled **no-key local mode** that
  answers only from the site’s own action data (deterministic, no LLM) so judges
  can use the site with no key at all — the network/LLM path is unchanged when a
  key is supplied.
- Stored profiles live in origin-scoped localStorage; user MUST be able to delete
  them (“Delete setup” button in our settings panel).

### §5 Security / privacy (checklist applied)
Untrusted peer instructions; consent before third-party contact; sly_data
deny-by-default; fail closed; runtime-owned confirmation for writes; observable
execution (our UI shows a trace of agent/tool calls, contacted origins and errors,
without secrets); no credentials in any published file.

### Hosting / CORS
- Any static HTTPS host works. Public agent files MUST be served with
  `Access-Control-Allow-Origin: *`. GitHub Pages sends that header on Pages files;
  for Cloudflare Pages a `_headers` file is included in `site/` as a fallback.
- Validation status in the spec repo: “A validation script will be in this repo
  before the challenge deadline” — not yet present at read time, so conformance is
  checked with our own `tools/validate.mjs`, written to §2–§4 above, plus the
  live-file curl checks after deployment.

## Build choices for this project
- **Topic: “SlowDays Radar”** — a small BSC launch-safety info site (checklist,
  red-flag glossary, worked example entries, a personal shortlist). Justification:
  it is the subject the entrant actually works in daily (his SlowDaysLab channel
  does contract checks / mint radar), the content is evergreen educational data
  with **no live prices or invented figures**, and every fact the assistant may
  state lives in the page’s own data, which is exactly the spec’s grounding model.
- Network name `slowdays_radar`; front agent `slowdays_radar_assistant`; internal
  agents `safety_checker` and `glossary_guide` (front agent delegates via tool calls).
- Actions (all same-page, in-memory; no server, no payment, no real trading):
  `get_radar_state` (read), `search_entries` (read), `build_shortlist` (write —
  updates the visible shortlist), `export_shortlist` (irreversible — runtime asks
  the visitor to confirm, then downloads a text receipt; nothing leaves the browser
  except that download to the visitor’s own device).
