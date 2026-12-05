# Browser runtime

`runtime.js` is an original, dependency-free implementation of the Open
Agentic Web MVP Profile 0.3 browser runtime for this site. It is not copied
from any other project.

It loads `../agent-manifest.json`, validates the resolved network in
`../slowdays_radar.network.json` before any model call, runs the front agent
and its internal agents in the browser against an OpenAI-compatible router
chosen by the visitor (BYOK), offers the site’s registered actions as
`website_*` tools with schema validation and runtime-owned confirmation for
irreversible actions, enforces the network’s `max_steps` budget, refuses peer
origins under this site’s closed peer policy, and falls back to a clearly
labelled deterministic local mode (site data only, no LLM) when the visitor
has saved no key.

The visitor’s key is stored only in this origin’s `localStorage`, is sent
only to the router the visitor chose, and can be deleted from the
“AI model settings” panel on the page.
