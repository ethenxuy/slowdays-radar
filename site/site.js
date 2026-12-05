/* SlowDays Radar — page rendering and chat UI. */
"use strict";

const $ = (id) => document.getElementById(id);

function renderPage() {
  const A = window.SlowDaysApp;
  $("entries").innerHTML = A.ENTRIES.map((e) =>
    '<article class="card"><h3>' + e.name + '</h3><p>' + e.summary + '</p>' +
    '<p class="score">Teaching score: ' + A.scoreOf(e) + '/100 · passes ' + e.passes.length + ' of ' + A.CHECKLIST.length + ' checks</p>' +
    '<button type="button" data-add="' + e.id + '">Add to shortlist</button></article>').join("");
  $("checklist").innerHTML = A.CHECKLIST.map((c) =>
    '<li><strong>' + c.title + '.</strong> ' + c.detail + '<br><em>Proves:</em> ' + c.proves + ' <em>Cannot prove:</em> ' + c.cannot + '</li>').join("");
  $("glossary").innerHTML = A.GLOSSARY.map((g) =>
    '<dt>' + g.term + '</dt><dd>' + g.meaning + '<br><em>Check it:</em> ' + g.check + '</dd>').join("");
  const sl = A.state.shortlist;
  $("shortlist-empty").style.display = sl.length ? "none" : "";
  $("shortlist").innerHTML = sl.map((id) => {
    const e = A.ENTRIES.find((x) => x.id === id);
    return '<li>' + e.name + ' — teaching score ' + A.scoreOf(e) + '/100 <button type="button" data-remove="' + id + '">Remove</button></li>';
  }).join("");
  document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => { A.page.buildShortlist({ entryIds: [b.dataset.add], mode: "add" }); renderPage(); }));
  document.querySelectorAll("[data-remove]").forEach((b) => b.addEventListener("click", () => { A.page.buildShortlist({ entryIds: [b.dataset.remove], mode: "remove" }); renderPage(); }));
}

function renderTrace(trace) {
  $("trace").innerHTML = trace.map((t) => '<li><code>' + t.kind + '</code> ' + t.text + '</li>').join("");
}

function addChat(who, text) {
  const div = document.createElement("div");
  div.className = "msg " + who;
  div.innerHTML = "<strong>" + (who === "user" ? "You" : "Assistant") + ":</strong> " +
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
  $("chat").appendChild(div);
  div.scrollIntoView({ block: "end" });
}

window.SlowDaysUI = { renderPage, renderTrace };

document.addEventListener("DOMContentLoaded", async () => {
  renderPage();
  window.SlowDaysSiteActions.registerActions({ register: (a) => window.SlowDaysRuntime.actions.set(a.name, a) });
  try {
    await window.SlowDaysRuntime.load("agent-manifest.json", "slowdays_radar");
    addChat("assistant", "Network loaded and validated: slowdays_radar, front agent slowdays_radar_assistant, " +
      window.SlowDaysRuntime.actions.size + " site actions registered. Ask me about the checklist, a glossary term, or the worked examples.");
  } catch (e) {
    addChat("assistant", "The agent network failed to load or validate: " + e.message);
  }

  const profile = window.SlowDaysRuntime.loadProfile();
  if (profile) { $("model").value = profile.model || $("model").value; $("baseurl").value = profile.baseUrl || $("baseurl").value; $("setup-status").textContent = "A saved setup exists for " + (profile.baseUrl || "") + ". The key itself is never shown."; }

  $("save-setup").addEventListener("click", () => {
    const key = $("key").value.trim();
    if (!key) { $("setup-status").textContent = "Paste a key first, or use the no-key local mode."; return; }
    window.SlowDaysRuntime.saveProfile({ apiKey: key, model: $("model").value.trim(), baseUrl: $("baseurl").value.trim() });
    $("key").value = "";
    $("setup-status").textContent = "Saved. The full agent network will now run on your provider.";
  });
  $("delete-setup").addEventListener("click", () => { window.SlowDaysRuntime.deleteProfile(); $("setup-status").textContent = "Setup deleted from this browser."; });

  $("export-btn").addEventListener("click", async () => {
    const r = await window.SlowDaysRuntime.runAction("export_shortlist", {});
    if (r.error) addChat("assistant", "Export refused: " + r.error);
    else if (r.status === "cancelled") addChat("assistant", "Export cancelled — nothing was downloaded.");
    else if (r.result && r.result.ok === false) addChat("assistant", r.result.reason);
    else addChat("assistant", "Shortlist downloaded as a text file.");
  });

  document.querySelectorAll(".sample").forEach((b) => b.addEventListener("click", () => { $("ask-input").value = b.textContent; $("ask-form").requestSubmit(); }));

  $("ask-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const q = $("ask-input").value.trim();
    if (!q) return;
    $("ask-input").value = "";
    addChat("user", q);
    try { addChat("assistant", await window.SlowDaysRuntime.ask(q)); }
    catch (e) { addChat("assistant", "Error: " + e.message); }
  });
});
