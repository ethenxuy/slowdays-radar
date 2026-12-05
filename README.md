# SlowDays Radar — an Open Agentic Website

A small, working open agentic website for the Cognizant Open Agentic Web
Challenge (MVP Profile 0.3). It teaches a six-point launch-safety checklist
for new token launches — the same checks behind the SlowDaysLab channel’s
contract checks — with a red-flag glossary, three worked example entries,
and a personal shortlist.

**Live site:** https://ethenxuy.github.io/slowdays-radar/
**Agent network:** `slowdays_radar` — front agent `slowdays_radar_assistant`,
with internal agents `safety_checker` and `glossary_guide`.

## How it conforms (spec: cognizant-ai-labs/agentic-web, MVP Profile 0.3)

| Spec piece | This site |
|---|---|
| §3.3 manifest | `site/agent-manifest.json` — network name, `front_man`, `hocon`, LLM router metadata, closed peer policy, actions, linking exports |
| §2 network definition | `site/slowdays_radar.network.json` — resolved, data-only JSON; 3 agents with descriptions, JSON-Schema parameters, instructions, delegation tools; `max_steps` 12 |
| §3.3 link map | `site/links.json` (`version: 1`) |
| §3.1 browser runtime | `site/runtime/runtime.js` — original, dependency-free: validates before any model call, runs the agent loop, offers site actions as `website_*` tools with schema validation, runtime-owned confirmation for the irreversible export, step/depth budgets, fail-closed errors, on-page trace |
| §3.1 site actions | `site/site-actions.js` — `get_radar_state` (read), `search_entries` (read), `build_shortlist` (write), `export_shortlist` (irreversible) |
| §4 pluggable inference | BYOK panel on the page: visitor picks provider URL + model + key (default Otari `https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`). Key stays in the browser, goes only to that provider, and can be deleted. No-key local mode answers from the site’s own data only and is labelled as such |
| Callable by peers | `linking.exports` in the manifest + `site/bridge/` (action bridge sharing the two read actions with `callerOrigins: ["*"]`); public files are served with `Access-Control-Allow-Origin: *` |
| Peer policy | Closed: this site calls no other origin. The runtime refuses peer origins by policy (§3.2 fail-closed case) |

Hosting is plain static files (`site/`), no server, no build step. GitHub
Pages serves the public agent files with `Access-Control-Allow-Origin: *`;
`site/_headers` carries the same rules for a Cloudflare Pages mirror.

## Check it yourself

```shell
node tools/validate.mjs site                      # local files
node tools/validate.mjs --url https://ethenxuy.github.io/slowdays-radar/   # live, as a peer sees it
python3 -m http.server 8091 --directory site      # local preview (note: this server sends no CORS header)
```

## Layout

```
site/            the deployable website (publish this folder, or repo root — see SUBMISSION.md)
tools/validate.mjs   conformance self-check (spec sections 2, 3.1, 3.3, 4, 6)
SPEC-NOTES.md    the exact spec requirements this build follows, with sources
DEMO-SCRIPT.md   word-for-word <2-minute demo narration + recording steps
SUBMISSION.md    the complete Devpost submission package and parked steps
```

All content is educational worked examples — no live prices, no real tokens,
no wallet, no trading, not financial advice.
