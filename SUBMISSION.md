# SUBMISSION PACKAGE — Cognizant Open Agentic Web Challenge (Devpost)

Deadline: **11 Jan 2027 08:00 PT = 12 Jan 2027 00:00 Asia/Shanghai.** Do not
leave this to the last day — submit by 9 Jan 2027 to be safe.
Hackathon page: https://cognizant-agenticweb.devpost.com/
Rules: https://cognizant-agenticweb.devpost.com/rules

## Links (fill in after the parked deploy step runs)

- Live site: https://ethenxuy.github.io/slowdays-radar/  ← PARKED, see below
- Public agent manifest: https://ethenxuy.github.io/slowdays-radar/agent-manifest.json
- Public network file: https://ethenxuy.github.io/slowdays-radar/slowdays_radar.network.json
- Source repo (public): https://github.com/ethenxuy/slowdays-radar
- Demo video (YouTube, public): ______ ← PARKED, ethen records it himself (DEMO-SCRIPT.md)

## Project name (Devpost field)

SlowDays Radar — a launch-safety checklist as an open agentic website

## Tagline / short summary field (if asked)

A tiny educational website whose three-agent network runs in your browser on
your own AI key: it teaches a six-point token-launch safety checklist, answers
only from its own page data, and can be called by other agentic websites.

## Description text (paste into Devpost, English, as required)

> **What it does**
>
> SlowDays Radar turns the launch-safety checking I do every day for my
> SlowDaysLab channel into a small open agentic website. The page teaches a
> six-point checklist for new token launches — verified contract source, no
> hidden mint function, clear ownership and admin powers, a working sell
> path, stated liquidity terms, and a published supply split — and for every
> check it says what the check can prove and what it cannot prove. A red-flag
> glossary (honeypot, mint function, proxy, renounced ownership) and three
> worked example entries with teaching scores make the checklist concrete.
> Visitors can build a personal shortlist on the page and export it as a text
> receipt. There are no live prices, no wallet connection and no trading:
> every fact the assistant may use lives in the page’s own data.
>
> **How it is agentic (MVP Profile 0.3)**
>
> - The site publishes `agent-manifest.json` (network name `slowdays_radar`,
>   front agent `slowdays_radar_assistant`, router metadata, a closed peer
>   policy, its action catalog and its linking exports) and the resolved,
>   data-only network `slowdays_radar.network.json`, plus `links.json`.
> - The network has three agents. The front agent delegates checklist
>   questions to `safety_checker` and glossary questions to `glossary_guide`,
>   and grounds every answer in the site’s registered actions, offered to the
>   model as `website_*` tools: `get_radar_state` and `search_entries`
>   (reads), `build_shortlist` (write — the visible shortlist updates at
>   once), and `export_shortlist` (irreversible — the runtime, not the model,
>   asks the visitor to confirm before anything downloads).
> - An original, dependency-free browser runtime (`runtime/runtime.js`)
>   validates the network before any model call (unique names, schemas, a
>   valid front agent, resolvable references, a finite `max_steps` budget),
>   runs the agent loop, validates action arguments against their JSON
>   Schemas, fails closed with visible errors, and shows an on-page execution
>   trace.
> - Inference is pluggable and visitor-funded (spec section 4): a settings
>   panel lets the visitor choose an OpenAI-compatible provider URL, model and
>   key (default: Mozilla Otari, `alibaba/qwen3.8-flash`). The key stays in
>   the visitor’s browser, is sent only to that provider, appears in no URL,
>   prompt, trace or peer request, and can be deleted from the panel. With no
>   key, a clearly labelled local mode still answers from the site’s own data,
>   so judges need no key to try the site.
> - Other agentic websites can call this network: the manifest’s
>   `linking.exports` and the `bridge/` action bridge share the two read
>   actions with every origin, and the public files are served over HTTPS
>   with `Access-Control-Allow-Origin: *`. This site itself calls no peer —
>   its peer policy is closed, and the runtime refuses other origins, the
>   spec’s fail-closed case. Private context is deny-by-default: the network
>   declares no `sly_data` fields, so nothing crosses a site boundary.
>
> **Built with**: plain HTML, CSS and JavaScript and JSON — no framework, no
> build step, no server. Source is public (link above) and includes a
> conformance self-check (`tools/validate.mjs`) written against sections 2,
> 3.1, 3.3, 4 and 6 of the MVP specification; it passes on the local files
> and can be run against the live URL the same way a peer site would read it.
>
> **Newly created** for this hackathon during the submission period.

## Screenshot list (take after deploy, upload to Devpost — at least 1 required)

Save them in `screenshots/` with these names:
1. `01-home.png` — home page top: title, worked example cards with teaching scores.
2. `02-checklist.png` — the six-point checklist section.
3. `03-assistant-answer.png` — “Ask SlowDays Radar” with the checklist answer visible (local mode is fine).
4. `04-shortlist.png` — the shortlist after adding an entry, next to the assistant.
5. `05-network-json.png` — the browser showing `slowdays_radar.network.json` (proves the public conforming JSON).
6. `06-settings.png` — the open ⚙ AI model settings panel (no key visible).

How: open the live site on the phone, screenshot each view (Power + Volume
Down), crop if needed. Desktop browser screenshots are equally acceptable.

## PARKED STEP A — Deploy + create the public repo (needs ethen’s GitHub login)

Why parked: this agent session has no GitHub authentication (`gh auth status`:
not logged in; the vault holds the github.com login but only a browser sign-in
can use it), and SSH to GitHub is blocked by this VM’s egress proxy. The repo
is fully built and committed locally at
`~/workspace/earning-sweep-dec5/cognizant/` — only the push is missing.

Exact commands (run in a session where GitHub is authenticated — e.g. the
main agent’s browser task does `gh auth login` with ethen’s vault login, or
ethen creates the repo on his phone):

```shell
# 1. Create the empty PUBLIC repo (no README) named: slowdays-radar
gh repo create ethenxuy/slowdays-radar --public
#    (phone alternative: github.com → + → New repository → name slowdays-radar → Public → Create)

# 2. Push this folder (already git-initialised and committed locally)
cd ~/workspace/earning-sweep-dec5/cognizant
git remote add origin https://github.com/ethenxuy/slowdays-radar.git
git push -u origin main

# 3. Turn on GitHub Pages: repo → Settings → Pages →
#    Source: Deploy from a branch → Branch: main, folder: / (root) is WRONG for this layout;
#    use branch: main, folder: /site  ← GitHub Pages only offers /(root) or /docs.
```

⚠ Pages folder problem, solved in advance: GitHub Pages can only publish
`/(root)` or `/docs`. **Use the prepared layout instead:** the deploy script
below copies `site/` into `docs/` on a `gh-pages`-style second commit — or
simpler, run this once before pushing and push both:

```shell
cd ~/workspace/earning-sweep-dec5/cognizant
rm -rf docs && cp -r site docs && touch docs/.nojekyll
git add docs && git commit -m "Publish site/ as docs/ for GitHub Pages" && git push
# Then: Settings → Pages → Branch: main → Folder: /docs → Save
```

(`site/.nojekyll` is already in place so `.well-known/` and `_headers` are
served as-is; `_headers` itself only matters for a Cloudflare Pages mirror.)

Then verify — these must all return 200 and the validator must pass:

```shell
curl -sI https://ethenxuy.github.io/slowdays-radar/agent-manifest.json | grep -i access-control   # expect: Access-Control-Allow-Origin: *
node tools/validate.mjs --url https://ethenxuy.github.io/slowdays-radar/
```

Fallback if Pages fails: Cloudflare Pages (only if already-authorized access
exists) — create a Pages project from the same repo, build command: none,
output directory: `site`. `_headers` in `site/` already carries the CORS rules.

Optional community listing (not required, +impact): open a PR to
cognizant-ai-labs/agentic-web adding one row for SlowDays Radar to
`docs/agentic_websites.md`, with Agent URL
`https://ethenxuy.github.io/slowdays-radar/slowdays_radar.network.json`.

## PARKED STEP B — Record + upload the demo video

Ethen himself, his own voice, under 2 minutes, public on YouTube.
Full script and phone steps: **DEMO-SCRIPT.md**. No AI narration, no AI video.

## PARKED STEP C — Submit on Devpost (needs ethen’s browser login)

1. Go to https://cognizant-agenticweb.devpost.com/ → “Join Hackathon” →
   sign in / create a free Devpost account (email ethenxuy@gmail.com; no
   payment, no phone/ID step in the normal flow — if any extra verification
   appears, stop and ask ethen).
2. “Enter a Submission” / “Start a project” → project name, tagline and the
   description text above (paste as-is).
3. Project URL field: `https://ethenxuy.github.io/slowdays-radar/`
4. Add the repo link: `https://github.com/ethenxuy/slowdays-radar`
5. Upload screenshots `01`–`06` from `screenshots/`.
6. Video field: paste the public YouTube link from Parked Step B.
7. Answer any “built with” / category fields with: HTML, CSS, JavaScript, JSON.
8. Review everything, then **Submit** — and confirm the project page shows
   “Submitted” before the deadline (11 Jan 2027 08:00 PT / 12 Jan 00:00 Shanghai).
9. Optional: register on Otari only if ethen wants the registrant credits —
   not needed for the submission, and do not create accounts he did not ask for.
