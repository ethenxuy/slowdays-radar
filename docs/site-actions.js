/* SlowDays Radar — site actions.
   Registers the page's operations with the browser runtime. Only the names
   listed in agent-manifest.json under actions.agentTools become model tools,
   named website_<name>. Each action wraps a method on window.SlowDaysApp.page,
   the same methods the page's own buttons call.
   Effect rules (spec section 3.1): "read" runs at once; "write" changes page
   state; "irreversible" is confirmed by the runtime, never by the model. */
"use strict";

function registerActions(actions) {
  actions.register({
    name: "get_radar_state",
    description: "Read the full SlowDays Radar state: the launch-safety checklist (what each check proves and cannot prove), the red-flag glossary, the scoring rule, the worked example entries with teaching scores, the current shortlist, and what this site cannot do. Call it before answering about any of these.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => window.SlowDaysApp.page.getState()
  });
  actions.register({
    name: "search_entries",
    description: "Search the worked example entries by words in their name or summary, optionally keeping only entries at or above a minimum teaching score. Returns teaching entries only, never live market data.",
    effect: "read",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["query"],
      properties: {
        query: { type: "string", description: "Words to match; empty string matches all entries." },
        minTeachingScore: { type: "integer", minimum: 0, maximum: 100, description: "Optional minimum teaching score." }
      }
    },
    execute: (args) => window.SlowDaysApp.page.searchEntries(args)
  });
  actions.register({
    name: "build_shortlist",
    description: "Add or remove worked example entries in the visitor's visible shortlist. Call it only when the visitor asks. Entry ids must come from website_get_radar_state or website_search_entries.",
    effect: "write",
    inputSchema: {
      type: "object", additionalProperties: false, required: ["entryIds", "mode"],
      properties: {
        entryIds: { type: "array", items: { type: "string" }, minItems: 1, description: "Entry ids to add or remove." },
        mode: { type: "string", enum: ["add", "remove"], description: "Add to or remove from the shortlist." }
      }
    },
    execute: (args) => window.SlowDaysApp.page.buildShortlist(args)
  });
  actions.register({
    name: "export_shortlist",
    description: "Export the visitor's shortlist as a text receipt that downloads to the visitor's own device. The runtime asks the visitor to confirm first. Call it only when the visitor asks to export or download.",
    effect: "irreversible",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => window.SlowDaysApp.page.exportShortlist()
  });
}

window.SlowDaysSiteActions = { registerActions };
