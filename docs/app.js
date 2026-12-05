/* SlowDays Radar — page data and page operations.
   Every fact the assistant may state lives here. The page buttons and the
   agent site actions (site-actions.js) call the same App.page methods, so
   there is one set of rules. All state is in this tab's memory only. */
"use strict";

const CHECKLIST = [
  { id: "verified-source", title: "Contract source is verified",
    detail: "The published source code matches the deployed contract (for example an exact match on Sourcify). You can read what the contract really does. No verification means you are trusting claims, not code.",
    proves: "The code you read is the code that runs.", cannot: "It cannot prove the code is safe, fair or bug-free." },
  { id: "no-owner-mint", title: "No hidden mint function",
    detail: "Search the verified source for mint functions and check who can call them. An owner-only mint can create new supply at any time and dilute every holder.",
    proves: "Whether new supply can be created, and by whom.", cannot: "It cannot prove the owner will never use a mint that does exist." },
  { id: "ownership", title: "Ownership and admin powers are clear",
    detail: "Check who owns the contract and what the owner can change: fees, blacklists, trading switches, proxy upgrades. Renounced ownership or a timelock limits surprise changes.",
    proves: "Who can change the rules after launch.", cannot: "It cannot prove a multisig or timelock will be used honestly." },
  { id: "sell-path", title: "The sell path works",
    detail: "A token you cannot sell is worth nothing to you. Look for honeypot signs: transfer taxes that reach 100 percent, sell-only blacklists, or pause switches that only stop selling.",
    proves: "Whether the code allows ordinary holders to sell.", cannot: "It cannot prove there will be buyers or liquidity later." },
  { id: "liquidity", title: "Liquidity terms are stated",
    detail: "Check how much liquidity was added, where, and whether it is locked or burned, and for how long. Unlocked liquidity can be removed in one transaction.",
    proves: "What was promised and locked at the time you checked.", cannot: "It cannot prove liquidity will still be there tomorrow." },
  { id: "supply-split", title: "Supply split is published",
    detail: "The total supply and its split (sale, liquidity, team, rewards) should be published before the sale, and the contract should match it.",
    proves: "Whether the contract matches the published plan.", cannot: "It cannot prove team wallets will hold or sell." }
];

const GLOSSARY = [
  { term: "Honeypot", meaning: "A token whose contract lets you buy but blocks or punishes selling, so money goes in and does not come out.",
    check: "Read the transfer and sell logic in the verified source; look for sell-only restrictions." },
  { term: "Mint function", meaning: "Code that creates new tokens. If one account can call it without a cap, supply can grow at any time.",
    check: "Search the verified source for 'mint' and read who is allowed to call it." },
  { term: "Proxy / upgradeable contract", meaning: "The address you use points at code that an admin can replace later. Today's safe code can become different code.",
    check: "Look for a proxy pattern and an upgrade function, and who controls it." },
  { term: "Renounced ownership", meaning: "The owner gave up the owner role, so owner-only functions can no longer be called by them.",
    check: "Read the owner value on a block explorer and check it is the zero address or a dead address." },
  { term: "Teaching risk score", meaning: "This site's own 0 to 100 score for its worked examples: it counts how many checklist items an example passes. It is a teaching aid, not a rating of any real token.",
    check: "Rebuild it yourself from the checklist on this page." }
];

/* Worked examples only. These are teaching entries written for this page,
   not real tokens, not live data, and not recommendations. */
const ENTRIES = [
  { id: "example-open-ledger", name: "Worked Example A — Open Ledger Token",
    summary: "A teaching example that passes every checklist item: verified source, no mint function, renounced ownership, working sell path, locked liquidity, published supply split.",
    passes: ["verified-source", "no-owner-mint", "ownership", "sell-path", "liquidity", "supply-split"] },
  { id: "example-mint-switch", name: "Worked Example B — Mint Switch Token",
    summary: "A teaching example with a verified source and a working sell path, but an owner-only mint function and an owner who can pause trading.",
    passes: ["verified-source", "sell-path", "supply-split"] },
  { id: "example-closed-book", name: "Worked Example C — Closed Book Token",
    summary: "A teaching example with no verified source and no published supply split. Most checklist items cannot be checked at all, which is itself the lesson.",
    passes: ["sell-path"] }
];

function scoreOf(entry) {
  return Math.round((entry.passes.length / CHECKLIST.length) * 100);
}

const state = { shortlist: [], version: 0 };

const page = {
  getState() {
    return {
      site: "SlowDays Radar",
      purpose: "Launch-safety education: a checklist, a red-flag glossary and worked examples. No live prices, no wallet, no trading.",
      checklist: CHECKLIST,
      glossary: GLOSSARY,
      scoring: "Teaching risk score = checklist items passed / 6 * 100, rounded. Higher means more checks passed. It describes only this page's worked examples.",
      entries: ENTRIES.map((e) => ({ id: e.id, name: e.name, summary: e.summary, passes: e.passes, teachingScore: scoreOf(e) })),
      shortlist: [...state.shortlist],
      shortlistVersion: state.version,
      cannotDo: ["buy, sell or mint any token", "connect a wallet or sign anything", "check a live contract address", "give financial advice"]
    };
  },
  searchEntries(args) {
    const q = String(args.query || "").toLowerCase();
    const min = typeof args.minTeachingScore === "number" ? args.minTeachingScore : null;
    const hits = ENTRIES
      .map((e) => ({ id: e.id, name: e.name, summary: e.summary, passes: e.passes, teachingScore: scoreOf(e) }))
      .filter((e) => (!q || (e.name + " " + e.summary).toLowerCase().includes(q)) && (min === null || e.teachingScore >= min));
    return { ok: true, count: hits.length, entries: hits };
  },
  buildShortlist(args) {
    const ids = Array.isArray(args.entryIds) ? args.entryIds : [];
    const known = new Set(ENTRIES.map((e) => e.id));
    for (const id of ids) if (!known.has(id)) return { ok: false, reason: "Unknown entry id: " + id };
    if (args.mode === "remove") state.shortlist = state.shortlist.filter((id) => !ids.includes(id));
    else for (const id of ids) if (!state.shortlist.includes(id)) state.shortlist.push(id);
    state.version += 1;
    return { ok: true, shortlist: [...state.shortlist], shortlistVersion: state.version };
  },
  exportShortlist() {
    if (!state.shortlist.length) return { ok: false, reason: "The shortlist is empty. Add an entry first." };
    const lines = state.shortlist.map((id) => {
      const e = ENTRIES.find((x) => x.id === id);
      return "- " + e.name + " — teaching score " + scoreOf(e) + "/100 (worked example, not a real token)";
    });
    return { ok: true, text: "SlowDays Radar shortlist\n" + lines.join("\n") + "\nTeaching scores only. Not financial advice.\n" };
  }
};

window.SlowDaysApp = { page, CHECKLIST, GLOSSARY, ENTRIES, scoreOf, state };
