/**
 * SquadCentral 2.0 runtime helpers.
 * Loaded after app.js / admin.js. Does not persist on the public site.
 */
(function (global) {
  const TRANSFER_LISTS = ["in", "out", "promoted", "loanReturn", "loanRecall"];

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $all(sel, root) {
    return Array.from((root || document).querySelectorAll(sel));
  }
  function state() {
    return global.FCDataStore?.getState?.() || null;
  }
  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function transferRows(leagueId) {
    const blocks = state()?.transfers || [];
    const rows = [];
    for (const block of blocks) {
      if (leagueId && block.leagueId !== leagueId) continue;
      for (const list of TRANSFER_LISTS) {
        for (const row of block[list] || []) {
          rows.push({ ...row, list, leagueId: block.leagueId });
        }
      }
    }
    return rows;
  }

  function renderHomeV2() {
    if (document.body?.dataset?.page === "admin") return;
    const s = state();
    if (!s) return;
    const leagueId = $("#leagueSelect")?.value || s.leagues?.[0]?.id;
    const teamId = $("#teamSelect")?.value;
    const team = (s.teams || []).find((t) => t.id === teamId) || (s.teams || []).find((t) => t.leagueId === leagueId);
    const rows = transferRows(leagueId).slice(0, 8);
    const track = $("#heroSpotlight");
    if (track) {
      track.innerHTML = rows.length
        ? rows
            .map(
              (row) => `<article class="home-spotlight__card">
                <p class="home-spotlight__meta">${esc(row.list)} · ${esc(row.date || "Date not recorded")}</p>
                <strong>${esc(row.player || "Unknown player")}</strong>
                <p class="muted mb-0">${esc(row.club || "—")} → ${esc(row.otherClub || "—")}${row.fee ? " · " + esc(row.fee) : ""}</p>
              </article>`,
            )
            .join("")
        : `<p class="muted mb-0">No transfer rows recorded for this league.</p>`;
      track.setAttribute("aria-busy", "false");
    }
    const heroTransfers = $("#heroTransfers");
    if (heroTransfers) {
      heroTransfers.innerHTML = rows.length
        ? `<ul class="mb-0">${rows
            .map((row) => `<li>${esc(row.player)} · ${esc(row.club)} → ${esc(row.otherClub)} · ${esc(row.fee || "Fee n/a")}</li>`)
            .join("")}</ul>`
        : "No transfer rows recorded for this league.";
    }
    if (team) {
      const formationHub = $("#featuredFormationHub");
      const dutyHub = $("#featuredDutyHub");
      const city = $("#featuredCity");
      const leagueName = $("#featuredLeagueName");
      if (formationHub) formationHub.textContent = team.formation || "—";
      if (dutyHub) dutyHub.textContent = String((team.nationalDuty || []).length || 0);
      if (city) city.textContent = team.city || "—";
      if (leagueName) {
        const league = (s.leagues || []).find((l) => l.id === team.leagueId);
        leagueName.textContent = league?.name || team.leagueId || "—";
      }
    }
  }

  function stripPlayerProfileMatchUi() {
    $all(".squad-profile-pos-trail, .squad-profile-stats--pos, [data-profile-match], .player-match-pos").forEach((el) => {
      if (el.closest?.(".squad-profile-pos-counts, .squad-profile-positions")) return;
      el.remove();
    });
    $all(".squad-profile-stat-chip").forEach((chip) => {
      if (chip.closest?.(".squad-profile-pos-counts")) return;
      const label = chip.textContent || "";
      if (/goal|assist|apps|appearance|start/i.test(label)) chip.remove();
    });
  }

  function bindRosterNavShortcuts() {
    document.addEventListener("click", (e) => {
      const link = e.target.closest("[data-open-roster]");
      if (!link) return;
      const mode = link.getAttribute("data-open-roster") === "depth" ? "depth" : "list";
      const btn = document.querySelector(`[data-roster-view="${mode}"]`);
      btn?.click();
    });
  }

  function depthReviewBanner() {
    if (document.body?.dataset?.page === "admin") return;
    const wrap = $("#rosterDepthWrap");
    if (!wrap || wrap.classList.contains("is-hidden")) return;
    const teamId = $("#teamSelect")?.value;
    const team = (state()?.teams || []).find((t) => t.id === teamId);
    if (!team?.squadDepth || typeof SquadDepth === "undefined") return;
    const roster = (state()?.players || []).filter((p) => p.teamId === teamId);
    const stale = SquadDepth.findStaleSquadDepthIds(team.squadDepth, roster);
    const slots = team.squadDepth.slots || [];
    const notes = [];
    if (stale.length) notes.push(`${stale.length} unresolved depth reference${stale.length === 1 ? "" : "s"} kept for review.`);
    if (slots.length && slots.length !== 10) notes.push(`Stored chart has ${slots.length} outfield slots; picks were preserved.`);
    if (!notes.length) return;
    if (wrap.querySelector(".v2-depth-review")) return;
    wrap.insertAdjacentHTML("afterbegin", `<p class="v2-depth-review muted">${esc(notes.join(" "))}</p>`);
  }

  function adminMigrationPanel() {
    if (document.body?.dataset?.page !== "admin") return;
    const main = $("#adminMain");
    if (!main || $("#v2MigrationCard")) return;
    const heading = main.querySelector("h2, h3");
    const title = heading?.textContent || "";
    if (!/data|overview|dashboard|settings/i.test(title) && !main.textContent.includes("Import")) return;
    const legacy = global.FCDataStore?.detectLegacyStorage?.() || { present: false };
    main.insertAdjacentHTML(
      "beforeend",
      `<section class="card mt-3" id="v2MigrationCard">
        <h3>v1 → v2 migration preview</h3>
        <p class="admin-muted">This workflow is for owner acceptance. It does not run automatically and does not delete <code>fc_data_v1</code> on startup.</p>
        <p>Legacy key present: <strong>${legacy.present ? "yes" : "no"}</strong>${legacy.present ? ` · rev ${esc(legacy.dataRevision)} · players ${esc(legacy.players)} · matches ${esc(legacy.matches)}` : ""}</p>
        <p>Active key: <code>fc_data_v2</code>. Firebase publishing is disabled.</p>
        <ol>
          <li>Export and validate the latest owner dataset.</li>
          <li>Confirm source revision and keep an external rollback backup.</li>
          <li>Validate the prepared v2 dataset.</li>
          <li>Preview storage requirements.</li>
          <li>Confirm explicitly before any legacy key removal.</li>
        </ol>
        <label class="d-block mb-2"><input type="checkbox" id="v2BackupVerified" /> External rollback backup verified</label>
        <label class="d-block mb-2"><input type="checkbox" id="v2RemoveLegacy" /> I authorise removing <code>fc_data_v1</code> after backup verification</label>
        <button type="button" class="btn btn-primary btn-sm" id="btnV2MigratePreview">Preview migration</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btnV2MigrateApply" disabled>Apply migration</button>
        <pre id="v2MigrateOut" class="mt-2 mb-0"></pre>
      </section>`,
    );
    $("#btnV2MigratePreview")?.addEventListener("click", async () => {
      const res = await fetch("./data.v2-minimal-verified.json", { cache: "no-store" });
      const payload = await res.json();
      const preview = global.FCDataStore.previewLegacyMigration(payload);
      $("#v2MigrateOut").textContent = JSON.stringify(preview, null, 2);
      $("#btnV2MigrateApply").disabled = false;
      global.__V2_MIGRATION_PAYLOAD__ = payload;
    });
    $("#btnV2MigrateApply")?.addEventListener("click", () => {
      const backupVerified = $("#v2BackupVerified")?.checked;
      const removeLegacyKey = $("#v2RemoveLegacy")?.checked;
      if (!backupVerified) return alert("Verify the external rollback backup first.");
      if (!confirm("Apply the prepared v2 dataset to fc_data_v2 in THIS isolated browser only?")) return;
      const result = global.FCDataStore.applyLegacyMigration({
        confirmed: true,
        backupVerified: true,
        removeLegacyKey,
        v2Payload: global.__V2_MIGRATION_PAYLOAD__,
      });
      $("#v2MigrateOut").textContent = JSON.stringify(result, null, 2);
    });
  }

  function wrapTransferMembershipConfirm() {
    if (document.body?.dataset?.page !== "admin") return;
    if (global.__V2_TRANSFER_CONFIRM_BOUND__) return;
    global.__V2_TRANSFER_CONFIRM_BOUND__ = true;
    document.addEventListener(
      "click",
      (e) => {
        const btn = e.target.closest?.(".tr-db-apply");
        if (!btn) return;
        const card = btn.closest(".transfers-card");
        if (!card) return;
        const player = card.querySelector(".tr-db-player option:checked")?.textContent || "selected player";
        const fromClub = card.querySelector(".tr-db-team option:checked")?.textContent || "current club";
        const toClub = card.querySelector(".tr-db-dest-team option:checked")?.textContent || "destination club";
        const ok = confirm(
          `Confirm current transfer?\n\nPlayer: ${player}\nFrom: ${fromClub}\nTo: ${toClub}\n\nSquad membership will change only if you confirm this authorised move.`,
        );
        if (!ok) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
  }

  function boot() {
    renderHomeV2();
    bindRosterNavShortcuts();
    wrapTransferMembershipConfirm();
    const obs = new MutationObserver(() => {
      stripPlayerProfileMatchUi();
      depthReviewBanner();
      adminMigrationPanel();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("change", (e) => {
      if (e.target?.id === "leagueSelect" || e.target?.id === "teamSelect") {
        setTimeout(renderHomeV2, 0);
      }
    });
    document.addEventListener("fc-league-changed", () => {
      setTimeout(renderHomeV2, 0);
    });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-league-pill]")) setTimeout(renderHomeV2, 0);
    });
    document.addEventListener("fc-data-updated", renderHomeV2);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window);
