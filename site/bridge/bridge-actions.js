/* SlowDays Radar — actions shared with other agentic websites.
   Only read actions are shared, with every caller origin ("*"). A shared read
   returns this site's public teaching data. Write actions are not listed
   here and cannot be called from another origin. */
"use strict";
window.SlowDaysSharedActions = {
  protocol: "nsdeploy-link/v1",
  network: "slowdays_radar",
  callerOrigins: ["*"],
  shared: [
    { name: "get_radar_state", effect: "read",
      description: "Read the checklist, glossary, scoring rule and worked example entries." },
    { name: "search_entries", effect: "read",
      description: "Search the worked example entries by text and minimum teaching score." }
  ]
};
