/* eslint-disable no-alert */
(() => {
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "leagues", label: "Leagues" },
  { id: "stadiums", label: "Stadiums" },
  { id: "league", label: "Matchweek" },
  { id: "matchlog", label: "Match log" },
  { id: "teams", label: "Teams" },
  { id: "squaddepth", label: "Squad depth" },
  { id: "nationalduty", label: "National duty" },
  { id: "players", label: "Players" },
  { id: "matches", label: "Matches" },
  { id: "standings", label: "Standings" },
  { id: "scorers", label: "Top scorers" },
  { id: "transfers", label: "Transfers" },
  { id: "historyaudit", label: "Data audit" },
  { id: "settings", label: "Settings" },
];

let activeTab = "overview";
let leagueFilter = "epl";
let matchLogTeamFilter = "";
let matchLogWeek = 0;
let leagueEditId = "";
let leagueDeleteId = "";
let leagueFormDirty = false;
let leagueFormSnapshot = "";
let playerTeamFilter = "";
let playerFormDraft = null;
/** Player-edit Matchweek XI patcher — in memory until Sync to lineup. */
let playerLineupSession = null;
let playerTransferPickId = "";
let playerSearchQuery = "";
/** Phase 9B: Overview (league-wide) or Squad (club-scoped). */
let playersViewMode = "overview";
/** Phase 9B filters: all|GK|DF|MF|FW */
let playersPosFilter = "all";
/** Phase 9B: show only players missing Instagram (and not marked none). */
let playersIgGapOnly = false;
/** Phase 9B Overview club filter (empty = all clubs in league). */
let playersOverviewClubFilter = "";
/** @type {{ tmPlayers: object[], diff: object, clubId: number, ignoredAdd?: Set<string>, ignoredRemove?: Set<string>, ignoredUpdate?: Set<string> } | null} */
let tmSyncState = null;
let squadDepthTeamFilter = "";
let nationalDutyTeamFilter = "";
/** National duty page: "club" editor or "country" board. */
let nationalDutyView = "club";
/** Country board scope: "all" or a league id. */
let nationalDutyBoardLeague = "all";
/** @type {{ teamId: string, clubId: number, senior: object[], youth: object[], previous: object[] } | null} */
let tmNationalDutyState = null;
let transferTeamFilter = "";
/** Unsaved per-club transfer rows (key: leagueId|teamId) — never written to store until Save. */
const transferEditsByTeam = new Map();
const currentSeasonStartYear = () => {
  const now = new Date();
  return now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
};
let tmTransferSeason = currentSeasonStartYear();
/** @type {{ tmLists: object, diff: object, clubId: number, season: number, ignoredAdd: Set<string>, ignoredRemove: Set<string>, ignoredUpdate: Set<string>, ignoredMove: Set<string> } | null} */
let tmTransferSyncState = null;
/** Filter for Transfermarkt transfer suggestions (add / sync / remove lists). */
let tmTransferSearchQuery = "";
let tmTransferResultView = "fetch";
/** Fetched / Skipped type filter: all | in | promoted | out | loanReturn | loanRecall */
let tmTransferCategoryFilter = "all";
/** Club transfer lists are split so the January window does not mix with summer rows. */
let transferEditorWindow = new Date().getMonth() <= 2 ? "winter" : "summer";
/** Prefill for + Squad after Transfermarkt Add — key: normalizeNameKey(player). */
const tmTransferSquadPrefillByName = new Map();
let matchEditId = "";
/** Matches tab: null = gameweek list, number = browse that week (view-only). */
let matchesBrowseWeek = null;
let stadiumEditName = "";
/** @type {{ leagueId: string, diff: object, tmByTeamId: object, ignoredAdd: Set<string>, ignoredLink: Set<string>, ignoredRename: Set<string>, ignoredRemove: Set<string> } | null} */
let tmStadiumSyncState = null;
let tmMatchdaySeason = currentSeasonStartYear();
let tmStandingsSeason = currentSeasonStartYear();
let tmScorersSeason = currentSeasonStartYear();
let tmMatchdayImportFrom = 1;
let tmMatchdayImportTo = 5;
/** @type {{ leagueId: string, matchweek: number, season: number, tmFixtures: object[], diff: object, ignoredAdd: Set<string>, ignoredUpdate: Set<string>, ignoredRemove: Set<string> } | null} */
let tmMatchdaySyncState = null;
let tmLeagueRefreshBusy = false;
/** Preserves matchweek editor fields across renderPanel() (DOM is rebuilt each time). */
let mwEditorDraft = null;
/** Next renderPanel must apply mwEditorDraft (TM fetch / copy / team swap / just-saved). */
let mwEditorDraftStaged = false;
let mwFormationTagTimer = null;
/** Preserves squad depth editor across formation change re-renders. */
let squadDepthDraft = null;
/** Pending Build-from-Position-History proposal (not saved until Apply + Save depth chart). */
let squadDepthPosPreview = null;
/** Historical Data Audit tab UI state (never auto-repairs). */
let histAuditFilter = "all";
let histAuditSearch = "";
let histAuditSelected = new Set();
let histAuditBackupAck = false;
let histAuditLastBackup = null;
let histAuditLastApplyLog = null;
let histAuditCache = null;
/** Phase 8.2 read-only dataset reconciliation preview (never applies). */
let recon82Cache = null;
let recon82Loading = false;
let recon82Error = null;
let recon82Filter = "summary";
let recon82Search = "";
/** Phase 8.3A match catalog recovery (matches only; explicit apply). */
let matchRec83Cache = null;
let matchRec83Loading = false;
let matchRec83Error = null;
let matchRec83Filter = "all";
let matchRec83Search = "";
let matchRec83Selected = new Set();
let matchRec83Backup = null;
let matchRec83BackupAck = false;
let matchRec83LastLog = null;
let matchRec83Applying = false;
/** Phase 8.3B read-only provenance audit. */
let prov83bCache = null;
let prov83bLoading = false;
let prov83bError = null;
let prov83bFilter = "summary";
let prov83bSearch = "";
/** Phase 8.3C source conflict resolution (lineup→manual; explicit apply). */
let src83cCache = null;
let src83cLoading = false;
let src83cError = null;
let src83cSearch = "";
let src83cSelected = new Set();
let src83cBackup = null;
let src83cBackupAck = false;
let src83cLastLog = null;
let src83cApplying = false;
let src83cFilter = "eligible";
/** Cached read-only publish/sync status for Overview (never auto-publishes). */
let overviewSyncStatus = null;
let overviewSyncStatusLoading = false;
let overviewImportPreview = null;
const LINEUP_SLOTS = 11;
let mwFormationVerifyFilter = "all";
let mwClubFilter = "";
let mwEntryReviewFilter = "all";
/** Phase 9A: fixture list search + status filter (all|ns|live|ft|postp|attention). */
let mwFixtureSearch = "";
let mwStatusFilter = "all";
/** Phase 9A: editor opens only when editing, creating, or reviewing a fetch item. */
let mwCreatingFixture = false;
/** Matchweek fixtures card: match cards, saved club XIs, or week workspace. */
let mwFixturesView = "matches";
const MW_LINEUP_PAGE_SIZE = 5;
let mwLineupPage = 1;
const MW_REVIEW_QUEUE_KEY = "fc_mw_review_queue";
/** @type {{ queueId: string, mode: string, existingId: string, source: string, reviewed: boolean, leagueId: string, draft: object, localSnapshot: object|null, changes?: string[] }[]} */
let mwReviewQueue = [];
let mwReviewQueueId = "";
/** Last hybrid Fetch gameweek status line. */
let mwGameweekFetchStatus = null;
/** Workspace editor: expanded match id + unsaved drafts by match id. */
let mwWorkspaceExpandedId = "";
/** @type {Record<string, object>} */
let mwWorkspaceDrafts = {};

const FORMATION_PRESETS = [
  "4-3-3",
  "4-2-3-1",
  "4-4-2",
  "4-1-4-1",
  "4-3-1-2",
  "4-2-2-2",
  "4-4-1-1",
  "3-4-3",
  "3-4-2-1",
  "3-5-2",
  "3-4-1-2",
  "3-3-2-2",
  "3-4-3 Diamond",
  "5-3-2",
  "5-4-1",
  "5-2-3",
];

const FORMATION_SOURCES = [
  "Sofascore",
  "FBref",
  "FotMob",
  "WhoScored",
  "Official Club / Competition",
  "Other",
  "Manual Tactical Assessment",
];

const FORMATION_VERIFY_STATUSES = [
  { id: "confirmed", label: "Confirmed" },
  { id: "estimated", label: "Estimated" },
  { id: "unverified", label: "Unverified" },
];

function emptyFormationVerification() {
  return {
    status: "unverified",
    sources: [
      { name: "", formation: "", url: "" },
      { name: "", formation: "", url: "" },
    ],
    notes: "",
    lastReviewedAt: null,
  };
}

function emptyTacticalFormations() {
  return { inPossession: "", outOfPossession: "" };
}

function normalizeFormationSourceRow(row) {
  return {
    name: String(row?.name ?? "").trim(),
    formation: String(row?.formation ?? "").trim(),
    url: String(row?.url ?? "").trim(),
  };
}

function normalizeFormationVerification(sideObj) {
  const src = sideObj && typeof sideObj === "object" ? sideObj : {};
  const statusRaw = String(src.status ?? "").trim().toLowerCase();
  const status = statusRaw === "confirmed" || statusRaw === "estimated" ? statusRaw : "unverified";
  let sources = Array.isArray(src.sources) ? src.sources.map(normalizeFormationSourceRow) : [];
  if (!sources.length && (src.primarySource || src.primaryFormation || src.secondarySource || src.secondaryFormation)) {
    sources = [
      {
        name: String(src.primarySource ?? "").trim(),
        formation: String(src.primaryFormation ?? "").trim(),
        url: String(src.primaryUrl ?? "").trim(),
      },
      {
        name: String(src.secondarySource ?? "").trim(),
        formation: String(src.secondaryFormation ?? "").trim(),
        url: String(src.secondaryUrl ?? "").trim(),
      },
    ];
  }
  while (sources.length < 2) sources.push({ name: "", formation: "", url: "" });
  const seen = new Set();
  sources = sources.filter((row, i) => {
    if (i < 2) return true;
    const key = row.name.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  sources.slice(0, 2).forEach((row) => {
    if (row.name) seen.add(row.name.toLowerCase());
  });
  return {
    status,
    sources,
    notes: String(src.notes ?? "").trim(),
    lastReviewedAt: src.lastReviewedAt || null,
  };
}

function formationVerificationStatus(match, side) {
  const raw = side === "away" ? match?.formationVerification?.away : match?.formationVerification?.home;
  return normalizeFormationVerification(raw).status;
}

function formationStatusLabel(status) {
  const hit = FORMATION_VERIFY_STATUSES.find((s) => s.id === status);
  return hit?.label || "Unverified";
}

function isFormationPreset(value) {
  return FORMATION_PRESETS.includes(String(value ?? "").trim());
}

function isFormationUnset(value) {
  const t = String(value ?? "").trim();
  return !t || t === "—" || t === "-" || t === "–";
}

function normalizeEntryReview(raw) {
  const status = raw?.status === "done" ? "done" : "open";
  return {
    status,
    note: String(raw?.note ?? "").trim(),
    at: status === "done" && raw?.at ? String(raw.at) : null,
  };
}

function readEntryReviewFromDom(prev) {
  const box = $("#matchEntryDone");
  if (!box) return normalizeEntryReview(prev);
  const done = Boolean(box.checked);
  const note = String($("#matchEntryNote")?.value ?? "").trim();
  const prevReview = normalizeEntryReview(prev);
  return {
    status: done ? "done" : "open",
    note,
    at: done ? prevReview.at || new Date().toISOString() : null,
  };
}

function matchPassesClubFilter(match) {
  if (!mwClubFilter) return true;
  return match?.homeTeamId === mwClubFilter || match?.awayTeamId === mwClubFilter;
}

function compareClubFixtureWeeks(a, b) {
  const aw = parseMwNumber(a?.matchday);
  const bw = parseMwNumber(b?.matchday);
  const aWeek = aw > 0 ? aw : 999;
  const bWeek = bw > 0 ? bw : 999;
  if (aWeek !== bWeek) return aWeek - bWeek;
  if (typeof compareFixtureSortOrder === "function") {
    const byOrder = compareFixtureSortOrder(a, b);
    if (byOrder) return byOrder;
  }
  return String(a?.time ?? "").localeCompare(String(b?.time ?? ""));
}

/** Club filter shows every gameweek for that club. Otherwise the selected live week. */
function listMatchweekPanelMatches(leagueId, weekNum, clubId) {
  const all = (state().matches ?? []).filter((m) => m.leagueId === leagueId);
  if (clubId) return all.filter(matchPassesClubFilter).slice().sort(compareClubFixtureWeeks);
  if (typeof filterMatchesForLeagueWeek === "function") {
    return filterMatchesForLeagueWeek(state().matches, leagueId, weekNum);
  }
  const mwTag = `MW ${weekNum}`;
  return all.filter((m) => m.matchday === mwTag || !m.matchday);
}

function matchPassesEntryFilter(match) {
  if (mwEntryReviewFilter === "all") return true;
  return normalizeEntryReview(match?.entryReview).status === mwEntryReviewFilter;
}

function p9a() {
  return typeof Phase9AMatchweek !== "undefined" ? Phase9AMatchweek : null;
}

function mwFixtureStatusBucket(match) {
  return p9a()?.fixtureStatusBucket?.(match) || String(match?.status ?? "NS").trim().toUpperCase() || "NS";
}

function mwFixtureNeedsAttention(match) {
  return Boolean(p9a()?.fixtureNeedsAttention?.(match));
}

function mwFixtureAttentionReasons(match) {
  return p9a()?.fixtureAttentionReasons?.(match) || [];
}

function mwTeamNameLookup() {
  const map = {};
  for (const t of state().teams ?? []) map[t.id] = t.name;
  return map;
}

function matchPassesMwListFilters(match, teamNames) {
  if (!matchPassesClubFilter(match)) return false;
  if (!matchPassesEntryFilter(match)) return false;
  const names = teamNames || mwTeamNameLookup();
  if (p9a()?.matchPassesTeamSearch) {
    if (!p9a().matchPassesTeamSearch(match, mwFixtureSearch, names)) return false;
  } else if (String(mwFixtureSearch || "").trim()) {
    const q = String(mwFixtureSearch).trim().toLowerCase();
    const home = String(names[match.homeTeamId] || "").toLowerCase();
    const away = String(names[match.awayTeamId] || "").toLowerCase();
    if (!home.includes(q) && !away.includes(q)) return false;
  }
  if (p9a()?.matchPassesStatusFilter) {
    if (!p9a().matchPassesStatusFilter(match, mwStatusFilter)) return false;
  }
  return true;
}

function isMwEditorOpen() {
  return Boolean(matchEditId || mwReviewQueueId || mwCreatingFixture);
}

function closeMwEditor() {
  leaveMwReviewEditor({ persist: true });
  matchEditId = "";
  mwCreatingFixture = false;
  stageMwEditorDraft(null);
}

function attentionReasonLabel(code) {
  if (code === "missing_score") return "Missing score";
  if (code === "score_event_mismatch") return "Score ≠ events";
  if (code === "incomplete_scorers") return "Incomplete scorers";
  return code;
}

function fixtureStatusBadgeHtml(match) {
  const bucket = mwFixtureStatusBucket(match);
  const raw = String(match?.status ?? "NS").trim().toUpperCase() || "NS";
  const label = bucket === "POSTP" ? "POSTP" : bucket === "FT" ? raw || "FT" : bucket;
  return `<span class="mw-status-badge mw-status-badge--${esc(bucket.toLowerCase())}">${esc(label)}</span>`;
}

function fixtureAttentionBadgeHtml(match) {
  if (!mwFixtureNeedsAttention(match)) return "";
  const reasons = mwFixtureAttentionReasons(match)
    .map(attentionReasonLabel)
    .join(" · ");
  return `<span class="mw-attention-badge" title="${esc(reasons || "Needs attention")}">Needs attention</span>`;
}

function matchweekClubFilterHtml(teams) {
  const opts = `<option value="">All clubs</option>${teamOptionTags(teams || [], mwClubFilter)}`;
  const note = mwClubFilter
    ? mwFixturesView === "lineups"
      ? "Every saved XI for this club. Clear to pick another club."
      : "Every gameweek for this club. Clear to return to the selected matchweek."
    : mwFixturesView === "lineups"
      ? "Pick a club to review saved lineups across every gameweek."
      : "Pick a club to see every gameweek, not only this matchweek.";
  return `<div class="mw-field mb-0 mw-club-filter">
    <label for="mwClubFilter">Filter by club</label>
    <div class="mw-select-wrap">
      <select id="mwClubFilter" class="mw-select" aria-label="Filter fixtures by club">${opts}</select>
    </div>
    <p class="mw-field-note admin-muted">${note}</p>
  </div>`;
}

function matchweekStatusFilterHtml() {
  const opts = [
    ["all", "All status"],
    ["ns", "Upcoming"],
    ["live", "Live"],
    ["ft", "Completed"],
    ["postp", "Postponed"],
    ["attention", "Needs attention"],
  ];
  return `<div class="fv-filter mw-status-filter" role="group" aria-label="Filter fixtures by match status">
      ${opts
        .map(
          ([id, label]) =>
            `<button type="button" class="fv-filter__btn${mwStatusFilter === id ? " is-active" : ""}" data-mw-status-filter="${id}">${esc(label)}</button>`,
        )
        .join("")}
    </div>`;
}

function matchweekSearchFieldHtml() {
  return `<div class="mw-field mb-0 mw-fixture-search">
    <label for="mwFixtureSearch">Search teams</label>
    <input id="mwFixtureSearch" class="mw-input" type="search" value="${esc(mwFixtureSearch)}" placeholder="Club name…" autocomplete="off" />
  </div>`;
}

function matchweekFixturesViewToggleHtml() {
  const views = [
    ["matches", "Matches"],
    ["workspace", "Workspace"],
  ];
  return `<div class="fv-filter mw-fixtures-view" role="tablist" aria-label="Matches, lineups, or workspace">
      ${views
        .map(
          ([id, label]) =>
            `<button type="button" class="fv-filter__btn${mwFixturesView === id ? " is-active" : ""}" data-mw-fixtures-view="${id}" role="tab" aria-selected="${mwFixturesView === id ? "true" : "false"}">${label}</button>`,
        )
        .join("")}
    </div>`;
}

function clubMatchSide(match, clubId) {
  if (!clubId) return null;
  if (match?.homeTeamId === clubId) return "home";
  if (match?.awayTeamId === clubId) return "away";
  return null;
}

function clubMatchLineup(match, clubId) {
  const side = clubMatchSide(match, clubId);
  return side ? match?.lineups?.[side] ?? [] : [];
}

function clubLineupIsSaved(match, clubId) {
  return namedLineupCount(clubMatchLineup(match, clubId)) > 0;
}

function clampMwLineupPage(total) {
  const pages = Math.max(1, Math.ceil(Math.max(0, total) / MW_LINEUP_PAGE_SIZE));
  if (mwLineupPage > pages) mwLineupPage = pages;
  if (mwLineupPage < 1) mwLineupPage = 1;
  return pages;
}

function mwLineupPagerHtml(page, pages) {
  if (pages <= 1) return "";
  const nums = Array.from({ length: pages }, (_, i) => i + 1)
    .map(
      (n) =>
        `<button type="button" class="fv-filter__btn${n === page ? " is-active" : ""}" data-mw-lineup-page="${n}" aria-label="Page ${n}"${n === page ? ' aria-current="page"' : ""}>${n}</button>`,
    )
    .join("");
  return `<nav class="mw-lineup-pager" aria-label="Lineup pages">
      <button type="button" class="mw-btn-ghost mw-lineup-pager__nav" data-mw-lineup-page="prev"${page <= 1 ? " disabled" : ""}>Previous</button>
      <div class="mw-lineup-pager__pages" role="group" aria-label="Page numbers">${nums}</div>
      <span class="mw-lineup-pager__status">Page ${page} of ${pages}</span>
      <button type="button" class="mw-btn-ghost mw-lineup-pager__nav" data-mw-lineup-page="next"${page >= pages ? " disabled" : ""}>Next</button>
    </nav>`;
}

function entryReviewFilterHtml() {
  const opts = [
    ["all", "All"],
    ["open", "Open"],
    ["done", "Verified"],
  ];
  return `<div class="fv-filter mw-entry-filter" role="group" aria-label="Filter fixtures by entry status">
      ${opts
        .map(
          ([id, label]) =>
            `<button type="button" class="fv-filter__btn${mwEntryReviewFilter === id ? " is-active" : ""}" data-mw-entry-filter="${id}">${esc(label)}</button>`,
        )
        .join("")}
    </div>`;
}

function entryReviewChipHtml(match) {
  const r = normalizeEntryReview(match?.entryReview);
  if (r.status === "done") {
    const note = r.note ? ` · ${r.note}` : "";
    const short = note.length > 42 ? `${note.slice(0, 39)}…` : note;
    return `<span class="mw-pill mw-pill--verified">Verified${esc(short)}</span>`;
  }
  return `<span class="mw-pill mw-pill--open">Open</span>`;
}

function formationPresetSelectHtml(value, { id, includeBlank = false, blankLabel = "—" } = {}) {
  const current = String(value ?? "").trim();
  const custom = current && !isFormationPreset(current);
  const selected = includeBlank && !current ? "" : custom ? "__custom__" : current;
  const opts = [
    includeBlank ? `<option value=""${selected === "" ? " selected" : ""}>${esc(blankLabel)}</option>` : "",
    ...FORMATION_PRESETS.map(
      (f) => `<option value="${esc(f)}"${selected === f ? " selected" : ""}>${esc(f)}</option>`,
    ),
    `<option value="__custom__"${selected === "__custom__" ? " selected" : ""}>Custom</option>`,
  ];
  return `<div class="mw-select-wrap"><select id="${esc(id)}" class="mw-select fv-form-preset">${opts.join("")}</select></div>`;
}

function sourceSelectHtml(value, attrs = "") {
  const current = String(value ?? "").trim();
  const opts = [
    `<option value=""${!current ? " selected" : ""}>Not checked</option>`,
    ...FORMATION_SOURCES.map(
      (name) => `<option value="${esc(name)}"${current === name ? " selected" : ""}>${esc(name)}</option>`,
    ),
  ];
  return `<div class="mw-select-wrap"><select class="mw-select fv-source-name" ${attrs}>${opts.join("")}</select></div>`;
}

function namedLineupCount(lineup) {
  return (Array.isArray(lineup) ? lineup : []).filter((s) => s && String(s.name ?? "").trim()).length;
}

function lineupDuplicateNames(lineup) {
  const counts = new Map();
  for (const slot of Array.isArray(lineup) ? lineup : []) {
    const key = String(slot?.name ?? "")
      .trim()
      .toLowerCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n > 1).map(([name]) => name);
}

function startingFormationFieldHtml(side, value) {
  const id = side === "away" ? "matchFormAway" : "matchFormHome";
  const presetId = `${id}Preset`;
  const current = String(value ?? "").trim() || (side === "away" ? "4-3-3" : "4-2-3-1");
  const custom = !isFormationPreset(current);
  return `<div class="mw-field fv-start-form" data-fv-start="${side}">
      <label for="${presetId}">Starting formation</label>
      ${formationPresetSelectHtml(current, { id: presetId })}
      <input id="${id}" class="mw-input fv-start-form__custom${custom ? "" : " admin-hidden"}" value="${esc(current)}" placeholder="e.g. 4-2-3-1" autocomplete="off" spellcheck="false" />
      <p class="mw-field-note admin-muted">This is the final formation shown in Match Center. Sources below are for your records only.</p>
    </div>`;
}

function fvSourceRowHtml(side, index, row, { extra = false } = {}) {
  const label = index === 0 ? "Primary" : index === 1 ? "Secondary" : `Source ${index + 1}`;
  const remove = extra
    ? `<button type="button" class="mw-btn-ghost fv-source-remove" data-fv-remove-source="${side}" data-fv-source-i="${index}">Remove</button>`
    : "";
  return `<div class="fv-source-row" data-fv-source-row="${side}" data-fv-source-i="${index}">
      <div class="fv-source-row__head"><span>${esc(label)}</span>${remove}</div>
      <div class="fv-source-row__grid">
        <div class="mw-field mb-0"><label>Source</label>${sourceSelectHtml(row?.name)}</div>
        <div class="mw-field mb-0"><label>Formation</label><input class="mw-input fv-source-form" value="${esc(row?.formation ?? "")}" placeholder="4-2-3-1" list="fvFormationList" autocomplete="off" /></div>
        <div class="mw-field mb-0 fv-source-row__url"><label>Reference URL</label><input class="mw-input fv-source-url" type="url" inputmode="url" value="${esc(row?.url ?? "")}" placeholder="https://…" autocomplete="off" spellcheck="false" /></div>
      </div>
    </div>`;
}

function formationCompareTableHtml(side, sources, startingFormation) {
  const rows = (sources || [])
    .filter((s) => s.name || s.formation)
    .map((s) => {
      const form = s.formation || "Not checked";
      return `<tr><th>${esc(s.name || "Source")}</th><td>${esc(form)}</td></tr>`;
    })
    .join("");
  const empty = rows
    ? ""
    : `<tr><th colspan="2" class="fv-compare-empty">No sources entered yet</th></tr>`;
  return `<table class="fv-compare" data-fv-compare="${side}">
      <caption class="visually-hidden">Source comparison</caption>
      <thead><tr><th>Source</th><th>Formation</th></tr></thead>
      <tbody>
        ${rows}${empty}
        <tr class="fv-compare-final"><th>Final selection</th><td data-fv-final="${side}">${esc(startingFormation || "—")}</td></tr>
      </tbody>
    </table>`;
}

function formationVerificationSideHtml(side, teamName, verify, tactical, startingFormation, lineup) {
  const data = normalizeFormationVerification(verify);
  const tac = {
    inPossession: String(tactical?.inPossession ?? "").trim(),
    outOfPossession: String(tactical?.outOfPossession ?? "").trim(),
  };
  const named = namedLineupCount(lineup);
  const dups = lineupDuplicateNames(lineup);
  const openVerify = data.status !== "confirmed";
  const statusPills = FORMATION_VERIFY_STATUSES.map((s) => {
    const on = data.status === s.id;
    return `<button type="button" class="fv-status-pill fv-status-pill--${s.id}${on ? " is-active" : ""}" data-fv-status="${side}" data-status="${s.id}" aria-pressed="${on ? "true" : "false"}">${esc(s.label)}</button>`;
  }).join("");
  const extraRows = data.sources
    .slice(2)
    .map((row, i) => fvSourceRowHtml(side, i + 2, row, { extra: true }))
    .join("");
  const xiWarn =
    named > 0 && named < LINEUP_SLOTS
      ? `<p class="fv-xi-warn">Optional XI — ${named} of 11 named.</p>`
      : "";
  const dupWarn = dups.length
    ? `<p class="fv-xi-warn">Same player appears more than once in this XI.</p>`
    : "";
  return `<div class="fv-side" data-fv-side="${side}">
      <h4 class="fv-side__title">${esc(side === "home" ? "Home" : "Away")}${teamName ? ` · ${esc(teamName)}` : ""}</h4>
      ${startingFormationFieldHtml(side, startingFormation)}
      ${xiWarn}${dupWarn}
      <details class="fv-fold"${openVerify ? " open" : ""}>
        <summary>Formation &amp; Lineup Verification</summary>
        <div class="fv-status-row" role="group" aria-label="Verification status">${statusPills}</div>
        <p class="mw-field-note admin-muted">Status is yours to set. Two agreeing sources do not auto-confirm.</p>
        ${fvSourceRowHtml(side, 0, data.sources[0])}
        ${fvSourceRowHtml(side, 1, data.sources[1])}
        <div class="fv-source-extra" data-fv-extra="${side}">${extraRows}</div>
        <button type="button" class="mw-btn-ghost fv-add-source" data-fv-add-source="${side}">Add source</button>
        ${formationCompareTableHtml(side, data.sources, startingFormation)}
        <div class="mw-field mb-0">
          <label for="fvNotes${side}">Tactical / verification notes</label>
          <textarea id="fvNotes${side}" class="mw-input fv-notes" rows="3" placeholder="e.g. Sofascore lists 4-2-3-1, FotMob lists 4-3-3. Selected 4-2-3-1 from the first-phase shape.">${esc(data.notes)}</textarea>
        </div>
      </details>
      <details class="fv-fold">
        <summary>Tactical formation (optional)</summary>
        <p class="mw-field-note admin-muted">Informational only — does not replace the starting formation.</p>
        <div class="fv-tactical-grid">
          <div class="mw-field mb-0">
            <label>In possession</label>
            ${formationPresetSelectHtml(tac.inPossession, { id: `fvInPoss${side}`, includeBlank: true, blankLabel: "Not set" })}
            <input class="mw-input fv-tac-custom admin-hidden" data-fv-tac="${side}" data-fv-tac-kind="inPossession" value="${esc(tac.inPossession)}" placeholder="e.g. 3-2-4-1" />
          </div>
          <div class="mw-field mb-0">
            <label>Out of possession</label>
            ${formationPresetSelectHtml(tac.outOfPossession, { id: `fvOutPoss${side}`, includeBlank: true, blankLabel: "Not set" })}
            <input class="mw-input fv-tac-custom admin-hidden" data-fv-tac="${side}" data-fv-tac-kind="outOfPossession" value="${esc(tac.outOfPossession)}" placeholder="e.g. 4-4-2" />
          </div>
        </div>
      </details>
    </div>`;
}

function formationVerifyDatalistHtml() {
  return `<datalist id="fvFormationList">${FORMATION_PRESETS.map((f) => `<option value="${esc(f)}"></option>`).join("")}</datalist>`;
}

function formationVerificationPanelHtml(src, homeName, awayName) {
  const homeForm = String(src?.formation?.[0] ?? "4-2-3-1").trim() || "4-2-3-1";
  const awayForm = String(src?.formation?.[1] ?? "4-3-3").trim() || "4-3-3";
  return `<div class="fv-panel" id="fvPanel">
      <div class="fv-panel__grid">
        ${formationVerificationSideHtml("home", homeName, src?.formationVerification?.home, src?.tacticalFormations?.home, homeForm, src?.lineups?.home)}
        ${formationVerificationSideHtml("away", awayName, src?.formationVerification?.away, src?.tacticalFormations?.away, awayForm, src?.lineups?.away)}
      </div>
      ${formationVerifyDatalistHtml()}
    </div>`;
}

function readSideVerificationFromDom(side) {
  const root = document.querySelector(`[data-fv-side="${side}"]`);
  const fallback = mwEditorDraft?.formationVerification?.[side] || emptyFormationVerification();
  if (!root) return normalizeFormationVerification(fallback);
  const statusBtn = root.querySelector(".fv-status-pill.is-active");
  const status = statusBtn?.getAttribute("data-status") || "unverified";
  const sources = [...root.querySelectorAll("[data-fv-source-row]")].map((row) =>
    normalizeFormationSourceRow({
      name: row.querySelector(".fv-source-name")?.value,
      formation: row.querySelector(".fv-source-form")?.value,
      url: row.querySelector(".fv-source-url")?.value,
    }),
  );
  return normalizeFormationVerification({
    status,
    sources,
    notes: root.querySelector(".fv-notes")?.value,
    lastReviewedAt: fallback.lastReviewedAt || null,
  });
}

function readFormationVerificationFromDom() {
  return {
    home: readSideVerificationFromDom("home"),
    away: readSideVerificationFromDom("away"),
  };
}

function readSideTacticalFromDom(side) {
  const root = document.querySelector(`[data-fv-side="${side}"]`);
  const fallback = mwEditorDraft?.tacticalFormations?.[side] || emptyTacticalFormations();
  if (!root) return { ...emptyTacticalFormations(), ...fallback };
  const inSel = root.querySelector("#fvInPoss" + side);
  const outSel = root.querySelector("#fvOutPoss" + side);
  const inCustom = root.querySelector('[data-fv-tac-kind="inPossession"]');
  const outCustom = root.querySelector('[data-fv-tac-kind="outOfPossession"]');
  const pick = (sel, custom) => {
    const v = String(sel?.value ?? "").trim();
    if (v === "__custom__") return String(custom?.value ?? "").trim();
    return v;
  };
  return {
    inPossession: pick(inSel, inCustom),
    outOfPossession: pick(outSel, outCustom),
  };
}

function readTacticalFormationsFromDom() {
  return {
    home: readSideTacticalFromDom("home"),
    away: readSideTacticalFromDom("away"),
  };
}

function stampFormationVerification(next, prev) {
  const out = {
    home: normalizeFormationVerification(next?.home),
    away: normalizeFormationVerification(next?.away),
  };
  for (const side of ["home", "away"]) {
    if (out[side].status === "unverified") out[side].lastReviewedAt = null;
    else out[side].lastReviewedAt = new Date().toISOString();
  }
  return out;
}

function refreshFormationCompareTables() {
  for (const side of ["home", "away"]) {
    const table = document.querySelector(`[data-fv-compare="${side}"] tbody`);
    if (!table) continue;
    const verify = readSideVerificationFromDom(side);
    const finalForm =
      (side === "home" ? $("#matchFormHome")?.value : $("#matchFormAway")?.value)?.trim() || "—";
    const finalCell = table.querySelector(`[data-fv-final="${side}"]`);
    if (finalCell) finalCell.textContent = finalForm;
    const old = [...table.querySelectorAll("tr")].filter((tr) => !tr.classList.contains("fv-compare-final"));
    old.forEach((tr) => tr.remove());
    const rows = verify.sources.filter((s) => s.name || s.formation);
    const html = rows.length
      ? rows.map((s) => `<tr><th>${esc(s.name || "Source")}</th><td>${esc(s.formation || "Not checked")}</td></tr>`).join("")
      : `<tr><th colspan="2" class="fv-compare-empty">No sources entered yet</th></tr>`;
    table.insertAdjacentHTML("afterbegin", html);
  }
}

function syncStartingFormationPreset(side) {
  const input = side === "away" ? $("#matchFormAway") : $("#matchFormHome");
  const preset = side === "away" ? $("#matchFormAwayPreset") : $("#matchFormHomePreset");
  if (!input || !preset) return;
  if (preset.value === "__custom__") {
    input.classList.remove("admin-hidden");
    if (!input.value.trim()) input.focus();
    return;
  }
  input.value = preset.value;
  input.classList.add("admin-hidden");
}

function bindFormationVerificationEditor() {
  const panel = $("#fvPanel");
  if (!panel || panel.dataset.fvBound === "1") return;
  panel.dataset.fvBound = "1";

  panel.addEventListener("change", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.id === "matchFormHomePreset") {
      syncStartingFormationPreset("home");
      $("#matchFormHome")?.dispatchEvent(new Event("change", { bubbles: true }));
      refreshFormationCompareTables();
      return;
    }
    if (t.id === "matchFormAwayPreset") {
      syncStartingFormationPreset("away");
      $("#matchFormAway")?.dispatchEvent(new Event("change", { bubbles: true }));
      refreshFormationCompareTables();
      return;
    }
    if (t.id === "fvInPosshome" || t.id === "fvInPossaway" || t.id === "fvOutPosshome" || t.id === "fvOutPossaway") {
      const side = t.id.endsWith("away") ? "away" : "home";
      const kind = t.id.startsWith("fvIn") ? "inPossession" : "outOfPossession";
      const custom = panel.querySelector(`[data-fv-tac="${side}"][data-fv-tac-kind="${kind}"]`);
      if (t.value === "__custom__") custom?.classList.remove("admin-hidden");
      else {
        if (custom) custom.value = t.value;
        custom?.classList.add("admin-hidden");
      }
      return;
    }
    if (t.classList.contains("fv-source-name")) {
      const row = t.closest("[data-fv-source-row]");
      const side = row?.getAttribute("data-fv-source-row");
      if (!side) return;
      const picked = String(t.value || "").trim().toLowerCase();
      if (!picked) return;
      const others = [...panel.querySelectorAll(`[data-fv-source-row="${side}"] .fv-source-name`)].filter((el) => el !== t);
      if (others.some((el) => String(el.value || "").trim().toLowerCase() === picked)) {
        t.value = "";
        toast("That source is already listed for this team");
      }
      refreshFormationCompareTables();
    }
    if (t.classList.contains("fv-source-form")) refreshFormationCompareTables();
  });

  panel.addEventListener("input", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.id === "matchFormHome" || t.id === "matchFormAway") refreshFormationCompareTables();
    if (t.classList.contains("fv-source-form")) refreshFormationCompareTables();
  });

  panel.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const statusBtn = t.closest("[data-fv-status]");
    if (statusBtn) {
      const side = statusBtn.getAttribute("data-fv-status");
      const root = panel.querySelector(`[data-fv-side="${side}"]`);
      root?.querySelectorAll(".fv-status-pill").forEach((btn) => {
        const on = btn === statusBtn;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
      return;
    }
    const addBtn = t.closest("[data-fv-add-source]");
    if (addBtn) {
      const side = addBtn.getAttribute("data-fv-add-source");
      const wrap = panel.querySelector(`[data-fv-extra="${side}"]`);
      if (!wrap) return;
      const i = wrap.querySelectorAll("[data-fv-source-row]").length + 2;
      wrap.insertAdjacentHTML("beforeend", fvSourceRowHtml(side, i, { name: "", formation: "", url: "" }, { extra: true }));
      return;
    }
    const removeBtn = t.closest("[data-fv-remove-source]");
    if (removeBtn) {
      removeBtn.closest("[data-fv-source-row]")?.remove();
      refreshFormationCompareTables();
    }
  });

  for (const side of ["home", "away"]) {
    const inVal = $(`#fvInPoss${side}`)?.value;
    const outVal = $(`#fvOutPoss${side}`)?.value;
    const inCustom = panel.querySelector(`[data-fv-tac="${side}"][data-fv-tac-kind="inPossession"]`);
    const outCustom = panel.querySelector(`[data-fv-tac="${side}"][data-fv-tac-kind="outOfPossession"]`);
    if (inVal === "__custom__") inCustom?.classList.remove("admin-hidden");
    if (outVal === "__custom__") outCustom?.classList.remove("admin-hidden");
  }
}

function formationVerifyFilterHtml() {
  const opts = [
    ["all", "All"],
    ["confirmed", "Confirmed"],
    ["estimated", "Estimated"],
    ["unverified", "Unverified"],
  ];
  return `<div class="fv-filter" role="group" aria-label="Filter fixtures by formation verification">
      ${opts
        .map(
          ([id, label]) =>
            `<button type="button" class="fv-filter__btn${mwFormationVerifyFilter === id ? " is-active" : ""}" data-fv-filter="${id}">${esc(label)}</button>`,
        )
        .join("")}
    </div>`;
}

function matchPassesFormationFilter(match) {
  if (mwFormationVerifyFilter === "all") return true;
  return (
    formationVerificationStatus(match, "home") === mwFormationVerifyFilter ||
    formationVerificationStatus(match, "away") === mwFormationVerifyFilter
  );
}

function formationVerifyChipHtml(match, side, teamName) {
  const form = String(side === "away" ? match?.formation?.[1] : match?.formation?.[0] ?? "").trim() || "—";
  const status = formationVerificationStatus(match, side);
  return `<span class="fv-card-chip fv-card-chip--${status}">${esc(teamName || (side === "home" ? "Home" : "Away"))} · ${esc(form)} · ${esc(formationStatusLabel(status))}</span>`;
}

function fixturePlayerShortName(name) {
  const clean = typeof stripCaptainSuffix === "function" ? stripCaptainSuffix(name) : String(name ?? "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return parts[parts.length - 1];
  return clean;
}

function fixtureGoalNameOnRoster(name, homeTeamId, awayTeamId) {
  const raw = String(name ?? "").trim();
  if (!raw) return true;
  return Boolean(
    rosterPlayerByLooseName(homeTeamId, raw) || rosterPlayerByLooseName(awayTeamId, raw),
  );
}

function fixtureGoalNameSpan(kind, fullName, shortName, homeTeamId, awayTeamId) {
  const manual = !fixtureGoalNameOnRoster(fullName, homeTeamId, awayTeamId);
  const cls = `mw-ga-${kind}${manual ? " mw-ga-name--manual" : ""}`;
  const title = manual ? ' title="Manual name — not on either club roster"' : "";
  return `<span class="${cls}"${title}>${esc(shortName)}</span>`;
}

function goalEventTypeShort(type) {
  const t = String(type ?? "").trim().toLowerCase();
  if (!t) return "";
  if (t.includes("own")) return "OG";
  if (t.includes("pen")) return "P";
  if (t.includes("free")) return "FK";
  return "";
}

function sortGoalEventsForCard(events) {
  return [...(events ?? [])].sort((a, b) => {
    const na = Number(String(a?.minute ?? "").replace("+", "."));
    const nb = Number(String(b?.minute ?? "").replace("+", "."));
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a?.minute ?? "").localeCompare(String(b?.minute ?? ""), undefined, { numeric: true });
  });
}

function fixtureGoalAssistSideHtml(events, side, homeTeamId, awayTeamId) {
  const rows = sortGoalEventsForCard(events)
    .filter((ev) => (ev?.side === "away" ? "away" : "home") === side && String(ev?.scorer ?? "").trim())
    .map((ev) => {
      const min = ev.minute != null && ev.minute !== "" ? `${ev.minute}'` : "";
      const scorer = fixturePlayerShortName(ev.scorer);
      const assistRaw = String(ev.assist || "").trim();
      const assist = assistRaw ? fixturePlayerShortName(assistRaw) : "";
      const type = goalEventTypeShort(ev.type);
      return `<li class="mw-ga-row">
        <span class="mw-ga-min">${esc(min)}</span>
        ${fixtureGoalNameSpan("scorer", ev.scorer, scorer, homeTeamId, awayTeamId)}
        ${type ? `<span class="mw-ga-type">${esc(type)}</span>` : ""}
        ${assist ? fixtureGoalNameSpan("assist", assistRaw, assist, homeTeamId, awayTeamId) : ""}
      </li>`;
    });
  if (!rows.length) return `<div class="mw-ga-side mw-ga-side--empty" aria-hidden="true"></div>`;
  return `<ul class="mw-ga-side" aria-label="${side === "away" ? "Away" : "Home"} goals">${rows.join("")}</ul>`;
}

function fixtureGoalAssistHtml(match) {
  const events = (match?.goalEvents ?? []).filter((ev) => String(ev?.scorer ?? "").trim());
  if (!events.length) return "";
  return `<div class="mw-ga" aria-label="Saved goals and assists">
    ${fixtureGoalAssistSideHtml(events, "home", match.homeTeamId, match.awayTeamId)}
    ${fixtureGoalAssistSideHtml(events, "away", match.homeTeamId, match.awayTeamId)}
  </div>`;
}

function fixtureFormationMetaHtml(match) {
  const home = String(match?.formation?.[0] ?? "").trim();
  const away = String(match?.formation?.[1] ?? "").trim();
  const clean = (f) => f && f !== "—" && f !== "-" ? f : "";
  const h = clean(home);
  const a = clean(away);
  if (!h && !a) return "";
  const label = h && a ? `${h} · ${a}` : h || a;
  return `<span class="mw-pill mw-pill--form" title="Home · Away formation">${esc(label)}</span>`;
}

function toast(msg, opts = {}) {
  const el = $("#toast");
  if (!el) return;
  const actionLabel = opts.actionLabel;
  const onAction = opts.onAction;
  clearTimeout(toast._t);
  if (actionLabel && typeof onAction === "function") {
    el.innerHTML = `<span class="admin-toast__msg">${esc(msg)}</span><button type="button" class="admin-toast__action" id="toastAction">${esc(actionLabel)}</button>`;
    $("#toastAction")?.addEventListener("click", (e) => {
      e.preventDefault();
      clearTimeout(toast._t);
      el.classList.add("admin-hidden");
      onAction();
    });
  } else {
    el.textContent = msg;
  }
  el.classList.remove("admin-hidden");
  toast._t = setTimeout(() => el.classList.add("admin-hidden"), opts.ms || 2600);
}

function state() {
  return FCDataStore.getState();
}

function leagues() {
  return state().leagues ?? [];
}

function leagueName(id) {
  return leagues().find((l) => l.id === id)?.name ?? id;
}

function teamsForLeague(leagueId) {
  return state().teams.filter((t) => t.leagueId === leagueId).sort(compareTeamOrder);
}

function compareTeamOrder(a, b) {
  const ao = a.sortOrder ?? 1e9;
  const bo = b.sortOrder ?? 1e9;
  if (ao !== bo) return ao - bo;
  return String(a.name ?? "").localeCompare(String(b.name ?? ""));
}

function stadiumsForLeague(leagueId) {
  return FCDataStore.getLeagueStadiums(leagueId);
}

/** Unique home stadiums linked on Teams for this league. */
function linkedStadiumsForLeague(leagueId) {
  const seen = new Set();
  const out = [];
  for (const t of teamsForLeague(leagueId)) {
    const s = String(t.stadium ?? "").trim();
    if (!s || s === "—" || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out.sort((a, b) => a.localeCompare(b));
}

/** League stadium list entries with no club link. */
function unlinkedStadiumsForLeague(leagueId) {
  const linked = new Set(linkedStadiumsForLeague(leagueId));
  return stadiumsForLeague(leagueId).filter((s) => !linked.has(s));
}

/** Keep every team home stadium in the league list; drop venues no club uses. */
function syncLeagueStadiumsToTeamLinks(leagueId) {
  if (!leagueId) return 0;
  const linked = linkedStadiumsForLeague(leagueId);
  const prev = stadiumsForLeague(leagueId);
  const prevSet = new Set(prev);
  const nextSet = new Set(linked);
  let changed = linked.length !== prev.length || linked.some((s) => !prevSet.has(s));
  if (!changed) {
    for (const s of prev) {
      if (!nextSet.has(s)) {
        changed = true;
        break;
      }
    }
  }
  if (!changed) return 0;
  const removed = prev.filter((s) => !nextSet.has(s)).length;
  FCDataStore.setLeagueStadiums(leagueId, linked);
  syncToAppArrays();
  return removed;
}

function stadiumSelectField(leagueId, selected, opts = {}) {
  const {
    id = "matchStadium",
    label = "Stadium",
    note = "",
    linkedOnly = false,
  } = opts;
  const list = linkedOnly ? linkedStadiumsForLeague(leagueId) : stadiumsForLeague(leagueId);
  const val = String(selected ?? "").trim();
  const normalized = val && val !== "—" ? val : "";
  const options = ['<option value="">— Select stadium —</option>'];
  const seen = new Set();
  for (const s of list) {
    if (!s || seen.has(s)) continue;
    seen.add(s);
    const sel = s === normalized ? " selected" : "";
    options.push(`<option value="${esc(s)}"${sel}>${esc(s)}</option>`);
  }
  if (normalized && !seen.has(normalized)) {
    const suffix = linkedOnly ? " (not linked)" : " (not in list)";
    options.push(`<option value="${esc(normalized)}" selected>${esc(normalized)}${suffix}</option>`);
  }
  const noteHtml = note ? `<p class="mw-field-note admin-muted">${note}</p>` : "";
  return `<div class="mw-field"><label for="${id}">${label}</label><div class="mw-select-wrap"><select id="${id}" class="mw-select">${options.join("")}</select></div>${noteHtml}</div>`;
}

function ensureStadiumSelectOption(selectEl, value) {
  const v = String(value ?? "").trim();
  if (!selectEl || !v || v === "—") return;
  if ([...selectEl.options].some((o) => o.value === v)) {
    selectEl.value = v;
    return;
  }
  const opt = document.createElement("option");
  opt.value = v;
  opt.textContent = `${v} (not in list)`;
  opt.selected = true;
  selectEl.appendChild(opt);
  selectEl.value = v;
}

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function hasJerseyNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

function formatJerseyNumber(value, empty = "—") {
  return hasJerseyNumber(value) ? String(Math.trunc(Number(value))) : empty;
}

/** Blank is allowed. Returns { ok, number|null, error? }. */
function parseOptionalJerseyNumber(raw, { max = 99 } = {}) {
  const s = String(raw ?? "").trim();
  if (!s) return { ok: true, number: null };
  const n = Number(s);
  if (!Number.isFinite(n) || n < 1 || n > max) {
    return { ok: false, number: null, error: `Jersey number must be 1–${max}, or leave blank` };
  }
  return { ok: true, number: Math.trunc(n) };
}

function adminPlayerInstagramBadge(p) {
  if (!playerInstagramUrl(p)) return "";
  return `<span class="admin-player-ig" title="Instagram linked" aria-label="Instagram linked">${instagramIconSvg()}</span>`;
}

function adminPlayerSearchHaystack(p) {
  return [p.number, p.name, p.displayLastName, p.pos, p.role, p.nationality, p.club]
    .filter((x) => x != null && String(x).trim())
    .join(" ")
    .toLowerCase();
}

function applyPlayerRosterSearch() {
  const q = playerSearchQuery.trim().toLowerCase();
  const list = $("#playersSortTbody");
  if (!list) return;

  let visible = 0;
  for (const card of list.querySelectorAll(".player-roster-card")) {
    const hay = card.getAttribute("data-search") ?? "";
    const pos = (card.getAttribute("data-pos") || "").toUpperCase();
    const igGap = card.getAttribute("data-ig-gap") === "1";
    const posOk = playersPosFilter === "all" || pos === playersPosFilter;
    const igOk = !playersIgGapOnly || igGap;
    const searchOk = !q || hay.includes(q);
    const show = posOk && igOk && searchOk;
    card.classList.toggle("admin-hidden", !show);
    if (show) visible += 1;
  }

  const total = list.querySelectorAll(".player-roster-card").length;
  const empty = $("#playersRosterEmpty");
  if (empty) {
    const hasFilters = Boolean(
      q ||
        playersPosFilter !== "all" ||
        playersIgGapOnly ||
        (playersViewMode === "overview" && playersOverviewClubFilter),
    );
    empty.classList.toggle("admin-hidden", visible > 0 || !hasFilters);
    if (!visible && hasFilters) empty.textContent = "No players match these filters.";
  }

  const meta = $("#playersSearchMeta");
  if (meta) {
    const showMeta = Boolean(
      q ||
        playersPosFilter !== "all" ||
        playersIgGapOnly ||
        (playersViewMode === "overview" && playersOverviewClubFilter),
    );
    meta.textContent = showMeta ? `${visible} of ${total} players` : "";
    meta.classList.toggle("admin-hidden", !showMeta);
  }

  const clearBtn = $("#btnClearPlayerSearch");
  if (clearBtn) clearBtn.classList.toggle("admin-hidden", !q);
}

function squadPositionBreakdown(players) {
  if (typeof Phase9BPlayers !== "undefined" && Phase9BPlayers.squadPositionBreakdown) {
    return Phase9BPlayers.squadPositionBreakdown(players);
  }
  const counts = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const p of players) {
    const pos = String(p.pos ?? "").trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(counts, pos)) counts[pos]++;
  }
  return counts;
}

function p9b() {
  return typeof Phase9BPlayers !== "undefined" ? Phase9BPlayers : null;
}

function leaguePlayersForAdmin(leagueId) {
  const teams = teamsForLeague(leagueId);
  const teamIds = new Set(teams.map((t) => t.id));
  return (state().players ?? []).filter((p) => teamIds.has(p.teamId));
}

function playersPosFilterChipsHtml(breakdown, { interactive = true } = {}) {
  const pos = breakdown || { GK: 0, DF: 0, MF: 0, FW: 0 };
  const chips = ["GK", "DF", "MF", "FW"]
    .map((k) => {
      const active = playersPosFilter === k ? " is-active" : "";
      if (!interactive) {
        return `<span class="players-pos-chip players-pos-chip--${k.toLowerCase()}"><span class="players-pos-chip__key">${k}</span><span class="players-pos-chip__val">${pos[k] ?? 0}</span></span>`;
      }
      return `<button type="button" class="players-pos-chip players-pos-chip--${k.toLowerCase()}${active}" data-players-pos-filter="${k}" aria-pressed="${playersPosFilter === k ? "true" : "false"}"><span class="players-pos-chip__key">${k}</span><span class="players-pos-chip__val">${pos[k] ?? 0}</span></button>`;
    })
    .join("");
  const allBtn = interactive
    ? `<button type="button" class="players-pos-chip players-pos-chip--all${playersPosFilter === "all" ? " is-active" : ""}" data-players-pos-filter="all" aria-pressed="${playersPosFilter === "all" ? "true" : "false"}"><span class="players-pos-chip__key">All</span></button>`
    : "";
  return `${allBtn}${chips}`;
}

function playersViewToggleHtml() {
  const views = [
    ["overview", "Overview"],
    ["squad", "Squad"],
  ];
  return `<div class="fv-filter players-view-toggle" role="tablist" aria-label="Players overview or squad">
    ${views
      .map(
        ([id, label]) =>
          `<button type="button" class="fv-filter__btn${playersViewMode === id ? " is-active" : ""}" data-players-view="${id}" role="tab" aria-selected="${playersViewMode === id ? "true" : "false"}">${label}</button>`,
      )
      .join("")}
  </div>`;
}

function playersOverviewStatChipsHtml(stats) {
  const s = stats || { total: 0, clubs: 0, pos: { GK: 0, DF: 0, MF: 0, FW: 0 }, igMissing: 0 };
  return `<div class="players-stat-row" aria-label="League players summary">
    <span class="players-stat-chip players-stat-chip--total"><span class="players-stat-chip__label">Players</span><span class="players-stat-chip__val">${s.total}</span></span>
    <span class="players-stat-chip players-stat-chip--clubs"><span class="players-stat-chip__label">Clubs</span><span class="players-stat-chip__val">${s.clubs}</span></span>
    <span class="players-stat-chip players-stat-chip--ig${s.igMissing ? " is-hot" : ""}"><span class="players-stat-chip__label">No IG</span><span class="players-stat-chip__val">${s.igMissing}</span></span>
  </div>`;
}

function adminTeamCrestHtml(team) {
  if (!team) {
    return `<span class="players-team-crest players-team-crest--empty" aria-hidden="true">?</span>`;
  }
  const logo = team.logo ? String(team.logo).trim() : "";
  if (logo) {
    return `<span class="players-team-crest" aria-hidden="true"><img src="${esc(logo)}" alt="" width="48" height="48" loading="lazy" decoding="async" /></span>`;
  }
  const initials = String(team.name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return `<span class="players-team-crest players-team-crest--fallback" aria-hidden="true">${esc(initials)}</span>`;
}

function playerRosterCardHtml(p, isWorldCup, opts = {}) {
  const overview = opts.mode === "overview";
  const team = opts.team || state().teams.find((t) => t.id === p.teamId);
  const clubName = team?.name || "";
  const clubMeta =
    overview && clubName
      ? `<span class="player-roster-club" title="Current club">${esc(clubName)}</span>`
      : isWorldCup && p.club
        ? `<span class="player-roster-club">${esc(p.club)}</span>`
        : "";
  const posKey = String(p.pos ?? "").trim().toUpperCase();
  const posClass =
    posKey === "GK"
      ? "player-roster-card--gk"
      : posKey === "DF"
        ? "player-roster-card--df"
        : posKey === "MF"
          ? "player-roster-card--mf"
          : posKey === "FW"
            ? "player-roster-card--fw"
            : "";
  const nat =
    p.nationality
      ? `<span class="player-roster-nat" title="Nationality">${esc(p.nationality)}</span>`
      : "";
  const metaParts = [
    overview && clubName ? clubMeta : "",
    `<span class="player-roster-pos player-roster-pos--${esc(posKey.toLowerCase() || "na")}">${esc(p.pos || "—")}</span>`,
    `<span class="player-roster-role">${esc(p.role ?? "—")}</span>`,
    nat,
    p.displayLastName
      ? `<span class="player-roster-pitch-label" title="Short name shown on pitch lineups">Pitch: ${esc(p.displayLastName)}</span>`
      : "",
    !overview ? clubMeta : "",
  ].filter(Boolean);
  const capBadge = rosterPlayerIsCaptain(p)
    ? `<span class="player-roster-cap" title="Club captain">C</span>`
    : "";
  const flag = p.flag ? `<span class="player-roster-flag" aria-hidden="true">${esc(p.flag)}</span>` : "";
  const igGap = typeof playerHasInstagramLink === "function" ? !playerHasInstagramLink(p) && !p.instagramNone : !String(p.instagram ?? "").trim() && !p.instagramNone;
  const searchHay =
    overview && clubName
      ? `${adminPlayerSearchHaystack(p)} ${clubName}`.toLowerCase()
      : adminPlayerSearchHaystack(p);
  const dragHandle = overview
    ? `<span class="player-roster-crest-slot" aria-hidden="true">${adminTeamCrestHtml(team)}</span>`
    : `<span class="player-drag-handle" title="Drag to reorder squad list" aria-hidden="true">
      <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.6"/><circle cx="10" cy="3" r="1.6"/><circle cx="4" cy="9" r="1.6"/><circle cx="10" cy="9" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/></svg>
    </span>`;
  const actions = overview
    ? `<div class="admin-row-actions player-roster-actions">
        <button type="button" class="mw-btn-ghost players-row-btn" data-edit-player="${esc(p.id)}">Edit</button>
        <button type="button" class="mw-btn-ghost players-row-btn" data-open-player-squad="${esc(p.teamId)}" data-focus-player="${esc(p.id)}" title="Open this club’s squad">Open squad</button>
      </div>`
    : `<div class="admin-row-actions player-roster-actions">
        <button type="button" class="mw-btn-ghost players-row-btn" data-edit-player="${esc(p.id)}">Edit</button>
        <button type="button" class="mw-btn-ghost players-row-btn players-row-btn--transfer" data-transfer-player="${esc(p.id)}" title="Transfer to another club">Transfer</button>
        <button type="button" class="mw-btn-danger players-row-btn" data-del-player="${esc(p.id)}">Remove</button>
      </div>`;
  return `<article class="player-roster-card${overview ? " player-roster-card--overview" : " player-sort-row"} ${posClass}" ${overview ? "" : 'draggable="true"'} data-player-id="${esc(p.id)}" data-team-id="${esc(p.teamId)}" data-pos="${esc(posKey)}" data-ig-gap="${igGap ? "1" : "0"}" data-search="${esc(searchHay)}">
    ${dragHandle}
    <div class="player-roster-body">
      <div class="player-roster-line">
        <span class="player-roster-num${hasJerseyNumber(p.number) ? "" : " player-roster-num--empty"}">${esc(formatJerseyNumber(p.number))}</span>
        <div class="player-roster-copy">
          <div class="admin-player-name-inner">
            ${flag}<strong class="admin-player-name">${esc(stripCaptainSuffix(p.name))}</strong>${capBadge}${adminPlayerInstagramBadge(p)}${igGap ? `<span class="player-roster-ig-gap" title="Instagram missing">No IG</span>` : ""}
          </div>
          <div class="player-roster-meta">${metaParts.join('<span class="player-roster-meta-sep" aria-hidden="true">·</span>')}</div>
        </div>
      </div>
      ${actions}
    </div>
  </article>`;
}

function showLogin(show) {
  const login = $("#loginView");
  const app = $("#appView");
  if (login) login.classList.toggle("admin-hidden", !show);
  if (app) app.classList.toggle("admin-hidden", show);
}

function setSeedLoading(on) {
  $("#seedLoading")?.classList.toggle("admin-hidden", !on);
}

function renderNav() {
  const nav = $("#adminNav");
  if (!nav) return;
  nav.innerHTML = TABS.map(
    (t) =>
      `<button type="button" data-tab="${t.id}" aria-current="${activeTab === t.id ? "page" : "false"}">${esc(t.label)}</button>`,
  ).join("");
  for (const b of nav.querySelectorAll("[data-tab]")) {
    b.addEventListener("click", () => {
      const next = b.getAttribute("data-tab");
      if (next === activeTab) return;
      if (!confirmLeaveLeagueForm()) return;
      if (!confirmLeaveMatchPosWorkspace()) return;
      if (activeTab === "leagues") leagueFormDirty = false;
      if (matchPosWorkspaceDirty()) {
        playerMatchPosDirty = false;
        clubMatchPosDirty = false;
      }
      if (next !== "players" && next !== "league") clearPhase9dContext();
      activeTab = next;
      renderNav();
      renderPanel();
    });
  }
  updateAdminNavArrows();
  requestAnimationFrame(() => {
    updateAdminNavArrows();
    nav.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  });
}

function updateAdminNavArrows() {
  const nav = $("#adminNav");
  const prev = $("#adminNavPrev");
  const next = $("#adminNavNext");
  const wrap = $(".admin-nav-wrap");
  if (!nav || !prev || !next || !wrap) return;

  const desktop = window.matchMedia("(min-width: 992px)").matches;
  wrap.classList.toggle("admin-nav-wrap--scrollable", !desktop);

  if (desktop) {
    prev.disabled = true;
    next.disabled = true;
    return;
  }

  const maxScroll = Math.max(0, nav.scrollWidth - nav.clientWidth);
  const canScroll = maxScroll > 4;
  wrap.classList.toggle("admin-nav-wrap--overflow", canScroll);

  if (!canScroll) {
    prev.disabled = true;
    next.disabled = true;
    return;
  }

  prev.disabled = nav.scrollLeft <= 2;
  next.disabled = nav.scrollLeft >= maxScroll - 2;
}

function bindAdminNavScroll() {
  const nav = $("#adminNav");
  const prev = $("#adminNavPrev");
  const next = $("#adminNavNext");
  if (!nav || nav.dataset.scrollBound === "1") return;
  nav.dataset.scrollBound = "1";

  const scrollStep = () => Math.max(140, Math.round(nav.clientWidth * 0.65));

  prev?.addEventListener("click", () => {
    nav.scrollBy({ left: -scrollStep(), behavior: "smooth" });
  });
  next?.addEventListener("click", () => {
    nav.scrollBy({ left: scrollStep(), behavior: "smooth" });
  });
  nav.addEventListener("scroll", () => updateAdminNavArrows(), { passive: true });
  window.addEventListener("resize", () => updateAdminNavArrows());
  updateAdminNavArrows();
}

function leagueSelect(id = "leagueFilter", value = leagueFilter, fieldClass = "admin-field") {
  const opts = leagues()
    .map((l) => `<option value="${esc(l.id)}"${l.id === value ? " selected" : ""}>${esc(l.name)}</option>`)
    .join("");
  const modern = fieldClass.includes("mw-field");
  if (modern) {
    return `<div class="${fieldClass}"><label for="${id}">League</label><div class="mw-select-wrap"><select id="${id}" class="mw-select">${opts}</select></div></div>`;
  }
  return `<div class="${fieldClass}"><label for="${id}">League</label><div class="mw-select-wrap"><select id="${id}" class="mw-select">${opts}</select></div></div>`;
}

const EXPORT_LOG_KEY = "fc_admin_export_log";
const EXPORT_LOG_MAX = 3;

function readExportLog() {
  try {
    const raw = JSON.parse(localStorage.getItem(EXPORT_LOG_KEY) || "[]");
    return Array.isArray(raw) ? raw.slice(0, EXPORT_LOG_MAX) : [];
  } catch {
    return [];
  }
}

function pushExportLog(kind) {
  const s = state();
  const entry = {
    at: Date.now(),
    kind: kind === "copy" ? "copy" : "download",
    teams: s.teams?.length ?? 0,
    players: s.players?.length ?? 0,
  };
  const next = [entry, ...readExportLog()].slice(0, EXPORT_LOG_MAX);
  try {
    localStorage.setItem(EXPORT_LOG_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
}

function renderExportLogHtml() {
  const log = readExportLog();
  if (!log.length) {
    return `<div class="overview-export-log">
      <p class="overview-export-log__title">Backup safety net</p>
      <p class="overview-export-log__note">No downloads recorded yet. Export <code>data.json</code> before Import or Reset — those replace this browser’s copy and cannot be undone here.</p>
    </div>`;
  }
  const items = log
    .map((e) => {
      const when = new Date(e.at).toLocaleString();
      const iso = new Date(e.at).toISOString();
      const kind = e.kind === "copy" ? "Copied" : "Downloaded";
      return `<li><span>${esc(kind)}</span> <time datetime="${esc(iso)}">${esc(when)}</time></li>`;
    })
    .join("");
  return `<div class="overview-export-log">
    <p class="overview-export-log__title">Last ${log.length} export${log.length === 1 ? "" : "s"}</p>
    <ul>${items}</ul>
    <p class="overview-export-log__note">Import and Reset overwrite local work. Keep these files — there is no automatic version history.</p>
  </div>`;
}

function overviewTmLinkHealth() {
  const allTeams = state().teams ?? [];
  const byLeague = [];
  let linked = 0;
  let missing = 0;
  for (const league of leagues()) {
    const teams = allTeams.filter((t) => t.leagueId === league.id);
    if (!teams.length) continue;
    let leagueMissing = 0;
    let leagueLinked = 0;
    for (const team of teams) {
      const has =
        typeof TransfermarktTeams !== "undefined"
          ? TransfermarktTeams.hasMapping(team)
          : Boolean(team.transfermarktUrl || team.transfermarktId);
      if (has) {
        leagueLinked += 1;
        linked += 1;
      } else {
        leagueMissing += 1;
        missing += 1;
      }
    }
    byLeague.push({
      id: league.id,
      name: league.name,
      total: teams.length,
      linked: leagueLinked,
      missing: leagueMissing,
    });
  }
  return { linked, missing, total: linked + missing, byLeague };
}

function overviewTmHealthHtml() {
  const health = overviewTmLinkHealth();
  if (!health.total) {
    return `<section class="overview-section overview-section--health" aria-labelledby="overviewHealthTitle">
      <div class="overview-section__head">
        <p class="overview-section__eyebrow">Transfermarkt readiness</p>
        <h3 id="overviewHealthTitle" class="overview-section__title">Club links</h3>
      </div>
      <p class="admin-muted mb-0">Add teams first, then paste Transfermarkt club links on the Teams or Players tab.</p>
    </section>`;
  }
  const warn = health.missing > 0;
  const rows = health.byLeague
    .filter((r) => r.missing > 0)
    .slice(0, 8)
    .map(
      (r) =>
        `<li class="overview-health__item">
          <button type="button" class="overview-health__league" data-overview-tm-league="${esc(r.id)}">${esc(r.name)}</button>
          <span class="overview-health__gap">${r.missing} of ${r.total} missing</span>
        </li>`,
    )
    .join("");
  return `<section class="overview-section overview-section--health" aria-labelledby="overviewHealthTitle">
    <div class="overview-section__head">
      <p class="overview-section__eyebrow">Transfermarkt readiness</p>
      <h3 id="overviewHealthTitle" class="overview-section__title">Club links</h3>
    </div>
    <div class="overview-health${warn ? " overview-health--warn" : " overview-health--ok"}">
      <div class="overview-health__summary">
        <strong class="overview-health__count">${health.missing}</strong>
        <span class="overview-health__label">${
          warn
            ? `club${health.missing === 1 ? "" : "s"} still need a Transfermarkt link`
            : "All clubs have a Transfermarkt link"
        }</span>
        <span class="overview-health__meta admin-muted">${health.linked}/${health.total} linked</span>
      </div>
      ${
        warn
          ? `<ul class="overview-health__list">${rows}</ul>
        <div class="overview-health__actions">
          <button type="button" class="mw-btn-ghost" data-overview-tab="teams">Open Teams</button>
          <button type="button" class="mw-btn-ghost" data-overview-tab="players">Open Players</button>
        </div>`
          : `<p class="admin-muted mb-0">Fetch tools on Players, Matchweek, Standings, and Stadiums are ready for every club.</p>`
      }
    </div>
  </section>`;
}

function overviewSyncStatusHtml() {
  const storage =
    typeof FCDataStore.getStorageSafetyStatus === "function"
      ? FCDataStore.getStorageSafetyStatus()
      : { level: "ok", mb: "—", message: "Storage estimate unavailable.", warnAt: 0, highAt: 0 };
  const saveErr =
    typeof FCDataStore.getLastSaveError === "function" ? FCDataStore.getLastSaveError() : null;
  const sync = overviewSyncStatus;
  const loading = overviewSyncStatusLoading;
  const levelClass =
    storage.level === "high" ? "is-high" : storage.level === "warn" ? "is-warn" : "is-ok";
  let syncBody = `<p class="admin-muted mb-0">${
    loading
      ? "Checking data.json / Firebase (read-only)…"
      : "Click <strong>Check sync status</strong> to compare local vs published sources. Counts alone never prove equality."
  }</p>`;
  if (sync && !loading) {
    const d = sync.positionDiffVsJson;
    syncBody = `
      <ul class="overview-sync-list">
        <li><strong>Local</strong> · rev ${esc(String(sync.local?.revision ?? "—"))} · ${sync.local?.positions ?? "—"} positions · ${esc(sync.local?.revisionLabel || "")}</li>
        <li><strong>data.json</strong> · ${
          sync.dataJson?.available
            ? `rev ${esc(String(sync.dataJson.revision))} · ${sync.dataJson.positions} positions`
            : `unavailable (${esc(sync.dataJson?.error || "—")})`
        }</li>
        <li><strong>Firebase</strong> · ${
          sync.firebase?.available
            ? `rev ${esc(String(sync.firebase.revision))} · ${sync.firebase.positions} positions`
            : `not verified (${esc(sync.firebase?.error || "—")})`
        }</li>
        ${
          d
            ? `<li><strong>Position ID diff vs data.json</strong> · shared ${d.shared} · local-only ${d.localOnlyCount} · published-only ${d.publishedOnlyCount} · value diffs ${d.valueDiffCount}</li>`
            : ""
        }
        <li><strong>Verdict</strong> · <code>${esc(sync.verdict || "unknown")}</code></li>
      </ul>
      <div class="overview-sync-msgs">${(sync.messages || []).map((m) => `<p class="mb-0">${esc(m)}</p>`).join("")}</div>`;
  }
  return `
    <section class="overview-card overview-sync" aria-label="Publish and storage status">
      <div class="overview-card__stripe overview-card__stripe--data" aria-hidden="true"></div>
      <div class="overview-card-head">
        <div class="overview-card-head__icon overview-card-head__icon--data" aria-hidden="true"></div>
        <div>
          <h3>Sync &amp; storage health</h3>
          <p>Read-only checks. Never auto-publishes or overwrites newer sources.</p>
        </div>
      </div>
      <div class="overview-storage ${levelClass}">
        <strong>~${esc(String(storage.mb))} MB</strong> estimated local dataset
        <span class="admin-muted"> · soft warn ${Math.round(((storage.warnAt || 0) / 1048576) * 10) / 10} MB / high ${Math.round(((storage.highAt || 0) / 1048576) * 10) / 10} MB (not an exact browser quota)</span>
        <p class="mb-0">${esc(storage.message || "")}</p>
        ${
          saveErr
            ? `<p class="overview-storage__error">Last localStorage save failed (${esc(saveErr.name)}): ${esc(saveErr.message)}. Export a backup if you can; do not assume the last edit persisted.</p>`
            : ""
        }
      </div>
      <div class="overview-sync-body">${syncBody}</div>
      <div class="overview-sync-actions">
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnOverviewSyncCheck"${loading ? " disabled" : ""}>${loading ? "Checking…" : "Check sync status"}</button>
        <button type="button" class="mw-btn-ghost" id="btnOverviewBackup">Download verified backup</button>
      </div>
    </section>`;
}

function panelOverview() {
  const s = state();
  const leagueCount = new Set(s.teams.map((t) => t.leagueId)).size;
  const rev = s.dataRevision ? new Date(s.dataRevision).toLocaleString() : "Built-in seed";
  const storageNote = "Saved in this browser (localStorage) until you export or publish.";
  const firebaseReady = typeof FCFirebase !== "undefined" && FCFirebase.isConfigured();
  const firebaseSignedIn = firebaseReady && FCFirebase.isSignedIn();
  const firebaseStatus = typeof FCFirebase !== "undefined" ? FCFirebase.statusLabel() : "Firebase module not loaded";

  return `
    <div class="overview-page">
      <header class="overview-hero">
        <div class="overview-hero__atmosphere" aria-hidden="true">
          <div class="overview-hero__glow"></div>
          <div class="overview-hero__pitch"></div>
          <div class="overview-hero__markings"></div>
        </div>
        <div class="overview-hero__grid">
          <div class="overview-hero__copy">
            <p class="overview-eyebrow">Matchday control room</p>
            <h2 class="overview-heading">Overview</h2>
            <p class="overview-lead">${storageNote} Publish live with <strong>Firebase</strong> or commit <code>data.json</code> to GitHub.</p>
            <nav class="overview-quicknav" aria-label="Jump to admin section">
              <button type="button" class="overview-quicknav__btn" data-overview-tab="teams">Teams</button>
              <button type="button" class="overview-quicknav__btn" data-overview-tab="players">Players</button>
              <button type="button" class="overview-quicknav__btn" data-overview-tab="matches">Matches</button>
              <button type="button" class="overview-quicknav__btn" data-overview-tab="transfers">Transfers</button>
              <button type="button" class="overview-quicknav__btn" data-overview-tab="historyaudit">Data audit</button>
              <button type="button" class="overview-quicknav__btn" data-overview-tab="settings">Settings</button>
            </nav>
          </div>
          <aside class="overview-hero__aside">
            <div class="overview-hero-badge">
              <span class="overview-hero-badge-label">Last data revision</span>
              <span class="overview-hero-badge-value">${esc(String(rev))}</span>
            </div>
            <div class="overview-status-row">
              <span class="overview-status-chip overview-status-chip--local">Local storage active</span>
              <span class="overview-status-chip overview-status-chip--firebase${firebaseSignedIn ? " is-live" : ""}">${esc(firebaseSignedIn ? "Firebase connected" : "Firebase offline")}</span>
            </div>
          </aside>
        </div>
      </header>

      ${overviewTmHealthHtml()}
      ${overviewSyncStatusHtml()}

      <section class="overview-section" aria-labelledby="overviewStatsTitle">
        <div class="overview-section__head">
          <p class="overview-section__eyebrow">Squad snapshot</p>
          <h3 id="overviewStatsTitle" class="overview-section__title">Database counts</h3>
        </div>
        <div class="row g-2 g-md-3 overview-stats">
          <div class="col-6 col-xl-3">
            <article class="overview-stat overview-stat--teams h-100">
              <span class="overview-stat-icon overview-stat-icon--teams" aria-hidden="true"></span>
              <div class="overview-stat-body">
                <span class="overview-stat-num">${s.teams.length}</span>
                <span class="overview-stat-label">Teams</span>
              </div>
            </article>
          </div>
          <div class="col-6 col-xl-3">
            <article class="overview-stat overview-stat--players h-100">
              <span class="overview-stat-icon overview-stat-icon--players" aria-hidden="true"></span>
              <div class="overview-stat-body">
                <span class="overview-stat-num">${s.players.length}</span>
                <span class="overview-stat-label">Players</span>
              </div>
            </article>
          </div>
          <div class="col-6 col-xl-3">
            <article class="overview-stat overview-stat--matches h-100">
              <span class="overview-stat-icon overview-stat-icon--matches" aria-hidden="true"></span>
              <div class="overview-stat-body">
                <span class="overview-stat-num">${s.matches.length}</span>
                <span class="overview-stat-label">Matches</span>
              </div>
            </article>
          </div>
          <div class="col-6 col-xl-3">
            <article class="overview-stat overview-stat--leagues h-100">
              <span class="overview-stat-icon overview-stat-icon--leagues" aria-hidden="true"></span>
              <div class="overview-stat-body">
                <span class="overview-stat-num">${leagueCount}</span>
                <span class="overview-stat-label">Leagues active</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section class="overview-section overview-section--publish" aria-labelledby="overviewPublishTitle">
        <div class="overview-section__head">
          <p class="overview-section__eyebrow">Go live</p>
          <h3 id="overviewPublishTitle" class="overview-section__title">Publish</h3>
          <p class="overview-compare"><strong>Firebase</strong> = instant live sync, no deploy step. <strong>GitHub</strong> = free static hosting, ~2–5 min to go live. Use Firebase day-to-day; use GitHub when you want the repo itself to be the source of truth.</p>
        </div>
        <div class="overview-layout">
        <section class="overview-card overview-publish overview-publish--github">
          <div class="overview-card__stripe overview-card__stripe--github" aria-hidden="true"></div>
          <div class="overview-card-head">
            <div class="overview-card-head__icon overview-card-head__icon--github" aria-hidden="true"></div>
            <div>
              <div class="overview-card-head__title-row">
                <h3>Publish to GitHub</h3>
                <span class="overview-rec-pill overview-rec-pill--github">Static hosting</span>
              </div>
              <p>Visitors load <code>data.json</code> from your repo — not <code>app.js</code>.</p>
            </div>
          </div>
          <ol class="overview-steps">
            <li><span class="overview-step-n">1</span><span>Edit squads, matchweek &amp; transfers in admin tabs</span></li>
            <li><span class="overview-step-n">2</span><span>Download <strong>data.json</strong> below</span></li>
            <li><span class="overview-step-n">3</span><span>Upload or <code>git push</code> to SquadCentral repo</span></li>
            <li><span class="overview-step-n">4</span><span>Wait 2–5 min · test live site in Incognito</span></li>
          </ol>
          <a class="overview-doc-link" href="./DATA.md" target="_blank" rel="noopener">Read DATA.md guide →</a>
        </section>

        <section class="overview-card overview-publish overview-publish--firebase" id="firebasePublishCard">
          <div class="overview-card__stripe overview-card__stripe--firebase" aria-hidden="true"></div>
          <div class="overview-card-head">
            <div class="overview-card-head__icon overview-card-head__icon--cloud" aria-hidden="true"></div>
            <div>
              <div class="overview-card-head__title-row">
                <h3>Publish to Firebase</h3>
                <span class="overview-rec-pill">Recommended</span>
              </div>
              <p>Push live data to Firestore — visitors sync instantly without a git deploy.</p>
            </div>
          </div>
          <p class="overview-firebase-status" id="firebaseStatus">${esc(firebaseStatus)}</p>
          ${
            firebaseReady
              ? `
          <div class="row g-2 mb-3${firebaseSignedIn ? " admin-hidden" : ""}" id="firebaseSignInBlock">
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="firebaseEmail">Firebase admin email</label>
                <input id="firebaseEmail" class="mw-input" type="email" autocomplete="username" placeholder="admin@example.com" />
              </div>
            </div>
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="firebasePassword">Password</label>
                <input id="firebasePassword" class="mw-input" type="password" autocomplete="current-password" placeholder="••••••••" />
              </div>
            </div>
            <div class="col-12 col-sm-auto">
              <button type="button" class="mw-btn-primary w-100" id="btnFirebaseSignIn">Sign in to Firebase</button>
            </div>
          </div>
          <div class="row g-2 overview-actions${firebaseSignedIn ? "" : " admin-hidden"}" id="firebaseSignedInBlock">
            <div class="col-12 col-md-6">
              <button type="button" class="overview-action overview-action--primary w-100" id="btnPublishFirebase">
                <span class="overview-action-icon overview-action-icon--cloud" aria-hidden="true"></span>
                <span class="overview-action-text">
                  <strong>Publish live to Firebase</strong>
                  <small>Updates Firestore published/site</small>
                </span>
              </button>
            </div>
            <div class="col-12 col-md-6">
              <button type="button" class="overview-action w-100" id="btnFirebaseSignOut">
                <span class="overview-action-icon overview-action-icon--signout" aria-hidden="true"></span>
                <span class="overview-action-text">
                  <strong>Sign out of Firebase</strong>
                  <small>${esc(FCFirebase.currentUser()?.email ?? "")}</small>
                </span>
              </button>
            </div>
          </div>`
              : `
          <ol class="overview-steps">
            <li><span class="overview-step-n">1</span><span>Register the web app in Firebase Console (project <strong>squadcentral-12a3d</strong>)</span></li>
            <li><span class="overview-step-n">2</span><span>Paste config into <code>firebase-config.js</code> and set <code>enabled: true</code></span></li>
            <li><span class="overview-step-n">3</span><span>Enable Firestore + Email/Password auth</span></li>
          </ol>
          <a class="overview-doc-link" href="./FIREBASE.md" target="_blank" rel="noopener">Read FIREBASE.md setup guide →</a>`
          }
        </section>
        </div>
      </section>

      <section class="overview-section overview-section--data" aria-labelledby="overviewDataTitle">
        <div class="overview-section__head">
          <p class="overview-section__eyebrow">This device</p>
          <h3 id="overviewDataTitle" class="overview-section__title">Data actions</h3>
        </div>
        <section class="overview-card overview-data">
          <div class="overview-card__stripe overview-card__stripe--data" aria-hidden="true"></div>
          <div class="overview-card-head">
            <div class="overview-card-head__icon overview-card-head__icon--data" aria-hidden="true"></div>
            <div>
              <h3>Local copy</h3>
              <p>Export, import, or reset the data saved in this browser.</p>
            </div>
          </div>
          <div class="row g-2 overview-actions">
            <div class="col-12 col-md-6">
              <button type="button" class="overview-action overview-action--primary w-100" id="btnExport">
                <span class="overview-action-icon overview-action-icon--download" aria-hidden="true"></span>
                <span class="overview-action-text">
                  <strong>Download data.json</strong>
                  <small>For GitHub Pages &amp; backup</small>
                </span>
              </button>
            </div>
            <div class="col-12 col-md-6">
              <button type="button" class="overview-action w-100" id="btnExportCopy">
                <span class="overview-action-icon overview-action-icon--copy" aria-hidden="true"></span>
                <span class="overview-action-text">
                  <strong>Copy JSON</strong>
                  <small>Paste into data.json manually</small>
                </span>
              </button>
            </div>
            <div class="col-12 col-md-6">
              <button type="button" class="overview-action w-100" id="btnImport">
                <span class="overview-action-icon overview-action-icon--upload" aria-hidden="true"></span>
                <span class="overview-action-text">
                  <strong>Import JSON</strong>
                  <small>Restore from a backup file</small>
                </span>
              </button>
            </div>
          </div>
          <div class="overview-danger-zone">
            <p class="overview-danger-zone__label">Destructive</p>
            <button type="button" class="overview-action overview-action--danger w-100" id="btnReset">
              <span class="overview-action-icon overview-action-icon--reset" aria-hidden="true"></span>
              <span class="overview-action-text">
                <strong>Reset to published seed</strong>
                <small>Wipes local overrides — confirmation required</small>
              </span>
            </button>
            <div class="overview-reset-confirm admin-hidden" id="resetConfirmCard">
              <p class="overview-reset-confirm__lead"><strong>This cannot be undone in admin.</strong> Reset restores the published seed and deletes local edits in this browser.</p>
              ${
                readExportLog().length
                  ? `<p class="overview-reset-confirm__warn">Last export on file: ${esc(new Date(readExportLog()[0].at).toLocaleString())}. Keep that file if you might need these edits.</p>`
                  : `<p class="overview-reset-confirm__warn">No download is recorded on this device. Export <code>data.json</code> first if you might need these edits.</p>`
              }
              <div class="overview-reset-confirm__actions">
                <button type="button" class="overview-reset-confirm__go" id="btnResetConfirm">Yes, reset everything</button>
                <button type="button" class="overview-reset-confirm__cancel" id="btnResetCancel">Cancel</button>
              </div>
            </div>
          </div>
          ${renderExportLogHtml()}
        </section>
      </section>

      <section class="overview-card overview-import admin-hidden" id="importCard">
        <div class="overview-card-head">
          <h3>Import JSON</h3>
          <p>Paste exported data below. Validate first — current local data is kept until you confirm Apply. Use a downloaded backup if you might need to revert.</p>
        </div>
        <div class="admin-field">
          <textarea id="importText" class="overview-import-area" placeholder='{ "version": 1, "teams": […], … }'></textarea>
        </div>
        <div id="importPreview" class="overview-import-preview admin-muted">${
          overviewImportPreview
            ? `Validated · rev ${esc(String(overviewImportPreview.dataRevision))} · players ${overviewImportPreview.players} · matches ${overviewImportPreview.matches} · positions ${overviewImportPreview.playerMatchPositions}`
            : "Click Validate backup to preview totals before applying."
        }</div>
        <div class="overview-import-actions">
          <button type="button" class="admin-btn ghost" id="btnImportValidate">Validate backup</button>
          <button type="button" class="admin-btn primary" id="btnImportConfirm" ${overviewImportPreview ? "" : "disabled"}>Apply import</button>
          <button type="button" class="admin-btn ghost" id="btnImportCancel">Cancel</button>
        </div>
      </section>
    </div>
  `;
}

const PLAYER_ROLE_ORDER = ["GK", "CB", "RB", "LB", "RM", "LM", "DM", "CM", "AM", "RAM", "LAM", "RW", "LW", "CF"];
const PLAYER_ROLE_ALIASES = {
  ST: "CF",
  SS: "CF",
  CDM: "DM",
  DMF: "DM",
  CAM: "AM",
  AMF: "AM",
  CMF: "CM",
  LCB: "CB",
  RCB: "CB",
};
const PLAYER_ROLE_POS = {
  GK: "GK",
  CB: "DF",
  RB: "DF",
  LB: "DF",
  RWB: "DF",
  LWB: "DF",
  SW: "DF",
  WB: "DF",
  DF: "DF",
  DM: "MF",
  CM: "MF",
  AM: "MF",
  RM: "MF",
  LM: "MF",
  RAM: "MF",
  LAM: "MF",
  MF: "MF",
  RW: "FW",
  LW: "FW",
  CF: "FW",
  RF: "FW",
  LF: "FW",
  FW: "FW",
};

function canonicalPlayingRole(raw) {
  const t = String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!t) return "";
  return PLAYER_ROLE_ALIASES[t] || t;
}

function posForPlayingRole(role) {
  const r = canonicalPlayingRole(role);
  return PLAYER_ROLE_POS[r] || "";
}

function playerRoleRank(p) {
  const role = String(p.role ?? "").trim().toUpperCase();
  const idx = PLAYER_ROLE_ORDER.indexOf(role);
  if (idx !== -1) return idx;
  const pos = String(p.pos ?? "").trim().toUpperCase();
  const posFallback = { GK: 0, DF: 3, MF: 8, FW: 10 };
  return posFallback[pos] ?? PLAYER_ROLE_ORDER.length;
}

function comparePlayerOrder(a, b) {
  const ao = a.sortOrder ?? 1e9;
  const bo = b.sortOrder ?? 1e9;
  if (ao !== bo) return ao - bo;
  const roleCmp = playerRoleRank(a) - playerRoleRank(b);
  if (roleCmp !== 0) return roleCmp;
  const an = Number(a.number);
  const bn = Number(b.number);
  const aNum = Number.isFinite(an) && an > 0 ? an : 999;
  const bNum = Number.isFinite(bn) && bn > 0 ? bn : 999;
  return aNum - bNum || String(a.name).localeCompare(b.name);
}

function playersForTeam(teamId) {
  return state().players.filter((p) => p.teamId === teamId).sort(comparePlayerOrder);
}

function clearTmSyncState() {
  tmSyncState = null;
}

const TM_SQUAD_IGNORE_KEY = "fc_tm_squad_ignore_v1";

function readTmSquadIgnoreStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(TM_SQUAD_IGNORE_KEY) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function writeTmSquadIgnoreStore(store) {
  try {
    localStorage.setItem(TM_SQUAD_IGNORE_KEY, JSON.stringify(store));
  } catch {
    /* quota */
  }
}

function emptyTmSquadIgnoreLists() {
  return { add: [], remove: [], update: [] };
}

function loadTmSquadIgnore(teamId) {
  if (!teamId) return emptyTmSquadIgnoreLists();
  const rec = readTmSquadIgnoreStore()[teamId];
  return {
    add: Array.isArray(rec?.add) ? rec.add.filter((x) => x?.key) : [],
    remove: Array.isArray(rec?.remove) ? rec.remove.filter((x) => x?.id) : [],
    update: Array.isArray(rec?.update) ? rec.update.filter((x) => x?.id) : [],
  };
}

function saveTmSquadIgnore(teamId, lists) {
  if (!teamId) return;
  const store = readTmSquadIgnoreStore();
  const next = {
    add: (lists?.add ?? []).filter((x) => x?.key),
    remove: (lists?.remove ?? []).filter((x) => x?.id),
    update: (lists?.update ?? []).filter((x) => x?.id),
  };
  const prev = JSON.stringify(store[teamId] ?? emptyTmSquadIgnoreLists());
  const nextStr = JSON.stringify(next);
  if (prev === nextStr) return;
  if (!next.add.length && !next.remove.length && !next.update.length) delete store[teamId];
  else store[teamId] = next;
  writeTmSquadIgnoreStore(store);
}

function tmSquadIgnoreSets(lists) {
  return {
    ignoredAdd: new Set((lists?.add ?? []).map((x) => x.key)),
    ignoredRemove: new Set((lists?.remove ?? []).map((x) => String(x.id))),
    ignoredUpdate: new Set((lists?.update ?? []).map((x) => String(x.id))),
  };
}

function tmSquadIgnoreCount(listsOrState) {
  if (!listsOrState) return 0;
  if (listsOrState.ignoredAdd || listsOrState.ignoredRemove || listsOrState.ignoredUpdate) {
    return (
      (listsOrState.ignoredAdd?.size ?? 0) +
      (listsOrState.ignoredRemove?.size ?? 0) +
      (listsOrState.ignoredUpdate?.size ?? 0)
    );
  }
  return (listsOrState.add?.length ?? 0) + (listsOrState.remove?.length ?? 0) + (listsOrState.update?.length ?? 0);
}

function tmSquadIgnoreSnap(player) {
  const n = Number(player?.number);
  return {
    number: Number.isFinite(n) && n > 0 ? Math.trunc(n) : null,
    pos: String(player?.pos ?? "").trim().toUpperCase() || "",
  };
}

function tmSquadIgnoreSnapMatches(entry, live) {
  // Legacy ignores (before jersey/pos tracking) expire only on leave.
  if (!entry?.tracked) return true;
  if (!live) return false;
  const liveSnap = tmSquadIgnoreSnap(live);
  const entryNum = entry.number == null || entry.number === "" ? null : Number(entry.number);
  const storedNum = Number.isFinite(entryNum) && entryNum > 0 ? Math.trunc(entryNum) : null;
  const storedPos = String(entry.pos ?? "").trim().toUpperCase();
  return storedNum === liveSnap.number && storedPos === liveSnap.pos;
}

function pruneTmSquadIgnore(teamId, { tmPlayers = null, diff = null } = {}) {
  const lists = loadTmSquadIgnore(teamId);
  const roster = playersForTeam(teamId);
  const rosterById = new Map(roster.map((p) => [String(p.id), p]));
  const rosterIds = new Set(rosterById.keys());

  let add = lists.add;
  if (Array.isArray(tmPlayers)) {
    const tmByKey = new Map();
    for (const p of tmPlayers) {
      const key = tmSyncNameKey(p.name);
      if (key && !tmByKey.has(key)) tmByKey.set(key, p);
    }
    add = lists.add.filter((x) => {
      const live = tmByKey.get(x.key);
      if (!live) return false;
      return tmSquadIgnoreSnapMatches(x, live);
    });
  }

  const remove = lists.remove.filter((x) => {
    const live = rosterById.get(String(x.id));
    if (!live) return false;
    return tmSquadIgnoreSnapMatches(x, live);
  });

  let update = lists.update.filter((x) => {
    const live = rosterById.get(String(x.id));
    if (!live) return false;
    if (!tmSquadIgnoreSnapMatches(x, live)) return false;
    return true;
  });

  if (diff?.toUpdate) {
    const updateById = new Map(
      diff.toUpdate
        .filter((row) => row?.local?.id)
        .map((row) => [String(row.local.id), row]),
    );
    update = update.filter((x) => {
      const row = updateById.get(String(x.id));
      if (!row) return false;
      if (x.tracked && row.tm) {
        const tmEntry = {
          tracked: true,
          number: x.tmNumber,
          pos: x.tmPos,
        };
        if (!tmSquadIgnoreSnapMatches(tmEntry, row.tm)) return false;
      }
      return true;
    });
  }

  const next = { add, remove, update };
  saveTmSquadIgnore(teamId, next);
  return next;
}

function applyTmSquadIgnoreToState(teamId, extra = {}) {
  if (!tmSyncState) return emptyTmSquadIgnoreLists();
  const lists = pruneTmSquadIgnore(teamId, extra);
  Object.assign(tmSyncState, tmSquadIgnoreSets(lists));
  return lists;
}

function tmSquadNameTokensContained(aName, bName) {
  const a = String(tmSyncNameKey(aName) || "")
    .split(/\s+/)
    .filter(Boolean);
  const b = String(tmSyncNameKey(bName) || "")
    .split(/\s+/)
    .filter(Boolean);
  if (!a.length || !b.length) return false;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  return shorter.every((token) => longer.includes(token));
}

function tmSquadLikelySamePlayer(tm, local) {
  if (!tm || !local) return false;
  const tmNum = Number(tm.number);
  const localNum = Number(local.number);
  if (!Number.isFinite(tmNum) || tmNum <= 0 || tmNum !== localNum) return false;
  return tmSquadNameTokensContained(tm.name, local.name);
}

function tmSyncNameKey(name) {
  return typeof TransfermarktSync !== "undefined"
    ? TransfermarktSync.normalizeNameKey(name)
    : String(name ?? "")
        .toLowerCase()
        .trim();
}

function getTmSyncVisibleDiff(teamId = playerTeamFilter) {
  if (!tmSyncState?.diff) return null;
  if (tmSyncState.teamId && teamId && tmSyncState.teamId !== teamId) return null;
  const ignoreAdd = tmSyncState.ignoredAdd ?? new Set();
  const ignoreRemove = tmSyncState.ignoredRemove ?? new Set();
  const ignoreUpdate = tmSyncState.ignoredUpdate ?? new Set();
  const toAdd = tmSyncState.diff.toAdd.filter((tm) => !ignoreAdd.has(tmSyncNameKey(tm.name)));
  const toRemove = tmSyncState.diff.toRemove.filter((p) => !ignoreRemove.has(String(p.id)));
  const toUpdate = (tmSyncState.diff.toUpdate ?? []).filter(
    (row) => !ignoreUpdate.has(String(row.local?.id)),
  );
  return { ...tmSyncState.diff, toAdd, toRemove, toUpdate };
}

function tmSyncAvailableForTeam(team) {
  return typeof TransfermarktTeams !== "undefined" && TransfermarktTeams.hasMapping(team);
}

function tmSyncLocalProxyReady() {
  return typeof TransfermarktSync !== "undefined" && TransfermarktSync.isLocalProxyHost?.();
}

function resolveTmCompetitionId(leagueId = leagueFilter) {
  if (typeof TransfermarktTeams === "undefined") return null;
  const meta = FCDataStore.getLeagueMeta(leagueId);
  return TransfermarktTeams.competitionIdForLeague?.(leagueId, meta) || null;
}

function matchTmClubNameToLocal(tmClubId, tmClubName, teams) {
  if (typeof TransfermarktSync !== "undefined" && TransfermarktSync.matchTmClubToLocalTeam) {
    const mapped = teams.map((t) => ({
      ...t,
      clubId: typeof TransfermarktTeams !== "undefined" ? TransfermarktTeams.clubIdForTeam(t) : null,
    }));
    return TransfermarktSync.matchTmClubToLocalTeam(tmClubId, tmClubName, mapped);
  }
  const name = String(tmClubName ?? "").trim();
  if (!name) return null;
  return (
    teams.find((t) => t.name === name) ||
    teams.find((t) => String(t.name).toLowerCase() === name.toLowerCase()) ||
    null
  );
}

function looksLikeHtmlToast(msg) {
  const s = String(msg ?? "").trim().slice(0, 80).toLowerCase();
  return s.startsWith("<!doctype") || s.startsWith("<html") || s.includes("<head");
}

function tmUrlValueForTeam(team) {
  if (!team) return "";
  if (team.transfermarktUrl) return String(team.transfermarktUrl);
  const id = typeof TransfermarktTeams !== "undefined" ? TransfermarktTeams.clubIdForTeam(team) : null;
  return id ? `https://www.transfermarkt.com/-/startseite/verein/${id}` : "";
}

function saveTeamTransfermarktLink(team, urlRaw) {
  if (!team?.id) return { ok: false, message: "Select a team first" };
  if (typeof TransfermarktTeams === "undefined") {
    return { ok: false, message: "Transfermarkt module failed to load" };
  }
  const stored = state().teams.find((t) => t.id === team.id);
  if (!stored) return { ok: false, message: "Team not found" };
  const url = String(urlRaw ?? "").trim();
  if (!url) {
    delete stored.transfermarktUrl;
    delete stored.transfermarktId;
    FCDataStore.upsertTeam(stored);
    syncToAppArrays();
    return { ok: true, message: "Custom Transfermarkt link cleared", clubId: null };
  }
  const clubId = TransfermarktTeams.parseClubIdFromUrl(url);
  if (!clubId) {
    return {
      ok: false,
      message: "Paste a Transfermarkt club URL that contains /verein/123 (or just the club id number)",
    };
  }
  stored.transfermarktUrl = url;
  stored.transfermarktId = clubId;
  FCDataStore.upsertTeam(stored);
  syncToAppArrays();
  return { ok: true, message: `Saved Transfermarkt club #${clubId}`, clubId };
}

function tmSyncUpdateMeta(row) {
  const tm = row?.tm ?? {};
  const changes = (row?.changes ?? []).join(", ");
  return [
    tm.number != null ? `#${tm.number}` : "No #",
    tm.role || tm.pos || "",
    tm.nationality || "",
    changes ? `update ${changes}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function tmSyncStatusHtml(team, teamId) {
  if (!teamId || !team) {
    return `<span class="players-tm-sync__hint admin-muted">Select a team to compare with Transfermarkt.</span>`;
  }
  if (!tmSyncAvailableForTeam(team)) {
    return `<span class="players-tm-sync__hint admin-muted">Paste a Transfermarkt club link below (page with <code>/verein/…</code>), then Save link.</span>`;
  }
  if (!tmSyncLocalProxyReady()) {
    return `<span class="players-tm-sync__hint admin-muted">Use <strong>serve.bat</strong> on your computer for Transfermarkt Refresh — it cannot run on phone / GitHub Pages.</span>`;
  }
  if (!tmSyncState || (tmSyncState.teamId && tmSyncState.teamId !== teamId)) {
    return `<span class="players-tm-sync__hint admin-muted">Compare your squad with Transfermarkt and apply add/remove/sync suggestions.</span>`;
  }
  const diff = getTmSyncVisibleDiff(teamId) ?? tmSyncState.diff;
  const parts = [
    `${diff.tmTotal} on Transfermarkt`,
    `${diff.localTotal} in Squad Central`,
    `${diff.matched} matched`,
  ];
  if (diff.toAdd.length) parts.push(`${diff.toAdd.length} to add`);
  if (diff.toRemove.length) parts.push(`${diff.toRemove.length} to remove`);
  if ((diff.toUpdate ?? []).length) parts.push(`${diff.toUpdate.length} details to sync`);
  const ignored = tmSquadIgnoreCount(tmSyncState);
  if (ignored) parts.push(`${ignored} ignored for this club`);
  return `<span class="players-tm-sync__hint">${esc(parts.join(" · "))}</span>`;
}

function tmSyncPanelHtml(team, teamId) {
  if (!teamId || !team) return "";

  const syncForTeam = tmSyncState && (!tmSyncState.teamId || tmSyncState.teamId === teamId);
  if (syncForTeam) {
    applyTmSquadIgnoreToState(teamId, { tmPlayers: tmSyncState.tmPlayers, diff: tmSyncState.diff });
  } else {
    pruneTmSquadIgnore(teamId);
  }

  const diff = getTmSyncVisibleDiff(teamId);
  const hasDiff =
    diff && (diff.toAdd.length || diff.toRemove.length || (diff.toUpdate ?? []).length);
  const emptyMsg =
    syncForTeam && tmSyncState && !hasDiff
      ? `<p class="players-tm-sync__empty admin-muted mb-0">${
          tmSquadIgnoreCount(tmSyncState)
            ? "No open suggestions — ignored players stay hidden until they leave, or jersey / position changes."
            : "Squad matches Transfermarkt — no changes suggested."
        }</p>`
      : "";

  const todayIso = new Date().toISOString().slice(0, 10);
  const addRows =
    diff?.toAdd
      .map(
        (tm) => {
          const key = tmSyncNameKey(tm.name);
          return `<li class="players-tm-sync__item players-tm-sync__item--add" data-tm-item="add">
        <div class="players-tm-sync__main">
          <div class="players-tm-sync__copy">
            <strong>${esc(tm.name)}</strong>
            <span class="players-tm-sync__meta">${tm.number != null ? `#${esc(tm.number)}` : "No #"} · ${esc(tm.role)} · ${esc(tm.nationality || "—")}</span>
          </div>
          <div class="players-tm-sync__actions">
            <button type="button" class="mw-btn-primary players-tm-sync__apply" data-tm-add-open="${esc(key)}">Add…</button>
            <button type="button" class="players-tm-sync__dismiss" data-tm-ignore-add="${esc(key)}" title="Hide on future Refresh until leave, or jersey / position changes" aria-label="Ignore add suggestion">Ignore</button>
          </div>
        </div>
        <div class="players-tm-sync__transfer admin-hidden" data-tm-add-panel="${esc(key)}" hidden>
          <p class="players-tm-sync__transfer-lead mb-0">Add to squad and log a transfer</p>
          <div class="players-tm-sync__cats" role="radiogroup" aria-label="Transfer type">
            <button type="button" class="players-tm-sync__cat is-active" data-tm-cat="in" aria-pressed="true">Transfer In</button>
            <button type="button" class="players-tm-sync__cat" data-tm-cat="promoted" aria-pressed="false">Promoted</button>
            <button type="button" class="players-tm-sync__cat" data-tm-cat="loanReturn" aria-pressed="false">Loan Return</button>
          </div>
          <div class="players-tm-sync__fields">
            <label class="players-tm-sync__field">
              <span data-tm-club-label>From</span>
              <input class="mw-input" data-tm-other-club type="text" placeholder="Previous club" autocomplete="off" />
            </label>
            <label class="players-tm-sync__field" data-tm-fee-wrap>
              <span>Fee</span>
              <input class="mw-input" data-tm-fee type="text" placeholder="€5m / Free" autocomplete="off" />
            </label>
            <label class="players-tm-sync__field">
              <span>Date</span>
              <input class="mw-input" data-tm-date type="date" value="${esc(todayIso)}" />
            </label>
          </div>
          <div class="players-tm-sync__transfer-actions">
            <button type="button" class="mw-btn-primary players-tm-sync__apply" data-tm-add-confirm="${esc(key)}">Add + transfer</button>
            <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-add-squad-only="${esc(key)}">Squad only</button>
            <button type="button" class="players-tm-sync__dismiss" data-tm-add-cancel="${esc(key)}">Cancel</button>
          </div>
        </div>
      </li>`;
        },
      )
      .join("") ?? "";

  const removeRows =
    diff?.toRemove
      .map(
        (p) => `<li class="players-tm-sync__item players-tm-sync__item--remove" data-tm-item="remove">
        <div class="players-tm-sync__main">
          <div class="players-tm-sync__copy">
            <strong>${esc(stripCaptainSuffix(p.name))}</strong>
            <span class="players-tm-sync__meta">#${esc(p.number)} · ${esc(p.role ?? p.pos)}</span>
          </div>
          <div class="players-tm-sync__actions">
            <button type="button" class="mw-btn-danger players-tm-sync__apply" data-tm-remove-open="${esc(p.id)}">Remove…</button>
            <button type="button" class="players-tm-sync__dismiss" data-tm-ignore-remove="${esc(p.id)}" title="Hide on future Refresh until leave, or jersey / position changes" aria-label="Ignore remove suggestion">Ignore</button>
          </div>
        </div>
        <div class="players-tm-sync__transfer admin-hidden" data-tm-remove-panel="${esc(p.id)}" hidden>
          <p class="players-tm-sync__transfer-lead mb-0">Remove from squad and log a departure</p>
          <div class="players-tm-sync__cats" role="radiogroup" aria-label="Departure type">
            <button type="button" class="players-tm-sync__cat is-active" data-tm-cat="out" aria-pressed="true">Transfer Out</button>
            <button type="button" class="players-tm-sync__cat" data-tm-cat="loanRecall" aria-pressed="false">Recall</button>
          </div>
          <div class="players-tm-sync__fields">
            <label class="players-tm-sync__field">
              <span data-tm-club-label>To</span>
              <input class="mw-input" data-tm-other-club type="text" placeholder="Destination club" autocomplete="off" />
            </label>
            <label class="players-tm-sync__field" data-tm-fee-wrap>
              <span>Fee</span>
              <input class="mw-input" data-tm-fee type="text" placeholder="€5m / Loan / Released" autocomplete="off" />
            </label>
            <label class="players-tm-sync__field">
              <span>Date</span>
              <input class="mw-input" data-tm-date type="date" value="${esc(todayIso)}" />
            </label>
          </div>
          <div class="players-tm-sync__transfer-actions">
            <button type="button" class="mw-btn-danger players-tm-sync__apply" data-tm-remove-confirm="${esc(p.id)}">Remove + transfer</button>
            <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-remove-squad-only="${esc(p.id)}">Squad only</button>
            <button type="button" class="players-tm-sync__dismiss" data-tm-remove-cancel="${esc(p.id)}">Cancel</button>
          </div>
        </div>
      </li>`,
      )
      .join("") ?? "";

  const updateRows =
    (diff?.toUpdate ?? [])
      .map(
        (row) => `<li class="players-tm-sync__item players-tm-sync__item--update">
        <div class="players-tm-sync__main">
          <div class="players-tm-sync__copy">
            <strong>${esc(stripCaptainSuffix(row.local.name))}</strong>
            <span class="players-tm-sync__meta">${esc(tmSyncUpdateMeta(row))}</span>
          </div>
          <div class="players-tm-sync__actions">
            <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-sync-id="${esc(row.local.id)}">Sync</button>
            <button type="button" class="players-tm-sync__dismiss" data-tm-ignore-update="${esc(row.local.id)}" title="Hide on future Refresh until leave, or jersey / position changes" aria-label="Ignore detail sync">Ignore</button>
          </div>
        </div>
      </li>`,
      )
      .join("") ?? "";

  const localReady = tmSyncLocalProxyReady();
  const canRefresh = localReady && tmSyncAvailableForTeam(team);
  const savedUrl = esc(tmUrlValueForTeam(team));
  const bulkBar =
    hasDiff
      ? `<div class="players-tm-sync__bulk">
          ${diff.toAdd.length ? `<button type="button" class="mw-btn-primary players-auto-btn" id="btnTmAddAll">Add all (${diff.toAdd.length})</button>` : ""}
          ${(diff.toUpdate ?? []).length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmSyncAll">Sync details (${diff.toUpdate.length})</button>` : ""}
          ${diff.toRemove.length ? `<button type="button" class="mw-btn-danger players-auto-btn" id="btnTmRemoveAll">Remove all (${diff.toRemove.length})</button>` : ""}
        </div>`
      : "";

  return `
    <div class="players-tm-sync" id="playersTmSync">
      <div class="players-tm-sync__link-row">
        <div class="mw-field players-tm-sync__link-field">
          <label for="teamTmUrl">Transfermarkt club link</label>
          <input id="teamTmUrl" class="mw-input admin-url-input players-tm-url" type="url" inputmode="url" placeholder="https://www.transfermarkt.com/…/verein/11" value="${savedUrl}" title="${savedUrl || "Paste a Transfermarkt club URL"}" autocomplete="off" spellcheck="false" />
        </div>
        <button type="button" class="mw-btn-ghost players-auto-btn" id="btnSaveTmUrl">Save link</button>
      </div>
      <div class="players-tm-sync__head">
        <div class="players-toolbar-actions">
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmRefresh"${canRefresh ? "" : " disabled"} title="${canRefresh ? "Fetch Transfermarkt squad" : localReady ? "Save a valid Transfermarkt link first" : "Only available via serve.bat on your computer"}">Refresh from Transfermarkt</button>
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmRefreshLeague"${
            localReady && !tmLeagueRefreshBusy ? "" : " disabled"
          } title="${
            localReady
              ? "Compare every club in this league that has a Transfermarkt link, then add + sync details"
              : "Only available via serve.bat on your computer"
          }">${tmLeagueRefreshBusy ? "Refreshing league…" : "Refresh all clubs"}</button>
        </div>
        <span class="players-tm-sync__status" id="playersTmSyncStatus">${tmSyncStatusHtml(team, teamId)}</span>
      </div>
      ${bulkBar}
      <div class="players-tm-sync__body${hasDiff || emptyMsg ? "" : " admin-hidden"}" id="playersTmSyncBody">
        ${
          hasDiff
            ? `<div class="players-tm-sync__cols${(diff.toUpdate ?? []).length ? " players-tm-sync__cols--3" : ""}">
          <div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">On Transfermarkt — add to squad</h4>
            <ul class="players-tm-sync__list">${addRows || `<li class="players-tm-sync__none admin-muted">None</li>`}</ul>
          </div>
          ${
            (diff.toUpdate ?? []).length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Matched — sync details</h4>
            <ul class="players-tm-sync__list">${updateRows || `<li class="players-tm-sync__none admin-muted">None</li>`}</ul>
          </div>`
              : ""
          }
          <div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Not on Transfermarkt — remove from squad</h4>
            <ul class="players-tm-sync__list">${removeRows || `<li class="players-tm-sync__none admin-muted">None</li>`}</ul>
          </div>
        </div>`
            : emptyMsg
        }
      </div>
      <p class="mw-field-note admin-muted players-tm-sync__ignore-hint">Add… logs Transfer In / Promoted / Loan Return with the squad add. Remove… logs Transfer Out / Recall with the squad remove. Ignore only hides a suggestion until leave, or jersey / position changes.</p>
    </div>`;
}

function nextFreeJerseyNumber(teamId, excludePlayerId = null) {
  const used = new Set(
    playersForTeam(teamId)
      .filter((p) => p.id !== excludePlayerId)
      .map((p) => Number(p.number))
      .filter((n) => Number.isFinite(n) && n > 0),
  );
  for (let n = 1; n <= 99; n++) {
    if (!used.has(n)) return n;
  }
  return null;
}

function rosterPlayerByLooseName(teamId, name) {
  const exact = rosterPlayerByName(teamId, name);
  if (exact) return exact;
  if (!teamId || !name || typeof TransfermarktSync === "undefined") return null;
  return (
    playersForTeam(teamId).find((p) => TransfermarktSync.namesLooselyMatch?.(p.name, name)) ?? null
  );
}

function addPlayerFromTransfermarkt(teamId, tmPlayer, { quiet = false } = {}) {
  const raw = stripCaptainSuffix(String(tmPlayer?.name ?? "").trim());
  const name =
    typeof TransfermarktSync !== "undefined" && TransfermarktSync.toAsciiName
      ? TransfermarktSync.toAsciiName(raw)
      : raw;
  if (!teamId || !name) return null;
  if (rosterPlayerByLooseName(teamId, name)) {
    if (!quiet) toast("Player is already on the squad (close name match)");
    return null;
  }
  let number = Number(tmPlayer.number);
  let reassigned = false;
  if (!Number.isFinite(number) || number < 1) {
    number = nextFreeJerseyNumber(teamId);
    reassigned = true;
  } else if (playersForTeam(teamId).some((p) => Number(p.number) === number)) {
    number = nextFreeJerseyNumber(teamId);
    reassigned = true;
  }
  if (number == null) {
    if (!quiet) toast("No free jersey number left (1–99) — set one manually");
    return null;
  }
  const pos = String(tmPlayer.pos ?? "MF").trim().toUpperCase();
  const role = String(tmPlayer.role ?? "CM").trim().toUpperCase();
  const nationality = String(tmPlayer.nationality ?? "").trim();
  let flag = "";
  if (typeof NationalityFlags !== "undefined" && nationality) {
    flag = NationalityFlags.getFlag(nationality) || "";
  }
  const maxOrder = playersForTeam(teamId).reduce((m, p) => Math.max(m, p.sortOrder ?? -1), -1);
  FCDataStore.upsertPlayer({
    id: FCDataStore.makePlayerId(teamId, number, name),
    teamId,
    number,
    name,
    pos: ["GK", "DF", "MF", "FW"].includes(pos) ? pos : "MF",
    role: role || "CM",
    flag,
    nationality,
    sortOrder: maxOrder + 1,
  });
  syncToAppArrays();
  return { number, reassigned, name };
}

function syncPlayerDetailsFromTransfermarkt(teamId, updateRow, { quiet = false } = {}) {
  const local = updateRow?.local;
  const tm = updateRow?.tm;
  if (!teamId || !local?.id || !tm) return { ok: false, skippedNumber: false };
  const live = state().players.find((p) => p.id === local.id);
  if (!live || live.teamId !== teamId) return { ok: false, skippedNumber: false };

  const next = { ...live };
  let skippedNumber = false;
  const tmNumber = Number(tm.number);
  if (Number.isFinite(tmNumber) && tmNumber > 0 && Number(live.number) !== tmNumber) {
    const taken = playersForTeam(teamId).some(
      (p) => p.id !== live.id && Number(p.number) === tmNumber,
    );
    if (taken) skippedNumber = true;
    else next.number = tmNumber;
  }
  const pos = String(tm.pos ?? "").trim().toUpperCase();
  if (["GK", "DF", "MF", "FW"].includes(pos)) next.pos = pos;
  const role = String(tm.role ?? "").trim().toUpperCase();
  if (role) next.role = role;
  const nationality = String(tm.nationality ?? "").trim();
  if (nationality) {
    next.nationality = nationality;
    if (typeof NationalityFlags !== "undefined") {
      next.flag = NationalityFlags.getFlag(nationality) || next.flag || "";
    }
  }
  FCDataStore.upsertPlayer(next);
  syncToAppArrays();
  if (!quiet && skippedNumber) {
    toast(`Synced ${stripCaptainSuffix(live.name)} — jersey #${tmNumber} already used, number left unchanged`);
  }
  return { ok: true, skippedNumber, name: stripCaptainSuffix(live.name) };
}

function recalculateTmSquadDiff(teamId) {
  if (!tmSyncState || typeof TransfermarktSync === "undefined") return;
  const local = playersForTeam(teamId);
  tmSyncState.diff = TransfermarktSync.compareSquads(local, tmSyncState.tmPlayers);
  applyTmSquadIgnoreToState(teamId, { tmPlayers: tmSyncState.tmPlayers, diff: tmSyncState.diff });
}

async function refreshTransfermarktSquad(team) {
  if (!team) {
    toast("Select a team first");
    return;
  }
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    toast("Transfermarkt sync module failed to load");
    return;
  }
  const liveTeam = state().teams.find((t) => t.id === team.id) || team;
  const clubId = TransfermarktTeams.clubIdForTeam(liveTeam);
  if (!clubId) {
    toast("Paste and save a Transfermarkt club link first");
    return;
  }
  if (!tmSyncLocalProxyReady()) {
    toast("Run serve.bat locally — Transfermarkt sync needs the local server proxy");
    return;
  }
  const btn = $("#btnTmRefresh");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Refreshing…";
  }
  try {
    const local = playersForTeam(liveTeam.id);
    const result = await TransfermarktSync.fetchAndCompare(local, clubId);
    const lists = pruneTmSquadIgnore(liveTeam.id, {
      tmPlayers: result.tmPlayers,
      diff: result.diff,
    });
    tmSyncState = {
      ...result,
      clubId,
      teamId: liveTeam.id,
      ...tmSquadIgnoreSets(lists),
    };
    const visible = getTmSyncVisibleDiff(liveTeam.id);
    const updateCount = visible.toUpdate?.length ?? 0;
    toast(
      visible.toAdd.length || visible.toRemove.length || updateCount
        ? `Transfermarkt: ${visible.toAdd.length} to add, ${updateCount} to sync, ${visible.toRemove.length} to remove`
        : "Squad matches Transfermarkt",
    );
    renderPanel();
  } catch (err) {
    console.error(err);
    const msg = String(err?.message ?? err);
    if (looksLikeHtmlToast(msg)) {
      toast("Transfermarkt Refresh only works with serve.bat on your computer");
    } else if (/failed to fetch|networkerror/i.test(msg)) {
      toast("Run serve.bat locally — Transfermarkt sync needs the local server proxy");
    } else {
      toast(msg.slice(0, 160));
    }
  } finally {
    if (btn) {
      const still =
        tmSyncLocalProxyReady() &&
        tmSyncAvailableForTeam(state().teams.find((t) => t.id === team.id) || team);
      btn.disabled = !still;
      btn.textContent = "Refresh from Transfermarkt";
    }
  }
}

function posFromRoleHint(role, pos) {
  const p = String(pos ?? "").trim().toUpperCase();
  if (["GK", "DF", "MF", "FW"].includes(p)) return p;
  const r = String(role ?? "").trim().toUpperCase();
  if (["GK", "DF", "MF", "FW"].includes(r)) return r;
  if (r === "GK") return "GK";
  if (["CB", "RB", "LB", "RWB", "LWB", "SW"].includes(r)) return "DF";
  if (["DM", "CM", "AM", "RM", "LM", "RAM", "LAM", "CDM", "CAM"].includes(r)) return "MF";
  if (["RW", "LW", "CF", "ST", "SS", "RF", "LF"].includes(r)) return "FW";
  return "MF";
}

function parsePlayerBulkLine(line) {
  const raw = String(line ?? "").trim();
  if (!raw || raw.startsWith("#")) return null;

  const looksIg = (s) => /^@?[a-zA-Z0-9._]+$/.test(String(s ?? "").trim()) || /instagram\.com/i.test(String(s ?? ""));

  if (raw.includes(",")) {
    const parts = raw.split(",").map((s) => s.trim()).filter((s) => s !== "");
    if (parts.length < 2) return null;
    let number = null;
    let name = "";
    let pos = "";
    let role = "";
    let nationality = "";
    let instagram = "";
    const firstNum = Number(parts[0]);
    if (Number.isFinite(firstNum) && firstNum > 0 && String(parts[0]).match(/^\d{1,2}$/)) {
      number = firstNum;
      name = parts[1] || "";
      if (parts.length >= 6) {
        pos = parts[2];
        role = parts[3];
        nationality = parts[4];
        instagram = parts[5];
      } else if (parts.length === 3 && looksIg(parts[2])) {
        instagram = parts[2];
      } else if (parts.length >= 3) {
        instagram = parts[parts.length - 1];
        if (parts.length >= 4) pos = parts[2];
        if (parts.length >= 5) role = parts[3];
      }
    } else {
      name = parts[0];
      if (parts.length === 2 && looksIg(parts[1])) instagram = parts[1];
      else if (parts.length >= 5) {
        pos = parts[1];
        role = parts[2];
        nationality = parts[3];
        instagram = parts[4];
      } else {
        instagram = parts[parts.length - 1];
      }
    }
    name = stripCaptainSuffix(name);
    if (!name && number == null) return null;
    return {
      number,
      name,
      pos: posFromRoleHint(role, pos),
      role: String(role || pos || "CM").trim().toUpperCase() || "CM",
      nationality: String(nationality || "").trim(),
      instagram: String(instagram || "").trim(),
    };
  }

  const atMatch = raw.match(/^(.*?)(@[a-zA-Z0-9._]+|https?:\/\/\S*instagram\.com\/\S+)$/i);
  if (atMatch) {
    const left = atMatch[1].trim().replace(/[,\s]+$/, "");
    const instagram = atMatch[2].trim();
    const numName = left.match(/^(\d{1,2})\s+(.+)$/);
    if (numName) {
      return {
        number: Number(numName[1]),
        name: stripCaptainSuffix(numName[2]),
        pos: "MF",
        role: "CM",
        nationality: "",
        instagram,
      };
    }
    if (!left) return null;
    return {
      number: null,
      name: stripCaptainSuffix(left),
      pos: "MF",
      role: "CM",
      nationality: "",
      instagram,
    };
  }

  const numOnly = raw.match(/^(\d{1,2})\s+(.+)$/);
  if (numOnly) {
    return {
      number: Number(numOnly[1]),
      name: stripCaptainSuffix(numOnly[2]),
      pos: "MF",
      role: "CM",
      nationality: "",
      instagram: "",
    };
  }
  return {
    number: null,
    name: stripCaptainSuffix(raw),
    pos: "MF",
    role: "CM",
    nationality: "",
    instagram: "",
  };
}

function findBulkPastePlayer(teamId, row) {
  const roster = playersForTeam(teamId);
  const num = Number(row?.number);
  if (Number.isFinite(num) && num > 0) {
    const byNum = roster.find((p) => Number(p.number) === num);
    if (byNum) return byNum;
  }
  const name = String(row?.name ?? "").trim();
  if (!name) return null;
  const exact = roster.find(
    (p) => stripCaptainSuffix(p.name).toLowerCase() === name.toLowerCase(),
  );
  if (exact) return exact;
  if (typeof TransfermarktSync !== "undefined") {
    return (
      roster.find((p) =>
        TransfermarktSync.namesLooselyMatch(stripCaptainSuffix(p.name), name, {
          aNumber: p.number,
          bNumber: row.number,
        }),
      ) || null
    );
  }
  return null;
}

function applyPlayerBulkPaste(teamId) {
  const text = $("#playerBulkPaste")?.value ?? "";
  const addMissing = !!$("#playerBulkAddMissing")?.checked;
  const lines = text.split(/\r?\n/);
  const rows = [];
  for (const line of lines) {
    const parsed = parsePlayerBulkLine(line);
    if (parsed && (parsed.name || parsed.number != null)) rows.push(parsed);
  }
  if (!rows.length) {
    toast("No usable lines — paste Name @handle or CSV rows");
    return;
  }

  let updated = 0;
  let added = 0;
  let skipped = 0;
  let igBad = 0;

  for (const row of rows) {
    let ig = "";
    if (row.instagram) {
      ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(row.instagram) : row.instagram;
      if (!ig) {
        igBad += 1;
        skipped += 1;
        continue;
      }
    }
    const existing = findBulkPastePlayer(teamId, row);
    if (existing) {
      const next = { ...existing };
      if (row.name) next.name = stripCaptainSuffix(row.name);
      if (Number.isFinite(Number(row.number)) && Number(row.number) > 0) next.number = Number(row.number);
      if (row.pos) next.pos = row.pos;
      if (row.role) next.role = row.role;
      if (row.nationality) {
        next.nationality = row.nationality;
        if (typeof NationalityFlags !== "undefined") {
          next.flag = NationalityFlags.getFlag(row.nationality) || next.flag || "";
        }
      }
      if (ig) next.instagram = ig;
      FCDataStore.upsertPlayer(next);
      updated += 1;
      continue;
    }
    if (!addMissing || !row.name) {
      skipped += 1;
      continue;
    }
    let number = Number(row.number);
    if (!Number.isFinite(number) || number < 1) number = nextFreeJerseyNumber(teamId);
    if (number == null) {
      skipped += 1;
      continue;
    }
    if (playersForTeam(teamId).some((p) => Number(p.number) === number)) {
      number = nextFreeJerseyNumber(teamId);
      if (number == null) {
        skipped += 1;
        continue;
      }
    }
    const nationality = row.nationality || "";
    let flag = "";
    if (typeof NationalityFlags !== "undefined" && nationality) {
      flag = NationalityFlags.getFlag(nationality) || "";
    }
    const maxOrder = playersForTeam(teamId).reduce((m, p) => Math.max(m, p.sortOrder ?? -1), -1);
    const name = stripCaptainSuffix(row.name);
    FCDataStore.upsertPlayer({
      id: FCDataStore.makePlayerId(teamId, number, name),
      teamId,
      number,
      name,
      pos: row.pos || "MF",
      role: row.role || "CM",
      nationality,
      flag,
      instagram: ig || "",
      sortOrder: maxOrder + 1,
    });
    added += 1;
  }

  syncToAppArrays();
  const bits = [];
  if (updated) bits.push(`updated ${updated}`);
  if (added) bits.push(`added ${added}`);
  if (skipped) bits.push(`skipped ${skipped}`);
  if (igBad) bits.push(`${igBad} bad Instagram`);
  toast(bits.length ? bits.join(" · ") : "Nothing changed");
  renderPanel();
}

async function refreshTransfermarktLeagueSquads() {
  if (tmLeagueRefreshBusy) return;
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — league refresh needs the local server proxy");
  }
  const teams = teamsForLeague(leagueFilter).filter((t) => TransfermarktTeams.hasMapping(t));
  if (!teams.length) return toast("No clubs in this league have a Transfermarkt link yet");
  if (
    !confirm(
      `Refresh ${teams.length} club${teams.length === 1 ? "" : "s"} in this league?\n\nAdds missing players and syncs jersey/position/nationality. Does not remove anyone.`,
    )
  ) {
    return;
  }

  tmLeagueRefreshBusy = true;
  const btn = $("#btnTmRefreshLeague");
  const singleBtn = $("#btnTmRefresh");
  if (singleBtn) singleBtn.disabled = true;
  let added = 0;
  let synced = 0;
  let failed = 0;
  try {
    for (let i = 0; i < teams.length; i++) {
      const team = teams[i];
      if (btn) {
        btn.disabled = true;
        btn.textContent = `Refreshing ${i + 1}/${teams.length}…`;
      }
      const clubId = TransfermarktTeams.clubIdForTeam(team);
      if (!clubId) {
        failed += 1;
        continue;
      }
      try {
        const local = playersForTeam(team.id);
        const result = await TransfermarktSync.fetchAndCompare(local, clubId);
        for (const tm of result.diff?.toAdd ?? []) {
          const r = addPlayerFromTransfermarkt(team.id, tm, { quiet: true });
          if (r) added += 1;
        }
        for (const row of result.diff?.toUpdate ?? []) {
          const r = syncPlayerDetailsFromTransfermarkt(team.id, row, { quiet: true });
          if (r?.ok) synced += 1;
        }
      } catch (err) {
        console.error(team.name, err);
        failed += 1;
      }
      await new Promise((r) => setTimeout(r, 160));
    }
    syncToAppArrays();
    toast(
      [`League refresh: +${added} players`, `${synced} synced`, failed ? `${failed} failed` : null]
        .filter(Boolean)
        .join(" · "),
    );
    renderPanel();
  } finally {
    tmLeagueRefreshBusy = false;
    if (btn) {
      btn.disabled = !tmSyncLocalProxyReady();
      btn.textContent = "Refresh all clubs";
    }
    if (singleBtn) {
      const team = state().teams.find((t) => t.id === playerTeamFilter);
      singleBtn.disabled = !(tmSyncLocalProxyReady() && tmSyncAvailableForTeam(team));
    }
  }
}

function tmSquadTransferSectionMeta(category) {
  const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === category);
  return {
    key: category,
    clubHeader: section?.clubHeader ?? (category === "out" || category === "loanRecall" ? "To" : "From"),
    clubPlaceholder:
      section?.clubPlaceholder ??
      (category === "out" || category === "loanRecall" ? "Destination club" : "Previous club"),
    feePlaceholder: section?.feePlaceholder ?? "€5m / Free",
    showFee: section?.showFee !== false,
    defaultFee: category === "promoted" ? "Internal" : "",
  };
}

function syncTmSquadTransferPanel(panel, category) {
  if (!panel || !category) return;
  const meta = tmSquadTransferSectionMeta(category);
  for (const btn of $$("[data-tm-cat]", panel)) {
    const on = btn.getAttribute("data-tm-cat") === category;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  const clubLabel = panel.querySelector("[data-tm-club-label]");
  if (clubLabel) clubLabel.textContent = meta.clubHeader;
  const clubInput = panel.querySelector("[data-tm-other-club]");
  if (clubInput) clubInput.placeholder = meta.clubPlaceholder;
  const feeWrap = panel.querySelector("[data-tm-fee-wrap]");
  const feeInput = panel.querySelector("[data-tm-fee]");
  if (feeWrap) feeWrap.classList.toggle("admin-hidden", !meta.showFee);
  if (feeInput && meta.showFee) {
    feeInput.placeholder = meta.feePlaceholder;
    if (meta.defaultFee && !String(feeInput.value ?? "").trim()) {
      feeInput.value = meta.defaultFee;
    }
    if (!meta.defaultFee && feeInput.value === "Internal") feeInput.value = "";
  }
}

function openTmSquadTransferPanel(root, panelAttr, key, defaultCat) {
  if (!root) return;
  for (const panel of $$(".players-tm-sync__transfer", root)) {
    panel.hidden = true;
    panel.classList.add("admin-hidden");
  }
  const panel = root.querySelector(`[${panelAttr}="${CSS.escape(key)}"]`);
  if (!panel) return;
  panel.hidden = false;
  panel.classList.remove("admin-hidden");
  syncTmSquadTransferPanel(panel, defaultCat);
  panel.querySelector("[data-tm-other-club]")?.focus?.();
}

function closeTmSquadTransferPanel(panel) {
  if (!panel) return;
  panel.hidden = true;
  panel.classList.add("admin-hidden");
}

function readTmSquadTransferPanel(panel) {
  const catBtn = panel?.querySelector(".players-tm-sync__cat.is-active");
  const category = catBtn?.getAttribute("data-tm-cat") || "in";
  const meta = tmSquadTransferSectionMeta(category);
  const otherClub = panel?.querySelector("[data-tm-other-club]")?.value?.trim() ?? "";
  const feeRaw = panel?.querySelector("[data-tm-fee]")?.value?.trim() ?? "";
  const dateRaw = panel?.querySelector("[data-tm-date]")?.value?.trim() ?? "";
  const date =
    transferDateFromInputValue(dateRaw) ||
    transferDateFromInputValue(new Date().toISOString().slice(0, 10));
  const fee = meta.showFee ? feeRaw || meta.defaultFee || undefined : undefined;
  return { category, otherClub, fee, date };
}

function logTmSquadTransferRow(teamId, category, { player, playerId, otherClub, fee, date }) {
  if (!leagueFilter) return { ok: false, error: "Choose a league first" };
  if (!teamId) return { ok: false, error: "Choose a team first" };
  if (!player) return { ok: false, error: "Missing player name" };
  return appendClubTransferRow(leagueFilter, teamId, category, {
    player,
    otherClub: otherClub || "",
    fee,
    date,
    playerId,
  });
}

function applyTransfermarktSuggestion(
  teamId,
  {
    addKey = null,
    removeId = null,
    syncId = null,
    transfer = null,
    squadOnly = false,
  } = {},
) {
  if (!teamId || !tmSyncState?.diff) return;
  if (addKey) {
    const tm = tmSyncState.diff.toAdd.find((t) => tmSyncNameKey(t.name) === addKey);
    if (!tm) return;
    const added = addPlayerFromTransfermarkt(teamId, tm);
    if (!added) return;
    const live = rosterPlayerByLooseName(teamId, added.name);
    let transferNote = "";
    if (!squadOnly && transfer?.category) {
      const logged = logTmSquadTransferRow(teamId, transfer.category, {
        player: added.name,
        playerId: live?.id,
        otherClub: transfer.otherClub,
        fee: transfer.fee,
        date: transfer.date,
      });
      if (!logged.ok) {
        toast(`${added.name} added to squad, but transfer failed: ${logged.error || "unknown error"}`);
        recalculateTmSquadDiff(teamId);
        renderPanel();
        return;
      }
      transferNote = ` · ${transferCategoryLabel(transfer.category)}`;
    }
    toast(
      added.reassigned
        ? `${added.name} added as #${added.number}${transferNote}`
        : `${added.name} added${transferNote}`,
    );
  } else if (removeId) {
    const local = state().players.find((p) => p.id === removeId);
    const name = stripCaptainSuffix(local?.name ?? "Player");
    if (squadOnly) {
      if (!confirm(`Remove ${name} from the squad?`)) return;
    } else if (transfer?.category) {
      if (
        !confirm(
          `Remove ${name} from the squad and log ${transferCategoryLabel(transfer.category)}?`,
        )
      ) {
        return;
      }
      const logged = logTmSquadTransferRow(teamId, transfer.category, {
        player: name,
        playerId: removeId,
        otherClub: transfer.otherClub,
        fee: transfer.fee,
        date: transfer.date,
      });
      if (!logged.ok) return toast(logged.error || "Could not save transfer");
    } else if (!confirm(`Remove ${name} from the squad?`)) {
      return;
    }
    FCDataStore.removePlayer(removeId);
    syncToAppArrays();
    toast(
      !squadOnly && transfer?.category
        ? `${name} removed · ${transferCategoryLabel(transfer.category)}`
        : `${name} removed`,
    );
  } else if (syncId) {
    const row = (tmSyncState.diff.toUpdate ?? []).find((u) => u.local?.id === syncId);
    if (!row) return;
    const result = syncPlayerDetailsFromTransfermarkt(teamId, row);
    if (!result.ok) return;
    if (!result.skippedNumber) toast(`${result.name} details synced`);
  } else {
    return;
  }
  recalculateTmSquadDiff(teamId);
  renderPanel();
}

function applyAllTransfermarktAdds(teamId) {
  const diff = getTmSyncVisibleDiff();
  if (!teamId || !diff?.toAdd?.length) return;
  if (
    !confirm(
      `Add ${diff.toAdd.length} player${diff.toAdd.length === 1 ? "" : "s"} to this squad?`,
    )
  ) {
    return;
  }
  const withTransfer = confirm(
    "Also create a Transfer In row for each player?\n\nOK = squad + Transfer In\nCancel = squad only",
  );
  const date = transferDateFromInputValue(new Date().toISOString().slice(0, 10));
  let added = 0;
  let reassigned = 0;
  let failed = 0;
  let transfers = 0;
  for (const tm of [...diff.toAdd]) {
    const result = addPlayerFromTransfermarkt(teamId, tm, { quiet: true });
    if (!result) {
      failed += 1;
      continue;
    }
    added += 1;
    if (result.reassigned) reassigned += 1;
    if (withTransfer) {
      const live = rosterPlayerByLooseName(teamId, result.name);
      const logged = logTmSquadTransferRow(teamId, "in", {
        player: result.name,
        playerId: live?.id,
        otherClub: "",
        fee: undefined,
        date,
      });
      if (logged.ok) transfers += 1;
    }
  }
  recalculateTmSquadDiff(teamId);
  const bits = [`Added ${added}`];
  if (transfers) bits.push(`${transfers} Transfer In`);
  if (reassigned) bits.push(`${reassigned} got a free jersey #`);
  if (failed) bits.push(`${failed} skipped`);
  toast(bits.join(" · "));
  renderPanel();
}

function applyAllTransfermarktRemoves(teamId) {
  const diff = getTmSyncVisibleDiff();
  if (!teamId || !diff?.toRemove?.length) return;
  if (
    !confirm(
      `Remove ${diff.toRemove.length} player${diff.toRemove.length === 1 ? "" : "s"} not on Transfermarkt from this squad?`,
    )
  ) {
    return;
  }
  const withTransfer = confirm(
    "Also create a Transfer Out row for each player?\n\nOK = remove + Transfer Out\nCancel = remove only",
  );
  const date = transferDateFromInputValue(new Date().toISOString().slice(0, 10));
  let transfers = 0;
  for (const p of [...diff.toRemove]) {
    if (withTransfer) {
      const logged = logTmSquadTransferRow(teamId, "out", {
        player: stripCaptainSuffix(p.name),
        playerId: p.id,
        otherClub: "",
        fee: undefined,
        date,
      });
      if (logged.ok) transfers += 1;
    }
    FCDataStore.removePlayer(p.id);
  }
  syncToAppArrays();
  recalculateTmSquadDiff(teamId);
  toast(
    transfers
      ? `Removed ${diff.toRemove.length} · ${transfers} Transfer Out`
      : `Removed ${diff.toRemove.length} player${diff.toRemove.length === 1 ? "" : "s"}`,
  );
  renderPanel();
}

function applyAllTransfermarktUpdates(teamId) {
  const diff = getTmSyncVisibleDiff();
  if (!teamId || !diff?.toUpdate?.length) return;
  let synced = 0;
  let skippedNumber = 0;
  for (const row of [...diff.toUpdate]) {
    const result = syncPlayerDetailsFromTransfermarkt(teamId, row, { quiet: true });
    if (!result.ok) continue;
    synced += 1;
    if (result.skippedNumber) skippedNumber += 1;
  }
  recalculateTmSquadDiff(teamId);
  const bits = [`Synced ${synced}`];
  if (skippedNumber) bits.push(`${skippedNumber} jersey # left unchanged (already used)`);
  toast(bits.join(" · "));
  renderPanel();
}

function ignoreTransfermarktSuggestion({
  addKey = null,
  removeId = null,
  updateId = null,
} = {}) {
  if (!tmSyncState) return;
  const teamId = tmSyncState.teamId || playerTeamFilter;
  if (!tmSyncState.ignoredAdd) tmSyncState.ignoredAdd = new Set();
  if (!tmSyncState.ignoredRemove) tmSyncState.ignoredRemove = new Set();
  if (!tmSyncState.ignoredUpdate) tmSyncState.ignoredUpdate = new Set();

  const lists = loadTmSquadIgnore(teamId);
  let toastName = "";

  if (addKey) {
    tmSyncState.ignoredAdd.add(addKey);
    const tm =
      (tmSyncState.diff?.toAdd ?? []).find((t) => tmSyncNameKey(t.name) === addKey) ||
      (tmSyncState.tmPlayers ?? []).find((t) => tmSyncNameKey(t.name) === addKey);
    toastName = tm?.name || addKey;
    const tmSnap = tmSquadIgnoreSnap(tm);
    if (!lists.add.some((x) => x.key === addKey)) {
      lists.add.push({
        key: addKey,
        name: tm?.name || addKey,
        number: tmSnap.number,
        pos: tmSnap.pos,
        tracked: true,
      });
    }
    const matchRemove = (tmSyncState.diff?.toRemove ?? []).find((p) => tmSquadLikelySamePlayer(tm, p));
    if (matchRemove?.id && !tmSyncState.ignoredRemove.has(String(matchRemove.id))) {
      tmSyncState.ignoredRemove.add(String(matchRemove.id));
      if (!lists.remove.some((x) => String(x.id) === String(matchRemove.id))) {
        const localSnap = tmSquadIgnoreSnap(matchRemove);
        lists.remove.push({
          id: String(matchRemove.id),
          name: matchRemove.name,
          number: localSnap.number,
          pos: localSnap.pos,
          tracked: true,
        });
      }
    }
  }

  if (removeId) {
    tmSyncState.ignoredRemove.add(String(removeId));
    const local =
      (tmSyncState.diff?.toRemove ?? []).find((p) => String(p.id) === String(removeId)) ||
      playersForTeam(teamId).find((p) => String(p.id) === String(removeId));
    toastName = toastName || stripCaptainSuffix(local?.name || "");
    const localSnap = tmSquadIgnoreSnap(local);
    if (!lists.remove.some((x) => String(x.id) === String(removeId))) {
      lists.remove.push({
        id: String(removeId),
        name: local?.name || "",
        number: localSnap.number,
        pos: localSnap.pos,
        tracked: true,
      });
    }
    const matchAdd = (tmSyncState.diff?.toAdd ?? []).find((t) => tmSquadLikelySamePlayer(t, local));
    if (matchAdd) {
      const key = tmSyncNameKey(matchAdd.name);
      if (key && !tmSyncState.ignoredAdd.has(key)) {
        tmSyncState.ignoredAdd.add(key);
        if (!lists.add.some((x) => x.key === key)) {
          const tmSnap = tmSquadIgnoreSnap(matchAdd);
          lists.add.push({
            key,
            name: matchAdd.name,
            number: tmSnap.number,
            pos: tmSnap.pos,
            tracked: true,
          });
        }
      }
    }
  }

  if (updateId) {
    tmSyncState.ignoredUpdate.add(String(updateId));
    const row = (tmSyncState.diff?.toUpdate ?? []).find((r) => String(r.local?.id) === String(updateId));
    toastName = toastName || stripCaptainSuffix(row?.local?.name || "");
    const localSnap = tmSquadIgnoreSnap(row?.local);
    const tmSnap = tmSquadIgnoreSnap(row?.tm);
    if (!lists.update.some((x) => String(x.id) === String(updateId))) {
      lists.update.push({
        id: String(updateId),
        name: row?.local?.name || "",
        number: localSnap.number,
        pos: localSnap.pos,
        tmNumber: tmSnap.number,
        tmPos: tmSnap.pos,
        tracked: true,
      });
    }
  }

  saveTmSquadIgnore(teamId, lists);
  const teamName = state().teams.find((t) => t.id === teamId)?.name || "this club";
  toast(
    toastName
      ? `Ignored ${toastName} for ${teamName} — hidden until leave, or jersey / position changes.`
      : "Suggestion ignored",
  );
  renderPanel();
}

function bindTransfermarktSync(team) {
  $("#btnSaveTmUrl")?.addEventListener("click", () => {
    const result = saveTeamTransfermarktLink(team, $("#teamTmUrl")?.value);
    toast(result.message);
    if (result.ok) {
      tmSyncState = null;
      renderPanel();
    }
  });
  $("#teamTmUrl")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    $("#btnSaveTmUrl")?.click();
  });
  $("#btnTmRefresh")?.addEventListener("click", () => refreshTransfermarktSquad(team));
  $("#btnTmRefreshLeague")?.addEventListener("click", () => refreshTransfermarktLeagueSquads());
  bindPlayerIgGaps();
  $("#btnTmAddAll")?.addEventListener("click", () => applyAllTransfermarktAdds(team?.id));
  $("#btnTmRemoveAll")?.addEventListener("click", () => applyAllTransfermarktRemoves(team?.id));
  $("#btnTmSyncAll")?.addEventListener("click", () => applyAllTransfermarktUpdates(team?.id));
  $("#playersTmSync")?.addEventListener("click", (e) => {
    const root = $("#playersTmSync");
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;

    const catBtn = t.closest("[data-tm-cat]");
    if (catBtn) {
      const panel = catBtn.closest(".players-tm-sync__transfer");
      syncTmSquadTransferPanel(panel, catBtn.getAttribute("data-tm-cat"));
      return;
    }

    const addOpen = t.closest("[data-tm-add-open]");
    if (addOpen) {
      openTmSquadTransferPanel(root, "data-tm-add-panel", addOpen.getAttribute("data-tm-add-open"), "in");
      return;
    }
    const addCancel = t.closest("[data-tm-add-cancel]");
    if (addCancel) {
      closeTmSquadTransferPanel(
        root?.querySelector(`[data-tm-add-panel="${CSS.escape(addCancel.getAttribute("data-tm-add-cancel"))}"]`),
      );
      return;
    }
    const addConfirm = t.closest("[data-tm-add-confirm]");
    if (addConfirm) {
      const key = addConfirm.getAttribute("data-tm-add-confirm");
      const panel = root?.querySelector(`[data-tm-add-panel="${CSS.escape(key)}"]`);
      applyTransfermarktSuggestion(team?.id, {
        addKey: key,
        transfer: readTmSquadTransferPanel(panel),
      });
      return;
    }
    const addSquadOnly = t.closest("[data-tm-add-squad-only]");
    if (addSquadOnly) {
      applyTransfermarktSuggestion(team?.id, {
        addKey: addSquadOnly.getAttribute("data-tm-add-squad-only"),
        squadOnly: true,
      });
      return;
    }

    const removeOpen = t.closest("[data-tm-remove-open]");
    if (removeOpen) {
      openTmSquadTransferPanel(
        root,
        "data-tm-remove-panel",
        removeOpen.getAttribute("data-tm-remove-open"),
        "out",
      );
      return;
    }
    const removeCancel = t.closest("[data-tm-remove-cancel]");
    if (removeCancel) {
      closeTmSquadTransferPanel(
        root?.querySelector(
          `[data-tm-remove-panel="${CSS.escape(removeCancel.getAttribute("data-tm-remove-cancel"))}"]`,
        ),
      );
      return;
    }
    const removeConfirm = t.closest("[data-tm-remove-confirm]");
    if (removeConfirm) {
      const id = removeConfirm.getAttribute("data-tm-remove-confirm");
      const panel = root?.querySelector(`[data-tm-remove-panel="${CSS.escape(id)}"]`);
      applyTransfermarktSuggestion(team?.id, {
        removeId: id,
        transfer: readTmSquadTransferPanel(panel),
      });
      return;
    }
    const removeSquadOnly = t.closest("[data-tm-remove-squad-only]");
    if (removeSquadOnly) {
      applyTransfermarktSuggestion(team?.id, {
        removeId: removeSquadOnly.getAttribute("data-tm-remove-squad-only"),
        squadOnly: true,
      });
      return;
    }

    const syncBtn = t.closest("[data-tm-sync-id]");
    if (syncBtn) {
      applyTransfermarktSuggestion(team?.id, { syncId: syncBtn.getAttribute("data-tm-sync-id") });
      return;
    }
    const ignoreAddBtn = t.closest("[data-tm-ignore-add]");
    if (ignoreAddBtn) {
      ignoreTransfermarktSuggestion({ addKey: ignoreAddBtn.getAttribute("data-tm-ignore-add") });
      return;
    }
    const ignoreRemoveBtn = t.closest("[data-tm-ignore-remove]");
    if (ignoreRemoveBtn) {
      ignoreTransfermarktSuggestion({ removeId: ignoreRemoveBtn.getAttribute("data-tm-ignore-remove") });
      return;
    }
    const ignoreUpdateBtn = t.closest("[data-tm-ignore-update]");
    if (ignoreUpdateBtn) {
      ignoreTransfermarktSuggestion({
        updateId: ignoreUpdateBtn.getAttribute("data-tm-ignore-update"),
      });
    }
  });
}

function playerNameOptions(teamId, selectedName, emptyLabel = "— Player —") {
  if (!teamId) return `<option value="">— Select team first —</option>`;
  const opts = playersForTeam(teamId).map((p) => {
    const label = `${p.number} · ${p.name}`;
    const sel = p.name === selectedName ? " selected" : "";
    return `<option value="${esc(p.name)}"${sel}>${esc(label)}</option>`;
  });
  return `<option value="">${esc(emptyLabel)}</option>${opts.join("")}`;
}

function stageMwEditorDraft(draft) {
  mwEditorDraft = draft || null;
  mwEditorDraftStaged = Boolean(draft);
}

function clearMwFormationTagTimer() {
  if (mwFormationTagTimer) {
    clearTimeout(mwFormationTagTimer);
    mwFormationTagTimer = null;
  }
}

function readMwEditorDraft() {
  const idEl = $("#matchEditId");
  if (!idEl) return null;
  const formId = idEl.value;
  if (matchEditId && formId !== matchEditId) return null;
  if (!matchEditId && formId) return null;

  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  if (!home || !away) return null;

  return {
    id: matchEditId || "",
    time: $("#matchTime")?.value ?? "",
    stadium: $("#matchStadium")?.value ?? "",
    homeTeamId: home,
    awayTeamId: away,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
    formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
    goalEvents: readGoalEventsFromDom(),
    lineups: {
      home: readLineupFromDom("home"),
      away: readLineupFromDom("away"),
    },
    tmMatchId: String($("#matchTmId")?.value ?? "").trim(),
    sofaScoreEventId: String($("#matchSsId")?.value ?? "").trim(),
    fbrefMatchId: String($("#matchFbrefId")?.value ?? "").trim(),
    formationVerification: readFormationVerificationFromDom(),
    tacticalFormations: readTacticalFormationsFromDom(),
    entryReview: readEntryReviewFromDom(),
    ...(Number($("#matchMw")?.value) > 0 ? { matchday: `MW ${Number($("#matchMw").value)}` } : {}),
  };
}

function rosterHasPlayerName(teamId, name) {
  const n = String(name ?? "").trim();
  if (!n || !teamId) return false;
  return playersForTeam(teamId).some((p) => p.name === n);
}

function goalEventPlayerChoices(teamId, emptyLabel) {
  if (!teamId) return [{ name: "", label: "— Select team first —" }];
  return [
    { name: "", label: emptyLabel },
    ...playersForTeam(teamId).map((p) => ({
      name: p.name,
      label: `${p.number} · ${p.name}`,
    })),
  ];
}

function goalEventEmptyLabel(kind) {
  return kind === "assist" ? "— No assist —" : "— Player —";
}

function findRosterPlayerByName(teamId, name) {
  const selected = String(name ?? "").trim();
  if (!selected || !teamId) return null;
  const clean = stripCaptainSuffix(selected);
  const key =
    typeof transferPlayerNameKey === "function"
      ? transferPlayerNameKey(clean)
      : clean.toLowerCase();
  const roster = playersForTeam(teamId);
  return (
    roster.find((p) => p.name === selected) ??
    roster.find((p) => stripCaptainSuffix(p.name) === clean) ??
    roster.find((p) =>
      typeof transferPlayerNameKey === "function"
        ? transferPlayerNameKey(p.name) === key
        : stripCaptainSuffix(p.name).toLowerCase() === key,
    ) ??
    null
  );
}

function renderGoalEventPlayerPickHtml(kind, teamId, selectedName, emptyLabel) {
  const selected = String(selectedName ?? "").trim();
  const player = findRosterPlayerByName(teamId, selected);
  const display = player ? lineupPlayerComboLabel(player) : "";
  const ariaLabel = kind === "assist" ? "Assist" : "Scorer";
  const placeholder = emptyLabel || "Search player…";
  return `
    <div
      class="mw-player-combo mw-player-combo--goal"
      data-team-id="${esc(teamId || "")}"
      data-value-mode="name"
      data-empty-label="${esc(emptyLabel || "")}"
    >
      <input type="hidden" class="ge-${kind}-pick" value="${esc(player?.name ?? selected)}" />
      <input
        type="search"
        class="mw-player-combo__input mw-input"
        value="${esc(display)}"
        placeholder="${esc(placeholder)}"
        autocomplete="off"
        spellcheck="false"
        aria-label="${ariaLabel}"
        aria-autocomplete="list"
        aria-expanded="false"
      />
      <ul class="mw-player-combo__list" role="listbox" hidden></ul>
    </div>`;
}

const GOAL_EVENT_TYPES = ["Own Goal", "Penalty", "Free kick", "Free Kick", "Header"];

function normalizeGoalEventType(type) {
  const t = String(type ?? "").trim();
  if (!t) return "";
  if (t === "Free Kick") return "Free kick";
  return t;
}

function renderGoalEventTypeField(type) {
  const raw = String(type ?? "").trim();
  const val = normalizeGoalEventType(raw);
  const known = new Set(["", ...GOAL_EVENT_TYPES.map(normalizeGoalEventType)]);
  const isKnown = known.has(val);
  const opts = ["Own Goal", "Penalty", "Free kick", "Header"]
    .map(
      (t) =>
        `<option value="${esc(t)}"${val === t ? " selected" : ""}>${esc(t)}</option>`,
    )
    .join("");

  return `
    <div class="ge-type-wrap">
      <div class="mw-select-wrap mw-select-wrap--compact">
        <select class="ge-type-select mw-select" aria-label="Goal type">
          <option value=""${!val ? " selected" : ""}>— Normal —</option>
          ${opts}
          <option value="__custom__"${val && !isKnown ? " selected" : ""}>Other…</option>
        </select>
      </div>
      <input class="ge-type-custom mw-input${val && !isKnown ? "" : " admin-hidden"}" value="${esc(val && !isKnown ? raw : "")}" placeholder="Custom type" />
    </div>`;
}

function readGoalEventTypeFromDom(row) {
  const sel = row.querySelector(".ge-type-select")?.value ?? "";
  if (sel === "__custom__") {
    return row.querySelector(".ge-type-custom")?.value.trim() || undefined;
  }
  const type = sel.trim();
  return type || undefined;
}

function renderGoalEventPlayerFields(kind, teamId, value) {
  const isAssist = kind === "assist";
  const emptyLabel = isAssist ? "— No assist —" : "— Player —";
  const label = isAssist ? "Assist" : "Scorer";
  const useManual = Boolean(String(value ?? "").trim()) && !rosterHasPlayerName(teamId, value);

  return `
    <div class="ge-player-col ge-player-col--${kind}">
      <div class="mw-select-wrap mw-select-wrap--compact ge-mode-wrap">
        <select class="ge-${kind}-mode mw-select" aria-label="${label} source">
          <option value="roster"${useManual ? "" : " selected"}>From roster</option>
          <option value="manual"${useManual ? " selected" : ""}>Manual</option>
        </select>
      </div>
      <div class="ge-${kind}-roster${useManual ? " admin-hidden" : ""}">
        ${renderGoalEventPlayerPickHtml(kind, teamId, value ?? "", emptyLabel)}
      </div>
      <div class="ge-${kind}-manual${useManual ? "" : " admin-hidden"}">
        <input class="ge-${kind}-man mw-input" type="text" value="${esc(useManual ? value ?? "" : "")}" placeholder="${isAssist ? "Assist name" : "Scorer name"}" />
      </div>
    </div>`;
}

function goalScorerSideForEditor(ev, homeTeamId, awayTeamId, lineups) {
  const stored = ev?.side === "away" ? "away" : "home";
  if (!isOwnGoalType(ev?.type)) return stored;
  const scorerSide = findScorerSideForGoal(ev?.scorer, homeTeamId, awayTeamId, lineups);
  if (scorerSide) return scorerSide;
  return stored === "home" ? "away" : "home";
}

function renderGoalEventRowHtml(ev, index, homeTeamId, awayTeamId, lineups) {
  const data = ev ?? {};
  const side = goalScorerSideForEditor(data, homeTeamId, awayTeamId, lineups);
  const teamId = side === "home" ? homeTeamId : awayTeamId;
  return `<tr class="ge-row" data-i="${index}">
    <td><input class="ge-min" type="number" min="0" max="120" value="${esc(data.minute ?? "")}" placeholder="min" style="width:64px" /></td>
    <td><div class="mw-select-wrap mw-select-wrap--compact"><select class="ge-side mw-select">
      <option value="home"${side === "home" ? " selected" : ""}>Home</option>
      <option value="away"${side === "away" ? " selected" : ""}>Away</option>
    </select></div></td>
    <td>${renderGoalEventPlayerFields("scorer", teamId, data.scorer ?? "")}</td>
    <td>${renderGoalEventPlayerFields("assist", teamId, data.assist ?? "")}</td>
    <td>${renderGoalEventTypeField(data.type ?? "")}</td>
    <td><button type="button" class="admin-btn danger ge-del" title="Remove">×</button></td>
  </tr>`;
}

function readGoalEventPlayerFromDom(row, kind) {
  const mode = row.querySelector(`.ge-${kind}-mode`)?.value === "manual" ? "manual" : "roster";
  if (mode === "roster") {
    return row.querySelector(`.ge-${kind}-pick`)?.value?.trim() ?? "";
  }
  return row.querySelector(`.ge-${kind}-man`)?.value?.trim() ?? "";
}

function refreshGoalEventRowPlayers(row) {
  if (!row) return;
  const side = row.querySelector(".ge-side")?.value === "away" ? "away" : "home";
  const sides = resolveGoalEventTeamIds(row);
  const teamId = side === "away" ? sides.away : sides.home;

  for (const kind of ["scorer", "assist"]) {
    if (row.querySelector(`.ge-${kind}-mode`)?.value === "manual") continue;
    const rosterEl = row.querySelector(`.ge-${kind}-roster`);
    const pick = row.querySelector(`.ge-${kind}-pick`);
    const val = pick?.value ?? "";
    if (rosterEl) {
      rosterEl.innerHTML = renderGoalEventPlayerPickHtml(kind, teamId, val, goalEventEmptyLabel(kind));
    }
  }
  bindPlayerSearchCombos(row);
}

function renderGoalEventsEditor(events, homeTeamId, awayTeamId, lineups) {
  const list = events?.length ? events : [{}];
  const rows = list.map((ev, i) => renderGoalEventRowHtml(ev, i, homeTeamId, awayTeamId, lineups)).join("");

  return `
    <div class="mw-goals-wrap">
      <table class="admin-table admin-table-compact mw-goals-table">
        <thead><tr><th>Min</th><th>Side</th><th>Scorer</th><th>Assist</th><th>Type</th><th></th></tr></thead>
        <tbody id="goalEventsBody">${rows}</tbody>
      </table>
    </div>
    <button type="button" class="mw-btn-add-row" id="btnAddGoal">+ Add goal event</button>
  `;
}

function stripCaptainSuffix(name) {
  return String(name ?? "").replace(/\s*\(C\)\s*$/i, "").trim();
}

function playerNameMarksCaptain(name) {
  return /\s*\(C\)\s*$/i.test(String(name ?? "").trim());
}

function rosterPlayerIsCaptain(p) {
  if (!p) return false;
  if (p.captain) return true;
  return playerNameMarksCaptain(p.name);
}

function lineupSlotIsCaptain(data, rosterPlayer) {
  if (data?.captain) return true;
  if (playerNameMarksCaptain(data?.name)) return true;
  if (playerNameMarksCaptain(rosterPlayer?.name)) return true;
  return false;
}

function inferPosFromTag(tag) {
  const t = String(tag ?? "")
    .trim()
    .toUpperCase();
  if (!t) return "MF";
  if (t === "GK" || t.startsWith("G")) return "GK";
  if (["CB", "RB", "LB", "DF", "WB", "RWB", "LWB"].some((x) => t.includes(x))) return "DF";
  if (["CM", "DM", "AM", "MF", "RM", "LM", "CDM", "CAM", "CMF", "DMF", "AMF"].some((x) => t.includes(x)))
    return "MF";
  if (["FW", "CF", "ST", "RW", "LW", "SS"].some((x) => t.includes(x))) return "FW";
  return "MF";
}

function findRosterPlayerForLineupSlot(teamId, slot) {
  if (!slot?.name) return null;
  const num = Number(slot.number);
  const slotName = stripCaptainSuffix(slot.name);
  const nameKey =
    typeof transferPlayerNameKey === "function"
      ? transferPlayerNameKey(slotName)
      : String(slotName).trim().toLowerCase();
  const roster = playersForTeam(teamId);
  const keyOf = (p) =>
    typeof transferPlayerNameKey === "function"
      ? transferPlayerNameKey(p.name)
      : stripCaptainSuffix(p.name).trim().toLowerCase();
  return (
    roster.find((p) => stripCaptainSuffix(p.name) === slotName && Number(p.number) === num) ??
    roster.find((p) => Number.isFinite(num) && Number(p.number) === num && keyOf(p) === nameKey) ??
    roster.find((p) => stripCaptainSuffix(p.name) === slotName || p.name === slot.name) ??
    roster.find((p) => keyOf(p) === nameKey) ??
    null
  );
}

function lineupPlayerComboLabel(p) {
  if (!p) return "";
  return `${p.number} · ${p.name}`;
}

function renderLineupPlayerCombo(teamId, pickId) {
  const selected = pickId ? playersForTeam(teamId).find((p) => p.id === pickId) : null;
  const display = lineupPlayerComboLabel(selected);
  return `
    <div class="mw-player-combo" data-team-id="${esc(teamId || "")}">
      <input type="hidden" class="lineup-pick" value="${esc(pickId || "")}" />
      <input
        type="search"
        class="mw-player-combo__input"
        value="${esc(display)}"
        placeholder="Search player…"
        autocomplete="off"
        spellcheck="false"
        aria-label="Search and pick player"
        aria-autocomplete="list"
        aria-expanded="false"
      />
      <ul class="mw-player-combo__list" role="listbox" hidden></ul>
    </div>`;
}

function getLineupFormationTags(formation) {
  if (typeof TransfermarktSync !== "undefined" && typeof TransfermarktSync.lineupTagsForFormation === "function") {
    return TransfermarktSync.lineupTagsForFormation(formation);
  }
  if (typeof SquadDepth !== "undefined" && typeof SquadDepth.defaultSlotTagsForFormation === "function") {
    const outfield = SquadDepth.defaultSlotTagsForFormation(formation).map((t) => {
      const u = String(t ?? "").trim().toUpperCase();
      if (u === "LCB" || u === "RCB") return "CB";
      if (u === "ST") return "CF";
      return u || "CM";
    });
    return ["GK", ...outfield].slice(0, LINEUP_SLOTS);
  }
  return ["GK", "LB", "CB", "CB", "RB", "CM", "CM", "LW", "AM", "RW", "CF"];
}

function renderLineupSlot(side, teamId, index, slot, formationTag = "") {
  const data = slot ?? {};
  const matched = findRosterPlayerForLineupSlot(teamId, data);
  const useManual = Boolean(data.name && !matched);
  const pickId = matched?.id ?? "";
  const isCap = lineupSlotIsCaptain(data, matched);
  const flagVal = data.flag ?? (typeof NationalityFlags !== "undefined" ? NationalityFlags.getFlag(data.nationality) : "") ?? "";
  const tagVal = String(data.tag ?? "").trim() || String(formationTag ?? "").trim();

  return `
    <div class="admin-lineup-slot lineup-sort-row" data-side="${side}" data-i="${index}" data-lineup-slot-key="${side}-${index}">
      <div class="lineup-slot-head">
        <span class="player-drag-handle lineup-drag-handle" draggable="true" title="Drag to reorder" tabindex="-1" aria-hidden="true">⋮⋮</span>
        <span class="lineup-slot-idx">#${index + 1}</span>
        <div class="mw-select-wrap mw-select-wrap--compact lineup-mode-wrap">
          <select class="lineup-mode mw-select" aria-label="Lineup entry source">
            <option value="roster"${useManual ? "" : " selected"}>From roster</option>
            <option value="manual"${useManual ? " selected" : ""}>Manual</option>
          </select>
        </div>
      </div>
      <div class="lineup-roster-fields${useManual ? " admin-hidden" : ""}">
        ${renderLineupPlayerCombo(teamId, pickId)}
      </div>
      <div class="lineup-manual-fields${useManual ? "" : " admin-hidden"}">
        <input class="lineup-man-num" type="number" min="0" max="99" value="${esc(data.number ?? "")}" placeholder="#" title="Shirt number" />
        <input class="lineup-man-name" type="text" value="${esc(data.name ?? "")}" placeholder="Player name" />
        <input class="lineup-man-nat" type="text" value="${esc(data.nationality ?? "")}" placeholder="Nationality" list="nationalityList" />
        <input class="lineup-man-flag" type="text" value="${esc(flagVal)}" placeholder="Flag 🇫🇷" title="Flag emoji (optional)" />
      </div>
      <div class="lineup-slot-meta">
        <input class="lineup-tag" value="${esc(tagVal)}" placeholder="GK" title="Position tag (from formation)" />
        <label class="lineup-cap-label" title="Captain (or mark captain in roster name)"><input type="checkbox" class="lineup-cap"${isCap ? " checked" : ""} /> C</label>
      </div>
      <div class="lineup-slot-extras">
        <input class="lineup-mins" type="number" min="0" max="120" value="${esc(data.minutes != null && data.minutes !== "" ? data.minutes : "")}" placeholder="Min" title="Minutes played" />
        <label class="lineup-card-label" title="Yellow card"><input type="checkbox" class="lineup-yc"${data.yellow ? " checked" : ""} /> YC</label>
        <label class="lineup-card-label" title="Red card"><input type="checkbox" class="lineup-rc"${data.red ? " checked" : ""} /> RC</label>
      </div>
      <label class="lineup-add-roster-wrap${useManual ? "" : " admin-hidden"}" title="Save this player to the team squad">
        <input type="checkbox" class="lineup-add-roster" />
        <span>Add to squad roster</span>
      </label>
    </div>
  `;
}

function parseMwNumber(matchday) {
  const m = String(matchday ?? "").match(/MW\s*(\d+)/i);
  return m ? Number(m[1]) : 0;
}

function cloneLineupSlots(lineup) {
  return JSON.parse(JSON.stringify(lineup ?? []));
}

/** Roster players already placed in this side's XI (by roster id). */
function lineupRosterIdSet(teamId, lineup) {
  const ids = new Set();
  for (const slot of lineup ?? []) {
    const hit = findRosterPlayerForLineupSlot(teamId, slot);
    if (hit?.id) ids.add(hit.id);
  }
  return ids;
}

/** Manual XI names (not on roster) already in the lineup. */
function lineupManualEntries(teamId, lineup) {
  const out = [];
  const seen = new Set();
  for (const slot of lineup ?? []) {
    if (!slot || !String(slot.name ?? "").trim()) continue;
    if (findRosterPlayerForLineupSlot(teamId, slot)) continue;
    const key = `${Number(slot.number) || ""}|${stripCaptainSuffix(slot.name).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      number: slot.number === "" || slot.number == null ? "" : Number(slot.number),
      name: stripCaptainSuffix(slot.name),
      captain: Boolean(slot.captain),
    });
  }
  return out;
}

function renderLineupRosterPickHtml(side, teamId, lineup) {
  const roster = teamId ? playersForTeam(teamId) : [];
  const selectedIds = lineupRosterIdSet(teamId, lineup);
  const manuals = lineupManualEntries(teamId, lineup);
  const selectedCount = Math.min(LINEUP_SLOTS, selectedIds.size + manuals.length);
  const rows = roster.length
    ? roster
        .map((p) => {
          const checked = selectedIds.has(p.id);
          const label = `${hasJerseyNumber(p.number) ? p.number : "—"} · ${stripCaptainSuffix(p.name)}`;
          const meta = [p.role || p.pos || "", p.nationality || ""].filter(Boolean).join(" · ");
          return `<label class="mw-roster-pick__row">
            <input type="checkbox" data-roster-pick-id="${esc(p.id)}" ${checked ? "checked" : ""} />
            <span class="mw-roster-pick__name">${esc(label)}</span>
            ${meta ? `<span class="mw-roster-pick__meta admin-muted">${esc(meta)}</span>` : ""}
          </label>`;
        })
        .join("")
    : `<p class="admin-muted mb-0">No roster players for this club yet. Add them in Players, or use manual names below.</p>`;
  const manualRows = manuals
    .map((m, i) => {
      const label = `${hasJerseyNumber(m.number) ? m.number : "—"} · ${m.name}`;
      return `<label class="mw-roster-pick__row mw-roster-pick__row--manual" data-roster-manual-chip="${i}">
            <input type="checkbox" data-roster-manual-keep checked />
            <span class="mw-roster-pick__name">${esc(label)}</span>
            <span class="mw-roster-pick__meta admin-muted">Manual</span>
            <button type="button" class="mw-roster-pick__chip-x" data-roster-manual-remove="${i}" aria-label="Remove ${esc(m.name)}">×</button>
            <input type="hidden" data-roster-manual-name value="${esc(m.name)}" />
            <input type="hidden" data-roster-manual-num value="${esc(m.number === "" || m.number == null ? "" : m.number)}" />
            <input type="hidden" data-roster-manual-cap value="${m.captain ? "1" : ""}" />
          </label>`;
    })
    .join("");

  return `<div class="mw-roster-pick" data-roster-pick="${side}" data-roster-team="${esc(teamId || "")}">
      <div class="mw-roster-pick__head">
        <div>
          <strong>Pick starting XI</strong>
          <p class="admin-muted mb-0">Tick up to ${LINEUP_SLOTS} from the full roster, or add a manual name (also tickable). Then <strong>Apply to slots</strong>.</p>
        </div>
        <span class="mw-roster-pick__count" data-roster-pick-count>${selectedCount} / ${LINEUP_SLOTS}</span>
      </div>
      <div class="mw-roster-pick__list">${rows}</div>
      <div class="mw-roster-pick__manuals" data-roster-manual-list>${manualRows}</div>
      <div class="mw-roster-pick__add">
        <input class="mw-input" type="number" min="0" max="99" data-roster-manual-add-num placeholder="#" title="Shirt number (optional)" />
        <input class="mw-input" type="text" data-roster-manual-add-name placeholder="Manual player name" autocomplete="off" />
        <button type="button" class="mw-btn-ghost players-auto-btn" data-roster-manual-add="${side}">+ Add manual</button>
      </div>
      <div class="mw-roster-pick__actions">
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" data-roster-pick-apply="${side}">Apply to slots</button>
        <button type="button" class="mw-btn-ghost players-auto-btn" data-roster-pick-clear="${side}">Clear picks</button>
      </div>
    </div>`;
}

function readRosterPickSelection(side) {
  const root = document.querySelector(`[data-roster-pick="${side}"]`);
  if (!root) return { ok: false, error: "Roster picker not found", picks: [] };
  const teamId = root.getAttribute("data-roster-team") || (side === "home" ? $("#matchHome")?.value : $("#matchAway")?.value) || "";
  const picks = [];
  root.querySelectorAll("[data-roster-pick-id]:checked").forEach((cb) => {
    const id = cb.getAttribute("data-roster-pick-id");
    const p = state().players.find((x) => x.id === id);
    if (!p || p.teamId !== teamId) return;
    picks.push({
      source: "roster",
      playerId: p.id,
      tag: "",
      number: p.number ?? "",
      name: stripCaptainSuffix(p.name),
      flag: p.flag ?? "",
      nationality: p.nationality ?? "",
      captain: rosterPlayerIsCaptain(p),
    });
  });
  root.querySelectorAll("[data-roster-manual-chip]").forEach((chip) => {
    const keep = chip.querySelector("[data-roster-manual-keep]");
    if (!keep?.checked) return;
    const name = stripCaptainSuffix(chip.querySelector("[data-roster-manual-name]")?.value || "");
    if (!name) return;
    const numRaw = chip.querySelector("[data-roster-manual-num]")?.value;
    const number = numRaw === "" || numRaw == null ? "" : Number(numRaw);
    picks.push({
      source: "manual",
      tag: "",
      number: Number.isFinite(number) ? number : "",
      name,
      flag: "",
      nationality: "",
      captain: chip.querySelector("[data-roster-manual-cap]")?.value === "1",
    });
  });
  if (picks.length > LINEUP_SLOTS) {
    return { ok: false, error: `Pick at most ${LINEUP_SLOTS} players (got ${picks.length})`, picks };
  }
  return { ok: true, teamId, picks };
}

function syncRosterPickCount(side) {
  const root = document.querySelector(`[data-roster-pick="${side}"]`);
  if (!root) return 0;
  const n =
    root.querySelectorAll("[data-roster-pick-id]:checked").length +
    root.querySelectorAll("[data-roster-manual-keep]:checked").length;
  const el = root.querySelector("[data-roster-pick-count]");
  if (el) el.textContent = `${Math.min(n, LINEUP_SLOTS)} / ${LINEUP_SLOTS}`;
  root.classList.toggle("is-full", n >= LINEUP_SLOTS);
  return n;
}

function applyRosterPicksToEditor(side) {
  if (side !== "home" && side !== "away") return;
  const read = readRosterPickSelection(side);
  if (!read.ok) return toast(read.error || "Could not read picks");
  const form =
    side === "home"
      ? $("#matchFormHome")?.value?.trim() || "4-2-3-1"
      : $("#matchFormAway")?.value?.trim() || "4-3-3";
  const tags = getLineupFormationTags(form);
  const lineup = read.picks.map((pick, i) => ({
    tag: tags[i] || pick.tag || "",
    number: pick.number,
    name: pick.name,
    flag: pick.flag || "",
    nationality: pick.nationality || "",
    captain: Boolean(pick.captain),
  }));
  if (!lineup.length) {
    applyCopiedLineupToEditor(side, [], "Roster pick · cleared");
    return;
  }
  applyCopiedLineupToEditor(side, lineup, `Roster pick · ${lineup.length} selected`);
}

/** Earlier matchweek lineups for this team (newest first). */
function listLineupSources(leagueId, teamId, currentMw, excludeMatchId) {
  if (!teamId) return [];
  const candidates = [];

  for (const m of state().matches) {
    if (m.leagueId !== leagueId) continue;
    if (excludeMatchId && m.id === excludeMatchId) continue;
    const side = m.homeTeamId === teamId ? "home" : m.awayTeamId === teamId ? "away" : null;
    if (!side) continue;
    const lineup = m.lineups?.[side];
    if (!lineup?.length) continue;

    const mw = parseMwNumber(m.matchday);
    const oppId = side === "home" ? m.awayTeamId : m.homeTeamId;
    const opp = state().teams.find((t) => t.id === oppId);
    const venue = side === "home" ? "Home" : "Away";
    candidates.push({
      matchId: m.id,
      mw,
      lineup: cloneLineupSlots(lineup),
      label: `MW ${mw || "?"} vs ${opp?.name ?? "—"} (${venue})`,
      isEarlierMw: mw > 0 && mw < currentMw,
    });
  }

  candidates.sort((a, b) => {
    if (a.isEarlierMw !== b.isEarlierMw) return a.isEarlierMw ? -1 : 1;
    return b.mw - a.mw;
  });
  return candidates;
}

function getLineupSourceByMatchId(sources, matchId) {
  return sources.find((s) => s.matchId === matchId) ?? sources[0];
}

function mwLineupPitchPreviewHtml(side, teamId, formation, lineup, { interactive = false } = {}) {
  const team = state().teams.find((t) => t.id === teamId);
  const name = team?.name ?? (side === "home" ? "Home" : "Away");
  const form = String(formation ?? "").trim() || (side === "home" ? "4-2-3-1" : "4-3-3");
  const slots = Array.isArray(lineup) ? (interactive ? lineup.slice(0, LINEUP_SLOTS) : lineup.filter(Boolean)) : [];
  if (typeof renderPitchSideHtml !== "function") {
    return `<div class="pitch pitch--empty"><span class="admin-muted">Pitch preview unavailable</span></div>`;
  }
  return `<div class="mw-lineup-pitch-wrap${interactive ? " mw-lineup-pitch-wrap--swap" : ""}">${renderPitchSideHtml(name, form, slots, side, true, teamId || "", interactive, "viewer")}</div>`;
}

function refreshMwLineupPitchPreviews() {
  const homeHost = $("#mwPitchPreviewHome");
  const awayHost = $("#mwPitchPreviewAway");
  if (!homeHost && !awayHost) return;
  const homeId = $("#matchHome")?.value ?? "";
  const awayId = $("#matchAway")?.value ?? "";
  if (homeHost) {
    homeHost.innerHTML = mwLineupPitchPreviewHtml(
      "home",
      homeId,
      $("#matchFormHome")?.value?.trim(),
      readLineupFromDom("home"),
      { interactive: true },
    );
  }
  if (awayHost) {
    awayHost.innerHTML = mwLineupPitchPreviewHtml(
      "away",
      awayId,
      $("#matchFormAway")?.value?.trim(),
      readLineupFromDom("away"),
      { interactive: true },
    );
  }
  bindMwPitchSwapHandlers();
}

function swapLineupSlotPlayerFields(slotA, slotB) {
  if (!slotA || !slotB || slotA === slotB) return false;
  const swapValue = (sel) => {
    const ea = slotA.querySelector(sel);
    const eb = slotB.querySelector(sel);
    if (!ea || !eb) return;
    if (ea.type === "checkbox") {
      const checked = ea.checked;
      ea.checked = eb.checked;
      eb.checked = checked;
      return;
    }
    const value = ea.value;
    ea.value = eb.value;
    eb.value = value;
  };
  swapValue(".lineup-mode");
  swapValue(".lineup-pick");
  swapValue(".mw-player-combo__input");
  swapValue(".lineup-man-num");
  swapValue(".lineup-man-name");
  swapValue(".lineup-man-nat");
  swapValue(".lineup-man-flag");
  swapValue(".lineup-cap");
  swapValue(".lineup-mins");
  swapValue(".lineup-yc");
  swapValue(".lineup-rc");
  swapValue(".lineup-add-roster");
  const syncVis = (slot) => {
    const manual = slot.querySelector(".lineup-mode")?.value === "manual";
    slot.querySelector(".lineup-roster-fields")?.classList.toggle("admin-hidden", manual);
    slot.querySelector(".lineup-manual-fields")?.classList.toggle("admin-hidden", !manual);
    slot.querySelector(".lineup-add-roster-wrap")?.classList.toggle("admin-hidden", !manual);
  };
  syncVis(slotA);
  syncVis(slotB);
  return true;
}

function bindMwPitchSwapHandlers() {
  for (const side of ["home", "away"]) {
    const host = side === "home" ? $("#mwPitchPreviewHome") : $("#mwPitchPreviewAway");
    if (!host || host.dataset.mwPitchSwapBound === "1") continue;
    host.dataset.mwPitchSwapBound = "1";
    let fromSlot = null;

    host.addEventListener("dragstart", (e) => {
      const token = e.target.closest("[data-mw-pitch-side][data-mw-slot]");
      if (!token || !host.contains(token)) return;
      fromSlot = token.getAttribute("data-mw-slot");
      token.classList.add("is-pitch-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", `${side}:${fromSlot}`);
      }
    });
    host.addEventListener("dragend", () => {
      host.querySelectorAll(".is-pitch-dragging").forEach((el) => el.classList.remove("is-pitch-dragging"));
      host.querySelectorAll(".is-pitch-drop").forEach((el) => el.classList.remove("is-pitch-drop"));
      fromSlot = null;
    });
    host.addEventListener("dragover", (e) => {
      const token = e.target.closest("[data-mw-pitch-side][data-mw-slot]");
      if (!token || !host.contains(token)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
      host.querySelectorAll(".is-pitch-drop").forEach((el) => el.classList.remove("is-pitch-drop"));
      token.classList.add("is-pitch-drop");
    });
    host.addEventListener("drop", (e) => {
      e.preventDefault();
      const token = e.target.closest("[data-mw-pitch-side][data-mw-slot]");
      host.querySelectorAll(".is-pitch-drop").forEach((el) => el.classList.remove("is-pitch-drop"));
      if (!token) return;
      const toSlot = token.getAttribute("data-mw-slot");
      const raw = e.dataTransfer?.getData("text/plain") || (fromSlot != null ? `${side}:${fromSlot}` : "");
      const [srcSide, srcIdx] = raw.split(":");
      if (srcSide !== side || srcIdx === "" || srcIdx == null || srcIdx === toSlot) return;
      const slotA = document.querySelector(`.admin-lineup-slot[data-side="${side}"][data-i="${srcIdx}"]`);
      const slotB = document.querySelector(`.admin-lineup-slot[data-side="${side}"][data-i="${toSlot}"]`);
      if (!swapLineupSlotPlayerFields(slotA, slotB)) return;
      persistOpenMwReviewFromDom();
      refreshMwLineupPitchPreviews();
    });
  }
}

function renderLineupEditor(side, teamId, lineup, editorOpts = {}) {
  const label = side === "home" ? "Home lineup" : "Away lineup";
  const team = state().teams.find((t) => t.id === teamId);
  const currentMw = editorOpts.currentMw ?? 36;
  const excludeMatchId = editorOpts.excludeMatchId ?? "";
  const formation =
    String(editorOpts.formation ?? "").trim() ||
    (side === "home" ? "4-2-3-1" : "4-3-3");
  const formationTags = getLineupFormationTags(formation);
  const sources = listLineupSources(leagueFilter, teamId, currentMw, excludeMatchId);
  const slots = Array.from({ length: LINEUP_SLOTS }, (_, i) =>
    renderLineupSlot(side, teamId, i, lineup?.[i], formationTags[i]),
  ).join("");
  const tagPreview = formationTags.slice(0, 11).join(" · ");

  const sourceSelect =
    sources.length > 0
      ? `<div class="mw-select-wrap mw-select-wrap--compact mw-lineup-source-wrap">
          <select class="mw-lineup-source mw-select" data-lineup-source="${side}" aria-label="Lineup source for ${esc(label)}">
            ${sources.map((s, i) => `<option value="${esc(s.matchId)}"${i === 0 ? " selected" : ""}>${esc(s.label)}</option>`).join("")}
          </select>
        </div>`
      : "";

  const copyTools = `<div class="mw-lineup-tools">
        ${sourceSelect}
        ${
          sources.length
            ? `<button type="button" class="mw-btn-ghost mw-btn-copy-lineup" data-copy-lineup="${side}">Copy lineup</button>`
            : ""
        }
        <button type="button" class="mw-btn-ghost players-auto-btn" data-ss-fetch-lineup="${side}" title="Fetch this XI from SofaScore (serve.bat)">Fetch SofaScore XI</button>
        <button type="button" class="mw-btn-ghost players-auto-btn" data-apply-form-tags="${side}" title="Set position tags from the formation field above">Apply formation tags</button>
      </div>`;
  const noCopyHint = sources.length
    ? ""
    : `<p class="mw-lineup-no-copy admin-muted mb-0">No earlier matchweek XI for ${esc(team?.name ?? "this team")} yet — use <strong>Fetch SofaScore XI</strong> or enter manually.</p>`;

  return `
    <div class="mw-lineup-block h-100" data-lineup-side="${side}">
      <div class="mw-lineup-head row g-2 align-items-start">
        <div class="col-12">
          <h4 class="mw-lineup-title">${label}${team ? ` · ${esc(team.name)}` : ""}</h4>
        </div>
        <div class="col-12">${copyTools}${noCopyHint}</div>
      </div>
      <p class="mw-lineup-hint admin-muted">Tick the roster XI below, or drag <strong>⋮⋮</strong> to reorder slots. Positions stay locked to the formation (<strong>${esc(formation)}</strong>: ${esc(tagPreview)}). <strong>Copy lineup</strong> reuses a previous MW; <strong>Fetch SofaScore XI</strong> needs serve.bat.</p>
      ${namedLineupCount(lineup) > 0 && namedLineupCount(lineup) < LINEUP_SLOTS ? `<p class="fv-xi-warn">Optional XI — ${namedLineupCount(lineup)} of 11 named. Results can still be saved without a full lineup.</p>` : ""}
      ${lineupDuplicateNames(lineup).length ? `<p class="fv-xi-warn">Same player appears more than once in this XI.</p>` : ""}
      ${renderLineupRosterPickHtml(side, teamId, lineup)}
      <div class="admin-lineup-grid mw-lineup-grid" data-lineup-grid="${side}">${slots}</div>
    </div>
  `;
}

function applyCopiedLineupToEditor(side, lineup, sourceLabel) {
  const existing = readMwEditorDraft();
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const draft = existing ?? {
    id: matchEditId || "",
    time: $("#matchTime")?.value ?? "",
    stadium: $("#matchStadium")?.value ?? "",
    homeTeamId: home,
    awayTeamId: away,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
    formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
    goalEvents: readGoalEventsFromDom(),
    lineups: { home: readLineupFromDom("home"), away: readLineupFromDom("away") },
    tmMatchId: String($("#matchTmId")?.value ?? "").trim(),
    sofaScoreEventId: String($("#matchSsId")?.value ?? "").trim(),
    fbrefMatchId: String($("#matchFbrefId")?.value ?? "").trim(),
  };

  draft.lineups = draft.lineups ?? { home: [], away: [] };
  const form =
    side === "home"
      ? draft.formation?.[0] || $("#matchFormHome")?.value?.trim() || "4-2-3-1"
      : draft.formation?.[1] || $("#matchFormAway")?.value?.trim() || "4-3-3";
  const tags = getLineupFormationTags(form);
  draft.lineups[side] = cloneLineupSlots(lineup).map((slot, i) => ({
    ...slot,
    tag: tags[i] || slot.tag || "",
  }));
  draft.formationVerification = draft.formationVerification || readFormationVerificationFromDom();
  draft.tacticalFormations = draft.tacticalFormations || readTacticalFormationsFromDom();
  stageMwEditorDraft(draft);
  syncOpenMwReviewDraft(draft);
  renderPanel();
  toast(`Copied ${lineup.length} players — ${sourceLabel} · tags from ${form}`);
}

function resolveTmMatchIdForEditor() {
  const fromInput =
    typeof TransfermarktSync !== "undefined" && TransfermarktSync.parseSpielberichtMatchId
      ? TransfermarktSync.parseSpielberichtMatchId($("#matchTmId")?.value)
      : String($("#matchTmId")?.value ?? "").trim().match(/^\d+$/)?.[0] || "";
  if (fromInput) return fromInput;

  const editId = $("#matchEditId")?.value || matchEditId;
  const local = editId ? state().matches.find((m) => m.id === editId) : null;
  if (local?.tmMatchId) return String(local.tmMatchId);

  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  if (tmMatchdaySyncState?.tmFixtures?.length && home && away) {
    const homeClub =
      typeof TransfermarktTeams !== "undefined"
        ? TransfermarktTeams.clubIdForTeam(state().teams.find((t) => t.id === home) || { id: home })
        : null;
    const awayClub =
      typeof TransfermarktTeams !== "undefined"
        ? TransfermarktTeams.clubIdForTeam(state().teams.find((t) => t.id === away) || { id: away })
        : null;
    const hit = tmMatchdaySyncState.tmFixtures.find((f) => {
      if (!f.tmMatchId) return false;
      if (f.homeTeamId === home && f.awayTeamId === away) return true;
      if (homeClub && awayClub) {
        return Number(f.homeClubId) === Number(homeClub) && Number(f.awayClubId) === Number(awayClub);
      }
      return false;
    });
    if (hit?.tmMatchId) return String(hit.tmMatchId);
  }
  return "";
}

function findRosterForTmPlayer(teamId, tmPlayer) {
  const roster = playersForTeam(teamId);
  const num = Number(tmPlayer?.number);
  if (Number.isFinite(num) && num > 0) {
    const byNum = roster.find((p) => Number(p.number) === num);
    if (byNum) return byNum;
  }
  if (typeof TransfermarktSync !== "undefined" && TransfermarktSync.namesLooselyMatch) {
    const byName = roster.find((p) =>
      TransfermarktSync.namesLooselyMatch(p.name, tmPlayer?.name, {
        aNumber: p.number,
        bNumber: tmPlayer?.number,
        aNationality: p.nationality,
        bNationality: tmPlayer?.nationality || "",
      }),
    );
    if (byName) return byName;
  }
  return findRosterPlayerByName(teamId, tmPlayer?.name);
}

function mapTmSideToLineupSlots(tmSide, teamId) {
  const players = tmSide?.players ?? [];
  if (!players.length) return [];
  const formation = tmSide?.formation || "4-2-3-1";
  const tags =
    typeof TransfermarktSync !== "undefined" && TransfermarktSync.lineupTagsForFormation
      ? TransfermarktSync.lineupTagsForFormation(formation)
      : ["GK", "LB", "CB", "CB", "RB", "CM", "CM", "LW", "AM", "RW", "CF"];
  return players.slice(0, 11).map((tm, i) => {
    const roster = findRosterForTmPlayer(teamId, tm);
    const name =
      (typeof TransfermarktSync !== "undefined" && TransfermarktSync.toAsciiName
        ? TransfermarktSync.toAsciiName(roster?.name || tm.name)
        : roster?.name || tm.name) || tm.name;
    return {
      tag: tags[i] || "CM",
      number: roster?.number ?? tm.number ?? "",
      name,
      nationality: roster?.nationality ?? "",
      flag: roster?.flag ?? "",
      captain: Boolean(tm.captain),
      yellow: false,
      red: false,
      minutes: "",
    };
  });
}

function pairTmSidesToHomeAway(parsed, homeTeamId, awayTeamId) {
  const homeClub =
    typeof TransfermarktTeams !== "undefined"
      ? TransfermarktTeams.clubIdForTeam(state().teams.find((t) => t.id === homeTeamId) || { id: homeTeamId })
      : null;
  const awayClub =
    typeof TransfermarktTeams !== "undefined"
      ? TransfermarktTeams.clubIdForTeam(state().teams.find((t) => t.id === awayTeamId) || { id: awayTeamId })
      : null;
  let homeSide = parsed.home;
  let awaySide = parsed.away;
  if (homeClub && awayClub && parsed.home?.clubId && parsed.away?.clubId) {
    if (parsed.home.clubId === awayClub && parsed.away.clubId === homeClub) {
      homeSide = parsed.away;
      awaySide = parsed.home;
    } else if (parsed.home.clubId !== homeClub && parsed.away.clubId === homeClub) {
      homeSide = parsed.away;
      awaySide = parsed.home;
    }
  }
  return { homeSide, awaySide };
}

function applyTmLineupsToEditor({ homeLineup, awayLineup, homeForm, awayForm, tmMatchId, sofaScoreEventId, fbrefMatchId, toastMsg }) {
  const existing = readMwEditorDraft();
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const draft = existing ?? {
    id: matchEditId || "",
    time: $("#matchTime")?.value ?? "",
    stadium: $("#matchStadium")?.value ?? "",
    homeTeamId: home,
    awayTeamId: away,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
    formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
    goalEvents: readGoalEventsFromDom(),
    lineups: { home: readLineupFromDom("home"), away: readLineupFromDom("away") },
    tmMatchId: String($("#matchTmId")?.value ?? "").trim(),
    sofaScoreEventId: String($("#matchSsId")?.value ?? "").trim(),
    fbrefMatchId: String($("#matchFbrefId")?.value ?? "").trim(),
  };
  draft.lineups = draft.lineups ?? { home: [], away: [] };
  if (homeLineup) draft.lineups.home = cloneLineupSlots(homeLineup);
  if (awayLineup) draft.lineups.away = cloneLineupSlots(awayLineup);
  draft.formation = [
    homeForm || draft.formation?.[0] || "4-2-3-1",
    awayForm || draft.formation?.[1] || "4-3-3",
  ];
  if (tmMatchId) draft.tmMatchId = String(tmMatchId);
  if (sofaScoreEventId) draft.sofaScoreEventId = String(sofaScoreEventId);
  if (fbrefMatchId) draft.fbrefMatchId = String(fbrefMatchId);
  draft.formationVerification = draft.formationVerification || readFormationVerificationFromDom();
  draft.tacticalFormations = draft.tacticalFormations || readTacticalFormationsFromDom();
  clearMwFormationTagTimer();
  stageMwEditorDraft(draft);
  syncOpenMwReviewDraft(draft);
  renderPanel();
  if (toastMsg) toast(toastMsg);
}

function applyTmGoalsToEditor(goals, { replace = false, tmMatchId = "" } = {}) {
  const existing = readMwEditorDraft();
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const draft = existing ?? {
    id: matchEditId || "",
    time: $("#matchTime")?.value ?? "",
    stadium: $("#matchStadium")?.value ?? "",
    homeTeamId: home,
    awayTeamId: away,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
    formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
    goalEvents: readGoalEventsFromDom(),
    lineups: { home: readLineupFromDom("home"), away: readLineupFromDom("away") },
    tmMatchId: String($("#matchTmId")?.value ?? "").trim(),
    sofaScoreEventId: String($("#matchSsId")?.value ?? "").trim(),
    fbrefMatchId: String($("#matchFbrefId")?.value ?? "").trim(),
  };
  const incoming = tmGoalsForSave(goals);
  if (!incoming.length) return 0;
  if (replace || !(draft.goalEvents ?? []).length) {
    draft.goalEvents = incoming;
  } else {
    const byKey = new Map(
      (draft.goalEvents ?? []).map((g) => [
        `${g.minute}|${g.side}|${TransfermarktSync.normalizeNameKey?.(g.scorer) || String(g.scorer).toLowerCase()}`,
        g,
      ]),
    );
    for (const g of incoming) {
      const key = `${g.minute}|${g.side}|${TransfermarktSync.normalizeNameKey?.(g.scorer) || String(g.scorer).toLowerCase()}`;
      const prev = byKey.get(key);
      if (prev) {
        byKey.set(key, { ...prev, assist: g.assist || prev.assist || null, type: g.type || prev.type });
      } else {
        byKey.set(key, g);
      }
    }
    draft.goalEvents = [...byKey.values()].sort((a, b) => a.minute - b.minute);
  }
  if (tmMatchId) draft.tmMatchId = String(tmMatchId);
  const hs = draft.goalEvents.filter((g) => g.side === "home" && g.type !== "og").length;
  const as = draft.goalEvents.filter((g) => g.side === "away" && g.type !== "og").length;
  const ogHome = draft.goalEvents.filter((g) => g.side === "home" && g.type === "og").length;
  const ogAway = draft.goalEvents.filter((g) => g.side === "away" && g.type === "og").length;
  // Own goals credit the opposing side on the public site; keep simple FT score from non-OG sides + OG flips.
  draft.score = [hs + ogAway, as + ogHome];
  if (draft.status === "NS" && draft.score[0] + draft.score[1] > 0) draft.status = "FT";
  stageMwEditorDraft(draft);
  syncOpenMwReviewDraft(draft);
  renderPanel();
  return draft.goalEvents.length;
}

function pairSsSidesToHomeAway(parsed, homeTeamId, awayTeamId) {
  const homeName = state().teams.find((t) => t.id === homeTeamId)?.name || "";
  const awayName = state().teams.find((t) => t.id === awayTeamId)?.name || "";
  let homeSide = parsed.home;
  let awaySide = parsed.away;
  const matchName = (a, b) =>
    typeof SofaScoreSync !== "undefined" && SofaScoreSync.namesLooselyMatch
      ? SofaScoreSync.namesLooselyMatch(a, b)
      : String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  if (homeName && awayName && parsed.home?.teamName && parsed.away?.teamName) {
    if (matchName(parsed.home.teamName, awayName) && matchName(parsed.away.teamName, homeName)) {
      homeSide = parsed.away;
      awaySide = parsed.home;
    }
  }
  return { homeSide, awaySide };
}

function setMwLineupFetchBusy(busy) {
  const btnBoth = $("#btnSsFetchBothLineups");
  const btnGoals = $("#btnTmFetchGoalsAssists");
  const sideBtns = $$("[data-ss-fetch-lineup]");
  if (btnBoth) {
    btnBoth.disabled = busy;
    btnBoth.textContent = busy ? "Fetching…" : "Fetch both XIs from SofaScore";
  }
  if (btnGoals) btnGoals.disabled = busy;
  sideBtns.forEach((b) => {
    b.disabled = busy;
  });
}

async function resolveSsEventIdForEditor() {
  const fromInput =
    typeof SofaScoreSync !== "undefined" && SofaScoreSync.parseEventId
      ? SofaScoreSync.parseEventId($("#matchSsId")?.value)
      : String($("#matchSsId")?.value ?? "").trim().match(/^\d{4,}$/)?.[0] || "";
  const editId = $("#matchEditId")?.value || matchEditId;
  const local = editId ? state().matches.find((m) => m.id === editId) : null;
  if (fromInput) return { eventId: fromInput, entity: null };

  const saved = SofaScoreSync.parseEventId?.(local?.sofaScoreEventId) || "";
  if (saved) return { eventId: saved, entity: null };

  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const homeName = state().teams.find((t) => t.id === home)?.name || "";
  const awayName = state().teams.find((t) => t.id === away)?.name || "";
  if (!homeName || !awayName) return { eventId: "", entity: null };

  const time = $("#matchTime")?.value || local?.time || "";
  const round =
    Number($("#matchMw")?.value) ||
    parseMwNumber(local?.matchday) ||
    Number(FCDataStore.getLeagueMeta(leagueFilter)?.matchweek) ||
    0;
  const seasonYear = Number($("#tmMatchdaySeason")?.value) || Number(new Date().getFullYear());
  if (SofaScoreSync.fetchRoundEvents && round > 0) {
    try {
      const roundEvents = await SofaScoreSync.fetchRoundEvents(leagueFilter, seasonYear, round);
      const fromRound = SofaScoreSync.pickEventForTeams(roundEvents, {
        homeName,
        awayName,
        time,
        leagueId: leagueFilter,
        allowFuture: true,
      });
      if (fromRound?.id) return { eventId: String(fromRound.id), entity: fromRound };
    } catch {
      /* fall through to name search */
    }
  }

  const events = await SofaScoreSync.searchEvents(`${homeName} ${awayName}`);
  const picked = SofaScoreSync.pickEventForTeams(events, {
    homeName,
    awayName,
    time,
    leagueId: leagueFilter,
  });
  return { eventId: picked?.id ? String(picked.id) : "", entity: picked || null };
}

async function fetchSofaScoreLineupsForEditor(sides = ["home", "away"]) {
  if (typeof SofaScoreSync === "undefined") {
    return toast("SofaScore sync module failed to load");
  }
  if (!SofaScoreSync.isLocalProxyHost?.()) {
    return toast("Run serve.bat locally — SofaScore lineup fetch needs the local server proxy");
  }
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  if (!home || !away) return toast("Choose home and away teams first");

  setMwLineupFetchBusy(true);
  try {
    const resolved = await resolveSsEventIdForEditor();
    const eventId = resolved.eventId;
    if (!eventId) {
      return toast("Paste a SofaScore match id/URL, or keep home/away names so search can find the fixture");
    }

    const parsed = await SofaScoreSync.fetchAndParseLineups(eventId);
    if (resolved.entity?.homeTeam?.name) {
      parsed.home.teamName = parsed.home.teamName || resolved.entity.homeTeam.name;
      parsed.away.teamName = parsed.away.teamName || resolved.entity.awayTeam?.name || "";
    }
    const { homeSide, awaySide } = pairSsSidesToHomeAway(parsed, home, away);
    const wantHome = sides.includes("home");
    const wantAway = sides.includes("away");
    const homeLineup = wantHome ? mapTmSideToLineupSlots(homeSide, home) : null;
    const awayLineup = wantAway ? mapTmSideToLineupSlots(awaySide, away) : null;
    if (wantHome && !homeLineup?.length) throw new Error("No home starting XI found on SofaScore");
    if (wantAway && !awayLineup?.length) throw new Error("No away starting XI found on SofaScore");

    const parts = [];
    if (homeLineup?.length) parts.push(`home ${homeLineup.length}`);
    if (awayLineup?.length) parts.push(`away ${awayLineup.length}`);
    applyTmLineupsToEditor({
      homeLineup,
      awayLineup,
      homeForm: wantHome ? homeSide?.formation || "" : "",
      awayForm: wantAway ? awaySide?.formation || "" : "",
      sofaScoreEventId: parsed.eventId || eventId,
      toastMsg: null,
    });
    toast(`Fetched SofaScore XI — ${parts.join(" · ")}. Review pitch, then Save Match.`);
  } catch (err) {
    toast(err?.message || "SofaScore lineup fetch failed");
  } finally {
    setMwLineupFetchBusy(false);
  }
}

async function fetchTransfermarktGoalsAssistsForEditor() {
  if (typeof TransfermarktSync === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt goals fetch needs the local server proxy");
  }
  const matchId = resolveTmMatchIdForEditor();
  if (!matchId) {
    return toast("Paste a Transfermarkt match id/URL, or Compare this MW first so fixtures get a match id");
  }
  const btn = $("#btnTmFetchGoalsAssists");
  const btnBoth = $("#btnSsFetchBothLineups");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  if (btnBoth) btnBoth.disabled = true;
  try {
    const parsed = await TransfermarktSync.fetchAndParseSpielberichtGoals(matchId);
    const existing = readGoalEventsFromDom();
    const replace =
      !existing.length ||
      confirm("Replace current goal events with Transfermarkt scorers and assists?");
    const n = applyTmGoalsToEditor(parsed.goals, {
      replace,
      tmMatchId: parsed.tmMatchId || matchId,
    });
    toast(`Loaded ${n} goal event${n === 1 ? "" : "s"} from Transfermarkt (with assists where listed)`);
  } catch (err) {
    toast(err?.message || "Transfermarkt goals fetch failed");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Fetch goals & assists";
    }
    if (btnBoth) btnBoth.disabled = false;
  }
}

function matchweekFixtureToolbarHtml(teams) {
  return `<div class="mw-fixture-toolbar">
    ${matchweekClubFilterHtml(teams)}
    ${matchweekSearchFieldHtml()}
    <div class="mw-fixture-chip-filters">
      ${entryReviewFilterHtml()}
      ${matchweekStatusFilterHtml()}
    </div>
  </div>`;
}

function clubLineupXiListHtml(lineup) {
  const slots = (Array.isArray(lineup) ? lineup : []).filter(Boolean);
  if (!slots.length) return "";
  const items = slots
    .map((p) => {
      const name = String(p?.name ?? "").trim() || "—";
      const num = p?.number != null && String(p.number).trim() !== "" ? String(p.number) : "—";
      const tag = String(p?.tag ?? "").trim().toUpperCase() || "—";
      const cap = p?.captain ? ` <span class="mw-xi-c" title="Captain">C</span>` : "";
      return `<li class="mw-xi-row"><span class="mw-xi-tag">${esc(tag)}</span><span class="mw-xi-num">${esc(num)}</span><span class="mw-xi-name">${esc(name)}${cap}</span></li>`;
    })
    .join("");
  const n = namedLineupCount(lineup);
  const warn =
    n > 0 && n < LINEUP_SLOTS ? `<p class="fv-xi-warn">Optional XI — ${n} of 11 named.</p>` : "";
  return `<div class="mw-xi-panel"><ol class="mw-xi-list">${items}</ol>${warn}</div>`;
}

function mwFixtureCrestStyle(logo) {
  return logo
    ? `style="background-color:#fff;background-image:url('${esc(logo)}');background-size:68% auto;background-position:center;background-repeat:no-repeat"`
    : 'style="background-color:#fff"';
}

function renderClubLineupReviewCard(match, clubId, hasLineup) {
  const side = clubMatchSide(match, clubId);
  const ht = state().teams.find((t) => t.id === match.homeTeamId);
  const at = state().teams.find((t) => t.id === match.awayTeamId);
  const hName = ht?.name ?? "Home";
  const aName = at?.name ?? "Away";
  const club = state().teams.find((t) => t.id === clubId);
  const clubName = club?.name ?? "Club";
  const form = String(side === "away" ? match?.formation?.[1] : match?.formation?.[0] ?? "").trim();
  const lineup = clubMatchLineup(match, clubId);
  const mwLabel = match.matchday || "—";
  const emptyBody = `<div class="mw-lineup-review-empty">
      <p class="mw-lineup-review-empty__text">No saved lineup yet; switch to the match layout to save or edit.</p>
      <button type="button" class="mw-btn-ghost" data-mw-open-match-layout="${esc(match.id)}">Edit in match layout</button>
    </div>`;
  const body = hasLineup
    ? `<div class="mw-lineup-review-body">
        <div class="mw-lineup-pitch-wrap mw-lineup-pitch-wrap--review">${mwLineupPitchPreviewHtml(side || "home", clubId, form, lineup)}</div>
        ${clubLineupXiListHtml(lineup)}
      </div>`
    : emptyBody;

  return `<article class="mw-lineup-review-card${hasLineup ? "" : " is-empty"}${matchEditId === match.id ? " is-active" : ""}">
      <div class="mw-lineup-review-top">
        <span class="mw-pill">${esc(mwLabel)}</span>
        <span class="mw-fixture-day">${esc(match.time ?? "—")}</span>
      </div>
      <div class="mw-fixture-scoreline">
        <div class="mw-fixture-club home">
          <span class="mw-fixture-crest" ${mwFixtureCrestStyle(ht?.logo)} aria-hidden="true"></span>
          <span class="mw-fixture-name">${esc(hName)}</span>
        </div>
        <div class="mw-fixture-result">
          <span class="mw-fixture-goals">${esc(match.score?.[0] ?? 0)}</span>
          <span class="mw-fixture-sep">–</span>
          <span class="mw-fixture-goals">${esc(match.score?.[1] ?? 0)}</span>
        </div>
        <div class="mw-fixture-club away">
          <span class="mw-fixture-crest" ${mwFixtureCrestStyle(at?.logo)} aria-hidden="true"></span>
          <span class="mw-fixture-name">${esc(aName)}</span>
        </div>
      </div>
      ${body}
      ${
        hasLineup
          ? `<div class="mw-fixture-actions">
        <button type="button" class="mw-btn-ghost" data-mw-open-match-layout="${esc(match.id)}">Edit in match layout</button>
      </div>`
          : ""
      }
    </article>`;
}

function renderClubLineupCards(matches) {
  const weekList = matches ?? [];
  const teams = teamsForLeague(leagueFilter);
  const toolbar = matchweekFixtureToolbarHtml(teams);
  const clubId = mwClubFilter;
  const clubName = teams.find((t) => t.id === clubId)?.name || "this club";

  if (!clubId) {
    mwLineupPage = 1;
    return `${toolbar}
      <div class="matchweek-empty">
        <p class="matchweek-empty__title">Pick a club</p>
        <p class="matchweek-empty__text">Select a club above to review saved lineups across every gameweek.</p>
      </div>`;
  }

  const filtered = weekList.filter((m) => matchPassesClubFilter(m));
  if (!filtered.length) {
    mwLineupPage = 1;
    return `${toolbar}
      <div class="matchweek-empty">
        <p class="matchweek-empty__title">No fixtures for this club</p>
        <p class="matchweek-empty__text">Clear the club filter, or add a fixture on the Matches tab.</p>
        <button type="button" class="mw-btn-ghost" data-mw-fixtures-view="matches">Show match layout</button>
      </div>`;
  }

  const savedN = filtered.filter((m) => clubLineupIsSaved(m, clubId)).length;
  const missingN = filtered.length - savedN;
  if (!savedN) {
    mwLineupPage = 1;
    return `${toolbar}
      <div class="matchweek-empty">
        <p class="matchweek-empty__title">No saved lineup yet</p>
        <p class="matchweek-empty__text">No saved lineup yet; switch to the match layout to save or edit.</p>
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" data-mw-fixtures-view="matches">Show match layout</button>
      </div>`;
  }

  const pages = clampMwLineupPage(filtered.length);
  const start = (mwLineupPage - 1) * MW_LINEUP_PAGE_SIZE;
  const slice = filtered.slice(start, start + MW_LINEUP_PAGE_SIZE);
  const end = start + slice.length;
  const cards = slice
    .map((m) => renderClubLineupReviewCard(m, clubId, clubLineupIsSaved(m, clubId)))
    .join("");
  const pager = mwLineupPagerHtml(mwLineupPage, pages);
  const range = pages > 1 ? ` · showing ${start + 1}–${end} of ${filtered.length}` : "";
  const summary = `<p class="mw-lineup-review-summary">${savedN} saved XI${savedN === 1 ? "" : "s"} for ${esc(clubName)}${missingN ? ` · ${missingN} match${missingN === 1 ? "" : "es"} still empty` : ""}${range}</p>`;
  return `${toolbar}${summary}${pager}<div class="mw-lineup-review-list" id="mwLineupReviewList">${cards}</div>${pager}`;
}

function workspaceDraftForMatch(match) {
  if (!match?.id) return match;
  return mwWorkspaceDrafts[match.id] ? { ...match, ...mwWorkspaceDrafts[match.id], id: match.id } : match;
}

function persistWorkspaceRowFromDom(matchId) {
  const row = document.querySelector(`[data-mw-workspace-row="${CSS.escape(String(matchId))}"]`);
  if (!row) return;
  const match = state().matches.find((m) => m.id === matchId);
  if (!match) return;
  const prev = workspaceDraftForMatch(match);
  const homeScore = Number(row.querySelector("[data-ws-home-score]")?.value) || 0;
  const awayScore = Number(row.querySelector("[data-ws-away-score]")?.value) || 0;
  const time = String(row.querySelector("[data-ws-time]")?.value ?? "").trim() || prev.time || "—";
  const status = String(row.querySelector("[data-ws-status]")?.value ?? "").trim().toUpperCase() || prev.status || "NS";
  const sofaScoreEventId = String(row.querySelector("[data-ws-ss-id]")?.value ?? "").trim();
  let goalEvents = prev.goalEvents || [];
  const goalsBody = row.querySelector("[data-ws-goals-body]");
  if (goalsBody) {
    goalEvents = Array.from(goalsBody.querySelectorAll(".ge-row"))
      .map((tr) => {
        const assist = readGoalEventPlayerFromDom(tr, "assist");
        const type = readGoalEventTypeFromDom(tr);
        return {
          minute: Number(tr.querySelector(".ge-min")?.value) || 0,
          side: tr.querySelector(".ge-side")?.value === "away" ? "away" : "home",
          scorer: readGoalEventPlayerFromDom(tr, "scorer"),
          assist: assist || null,
          type: type || undefined,
        };
      })
      .filter((g) => g.scorer);
  }
  mwWorkspaceDrafts[matchId] = {
    ...prev,
    time,
    status,
    score: [homeScore, awayScore],
    sofaScoreEventId: sofaScoreEventId || prev.sofaScoreEventId || "",
    goalEvents,
    lineups: prev.lineups || match.lineups,
    formation: prev.formation || match.formation,
  };
}

function renderMatchweekWorkspace(matches) {
  const weekList = (matches ?? []).filter((m) => matchPassesClubFilter(m));
  const dirtyN = weekList.filter((m) => mwWorkspaceDrafts[m.id]).length;
  const toolbar = `<div class="mw-workspace-toolbar">
      <p class="admin-muted mb-0">Edit scores, goals/assists, and SofaScore ids for every fixture in this week. Lineups open in the match editor.</p>
      <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSaveMwWorkspaceWeek"${weekList.length ? "" : " disabled"}>Save week${dirtyN ? ` (${dirtyN})` : ""}</button>
    </div>`;
  if (!weekList.length) {
    return `${toolbar}<div class="matchweek-empty"><p class="matchweek-empty__title">No fixtures this week</p><p class="matchweek-empty__text">Fetch gameweek or add fixtures first.</p></div>`;
  }
  const rows = weekList
    .map((raw) => {
      const match = workspaceDraftForMatch(raw);
      const ht = state().teams.find((t) => t.id === match.homeTeamId);
      const at = state().teams.find((t) => t.id === match.awayTeamId);
      const hName = ht?.name ?? "Home";
      const aName = at?.name ?? "Away";
      const goals = (match.goalEvents ?? []).filter((g) => String(g?.scorer ?? "").trim());
      const assists = goals.filter((g) => String(g?.assist ?? "").trim()).length;
      const homeXi = namedLineupCount(match.lineups?.home);
      const awayXi = namedLineupCount(match.lineups?.away);
      const expanded = mwWorkspaceExpandedId === match.id;
      const dirty = Boolean(mwWorkspaceDrafts[match.id]);
      const ssId = String(match.sofaScoreEventId ?? "").trim();
      const goalsEditor = expanded
        ? `<div class="mw-workspace-goals">
            <table class="ge-table mw-workspace-ge-table">
              <thead><tr><th>Min</th><th>Side</th><th>Scorer</th><th>Assist</th><th>Type</th><th></th></tr></thead>
              <tbody data-ws-goals-body>${(goals.length ? goals : [{ minute: "", side: "home", scorer: "", assist: "" }])
                .map((ev, i) =>
                  renderGoalEventRowHtml(ev, i, match.homeTeamId, match.awayTeamId, match.lineups),
                )
                .join("")}</tbody>
            </table>
            <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-ws-add-goal="${esc(match.id)}">+ Goal</button>
          </div>`
        : "";
      return `<article class="mw-workspace-row${expanded ? " is-open" : ""}${dirty ? " is-dirty" : ""}" data-mw-workspace-row="${esc(match.id)}" data-ws-home-id="${esc(match.homeTeamId)}" data-ws-away-id="${esc(match.awayTeamId)}">
        <div class="mw-workspace-row__main">
          <button type="button" class="mw-workspace-row__toggle" data-ws-toggle="${esc(match.id)}" aria-expanded="${expanded ? "true" : "false"}">
            <span class="mw-workspace-row__teams">${esc(hName)} vs ${esc(aName)}</span>
            <span class="mw-workspace-row__meta">${esc(match.time || "—")} · ${goals.length} goal${goals.length === 1 ? "" : "s"}${assists ? ` · ${assists} assist${assists === 1 ? "" : "s"}` : ""} · XI ${homeXi}/11 · ${awayXi}/11 · ${ssId ? `SS ${ssId}` : "no SS id"}${dirty ? " · unsaved" : ""}</span>
          </button>
          <div class="mw-workspace-row__scores">
            <input class="mw-input mw-workspace-score" type="number" min="0" max="99" data-ws-home-score value="${esc(match.score?.[0] ?? 0)}" aria-label="${esc(hName)} score" />
            <span>–</span>
            <input class="mw-input mw-workspace-score" type="number" min="0" max="99" data-ws-away-score value="${esc(match.score?.[1] ?? 0)}" aria-label="${esc(aName)} score" />
          </div>
          <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-edit-mw-match="${esc(match.id)}">Full editor</button>
        </div>
        <div class="mw-workspace-row__detail${expanded ? "" : " admin-hidden"}">
          <div class="mw-workspace-fields">
            <div class="mw-field mb-0"><label>Kickoff / day</label><input class="mw-input" type="text" data-ws-time value="${esc(match.time ?? "")}" /></div>
            <div class="mw-field mb-0"><label>Status</label>
              <div class="mw-select-wrap"><select class="mw-select" data-ws-status>
                ${["NS", "LIVE", "HT", "FT", "POSTP"].map((s) => `<option value="${s}"${String(match.status || "NS").toUpperCase() === s ? " selected" : ""}>${s}</option>`).join("")}
              </select></div>
            </div>
            <div class="mw-field mb-0"><label>SofaScore event id</label><input class="mw-input" type="text" data-ws-ss-id value="${esc(ssId)}" placeholder="e.g. 12436888" /></div>
          </div>
          ${goalsEditor}
        </div>
      </article>`;
    })
    .join("");
  return `${toolbar}<div class="mw-workspace-list">${rows}</div>`;
}

function saveMatchweekWorkspaceWeek() {
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const mwFromInput = Number($("#mwNum")?.value);
  const matchweek = Number.isInteger(mwFromInput) && mwFromInput > 0 ? mwFromInput : meta.matchweek ?? 36;
  const mwTag = `MW ${matchweek}`;
  const list =
    typeof filterMatchesForLeagueWeek === "function"
      ? filterMatchesForLeagueWeek(state().matches, leagueFilter, matchweek)
      : state().matches.filter((m) => m.leagueId === leagueFilter && (m.matchday === mwTag || !m.matchday));

  if (mwWorkspaceExpandedId) persistWorkspaceRowFromDom(mwWorkspaceExpandedId);
  document.querySelectorAll("[data-mw-workspace-row]").forEach((el) => {
    const id = el.getAttribute("data-mw-workspace-row");
    if (id) persistWorkspaceRowFromDom(id);
  });

  const dirtyIds = Object.keys(mwWorkspaceDrafts).filter((id) => list.some((m) => m.id === id));
  if (!dirtyIds.length) return toast("No workspace edits to save");

  let savedN = 0;
  for (const id of dirtyIds) {
    const prev = state().matches.find((m) => m.id === id);
    const draft = workspaceDraftForMatch(prev);
    if (!prev || !draft) continue;
    const compiled = compileMatchRecordFromParts({
      home: draft.homeTeamId,
      away: draft.awayTeamId,
      idHint: id,
      prev,
      time: draft.time,
      stadium: draft.stadium,
      score: draft.score,
      statusPick: draft.status,
      matchdayRaw: parseMwNumber(draft.matchday) || matchweek,
      stageValue: draft.matchday,
      formation: draft.formation,
      lineups: draft.lineups,
      goalEventsRaw: draft.goalEvents,
      tmMatchId: draft.tmMatchId,
      sofaScoreEventId: draft.sofaScoreEventId,
      fbrefMatchId: draft.fbrefMatchId,
      formationVerification: draft.formationVerification,
      tacticalFormations: draft.tacticalFormations,
      entryReview: draft.entryReview,
      applyRosterAdds: false,
    });
    if (compiled.error) {
      toast(compiled.error);
      continue;
    }
    FCDataStore.upsertMatch(compiled.saved);
    delete mwWorkspaceDrafts[id];
    savedN += 1;
  }
  if (!savedN) return;
  syncToAppArrays();
  toast(`Saved ${savedN} match${savedN === 1 ? "" : "es"} for MW ${matchweek}`);
  renderPanel();
}

function bindMatchweekWorkspace() {
  if (mwFixturesView !== "workspace") return;
  $("#btnSaveMwWorkspaceWeek")?.addEventListener("click", saveMatchweekWorkspaceWeek);
  document.querySelectorAll("[data-ws-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ws-toggle");
      if (!id) return;
      if (mwWorkspaceExpandedId && mwWorkspaceExpandedId !== id) {
        persistWorkspaceRowFromDom(mwWorkspaceExpandedId);
      }
      if (mwWorkspaceExpandedId === id) {
        persistWorkspaceRowFromDom(id);
        mwWorkspaceExpandedId = "";
      } else {
        mwWorkspaceExpandedId = id;
      }
      renderPanel();
    });
  });
  document.querySelectorAll("[data-ws-add-goal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-ws-add-goal");
      if (!id) return;
      persistWorkspaceRowFromDom(id);
      const match = workspaceDraftForMatch(state().matches.find((m) => m.id === id));
      const goals = [...(match?.goalEvents ?? [])];
      goals.push({ minute: "", side: "home", scorer: "", assist: "", type: "goal" });
      mwWorkspaceDrafts[id] = { ...match, goalEvents: goals };
      mwWorkspaceExpandedId = id;
      renderPanel();
    });
  });
  document.querySelectorAll("[data-mw-workspace-row]").forEach((row) => {
    const id = row.getAttribute("data-mw-workspace-row");
    row.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("change", () => {
        if (id) persistWorkspaceRowFromDom(id);
      });
    });
  });
  if (mwWorkspaceExpandedId) {
    bindGoalEventDeletes();
    bindGoalEventRowHandlers();
  }
}

function mwFixtureCardHtml(match, { clubWeeks = false } = {}) {
  const ht = state().teams.find((t) => t.id === match.homeTeamId);
  const at = state().teams.find((t) => t.id === match.awayTeamId);
  const hName = ht?.name ?? "Home";
  const aName = at?.name ?? "Away";
  const namedGoals = p9a()?.namedGoalEvents?.(match) || (match.goalEvents ?? []).filter((g) => String(g?.scorer ?? "").trim());
  const goals = namedGoals.length;
  const active = matchEditId === match.id;
  const bucket = mwFixtureStatusBucket(match);
  const attention = mwFixtureNeedsAttention(match);
  const crestStyle = (logo) =>
    logo
      ? `style="background-color:#fff;background-image:url('${esc(logo)}');background-size:68% auto;background-position:center;background-repeat:no-repeat"`
      : 'style="background-color:#fff"';
  const scoreHome = match.score?.[0] ?? 0;
  const scoreAway = match.score?.[1] ?? 0;
  const showScore = bucket !== "NS" || Number(scoreHome) + Number(scoreAway) > 0 || goals > 0;

  return `
        <div class="col-12 col-lg-6 mw-fixture-sort" data-match-id="${esc(match.id)}" draggable="${clubWeeks ? "false" : "true"}">
        <article class="mw-fixture-card h-100 mw-fixture-card--${esc(bucket.toLowerCase())}${active ? " is-active" : ""}${attention ? " is-attention" : ""}">
          <div class="mw-fixture-card__stripe" aria-hidden="true"></div>
          <div class="mw-fixture-top">
            ${clubWeeks ? "" : `<span class="player-drag-handle mw-fixture-drag" title="Drag to reorder" aria-hidden="true">⋮⋮</span>`}
            <span class="mw-fixture-day">${esc(match.time ?? "—")}</span>
            ${fixtureStatusBadgeHtml(match)}
            ${fixtureAttentionBadgeHtml(match)}
            ${active ? '<span class="mw-fixture-editing">Editing</span>' : ""}
          </div>
          <div class="mw-fixture-scoreline">
            <div class="mw-fixture-club home">
              <span class="mw-fixture-crest" ${crestStyle(ht?.logo)} aria-hidden="true"></span>
              <span class="mw-fixture-name">${esc(hName)}</span>
            </div>
            <div class="mw-fixture-result${showScore ? "" : " mw-fixture-result--upcoming"}" title="${showScore ? "Score" : "Upcoming — score not required yet"}">
              ${
                showScore
                  ? `<span class="mw-fixture-goals">${esc(scoreHome)}</span><span class="mw-fixture-sep">–</span><span class="mw-fixture-goals">${esc(scoreAway)}</span>`
                  : `<span class="mw-fixture-vs">vs</span>`
              }
            </div>
            <div class="mw-fixture-club away">
              <span class="mw-fixture-crest" ${crestStyle(at?.logo)} aria-hidden="true"></span>
              <span class="mw-fixture-name">${esc(aName)}</span>
            </div>
          </div>
          <div class="mw-fixture-meta">
            ${match.matchday && (clubWeeks || (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter))) ? `<span class="mw-pill">${esc(match.matchday)}</span>` : ""}
            ${fixtureFormationMetaHtml(match)}
            ${goals ? `<span class="mw-pill mw-pill--goals">${goals} goal${goals === 1 ? "" : "s"}</span>` : bucket === "FT" && Number(scoreHome) + Number(scoreAway) === 0 ? `<span class="mw-pill">0–0</span>` : ""}
            ${entryReviewChipHtml(match)}
            ${match.stadium ? `<span class="mw-pill mw-pill--venue">${esc(match.stadium)}</span>` : ""}
          </div>
          ${fixtureGoalAssistHtml(match)}
          ${mwFixturePositionActionsHtml(match, ht, at)}
          <div class="mw-fixture-actions">
            <button type="button" class="mw-btn-ghost" data-edit-mw-match="${esc(match.id)}">Edit</button>
            <button type="button" class="mw-btn-danger" data-del-mw-match="${esc(match.id)}">Remove</button>
          </div>
        </article>
        </div>`;
}

function mwFixturePositionProgressChip(match, teamId, sideLabel) {
  const roster = teamId ? playersForTeam(teamId) : [];
  const prog =
    p9d()?.clubMatchRecordingProgress?.({
      matchId: match.id,
      teamId,
      rosterPlayers: roster,
      records: playerPositionRecords(),
    }) || null;
  if (!prog) return "";
  const title = prog.eligibleAvailable
    ? `Recording progress for ${sideLabel}: ${prog.recorded} of ${prog.eligible} roster players have a saved status (Played needs position · DNP · Unknown). Not match participation.`
    : `Recording progress for ${sideLabel}: roster denominator unavailable — showing recorded count only. Not match participation.`;
  const incomplete = prog.needPos ? ` · ${prog.needPos} incomplete` : "";
  const openBit =
    prog.eligibleAvailable && prog.open != null ? ` · ${prog.open} not recorded` : "";
  return `<span class="mw-pos-progress" title="${esc(title)}"><span class="mw-pos-progress__side">${esc(sideLabel)}</span> <strong>${esc(prog.ratioLabel)}</strong>${esc(incomplete)}${esc(openBit)}</span>`;
}

function mwFixturePositionActionsHtml(match, ht, at) {
  const completed = p9d()?.isFixtureCompletedForPositions?.(match) ?? ["FT", "AET", "PEN", "AWD"].includes(String(match?.status || "").toUpperCase());
  const focus = phase9dContext?.focusMatchId === match.id || matchEditId === match.id;
  const progress =
    completed
      ? `<div class="mw-pos-progress-row" aria-label="Position recording progress">
          ${mwFixturePositionProgressChip(match, match.homeTeamId, "Home")}
          ${mwFixturePositionProgressChip(match, match.awayTeamId, "Away")}
        </div>`
      : "";
  if (!completed) {
    return `<div class="mw-fixture-pos-actions">
      <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" disabled title="Available after FT / AET / PEN / AWD">Record player positions</button>
      <span class="admin-muted mw-fixture-pos-hint">Finish the fixture first</span>
    </div>`;
  }
  return `<div class="mw-fixture-pos-actions${focus ? " is-focus" : ""}">
      <span class="mw-fixture-pos-label">Record player positions</span>
      <div class="mw-fixture-pos-btns">
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-record-pos-match="${esc(match.id)}" data-record-pos-side="home" title="Open ${esc(ht?.name || "home")} match-position workspace">Home · ${esc(ht?.name || "Home")}</button>
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-record-pos-match="${esc(match.id)}" data-record-pos-side="away" title="Open ${esc(at?.name || "away")} match-position workspace">Away · ${esc(at?.name || "Away")}</button>
      </div>
      ${progress}
    </div>`;
}

function renderFixtureCards(matches) {
  if (mwFixturesView === "lineups") mwFixturesView = "matches";
  const weekList = matches ?? [];
  const teams = teamsForLeague(leagueFilter);
  if (mwClubFilter && !teams.some((t) => t.id === mwClubFilter)) mwClubFilter = "";
  if (mwFixturesView === "workspace") return renderMatchweekWorkspace(weekList);
  if (mwFixturesView === "lineups") return renderClubLineupCards(weekList);
  const clubWeeks = Boolean(mwClubFilter);
  const teamNames = mwTeamNameLookup();
  const filtered = weekList.filter((m) => matchPassesMwListFilters(m, teamNames));
  const toolbar = matchweekFixtureToolbarHtml(teams);
  if (!weekList.length) {
    if (clubWeeks) {
      return `${toolbar}
      <div class="matchweek-empty">
        <p class="matchweek-empty__title">No fixtures for this club</p>
        <p class="matchweek-empty__text">Clear the club filter, or add a fixture for them on the Matchweek tab.</p>
      </div>`;
    }
    return `${toolbar}
      <div class="matchweek-empty">
        <div class="matchweek-empty__icon" aria-hidden="true"></div>
        <p class="matchweek-empty__title">No fixtures yet</p>
        <p class="matchweek-empty__text">Add matches for this gameweek — they appear in the public Match Center. Or pick a club to see every gameweek.</p>
        <button type="button" class="mw-btn-primary mw-btn-primary--sm matchweek-empty__btn" id="btnNewMwMatchEmpty">+ Add first fixture</button>
      </div>`;
  }

  if (!filtered.length) {
    return `${toolbar}
      <div class="matchweek-empty">
        <p class="matchweek-empty__title">No fixtures match these filters</p>
        <p class="matchweek-empty__text">Try another club, status, search, or clear filters.</p>
      </div>`;
  }

  // Date headings follow existing list order (no regroup) so drag-reorder IDs stay stable.
  const dateCounts = new Map();
  for (const m of filtered) {
    const key = String(m?.time ?? "").trim() || "Date TBD";
    dateCounts.set(key, (dateCounts.get(key) || 0) + 1);
  }
  const dateKeys = [...dateCounts.keys()];
  const useHeadings = dateKeys.length > 1 || (dateKeys.length === 1 && dateKeys[0] !== "Date TBD");
  let lastDate = null;
  const cards = filtered
    .map((m) => {
      const dateLabel = String(m?.time ?? "").trim() || "Date TBD";
      let heading = "";
      if (useHeadings && dateLabel !== lastDate) {
        lastDate = dateLabel;
        heading = `<div class="col-12 mw-fixture-date-heading" aria-label="${esc(dateLabel)}">
            <h4 class="mw-fixture-date-group__title"><span>${esc(dateLabel)}</span><span class="mw-fixture-date-group__count">${dateCounts.get(dateLabel) || 0}</span></h4>
          </div>`;
      }
      return heading + mwFixtureCardHtml(m, { clubWeeks });
    })
    .join("");

  return `${toolbar}<div class="row g-2 g-md-3 mw-fixture-list">${cards}</div>`;
}

function nationalityDatalistHtml() {
  const names = new Set(typeof NationalityFlags !== "undefined" ? NationalityFlags.listNationalities() : []);
  for (const p of state().players) {
    if (p.nationality?.trim()) names.add(p.nationality.trim());
  }
  return [...names]
    .sort((a, b) => a.localeCompare(b))
    .map((n) => `<option value="${esc(n)}"></option>`)
    .join("");
}

function leagueUiValue(id) {
  const fallback = { c1: "#2de2e6", c2: "#7c5cff", mask: "trophy" };
  return { ...fallback, ...(state().leagueUi?.[id] ?? {}) };
}

function leagueFeatureValue(id, fid) {
  const stored = state().leagueFeatures?.[id];
  if (stored && Object.prototype.hasOwnProperty.call(stored, fid)) return stored[fid] !== false;
  const defaults = typeof defaultLeagueFeatures === "function" ? defaultLeagueFeatures(id) : {};
  return defaults[fid] !== false;
}

function leaguesStats(all) {
  const teamCount = state().teams.length;
  const matchCount = state().matches.length;
  const playerCount = state().players.length;
  return {
    leagues: all.length,
    teams: teamCount,
    matches: matchCount,
    players: playerCount,
  };
}

function leaguesStatChipsHtml(stats) {
  return `<div class="leagues-stat-row" aria-label="Leagues summary">
    <span class="leagues-stat-chip leagues-stat-chip--leagues"><span class="leagues-stat-chip__label">Leagues</span><span class="leagues-stat-chip__val">${stats.leagues}</span></span>
    <span class="leagues-stat-chip leagues-stat-chip--teams"><span class="leagues-stat-chip__label">Teams</span><span class="leagues-stat-chip__val">${stats.teams}</span></span>
    <span class="leagues-stat-chip leagues-stat-chip--matches"><span class="leagues-stat-chip__label">Matches</span><span class="leagues-stat-chip__val">${stats.matches}</span></span>
    <span class="leagues-stat-chip leagues-stat-chip--players"><span class="leagues-stat-chip__label">Players</span><span class="leagues-stat-chip__val">${stats.players}</span></span>
  </div>`;
}

function leaguesEmptyListHtml() {
  return `<div class="leagues-empty-list">
    <p class="leagues-empty-list__text">No leagues yet — create one in the editor below.</p>
  </div>`;
}

function leagueEmblemStyle(ui) {
  const mask =
    typeof LEAGUE_MASKS !== "undefined" && LEAGUE_MASKS[ui.mask]
      ? `--lg-mask:${LEAGUE_MASKS[ui.mask]};`
      : "";
  return `--lg-c1:${ui.c1};--lg-c2:${ui.c2};${mask}`;
}

function leagueCardHtml(l) {
  const lui = leagueUiValue(l.id);
  const teamCount = state().teams.filter((t) => t.leagueId === l.id).length;
  const matchCount = state().matches.filter((m) => m.leagueId === l.id).length;
  const playerCount = state().players.filter((p) => {
    const team = state().teams.find((t) => t.id === p.teamId);
    return team?.leagueId === l.id;
  }).length;
  const isActive = leagueFilter === l.id;
  return `<article class="lg-card${isActive ? " lg-card--active" : ""}" data-league-id="${esc(l.id)}">
    <div class="lg-card__stripe" style="background:linear-gradient(90deg, ${esc(lui.c1)} 0%, ${esc(lui.c2)} 100%)" aria-hidden="true"></div>
    <div class="lg-card__brand">
      <span class="lg-card__emblem" style="${leagueEmblemStyle(lui)}" aria-hidden="true"></span>
      <div class="lg-card__copy">
        <h4 class="lg-card__name">${esc(l.name)}</h4>
        <p class="lg-card__meta">${esc(l.id)} · ${teamCount} team${teamCount === 1 ? "" : "s"}${isActive ? ' · <span class="lg-card__active-tag">Active</span>' : ""}</p>
      </div>
    </div>
    <div class="lg-card__stats">
      <span class="lg-card__stat"><span class="lg-card__stat-val">${matchCount}</span><span class="lg-card__stat-label">Matches</span></span>
      <span class="lg-card__stat"><span class="lg-card__stat-val">${playerCount}</span><span class="lg-card__stat-label">Players</span></span>
    </div>
    <div class="lg-card__actions">
      <button type="button" class="mw-btn-ghost lg-card__edit" data-edit-league="${esc(l.id)}">Edit</button>
      <button type="button" class="mw-btn-danger lg-card__del lg-danger" data-del-league="${esc(l.id)}">Delete</button>
    </div>
  </article>`;
}

const LEAGUE_MASK_META = {
  trophy: { label: "Trophy", emoji: "🏆" },
  sun: { label: "Sun", emoji: "☀️" },
  boot: { label: "Boot", emoji: "👟" },
  eagle: { label: "Eagle", emoji: "🦅" },
  hex: { label: "Hex", emoji: "⬡" },
};

function leagueMaskMeta(key) {
  return LEAGUE_MASK_META[key] || { label: String(key || "Icon").replace(/^./, (c) => c.toUpperCase()), emoji: "◆" };
}

function confirmLeaveLeagueForm() {
  if (!leagueFormDirty) return true;
  return window.confirm("You have unsaved league changes. Leave without saving?");
}

function readLeagueFormSnapshot() {
  const features = Array.from(document.querySelectorAll(".lg-feature"))
    .map((cb) => `${cb.getAttribute("data-feature")}:${cb.checked ? "1" : "0"}`)
    .join("|");
  return [
    $("#lgName")?.value ?? "",
    $("#lgId")?.value ?? "",
    $("#lgC1")?.value ?? "",
    $("#lgC2")?.value ?? "",
    $("#lgMask")?.value ?? "",
    features,
  ].join("\n");
}

function syncLeagueFormDirty() {
  leagueFormDirty = readLeagueFormSnapshot() !== leagueFormSnapshot;
  $("#leagueUnsavedBanner")?.classList.toggle("admin-hidden", !leagueFormDirty);
  $("#btnSaveLeague")?.classList.toggle("is-unsaved", leagueFormDirty);
}

function updateLeagueIdPreview() {
  const live = $("#lgIdLive");
  if (!live) return;
  const editing = !!$("#leagueEditId")?.value;
  if (editing) {
    const locked = $("#leagueEditId").value;
    live.innerHTML = `ID is locked: <code>${esc(locked)}</code>`;
    return;
  }
  const custom = ($("#lgId")?.value ?? "").trim();
  const name = ($("#lgName")?.value ?? "").trim();
  const slugFn = typeof FCDataStore !== "undefined" ? FCDataStore.slugify : (s) => String(s).toLowerCase();
  const slug = slugFn(custom || name);
  if (!slug) {
    live.textContent = "ID will appear here as you type the name.";
    return;
  }
  live.innerHTML = `Will be saved as <code>${esc(slug)}</code>`;
}

function updateLeagueMaskGlyph() {
  const glyph = $("#lgMaskGlyph");
  const mask = $("#lgMask")?.value || "trophy";
  if (!glyph) return;
  if (typeof LEAGUE_MASKS !== "undefined" && LEAGUE_MASKS[mask]) {
    glyph.style.setProperty("--lg-mask", LEAGUE_MASKS[mask]);
  }
}

function updateLeagueSwatchChips() {
  const c1 = $("#lgC1")?.value || "#2de2e6";
  const c2 = $("#lgC2")?.value || "#7c5cff";
  const chip1 = $("#lgC1Chip");
  const chip2 = $("#lgC2Chip");
  const hex1 = $("#lgC1Hex");
  const hex2 = $("#lgC2Hex");
  if (chip1) chip1.style.background = c1;
  if (chip2) chip2.style.background = c2;
  if (hex1) hex1.textContent = c1;
  if (hex2) hex2.textContent = c2;
}

function leagueDeleteStats(id) {
  const teams = state().teams.filter((t) => t.leagueId === id);
  const teamIds = new Set(teams.map((t) => t.id));
  const players = state().players.filter((p) => teamIds.has(p.teamId)).length;
  const matches = state().matches.filter((m) => m.leagueId === id).length;
  return { teams: teams.length, players, matches };
}

function panelLeagues() {
  const all = leagues();
  const editing = !!leagueEditId && all.some((l) => l.id === leagueEditId);
  const editLeague = editing ? all.find((l) => l.id === leagueEditId) : null;
  const ui = leagueUiValue(editing ? leagueEditId : "__new__");
  const maskKeys = typeof LEAGUE_MASKS !== "undefined" ? Object.keys(LEAGUE_MASKS) : ["trophy"];
  const schema = typeof LEAGUE_FEATURE_SCHEMA !== "undefined" ? LEAGUE_FEATURE_SCHEMA : [];
  const stats = leaguesStats(all);

  const featureRefId = editing ? leagueEditId : "__new__";
  const groups = {};
  for (const f of schema) (groups[f.group] ??= []).push(f);
  const featureGroupsHtml = Object.entries(groups)
    .map(([group, items]) => {
      const slug = String(group)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      return `
        <div class="col-12 col-md-6 col-xl-4">
          <div class="lg-feature-group lg-feature-group--${esc(slug)}">
            <p class="lg-feature-group-title">${esc(group)}</p>
            ${items
              .map(
                (f) => `
                  <label class="lg-toggle">
                    <input type="checkbox" class="lg-feature" data-feature="${esc(f.id)}" ${leagueFeatureValue(featureRefId, f.id) ? "checked" : ""} />
                    <span class="lg-toggle__box" aria-hidden="true"></span>
                    <span>${esc(f.label)}</span>
                  </label>
                `,
              )
              .join("")}
          </div>
        </div>
      `;
    })
    .join("");

  const listBody = all.length
    ? all.map((l) => leagueCardHtml(l)).join("")
    : leaguesEmptyListHtml();

  return `
    <div class="mw-page leagues-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Competitions</p>
            <h2 class="mw-heading">Leagues</h2>
            <p class="mw-lead">Create a league, set its accent and icon, then build its teams, players, and matchweeks. Turn sections and fields on or off per league.</p>
            ${all.length ? leaguesStatChipsHtml(stats) : ""}
          </div>
          <aside class="mw-hero__aside">
            <div class="mw-hero-preview leagues-hero-preview__box">
              <span class="mw-hero-preview-label">Total leagues</span>
              <strong class="mw-hero-preview-title">${all.length}</strong>
              <span class="mw-hero-preview-range">${all.length ? "Active competitions" : "None yet"}</span>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--leagues" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--leagues" aria-hidden="true"></div>
          <div>
            <h3>All leagues</h3>
            <p>Edit accents and features or remove a league. Deleting also removes its teams, players, fixtures, and all related data.</p>
          </div>
        </div>
        <div class="leagues-list-wrap">
          <div class="leagues-list" id="leaguesList">${listBody}</div>
        </div>
        <div class="lg-delete-confirm admin-hidden" id="lgDeleteConfirm">
          <p class="lg-delete-confirm__lead"><strong>This cannot be undone.</strong> Deleting a league also removes its teams, players, fixtures, standings, scorers, and transfers.</p>
          <p class="lg-delete-confirm__stats admin-muted" id="lgDeleteConfirmStats"></p>
          <div class="mw-field">
            <label for="lgDeleteConfirmName">Type the league name to confirm</label>
            <input id="lgDeleteConfirmName" class="mw-input" type="text" autocomplete="off" />
          </div>
          <div class="lg-delete-confirm__actions">
            <button type="button" class="lg-delete-confirm__go" id="lgDeleteConfirmGo" disabled>Delete league</button>
            <button type="button" class="lg-delete-confirm__cancel" id="lgDeleteConfirmCancel">Cancel</button>
          </div>
        </div>
      </section>

      <section class="mw-card mw-card--striped mw-editor leagues-editor is-open" id="leagueEditor">
        <div class="mw-card__stripe mw-card__stripe--leagues" aria-hidden="true"></div>
        <div class="mw-editor-head leagues-editor-head">
          <div class="mw-card-head mw-card-head--icon mb-0">
            <div class="mw-card-head__icon mw-card-head__icon--leagues-edit" aria-hidden="true"></div>
            <div>
              <p class="mw-eyebrow mb-1">${editing ? "Editing league" : "New league"}</p>
              <h3 class="mw-editor-title mb-0">${editing ? esc(editLeague?.name ?? "") : "Add a league"}</h3>
            </div>
          </div>
          ${editing ? `<button type="button" class="mw-btn-ghost leagues-new-btn" id="btnNewLeague">New league</button>` : ""}
        </div>

        <input type="hidden" id="leagueEditId" value="${esc(editing ? leagueEditId : "")}" />

        <div class="mw-editor-section leagues-editor-section">
          <h4 class="mw-section-label"><span class="mw-section-icon">①</span> Identity</h4>
          <p class="mw-section-hint">These colours and the icon style appear on the public site for this competition.</p>
          <div class="lg-identity-preview">
            <span class="lg-identity-preview__emblem" id="lgPreviewEmblem" style="${leagueEmblemStyle(ui)}" aria-hidden="true"></span>
            <div class="lg-identity-preview__copy">
              <strong class="lg-identity-preview__title">${esc(editLeague?.name || "New league preview")}</strong>
              <p class="lg-identity-preview__hint">Live preview of accent gradient and icon mask.</p>
            </div>
          </div>
          <div class="row g-2 g-md-3 mw-field-grid">
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="lgName">League name</label>
                <input id="lgName" class="mw-input" type="text" value="${esc(editLeague?.name ?? "")}" placeholder="Eredivisie" />
                <p class="mw-field-note lg-id-live" id="lgIdLive">${editing ? `ID is locked: <code>${esc(leagueEditId)}</code>` : "ID will appear here as you type the name."}</p>
              </div>
            </div>
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="lgId">League ID</label>
                <input id="lgId" class="mw-input" type="text" value="${esc(editing ? leagueEditId : "")}" placeholder="optional override" ${editing ? "disabled" : ""} />
                <p class="mw-field-note admin-muted">${editing ? "ID can't change after creation." : "Leave blank to use the generated ID above."}</p>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="mw-field">
                <label for="lgC1">Accent 1</label>
                <div class="lg-swatch">
                  <span class="lg-swatch__chip" id="lgC1Chip" style="background:${esc(ui.c1)}"></span>
                  <span class="lg-swatch__hex" id="lgC1Hex">${esc(ui.c1)}</span>
                  <span class="lg-swatch__edit" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  </span>
                  <input id="lgC1" class="lg-swatch__input" type="color" value="${esc(ui.c1)}" aria-label="Accent 1 color" />
                </div>
              </div>
            </div>
            <div class="col-6 col-md-3">
              <div class="mw-field">
                <label for="lgC2">Accent 2</label>
                <div class="lg-swatch">
                  <span class="lg-swatch__chip" id="lgC2Chip" style="background:${esc(ui.c2)}"></span>
                  <span class="lg-swatch__hex" id="lgC2Hex">${esc(ui.c2)}</span>
                  <span class="lg-swatch__edit" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  </span>
                  <input id="lgC2" class="lg-swatch__input" type="color" value="${esc(ui.c2)}" aria-label="Accent 2 color" />
                </div>
              </div>
            </div>
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="lgMask">Icon style</label>
                <div class="mw-select-wrap lg-mask-select">
                  <span class="lg-mask-select__glyph" id="lgMaskGlyph" style="${typeof LEAGUE_MASKS !== "undefined" && LEAGUE_MASKS[ui.mask] ? `--lg-mask:${LEAGUE_MASKS[ui.mask]}` : ""}" aria-hidden="true"></span>
                  <select id="lgMask" class="mw-select">${maskKeys
                    .map((k) => {
                      const meta = leagueMaskMeta(k);
                      return `<option value="${esc(k)}"${k === ui.mask ? " selected" : ""}>${meta.emoji} ${esc(meta.label)}</option>`;
                    })
                    .join("")}</select>
                </div>
              </div>
            </div>
            <div class="col-12 col-md-6">
              <div class="mw-field">
                <label for="lgTmCompId">Transfermarkt competition id</label>
                <input id="lgTmCompId" class="mw-input" type="text" value="${esc(
                  editing
                    ? FCDataStore.getLeagueMeta(leagueEditId)?.transfermarktCompId ||
                        (typeof TransfermarktTeams !== "undefined"
                          ? TransfermarktTeams.TRANSFERMARKT_COMPETITION_IDS?.[leagueEditId] || ""
                          : "")
                    : "",
                )}" placeholder="GB1" autocomplete="off" spellcheck="false" />
                <p class="mw-field-note admin-muted">Used by Matchweek / Standings / Top scorers Transfermarkt tools (e.g. GB1, ES1, L1). Leave blank to use the built-in map.</p>
              </div>
            </div>
          </div>
        </div>

        <div class="mw-editor-section leagues-editor-section">
          <h4 class="mw-section-label"><span class="mw-section-icon">②</span> Sections &amp; fields</h4>
          <p class="mw-section-hint">Uncheck anything you don't want shown on the public site for this league.</p>
          <div class="row g-3 g-lg-4 lg-feature-grid">${featureGroupsHtml}</div>
        </div>

        <div class="leagues-form-footer">
          <p id="leagueUnsavedBanner" class="lg-unsaved admin-hidden" role="status">Unsaved changes — save before leaving this tab.</p>
          <button type="button" class="mw-btn-primary leagues-save-btn" id="btnSaveLeague">${editing ? "Save league" : "Create league"}</button>
        </div>
      </section>
    </div>
  `;
}

function bindLeagues() {
  $("#btnNewLeague")?.addEventListener("click", () => {
    if (!confirmLeaveLeagueForm()) return;
    leagueFormDirty = false;
    leagueEditId = "";
    renderPanel();
  });

  document.querySelectorAll("[data-edit-league]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextId = btn.getAttribute("data-edit-league") || "";
      if (nextId !== leagueEditId && !confirmLeaveLeagueForm()) return;
      leagueFormDirty = false;
      leagueEditId = nextId;
      renderPanel();
      $("#leagueEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const deleteCard = $("#lgDeleteConfirm");
  const deleteInput = $("#lgDeleteConfirmName");
  const deleteGo = $("#lgDeleteConfirmGo");
  const deleteStats = $("#lgDeleteConfirmStats");

  const closeDeleteConfirm = () => {
    leagueDeleteId = "";
    deleteCard?.classList.add("admin-hidden");
    if (deleteInput) deleteInput.value = "";
    if (deleteGo) deleteGo.disabled = true;
  };

  const syncDeleteConfirm = () => {
    const lg = leagues().find((l) => l.id === leagueDeleteId);
    if (!lg || !deleteGo) return;
    const typed = (deleteInput?.value ?? "").trim().toLowerCase();
    deleteGo.disabled = typed !== String(lg.name).trim().toLowerCase();
  };

  document.querySelectorAll("[data-del-league]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-league");
      if (!id) return;
      if (leagueFormDirty && !confirmLeaveLeagueForm()) return;
      const lg = leagues().find((l) => l.id === id);
      if (!lg || !deleteCard) return;
      leagueDeleteId = id;
      const stats = leagueDeleteStats(id);
      if (deleteStats) {
        deleteStats.textContent = `${lg.name}: ${stats.teams} team${stats.teams === 1 ? "" : "s"}, ${stats.players} player${stats.players === 1 ? "" : "s"}, ${stats.matches} match${stats.matches === 1 ? "" : "es"}.`;
      }
      deleteCard.classList.remove("admin-hidden");
      if (deleteInput) {
        deleteInput.value = "";
        deleteInput.placeholder = lg.name;
        deleteInput.focus();
      }
      syncDeleteConfirm();
      deleteCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  });

  deleteInput?.addEventListener("input", syncDeleteConfirm);
  deleteInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!deleteGo?.disabled) deleteGo?.click();
    }
  });
  $("#lgDeleteConfirmCancel")?.addEventListener("click", closeDeleteConfirm);
  deleteGo?.addEventListener("click", () => {
    const id = leagueDeleteId;
    const lg = leagues().find((l) => l.id === id);
    if (!id || !lg || deleteGo.disabled) return;
    FCDataStore.removeLeague(id);
    if (leagueFilter === id) leagueFilter = leagues()[0]?.id ?? "";
    if (leagueEditId === id) leagueEditId = "";
    leagueFormDirty = false;
    closeDeleteConfirm();
    afterLeagueChange();
    toast("League deleted");
    renderPanel();
  });

  const updatePreview = () => {
    const emblem = $("#lgPreviewEmblem");
    if (emblem) {
      const c1 = $("#lgC1")?.value || "#2de2e6";
      const c2 = $("#lgC2")?.value || "#7c5cff";
      const mask = $("#lgMask")?.value || "trophy";
      emblem.style.setProperty("--lg-c1", c1);
      emblem.style.setProperty("--lg-c2", c2);
      if (typeof LEAGUE_MASKS !== "undefined" && LEAGUE_MASKS[mask]) {
        emblem.style.setProperty("--lg-mask", LEAGUE_MASKS[mask]);
      }
      const title = emblem.closest(".lg-identity-preview")?.querySelector(".lg-identity-preview__title");
      const name = $("#lgName")?.value.trim();
      if (title && name) title.textContent = name;
    }
    updateLeagueIdPreview();
    updateLeagueMaskGlyph();
    updateLeagueSwatchChips();
    syncLeagueFormDirty();
  };

  $("#lgC1")?.addEventListener("input", updatePreview);
  $("#lgC2")?.addEventListener("input", updatePreview);
  $("#lgMask")?.addEventListener("change", updatePreview);
  $("#lgName")?.addEventListener("input", updatePreview);
  $("#lgId")?.addEventListener("input", updatePreview);
  document.querySelectorAll(".lg-feature").forEach((cb) => cb.addEventListener("change", syncLeagueFormDirty));

  updateLeagueIdPreview();
  updateLeagueMaskGlyph();
  leagueFormSnapshot = readLeagueFormSnapshot();
  leagueFormDirty = false;
  syncLeagueFormDirty();

  $("#btnSaveLeague")?.addEventListener("click", () => {
    const name = $("#lgName")?.value.trim();
    if (!name) return alert("League name required");

    const editing = !!$("#leagueEditId")?.value;
    let id = $("#leagueEditId")?.value || $("#lgId")?.value.trim() || FCDataStore.slugify(name);
    id = FCDataStore.slugify(id) || FCDataStore.slugify(name);
    if (!id) return alert("Could not build a valid league ID — use letters or numbers in the name.");

    if (!editing && leagues().some((l) => l.id === id)) {
      let n = 2;
      while (leagues().some((l) => l.id === `${id}_${n}`)) n += 1;
      id = `${id}_${n}`;
    }

    const ui = {
      c1: $("#lgC1")?.value || "#2de2e6",
      c2: $("#lgC2")?.value || "#7c5cff",
      mask: $("#lgMask")?.value || "trophy",
    };

    const features = {};
    document.querySelectorAll(".lg-feature").forEach((cb) => {
      const fid = cb.getAttribute("data-feature");
      if (fid) features[fid] = cb.checked;
    });

    FCDataStore.upsertLeague({ id, name }, ui, features);
    const tmCompRaw = String($("#lgTmCompId")?.value ?? "").trim().toUpperCase();
    if (tmCompRaw && !/^[A-Z0-9]+$/.test(tmCompRaw)) {
      return alert("Transfermarkt competition id must be letters/numbers only (e.g. GB1)");
    }
    const prevMeta = FCDataStore.getLeagueMeta(id);
    if (tmCompRaw) {
      FCDataStore.setLeagueMeta(id, { ...prevMeta, transfermarktCompId: tmCompRaw });
    } else if (prevMeta?.transfermarktCompId) {
      const { transfermarktCompId: _drop, ...rest } = prevMeta;
      FCDataStore.setLeagueMeta(id, { ...rest, transfermarktCompId: "" });
    }
    leagueEditId = id;
    leagueFilter = id;
    leagueFormDirty = false;
    afterLeagueChange();
    toast(editing ? "League saved" : "League created — now add its teams & players");
    renderPanel();
    renderNav();
  });
}

/** Refresh app-side arrays + league config after a league create/edit/delete. */
function afterLeagueChange() {
  syncToAppArrays();
  if (typeof syncLeagueConfigFromStore === "function") syncLeagueConfigFromStore();
}

function tmMatchdayFixtureKey(row) {
  if (row?.local?.id) return `id:${row.local.id}`;
  if (row?.id) return `id:${row.id}`;
  const home = row?.homeTeamId || row?.tm?.homeTeamId || "";
  const away = row?.awayTeamId || row?.tm?.awayTeamId || "";
  return `pair:${home}|${away}`;
}

function tmMatchdayVisibleDiff() {
  if (!tmMatchdaySyncState?.diff) return null;
  const ignoreAdd = tmMatchdaySyncState.ignoredAdd ?? new Set();
  const ignoreUpdate = tmMatchdaySyncState.ignoredUpdate ?? new Set();
  const ignoreRemove = tmMatchdaySyncState.ignoredRemove ?? new Set();
  const diff = tmMatchdaySyncState.diff;
  return {
    ...diff,
    toAdd: (diff.toAdd ?? []).filter((row) => !ignoreAdd.has(tmMatchdayFixtureKey(row))),
    toUpdate: (diff.toUpdate ?? []).filter((row) => !ignoreUpdate.has(tmMatchdayFixtureKey(row))),
    toRemove: (diff.toRemove ?? []).filter((row) => !ignoreRemove.has(tmMatchdayFixtureKey(row))),
  };
}

function setMatchweekTmSyncStatusText(text) {
  const el = $("#matchweekTmSyncStatus");
  if (el) el.innerHTML = `<span class="players-tm-sync__hint">${esc(text)}</span>`;
}

function tmMatchdaySyncStatusHtml(matchweek) {
  if (
    mwGameweekFetchStatus &&
    mwGameweekFetchStatus.leagueId === leagueFilter &&
    mwGameweekFetchStatus.matchweek === matchweek &&
    mwGameweekFetchStatus.text
  ) {
    return `<span class="players-tm-sync__hint">${esc(mwGameweekFetchStatus.text)}</span>`;
  }
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter)) {
    return `<span class="players-tm-sync__hint admin-muted">World Cup fixtures are managed manually.</span>`;
  }
  if (!tmSyncLocalProxyReady()) {
    return `<span class="players-tm-sync__hint admin-muted">Use <strong>serve.bat</strong> on your computer — Transfermarkt comparison cannot run on phone / GitHub Pages.</span>`;
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) {
    return `<span class="players-tm-sync__hint admin-muted">No Transfermarkt competition mapping for this league yet — set it in Leagues.</span>`;
  }
  if (
    !tmMatchdaySyncState ||
    tmMatchdaySyncState.leagueId !== leagueFilter ||
    tmMatchdaySyncState.matchweek !== matchweek
  ) {
    return `<span class="players-tm-sync__hint admin-muted">Compare MW ${matchweek} with Transfermarkt (${compId}) for the selected season.</span>`;
  }
  const diff = tmMatchdayVisibleDiff() ?? tmMatchdaySyncState.diff;
  const parts = [
    `${diff.tmTotal} on Transfermarkt`,
    `${diff.localTotal} local`,
    `${diff.matched} matched`,
  ];
  if (diff.toAdd?.length) parts.push(`${diff.toAdd.length} to add`);
  if (diff.toUpdate?.length) parts.push(`${diff.toUpdate.length} to sync`);
  if (diff.toRemove?.length) parts.push(`${diff.toRemove.length} to remove`);
  if (diff.skipped?.length) parts.push(`${diff.skipped.length} skipped`);
  const ignored =
    (tmMatchdaySyncState.ignoredAdd?.size ?? 0) +
    (tmMatchdaySyncState.ignoredUpdate?.size ?? 0) +
    (tmMatchdaySyncState.ignoredRemove?.size ?? 0);
  if (ignored) parts.push(`${ignored} ignored`);
  return `<span class="players-tm-sync__hint">${esc(parts.join(" · "))}</span>`;
}

function tmMatchdayScoreLabel(score) {
  if (!score) return "No score";
  return `${score[0]}–${score[1]}`;
}

function tmMatchdaySyncPanelHtml(matchweek) {
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter)) return "";
  if (
    tmMatchdaySyncState &&
    (tmMatchdaySyncState.leagueId !== leagueFilter || tmMatchdaySyncState.matchweek !== matchweek)
  ) {
    tmMatchdaySyncState = null;
  }
  const localReady = tmSyncLocalProxyReady();
  const compId = resolveTmCompetitionId(leagueFilter);
  const canCompare = localReady && Boolean(compId);
  const diff = tmMatchdayVisibleDiff();
  const hasOpen =
    diff && (diff.toAdd.length || diff.toUpdate.length || diff.toRemove.length);
  const ignoredTotal =
    (tmMatchdaySyncState?.ignoredAdd?.size ?? 0) +
    (tmMatchdaySyncState?.ignoredUpdate?.size ?? 0) +
    (tmMatchdaySyncState?.ignoredRemove?.size ?? 0);
  const emptyMsg =
    tmMatchdaySyncState && !hasOpen
      ? `<p class="players-tm-sync__empty admin-muted mb-0">${
          ignoredTotal
            ? "No open suggestions — ignored items are hidden until you compare again."
            : "This matchweek matches Transfermarkt."
        }</p>`
      : "";

  const addRows =
    diff?.toAdd
      .map((row) => {
        const key = tmMatchdayFixtureKey(row);
        return `<li class="players-tm-sync__item players-tm-sync__item--add">
      <div class="players-tm-sync__copy">
        <strong>${esc(row.homeTeamName)} vs ${esc(row.awayTeamName)}</strong>
        <span class="players-tm-sync__meta">${esc(
          [row.timeLabel || "", tmMatchdayScoreLabel(row.score), `${(row.goals ?? []).length} goals`]
            .filter(Boolean)
            .join(" · "),
        )}</span>
        ${mwReviewChangeTagsHtml(["new"])}
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-primary players-tm-sync__apply" data-tm-matchday-add="${esc(key)}">Review add</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-matchday-ignore-add="${esc(key)}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`;
      })
      .join("") ?? "";

  const updateRows =
    diff?.toUpdate
      .map((row) => {
        const key = tmMatchdayFixtureKey(row);
        const tm = row.tm;
        const local = row.local;
        const tags =
          p9a()?.expandMatchdayChangeTags?.(row.changes, local, tm) || row.changes || [];
        const localScore = tmMatchdayScoreLabel(local?.score);
        const tmScore = tmMatchdayScoreLabel(tm.score);
        const scoreNote =
          tags.includes("score") && localScore !== tmScore
            ? `${localScore} → ${tmScore}`
            : tmScore;
        return `<li class="players-tm-sync__item players-tm-sync__item--update">
      <div class="players-tm-sync__copy">
        <strong>${esc(tm.homeTeamName)} vs ${esc(tm.awayTeamName)}</strong>
        <span class="players-tm-sync__meta">${esc(
          [scoreNote, tm.timeLabel || local?.time || ""].filter(Boolean).join(" · "),
        )}</span>
        ${mwReviewChangeTagsHtml(tags)}
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-matchday-sync="${esc(key)}">Review</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-matchday-ignore-update="${esc(key)}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`;
      })
      .join("") ?? "";

  const removeRows =
    diff?.toRemove
      .map((row) => {
        const key = tmMatchdayFixtureKey(row);
        const home = state().teams.find((t) => t.id === row.homeTeamId)?.name ?? row.homeTeamId;
        const away = state().teams.find((t) => t.id === row.awayTeamId)?.name ?? row.awayTeamId;
        return `<li class="players-tm-sync__item players-tm-sync__item--remove">
      <div class="players-tm-sync__copy">
        <strong>${esc(home)} vs ${esc(away)}</strong>
        <span class="players-tm-sync__meta">Only in Squad Central</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-danger players-tm-sync__apply" data-tm-matchday-remove="${esc(key)}">Remove</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-matchday-ignore-remove="${esc(key)}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`;
      })
      .join("") ?? "";

  const bulkBar = hasOpen
    ? `<div class="players-tm-sync__bulk">
        ${diff.toAdd.length ? `<button type="button" class="mw-btn-primary players-auto-btn" id="btnTmMatchdayAddAll">Add all (${diff.toAdd.length})</button>` : ""}
        ${diff.toUpdate.length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmMatchdaySyncAll">Sync details (${diff.toUpdate.length})</button>` : ""}
        ${diff.toRemove.length ? `<button type="button" class="mw-btn-danger players-auto-btn" id="btnTmMatchdayRemoveAll">Remove all (${diff.toRemove.length})</button>` : ""}
      </div>`
    : "";

  const colCount =
    (diff?.toAdd.length ? 1 : 0) +
    (diff?.toUpdate.length ? 1 : 0) +
    (diff?.toRemove.length ? 1 : 0);

  return `
    <div class="players-tm-sync matchweek-tm-sync" id="matchweekTmSync">
      <div class="players-tm-sync__link-row matchweek-tm-sync__controls">
        <div class="mw-field matchweek-tm-sync__season">
          <label for="tmMatchdaySeason">Season starts</label>
          <input id="tmMatchdaySeason" class="mw-input" type="number" min="1900" max="2100" step="1" value="${esc(tmMatchdaySeason)}" />
        </div>
        <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmMatchdayRefresh"${canCompare ? "" : " disabled"} title="${canCompare ? "Compare this matchweek with Transfermarkt (fixtures, scores, goals). Open a fixture to Fetch SofaScore XI for lineups." : localReady ? "No competition mapping for this league" : "Only available via serve.bat on your computer"}">Compare with Transfermarkt</button>
        <button type="button" class="mw-btn-primary players-auto-btn" id="btnFetchGameweek"${canCompare ? "" : " disabled"} title="${canCompare ? "Batch fetch: Transfermarkt fixtures/scores + SofaScore goals and assists. Starting XIs are optional." : localReady ? "No competition mapping for this league" : "Only available via serve.bat on your computer"}">Fetch gameweek</button>
      </div>
      <div class="matchweek-tm-import row g-2 align-items-end mt-2">
        <div class="col-4 col-md-2">
          <div class="mw-field mb-0">
            <label for="tmMatchdayImportFrom">From MW</label>
            <input id="tmMatchdayImportFrom" class="mw-input" type="number" min="1" max="50" step="1" value="${esc(tmMatchdayImportFrom)}" />
          </div>
        </div>
        <div class="col-4 col-md-2">
          <div class="mw-field mb-0">
            <label for="tmMatchdayImportTo">To MW</label>
            <input id="tmMatchdayImportTo" class="mw-input" type="number" min="1" max="50" step="1" value="${esc(tmMatchdayImportTo)}" />
          </div>
        </div>
        <div class="col-12 col-md-auto">
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmMatchdayImportRange"${canCompare ? "" : " disabled"} title="${canCompare ? "Fetch and add fixtures for each matchweek in the range (adds + score sync; does not remove)" : localReady ? "No competition mapping for this league" : "Only available via serve.bat on your computer"}">Import MW range</button>
        </div>
        <div class="col-12 col-md">
          <p class="admin-muted mb-0" style="font-size:12px">Adds missing fixtures and syncs scores/goals for each week. Does not remove local-only matches.</p>
        </div>
      </div>
      <div class="players-tm-sync__head">
        <span class="players-tm-sync__status" id="matchweekTmSyncStatus">${tmMatchdaySyncStatusHtml(matchweek)}</span>
      </div>
      ${bulkBar}
      <div class="players-tm-sync__body${tmMatchdaySyncState || emptyMsg ? "" : " admin-hidden"}">
        ${
          hasOpen
            ? `<div class="players-tm-sync__cols${colCount >= 3 ? " players-tm-sync__cols--3" : ""}">
          ${
            diff.toAdd.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">On Transfermarkt — add fixtures</h4>
            <ul class="players-tm-sync__list">${addRows}</ul>
          </div>`
              : ""
          }
          ${
            diff.toUpdate.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Matched — sync details</h4>
            <ul class="players-tm-sync__list">${updateRows}</ul>
          </div>`
              : ""
          }
          ${
            diff.toRemove.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Only in Squad Central — remove</h4>
            <ul class="players-tm-sync__list">${removeRows}</ul>
          </div>`
              : ""
          }
        </div>`
            : emptyMsg
        }
      </div>
    </div>`;
}

function leagueMatchweekCeiling(leagueId) {
  let max = 38;
  for (const m of state().matches ?? []) {
    if (m.leagueId !== leagueId) continue;
    const n =
      typeof parseMatchweekNumber === "function"
        ? parseMatchweekNumber(m.matchday)
        : Number(String(m.matchday ?? "").match(/MW\s*(\d+)/i)?.[1]);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return Math.min(Math.max(max, 1), 50);
}

function matchweekFixtureCount(leagueId, weekNum) {
  const list =
    typeof filterMatchesForLeagueWeek === "function"
      ? filterMatchesForLeagueWeek(state().matches, leagueId, weekNum)
      : (state().matches ?? []).filter(
          (m) => m.leagueId === leagueId && (m.matchday === `MW ${weekNum}` || !m.matchday),
        );
  return list.length;
}

function matchweekSelectField(leagueId, selected, opts = {}) {
  const { id = "mwNum", label = "Matchweek", fieldClass = "mw-field mb-0" } = opts;
  const sel = Number(selected);
  const current = Number.isInteger(sel) && sel > 0 ? sel : 1;
  const max = Math.max(leagueMatchweekCeiling(leagueId), current);
  const options = [];
  for (let n = 1; n <= max; n++) {
    const count = matchweekFixtureCount(leagueId, n);
    const countLabel = count ? ` · ${count}` : "";
    options.push(
      `<option value="${n}"${n === current ? " selected" : ""}>Matchweek ${n}${countLabel}</option>`,
    );
  }
  return `<div class="${fieldClass}">
    <label for="${id}">${label}</label>
    <div class="mw-select-wrap">
      <select id="${id}" class="mw-select" aria-label="${esc(label)}">${options.join("")}</select>
    </div>
  </div>`;
}

function applySelectedMatchweek(num, { toastMsg = false } = {}) {
  if (!Number.isInteger(num) || num < 1) return false;
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const prev = Number(meta.matchweek) || 0;
  const prevTitle = String(meta.matchweekTitle ?? "").trim();
  const autoTitle =
    !prevTitle ||
    /^Matchweek\s+\d+$/i.test(prevTitle) ||
    /^Gameweek\s+\d+$/i.test(prevTitle);
  FCDataStore.setLeagueMeta(leagueFilter, {
    ...meta,
    matchweek: num,
    matchweekTitle: autoTitle ? `Matchweek ${num}` : prevTitle,
  });
  persistOpenMwReviewFromDom();
  matchEditId = "";
  mwReviewQueueId = "";
  mwCreatingFixture = false;
  stageMwEditorDraft(null);
  if (tmMatchdaySyncState && tmMatchdaySyncState.matchweek !== num) tmMatchdaySyncState = null;
  syncToAppArrays();
  if (toastMsg && prev !== num) toast(`Showing Matchweek ${num}`);
  renderPanel();
  return true;
}

function bindMatchweekFilterSelect() {
  $("#mwNum")?.addEventListener("change", () => {
    const num = Number($("#mwNum")?.value);
    applySelectedMatchweek(num, { toastMsg: true });
  });
}

function matchweekStats(matches) {
  if (p9a()?.matchweekDashboardStats) return p9a().matchweekDashboardStats(matches);
  let goals = 0;
  let withLineups = 0;
  for (const m of matches) {
    goals += (m.goalEvents ?? []).length;
    if ((m.lineups?.home?.length ?? 0) + (m.lineups?.away?.length ?? 0) > 0) withLineups++;
  }
  return {
    fixtures: matches.length,
    completed: 0,
    upcoming: 0,
    live: 0,
    postponed: 0,
    needsAttention: 0,
    goals,
    withLineups,
    ready: 0,
    completionPct: null,
  };
}

function matchweekStatChipsHtml(stats, isWc) {
  const fixtureLabel = isWc ? "Matches" : "Fixtures";
  const pct =
    stats.completionPct == null
      ? ""
      : `<span class="matchweek-stat-chip matchweek-stat-chip--complete" title="Finished fixtures with no attention flags ÷ total fixtures"><span class="matchweek-stat-chip__label">Complete</span><span class="matchweek-stat-chip__val">${stats.completionPct}%</span></span>`;
  const attentionClass =
    stats.needsAttention > 0
      ? " matchweek-stat-chip--attention is-hot"
      : " matchweek-stat-chip--attention";
  return `<div class="matchweek-stat-row" aria-label="Gameweek summary">
    <span class="matchweek-stat-chip matchweek-stat-chip--fixtures"><span class="matchweek-stat-chip__label">${fixtureLabel}</span><span class="matchweek-stat-chip__val">${stats.fixtures}</span></span>
    <button type="button" class="matchweek-stat-chip matchweek-stat-chip--ft" data-mw-status-filter="ft" title="Completed (FT/AET/PEN)"><span class="matchweek-stat-chip__label">Completed</span><span class="matchweek-stat-chip__val">${stats.completed ?? 0}</span></button>
    <button type="button" class="matchweek-stat-chip matchweek-stat-chip--ns" data-mw-status-filter="ns" title="Upcoming (NS)"><span class="matchweek-stat-chip__label">Upcoming</span><span class="matchweek-stat-chip__val">${stats.upcoming ?? 0}</span></button>
    <button type="button" class="matchweek-stat-chip matchweek-stat-chip--live" data-mw-status-filter="live" title="Live / HT"><span class="matchweek-stat-chip__label">Live</span><span class="matchweek-stat-chip__val">${stats.live ?? 0}</span></button>
    <button type="button" class="matchweek-stat-chip matchweek-stat-chip--postp" data-mw-status-filter="postp" title="Postponed"><span class="matchweek-stat-chip__label">Postponed</span><span class="matchweek-stat-chip__val">${stats.postponed ?? 0}</span></button>
    <button type="button" class="matchweek-stat-chip${attentionClass}" data-mw-status-filter="attention" title="Missing score, score≠events, or incomplete scorers. Assists are optional."><span class="matchweek-stat-chip__label">Needs attention</span><span class="matchweek-stat-chip__val">${stats.needsAttention ?? 0}</span></button>
    ${pct}
    <span class="matchweek-stat-chip matchweek-stat-chip--goals"><span class="matchweek-stat-chip__label">Goals</span><span class="matchweek-stat-chip__val">${stats.goals}</span></span>
    <span class="matchweek-stat-chip matchweek-stat-chip--lineups" title="Optional — Starting XI is not required"><span class="matchweek-stat-chip__label">Lineups</span><span class="matchweek-stat-chip__val">${stats.withLineups}</span></span>
  </div>`;
}

function panelLeague() {
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
  const mw = meta.matchweek ?? 36;
  const mwTag = `MW ${mw}`;
  const mwTitle = meta.matchweekTitle ?? (isWc ? "Group Stage" : `Matchweek ${mw}`);
  const teams = teamsForLeague(leagueFilter);
  if (mwClubFilter && !teams.some((t) => t.id === mwClubFilter)) mwClubFilter = "";
  const list = listMatchweekPanelMatches(leagueFilter, mw, mwClubFilter);
  const m = matchEditId ? state().matches.find((x) => x.id === matchEditId) : null;
  const src = mwEditorDraft ?? m;
  const homeId = src?.homeTeamId ?? teams[0]?.id ?? "";
  const awayId = src?.awayTeamId ?? teams[1]?.id ?? teams[0]?.id ?? "";
  const teamOpts = (sel) => teamOptionTags(teams, sel);
  const ht = state().teams.find((t) => t.id === homeId);
  const at = state().teams.find((t) => t.id === awayId);
  const previewH = src?.score?.[0] ?? 0;
  const previewA = src?.score?.[1] ?? 0;
  const stadiumVal = src?.stadium ?? "";
  const stageField = isWc
    ? `<div class="col-12 col-md-6"><div class="mw-field"><label for="matchStage">Round / stage</label><input id="matchStage" class="mw-input" value="${esc(src?.matchday ?? meta.matchweekTitle ?? "Group Stage")}" placeholder="Group A · MD 1 / Round of 16" /><p class="mw-field-note admin-muted">All World Cup games stay on the site — use this label for each round.</p></div></div>`
    : "";
  const mwNumField = isWc
    ? ""
    : `<div class="col-12 col-md-4">
            ${matchweekSelectField(leagueFilter, meta.matchweek ?? 36, {
              id: "mwNum",
              label: "Select matchweek",
            })}
          </div>`;
  const trailEndRaw = Number(meta.positionTrailEndWeek);
  const trailEndSelected = Number.isInteger(trailEndRaw) && trailEndRaw > 0 ? trailEndRaw : 0;
  const trailCeiling = Math.max(leagueMatchweekCeiling(leagueFilter), meta.matchweek ?? 1, trailEndSelected || 1);
  const trailEndOptions = [
    `<option value="0"${trailEndSelected === 0 ? " selected" : ""}>Default (follow live matchweek)</option>`,
    ...Array.from({ length: trailCeiling }, (_, i) => {
      const n = i + 1;
      return `<option value="${n}"${trailEndSelected === n ? " selected" : ""}>Matchweek ${n}</option>`;
    }),
  ].join("");
  const positionTrailField = isWc
    ? ""
    : `<div class="col-12 col-md-6">
            <div class="mw-field mb-0">
              <label for="mwPosTrailEnd">Player recent positions through</label>
              <div class="mw-select-wrap">
                <select id="mwPosTrailEnd" class="mw-select">${trailEndOptions}</select>
              </div>
              <p class="mw-field-note admin-muted">Profiles show the last 5 lineup tags ending at this week. Leave <strong>Default</strong> unless fixtures are out of order.</p>
            </div>
          </div>`;
  const settingsHint = isWc
    ? "Tournament title and dates shown above the full fixture list on the site."
    : "Pick a matchweek to filter fixtures. Title and date range are shown on the public site.";
  const clubList = list.filter(matchPassesClubFilter);
  const clubName = mwClubFilter ? teams.find((t) => t.id === mwClubFilter)?.name || "club" : "";
  const verifiedN = clubList.filter((m) => normalizeEntryReview(m.entryReview).status === "done").length;
  const lineupSavedN = mwClubFilter
    ? clubList.filter((m) => clubLineupIsSaved(m, mwClubFilter)).length
    : 0;
  const fixturesTitle =
    mwFixturesView === "lineups"
      ? mwClubFilter
        ? `Lineups <span class="mw-badge">All</span>`
        : "Lineups"
      : isWc
        ? "All fixtures"
        : mwClubFilter
          ? `Fixtures <span class="mw-badge">All</span>`
          : `Fixtures <span class="mw-badge">MW ${mw}</span>`;
  const fixturesHint =
    mwFixturesView === "lineups"
      ? mwClubFilter
        ? `${lineupSavedN} saved XI${lineupSavedN === 1 ? "" : "s"} · ${clubList.length} ${esc(clubName)} match${clubList.length === 1 ? "" : "es"} · all gameweeks`
        : "Pick a club to review that club’s saved lineups across every gameweek."
      : isWc
        ? `${clubList.length} match${clubList.length === 1 ? "" : "es"}${clubName ? ` · ${esc(clubName)}` : ""} · every round is kept · ${verifiedN} verified`
        : mwClubFilter
          ? `${clubList.length} ${esc(clubName)} match${clubList.length === 1 ? "" : "es"} · all gameweeks · ${verifiedN} verified`
          : `${clubList.length} match${clubList.length === 1 ? "" : "es"} in this gameweek · ${verifiedN} verified · drag a card to reorder`;
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const stats = matchweekStats(clubList);
  const mwBadge = isWc ? "" : `<span class="matchweek-broadcast__badge">MW ${mw}</span>`;
  const editorOpen = isMwEditorOpen();
  const editorSrc = editorOpen ? src : null;
  const editorHomeId = editorSrc?.homeTeamId ?? teams[0]?.id ?? "";
  const editorAwayId = editorSrc?.awayTeamId ?? teams[1]?.id ?? teams[0]?.id ?? "";
  const editorHt = state().teams.find((t) => t.id === editorHomeId);
  const editorAt = state().teams.find((t) => t.id === editorAwayId);
  const editorPreviewH = editorSrc?.score?.[0] ?? 0;
  const editorPreviewA = editorSrc?.score?.[1] ?? 0;

  return `
    <div class="mw-page matchweek-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Match center</p>
            <h2 class="mw-heading">Matchweek</h2>
            <p class="mw-lead">${isWc ? "Set the tournament header and every fixture — scores, goals, and assists. Starting XI is optional; player positions are managed on the Players tab." : "Set the public gameweek title, dates, and every fixture — scores, goals, and assists. Starting XI is optional; player positions are managed on the Players tab."}</p>
            ${matchweekStatChipsHtml(stats, isWc)}
          </div>
          <aside class="mw-hero__aside">
            <div class="matchweek-broadcast">
              <span class="matchweek-broadcast__eyebrow">Live preview</span>
              <strong class="matchweek-broadcast__title">${esc(mwTitle)}</strong>
              <span class="matchweek-broadcast__range">${esc(meta.dateRange ?? "—")}</span>
              ${mwBadge}
              <span class="matchweek-broadcast__league">${esc(leagueName)}</span>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped matchweek-settings-card">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--matchweek" aria-hidden="true"></div>
          <div>
            <h3>${isWc ? "Tournament header" : "Gameweek settings"}</h3>
            <p>${settingsHint}</p>
          </div>
        </div>
        <div class="matchweek-filter-bar">
          <div class="row g-2 g-md-3 mw-field-grid">
            <div class="col-12">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
            ${mwNumField}
            <div class="col-12 col-md-4">
              <div class="mw-field mb-0">
                <label for="mwTitle">${isWc ? "Tournament title" : "Gameweek title"}</label>
                <input id="mwTitle" class="mw-input" type="text" value="${esc(mwTitle)}" placeholder="${isWc ? "Group Stage" : "Gameweek 36"}" />
              </div>
            </div>
            <div class="col-12 col-md-4">
              <div class="mw-field mb-0">
                <label for="mwRange">Date range</label>
                <input id="mwRange" class="mw-input" type="text" value="${esc(meta.dateRange ?? "")}" placeholder="12 May – 15 May" />
              </div>
            </div>
            ${positionTrailField}
          </div>
        </div>
        <div class="matchweek-settings-footer">
          <button type="button" class="mw-btn-primary matchweek-save-meta-btn" id="btnSaveMeta">${isWc ? "Save tournament header" : "Save matchweek header"}</button>
        </div>
        ${tmMatchdaySyncPanelHtml(mw)}
      </section>

      <section class="mw-card mw-card--striped matchweek-fixtures-card">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon matchweek-fixtures-head">
          <div class="mw-card-head__icon mw-card-head__icon--fixtures" aria-hidden="true"></div>
          <div class="matchweek-fixtures-head__copy">
            <h3>${fixturesTitle}</h3>
            <p>${fixturesHint}</p>
          </div>
          <div class="matchweek-fixtures-head__actions">
            ${matchweekFixturesViewToggleHtml()}
            <button type="button" class="mw-btn-primary mw-btn-primary--sm matchweek-add-fixture-btn${mwFixturesView === "lineups" || mwFixturesView === "workspace" ? " admin-hidden" : ""}" id="btnNewMwMatch">+ Add fixture</button>
          </div>
        </div>
        ${mwReviewQueueHtml()}
        ${renderFixtureCards(list)}
      </section>

      ${
        editorOpen
          ? `<section class="mw-card mw-card--striped mw-editor matchweek-editor is-open" id="mwMatchEditor">
        <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
        <div class="mw-editor-head matchweek-editor-head">
          <div class="mw-card-head__icon mw-card-head__icon--editor" aria-hidden="true"></div>
          <div class="matchweek-editor-head__copy">
            <p class="mw-eyebrow mw-eyebrow--live">${currentMwReviewItem() ? (currentMwReviewItem().mode === "update" ? "Review · update existing" : "Review · new fixture") : matchEditId ? "Editing fixture" : "New fixture"}</p>
            <h3 class="mw-editor-title">${esc(editorHt?.name ?? "Home")} <span class="mw-editor-score">${editorPreviewH} – ${editorPreviewA}</span> ${esc(editorAt?.name ?? "Away")}</h3>
          </div>
          <button type="button" class="mw-btn-ghost mw-btn-ghost--sm matchweek-close-editor-btn" id="btnCloseMwEditor" title="Return to fixture list">Close</button>
        </div>
        ${mwReviewBannerHtml(currentMwReviewItem())}

        <input type="hidden" id="matchEditId" value="${esc(currentMwReviewItem() ? (currentMwReviewItem().mode === "update" ? currentMwReviewItem().existingId || "" : "") : (editorSrc?.id ?? matchEditId ?? ""))}" />
        <input type="hidden" id="matchQueueId" value="${esc(mwReviewQueueId)}" />

        <div class="mw-editor-section">
          <h4 class="mw-section-label"><span class="mw-section-icon">①</span> Match details</h4>
          <div class="row g-2 g-md-3 mw-field-grid mw-field-grid--2">
            <div class="col-12 col-md-6"><div class="mw-field"><label>Match day</label><input id="matchTime" class="mw-input" value="${esc(editorSrc?.time ?? "")}" placeholder="Sunday 12 May" /></div></div>
            ${isWc ? "" : `<div class="col-12 col-md-6">${matchweekSelectField(leagueFilter, parseMwNumber(editorSrc?.matchday) || meta.matchweek || 1, {
              id: "matchMw",
              label: "Gameweek",
              fieldClass: "mw-field mb-0",
            })}<p class="mw-field-note admin-muted">This fixture’s week. Saving verified status does not move it to the live matchweek at the top.</p></div>`}
            ${stageField}
            <div class="col-12 col-md-6">${stadiumSelectField(leagueFilter, editorSrc?.stadium ?? "", {
              linkedOnly: true,
              note: "Only stadiums linked on <strong>Teams</strong>. Home ground is suggested when you pick the home club.",
            })}</div>
            <div class="col-12 col-md-6"><div class="mw-field"><label>Home team</label><div class="mw-select-wrap"><select id="matchHome" class="mw-select">${teamOpts(editorHomeId)}</select></div></div></div>
            <div class="col-12 col-md-6"><div class="mw-field"><label>Away team</label><div class="mw-select-wrap"><select id="matchAway" class="mw-select">${teamOpts(editorAwayId)}</select></div></div></div>
            <div class="col-6 col-md-6"><div class="mw-field"><label>Home goals</label><input id="matchHomeScore" class="mw-input mw-input--score" type="number" min="0" value="${esc(editorSrc?.score?.[0] ?? 0)}" /></div></div>
            <div class="col-6 col-md-6"><div class="mw-field"><label>Away goals</label><input id="matchAwayScore" class="mw-input mw-input--score" type="number" min="0" value="${esc(editorSrc?.score?.[1] ?? 0)}" /></div></div>
            <div class="col-12 col-md-6"><div class="mw-field"><label>Status</label><div class="mw-select-wrap"><select id="matchStatus" class="mw-select">
              ${["NS", "LIVE", "FT", "AET", "PEN", "POSTP"].map((s) => {
                const raw = String(editorSrc?.status ?? "NS").trim().toUpperCase() || "NS";
                const hs = Number(editorSrc?.score?.[0]) || 0;
                const as = Number(editorSrc?.score?.[1]) || 0;
                const hasGoals = (editorSrc?.goalEvents?.length ?? 0) > 0;
                const cur =
                  raw === "LIVE" || raw === "FT" || raw === "AET" || raw === "PEN" || raw === "AWD" || raw === "POSTP" || raw === "POSTPONED"
                    ? raw === "POSTPONED"
                      ? "POSTP"
                      : raw
                    : hs + as > 0 || hasGoals
                      ? "FT"
                      : raw;
                const label = s === "NS" ? "NS (upcoming)" : s === "POSTP" ? "POSTP (postponed)" : s;
                return `<option value="${s}"${cur === s ? " selected" : ""}>${label}</option>`;
              }).join("")}
            </select></div></div></div>
          </div>
        </div>

        <div class="mw-editor-section">
          <h4 class="mw-section-label"><span class="mw-section-icon">②</span> Goal events</h4>
          <p class="mw-section-hint">Minute and side — pick scorer and assist from the squad or enter names manually. Assists are optional. For <strong>own goals</strong>, set <strong>Side</strong> to the scorer’s team, pick the scorer, leave assist blank, and choose <strong>Own Goal</strong>. The goal is credited to the other team on the site.</p>
          ${renderGoalEventsEditor(editorSrc?.goalEvents, editorHomeId, editorAwayId, editorSrc?.lineups)}
        </div>

        <div class="mw-editor-section">
          <h4 class="mw-section-label"><span class="mw-section-icon">③</span> Sources</h4>
          <p class="mw-section-hint">Optional ids for enrichment. Goals and assists can be fetched without a starting XI. Player positions are recorded on the <strong>Players</strong> tab.</p>
          <div class="mw-tm-lineup-bar row g-2 align-items-end mb-2">
            <div class="col-12 col-md-6 col-xl-5">
              <div class="mw-field mb-0">
                <label for="matchSsId">SofaScore match id / URL</label>
                <input id="matchSsId" class="mw-input admin-url-input" type="text" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(editorSrc?.sofaScoreEventId ?? "")}" placeholder="12436888 or sofascore.com/event/…" />
              </div>
            </div>
            <div class="col-12 col-md-6 col-xl-7 d-flex flex-wrap gap-2 align-items-center">
              <button type="button" class="mw-btn-ghost players-auto-btn" id="btnSsFetchBothLineups" title="Optional: fetch home + away starting XIs from SofaScore">Fetch both XIs from SofaScore</button>
            </div>
            <div class="col-12 col-md-6 col-xl-5">
              <div class="mw-field mb-0">
                <label for="matchTmId">Transfermarkt match id / URL</label>
                <input id="matchTmId" class="mw-input admin-url-input" type="text" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(editorSrc?.tmMatchId ?? "")}" placeholder="4373458 or …/spielbericht/4373458" />
              </div>
            </div>
            <div class="col-12 col-md-6 col-xl-7 d-flex flex-wrap gap-2 align-items-center">
              <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmFetchGoalsAssists" title="Fetch goals and assists from Transfermarkt match sheet">Fetch goals &amp; assists</button>
            </div>
          </div>
        </div>

        <details class="mw-editor-section mw-lineups-optional"${localHasNamedLineup(editorSrc) ? " open" : ""}>
          <summary class="mw-section-label mw-lineups-optional__summary"><span class="mw-section-icon">④</span> Optional lineups &amp; formation</summary>
          <p class="mw-section-hint">Not required to save results. Use for historical XI enrichment only. Named XIs still seed match positions (Phase 1 protects manual rows). Positions for Squad Depth are managed on the <strong>Players</strong> tab.</p>
          ${formationVerificationPanelHtml(editorSrc, editorHt?.name, editorAt?.name)}
          <div class="mw-lineup-pitch-previews pitch-grid" aria-label="Lineup pitch previews">
            <div id="mwPitchPreviewHome">${mwLineupPitchPreviewHtml("home", editorHomeId, editorSrc?.formation?.[0], editorSrc?.lineups?.home, { interactive: true })}</div>
            <div id="mwPitchPreviewAway">${mwLineupPitchPreviewHtml("away", editorAwayId, editorSrc?.formation?.[1], editorSrc?.lineups?.away, { interactive: true })}</div>
          </div>
          <div class="row g-3 mw-lineups-grid">
            <div class="col-12 col-xl-6">${renderLineupEditor("home", editorHomeId, editorSrc?.lineups?.home, { currentMw: mw, excludeMatchId: matchEditId, formation: editorSrc?.formation?.[0] })}</div>
            <div class="col-12 col-xl-6">${renderLineupEditor("away", editorAwayId, editorSrc?.lineups?.away, { currentMw: mw, excludeMatchId: matchEditId, formation: editorSrc?.formation?.[1] })}</div>
          </div>
        </details>

        <div class="mw-entry-review">
          <label class="mw-entry-review__check">
            <input id="matchEntryDone" type="checkbox"${normalizeEntryReview(editorSrc?.entryReview).status === "done" ? " checked" : ""} />
            <span>Mark fixture verified</span>
          </label>
          <input id="matchEntryNote" class="mw-input" type="text" maxlength="160" value="${esc(normalizeEntryReview(editorSrc?.entryReview).note)}" placeholder="Remark (optional) — e.g. XI + goals checked" />
        </div>
        <div class="mw-editor-footer matchweek-editor-footer">
          <button type="button" class="mw-btn-ghost" id="btnMarkMwReviewed"${currentMwReviewItem() ? "" : " disabled"}>Mark reviewed</button>
          <button type="button" class="mw-btn-primary matchweek-save-fixture-btn" id="btnSaveMwMatch">Save Match</button>
          <button type="button" class="mw-btn-ghost" id="btnSaveAllReviewedMwEditor"${mwReviewQueueForLeague().some((r) => r.reviewed) ? "" : " disabled"}>Save All Reviewed</button>
          <button type="button" class="mw-btn-ghost matchweek-cancel-fixture-btn" id="btnCancelMwMatch">Cancel</button>
        </div>
      </section>`
          : `<section class="mw-card mw-card--striped mw-editor matchweek-editor matchweek-editor--collapsed" id="mwMatchEditor" aria-label="Fixture editor">
        <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
        <div class="matchweek-editor-collapsed">
          <div>
            <h3 class="matchweek-editor-collapsed__title">Fixture editor</h3>
            <p class="matchweek-editor-collapsed__text admin-muted mb-0">Select a fixture to edit scores, goalscorers and assists — or add a new fixture. Starting XI stays optional.</p>
          </div>
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnNewMwMatchCollapsed">+ Add fixture</button>
        </div>
      </section>`
      }
      <datalist id="nationalityList">${nationalityDatalistHtml()}</datalist>
    </div>
  `;
}

function teamsForStadium(leagueId, stadiumName) {
  const name = String(stadiumName ?? "").trim();
  if (!name) return [];
  return teamsForLeague(leagueId).filter((t) => String(t.stadium ?? "").trim() === name);
}

function stadiumsLeagueStats(leagueId, list) {
  const teams = teamsForLeague(leagueId);
  const linkedNames = new Set(linkedStadiumsForLeague(leagueId));
  const linked = teams.filter((t) => linkedNames.has(String(t.stadium ?? "").trim())).length;
  return { total: list.length, linked, teams: teams.length };
}

function stadiumsStatChipsHtml(stats) {
  return `<div class="stadiums-stat-row" aria-label="Stadium summary">
    <span class="stadiums-stat-chip stadiums-stat-chip--venues"><span class="stadiums-stat-chip__label">Venues</span><span class="stadiums-stat-chip__val">${stats.total}</span></span>
    <span class="stadiums-stat-chip stadiums-stat-chip--linked"><span class="stadiums-stat-chip__label">Linked clubs</span><span class="stadiums-stat-chip__val">${stats.linked}</span></span>
    <span class="stadiums-stat-chip stadiums-stat-chip--teams"><span class="stadiums-stat-chip__label">Teams</span><span class="stadiums-stat-chip__val">${stats.teams}</span></span>
  </div>`;
}

function stadiumCardHtml(name, leagueId) {
  const homeTeams = teamsForStadium(leagueId, name);
  const homeMeta = homeTeams.length
    ? `<span class="stadium-card__home">${homeTeams.map((t) => esc(t.name)).join(", ")}</span>`
    : `<span class="stadium-card__home stadium-card__home--none">No team linked yet</span>`;
  return `<article class="stadium-card">
    <div class="stadium-card__stripe" aria-hidden="true"></div>
    <div class="stadium-card__icon" aria-hidden="true"></div>
    <div class="stadium-card__body">
      <strong class="stadium-card__name">${esc(name)}</strong>
      ${homeMeta}
    </div>
    <div class="stadium-card__actions admin-row-actions">
      <button type="button" class="mw-btn-ghost stadiums-row-btn" data-edit-stadium="${esc(name)}">Edit</button>
      <button type="button" class="mw-btn-danger stadiums-row-btn" data-del-stadium="${esc(name)}">Remove</button>
    </div>
  </article>`;
}

function tmStadiumNameKey(name) {
  return typeof TransfermarktSync !== "undefined"
    ? TransfermarktSync.normalizeNameKey(name)
    : String(name ?? "")
        .toLowerCase()
        .trim();
}

function tmStadiumVisibleDiff() {
  if (!tmStadiumSyncState?.diff) return null;
  const ignoreAdd = tmStadiumSyncState.ignoredAdd ?? new Set();
  const ignoreLink = tmStadiumSyncState.ignoredLink ?? new Set();
  const ignoreRename = tmStadiumSyncState.ignoredRename ?? new Set();
  const ignoreRemove = tmStadiumSyncState.ignoredRemove ?? new Set();
  const diff = tmStadiumSyncState.diff;
  return {
    ...diff,
    toAdd: (diff.toAdd ?? []).filter((row) => !ignoreAdd.has(tmStadiumNameKey(row.name))),
    toLink: (diff.toLink ?? []).filter((row) => !ignoreLink.has(row.teamId)),
    toRename: (diff.toRename ?? []).filter(
      (row) => !ignoreRename.has(`${row.teamId}:${tmStadiumNameKey(row.from)}:${tmStadiumNameKey(row.to)}`),
    ),
    toRemove: (diff.toRemove ?? []).filter((row) => !ignoreRemove.has(tmStadiumNameKey(row.name))),
  };
}

function tmStadiumSyncStatusHtml() {
  if (leagueFilter === "worldcup") {
    return `<span class="players-tm-sync__hint admin-muted">World Cup venues are managed manually — Transfermarkt club grounds do not apply.</span>`;
  }
  if (!tmSyncLocalProxyReady()) {
    return `<span class="players-tm-sync__hint admin-muted">Use <strong>serve.bat</strong> on your computer — Transfermarkt comparison cannot run on phone / GitHub Pages.</span>`;
  }
  const teams = teamsForLeague(leagueFilter);
  const withTm = teams.filter((t) => tmSyncAvailableForTeam(t)).length;
  if (!withTm) {
    return `<span class="players-tm-sync__hint admin-muted">Save Transfermarkt club links on the Teams (or Players) tab first.</span>`;
  }
  if (!tmStadiumSyncState || tmStadiumSyncState.leagueId !== leagueFilter) {
    return `<span class="players-tm-sync__hint admin-muted">Compare this league’s stadiums and club links with Transfermarkt (${withTm} club${withTm === 1 ? "" : "s"} linked).</span>`;
  }
  const diff = tmStadiumVisibleDiff() ?? tmStadiumSyncState.diff;
  const parts = [
    `${diff.tmTotal} on Transfermarkt`,
    `${diff.localTotal} in list`,
    `${diff.matched} matched`,
  ];
  if (diff.toAdd?.length) parts.push(`${diff.toAdd.length} to add`);
  if (diff.toLink?.length) parts.push(`${diff.toLink.length} to link`);
  if (diff.toRename?.length) parts.push(`${diff.toRename.length} to rename`);
  if (diff.toRemove?.length) parts.push(`${diff.toRemove.length} unused`);
  if (diff.skipped?.length) parts.push(`${diff.skipped.length} skipped`);
  if (diff.failed?.length) parts.push(`${diff.failed.length} failed`);
  const ignored =
    (tmStadiumSyncState.ignoredAdd?.size ?? 0) +
    (tmStadiumSyncState.ignoredLink?.size ?? 0) +
    (tmStadiumSyncState.ignoredRename?.size ?? 0) +
    (tmStadiumSyncState.ignoredRemove?.size ?? 0);
  if (ignored) parts.push(`${ignored} ignored`);
  return `<span class="players-tm-sync__hint">${esc(parts.join(" · "))}</span>`;
}

function tmStadiumSyncPanelHtml() {
  if (leagueFilter === "worldcup") return "";
  if (tmStadiumSyncState && tmStadiumSyncState.leagueId !== leagueFilter) tmStadiumSyncState = null;
  const localReady = tmSyncLocalProxyReady();
  const teams = teamsForLeague(leagueFilter);
  const withTm = teams.filter((t) => tmSyncAvailableForTeam(t)).length;
  const canCompare = localReady && withTm > 0;
  const diff = tmStadiumVisibleDiff();
  const hasOpen =
    diff &&
    (diff.toAdd.length || diff.toLink.length || diff.toRename.length || diff.toRemove.length);
  const ignoredTotal =
    (tmStadiumSyncState?.ignoredAdd?.size ?? 0) +
    (tmStadiumSyncState?.ignoredLink?.size ?? 0) +
    (tmStadiumSyncState?.ignoredRename?.size ?? 0) +
    (tmStadiumSyncState?.ignoredRemove?.size ?? 0);
  const emptyMsg =
    tmStadiumSyncState && !hasOpen
      ? `<p class="players-tm-sync__empty admin-muted mb-0">${
          ignoredTotal
            ? "No open suggestions — ignored items are hidden until you compare again."
            : "Stadiums and club links match Transfermarkt."
        }</p>`
      : "";

  const addRows =
    diff?.toAdd
      .map(
        (row) => `<li class="players-tm-sync__item players-tm-sync__item--add">
      <div class="players-tm-sync__copy">
        <strong>${esc(row.name)}</strong>
        <span class="players-tm-sync__meta">Add to league list</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-primary players-tm-sync__apply" data-tm-stadium-add="${esc(tmStadiumNameKey(row.name))}">Add</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-stadium-ignore-add="${esc(tmStadiumNameKey(row.name))}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`,
      )
      .join("") ?? "";

  const linkRows =
    diff?.toLink
      .map(
        (row) => `<li class="players-tm-sync__item players-tm-sync__item--update">
      <div class="players-tm-sync__copy">
        <strong>${esc(row.teamName)}</strong>
        <span class="players-tm-sync__meta">${esc(
          row.from ? `${row.from} → ${row.to}` : `Set ${row.to}`,
        )}</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-stadium-link="${esc(row.teamId)}">Link</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-stadium-ignore-link="${esc(row.teamId)}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`,
      )
      .join("") ?? "";

  const renameRows =
    diff?.toRename
      .map((row) => {
        const key = `${row.teamId}:${tmStadiumNameKey(row.from)}:${tmStadiumNameKey(row.to)}`;
        return `<li class="players-tm-sync__item players-tm-sync__item--move">
      <div class="players-tm-sync__copy">
        <strong>${esc(row.teamName)}</strong>
        <span class="players-tm-sync__meta">${esc(`${row.from} → ${row.to}`)}</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-stadium-rename="${esc(key)}">Rename</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-stadium-ignore-rename="${esc(key)}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`;
      })
      .join("") ?? "";

  const removeRows =
    diff?.toRemove
      .map(
        (row) => `<li class="players-tm-sync__item players-tm-sync__item--remove">
      <div class="players-tm-sync__copy">
        <strong>${esc(row.name)}</strong>
        <span class="players-tm-sync__meta">Unused in this league</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="mw-btn-danger players-tm-sync__apply" data-tm-stadium-remove="${esc(tmStadiumNameKey(row.name))}">Remove</button>
        <button type="button" class="players-tm-sync__dismiss" data-tm-stadium-ignore-remove="${esc(tmStadiumNameKey(row.name))}" title="Ignore" aria-label="Ignore">×</button>
      </div>
    </li>`,
      )
      .join("") ?? "";

  const bulkBar = hasOpen
    ? `<div class="players-tm-sync__bulk">
        ${diff.toAdd.length ? `<button type="button" class="mw-btn-primary players-auto-btn" id="btnTmStadiumAddAll">Add all (${diff.toAdd.length})</button>` : ""}
        ${diff.toLink.length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmStadiumLinkAll">Link all (${diff.toLink.length})</button>` : ""}
        ${diff.toRename.length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmStadiumRenameAll">Apply renames (${diff.toRename.length})</button>` : ""}
        ${diff.toRemove.length ? `<button type="button" class="mw-btn-danger players-auto-btn" id="btnTmStadiumRemoveAll">Remove unused (${diff.toRemove.length})</button>` : ""}
      </div>`
    : "";

  const colCount =
    (diff?.toAdd.length ? 1 : 0) +
    (diff?.toLink.length || diff?.toRename.length ? 1 : 0) +
    (diff?.toRemove.length ? 1 : 0);

  const middleCol =
    diff?.toLink.length || diff?.toRename.length
      ? `<div class="players-tm-sync__col">
          <h4 class="players-tm-sync__title">Clubs — link / rename</h4>
          <ul class="players-tm-sync__list">${linkRows}${renameRows}</ul>
        </div>`
      : "";

  return `
    <div class="players-tm-sync stadiums-tm-sync" id="stadiumsTmSync">
      <div class="players-tm-sync__head">
        <div class="players-toolbar-actions">
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmStadiumRefresh"${canCompare ? "" : " disabled"} title="${canCompare ? "Compare stadiums with Transfermarkt" : localReady ? "Save Transfermarkt club links on Teams first" : "Only available via serve.bat on your computer"}">Compare with Transfermarkt</button>
        </div>
        <span class="players-tm-sync__status" id="stadiumsTmSyncStatus">${tmStadiumSyncStatusHtml()}</span>
      </div>
      ${bulkBar}
      <div class="players-tm-sync__body${tmStadiumSyncState || emptyMsg ? "" : " admin-hidden"}">
        ${
          hasOpen
            ? `<div class="players-tm-sync__cols${colCount >= 3 ? " players-tm-sync__cols--3" : ""}">
          ${
            diff.toAdd.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">On Transfermarkt — add to list</h4>
            <ul class="players-tm-sync__list">${addRows}</ul>
          </div>`
              : ""
          }
          ${middleCol}
          ${
            diff.toRemove.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Unused in Squad Central</h4>
            <ul class="players-tm-sync__list">${removeRows}</ul>
          </div>`
              : ""
          }
        </div>`
            : emptyMsg
        }
      </div>
    </div>`;
}

function panelStadiums() {
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const linked = linkedStadiumsForLeague(leagueFilter);
  const unlinked = unlinkedStadiumsForLeague(leagueFilter);
  const editing = Boolean(stadiumEditName);
  const stats = stadiumsLeagueStats(leagueFilter, linked);
  const listBody = linked.length
    ? `<div class="stadiums-list">${linked.map((s) => stadiumCardHtml(s, leagueFilter)).join("")}</div>`
    : `<div class="stadiums-empty">
        <div class="stadiums-empty__icon" aria-hidden="true"></div>
        <p class="stadiums-empty__title">No linked stadiums</p>
        <p class="stadiums-empty__text">Set each club’s home stadium on the <strong>Teams</strong> tab — linked venues appear here and in Matchweek.</p>
      </div>`;
  const unlinkedBlock = unlinked.length
    ? `<div class="stadiums-unlinked">
        <div class="stadiums-unlinked__head">
          <div>
            <h4 class="stadiums-unlinked__title">Unlinked venues</h4>
            <p class="admin-muted mb-0">${unlinked.length} not used by any club — hidden from Matchweek.</p>
          </div>
          <button type="button" class="mw-btn-danger" id="btnPruneUnlinkedStadiums">Remove all unlinked</button>
        </div>
        <ul class="stadiums-unlinked__list">
          ${unlinked
            .map(
              (s) =>
                `<li class="stadiums-unlinked__row">
                  <span>${esc(s)}</span>
                  <button type="button" class="mw-btn-ghost stadiums-row-btn" data-del-stadium="${esc(s)}">Remove</button>
                </li>`,
            )
            .join("")}
        </ul>
      </div>`
    : "";

  return `
    <div class="mw-page stadiums-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Venues</p>
            <h2 class="mw-heading">Stadiums</h2>
            <p class="mw-lead">Linked club grounds only. Matchweek picks from this list — set home stadiums on the Teams tab.</p>
            ${stadiumsStatChipsHtml(stats)}
          </div>
          <aside class="mw-hero__aside">
            <div class="stadiums-hero-preview">
              <div class="stadiums-hero-preview__icon" aria-hidden="true"></div>
              <div class="mw-hero-preview stadiums-hero-preview__box">
                <span class="mw-hero-preview-label">${esc(leagueName)}</span>
                <strong class="mw-hero-preview-title">${linked.length} stadium${linked.length === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${stats.linked} club${stats.linked === 1 ? "" : "s"} linked</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--stadium" aria-hidden="true"></div>
          <div>
            <h3>Linked stadiums</h3>
            <p>${linked.length} venue${linked.length === 1 ? "" : "s"} from club home grounds. Unlinked names are excluded from Matchweek.</p>
          </div>
        </div>
        <div class="stadiums-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
          </div>
        </div>
        ${tmStadiumSyncPanelHtml()}
        ${listBody}
        ${unlinkedBlock}
      </section>

      <section class="mw-card mw-card--striped" id="stadiumFormCard">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--stadium-add" aria-hidden="true"></div>
          <div>
            <h3 id="stadiumFormTitle">${editing ? "Edit stadium" : "Add stadium"}</h3>
            <p>${editing ? `Renaming updates fixtures and clubs that use “${esc(stadiumEditName)}”.` : "Add a venue, then link it on <strong>Teams</strong> so it appears above and in Matchweek."}</p>
          </div>
        </div>
        <input type="hidden" id="stadiumEditName" value="${esc(stadiumEditName)}" />
        <div class="row g-2 g-md-3">
          <div class="col-12 col-md-8 col-lg-6">
            <div class="mw-field mb-0">
              <label for="stadiumName">Stadium name</label>
              <input id="stadiumName" class="mw-input stadiums-name-input" value="${editing ? esc(stadiumEditName) : ""}" placeholder="Emirates Stadium" autocomplete="off" />
            </div>
          </div>
        </div>
        <div class="stadiums-form-footer">
          <button type="button" class="mw-btn-primary stadiums-save-btn" id="btnSaveStadium">${editing ? "Save changes" : "Add stadium"}</button>
          <button type="button" class="mw-btn-ghost stadiums-clear-btn" id="btnNewStadium">Clear form</button>
        </div>
      </section>
    </div>
  `;
}

function teamAccentColors(team) {
  const c1 = String(team?.colors?.[0] ?? "#378add").trim();
  const c2 = String(team?.colors?.[1] ?? "#4ade80").trim();
  return { c1, c2 };
}

function teamsLeagueStats(list) {
  let withLogo = 0;
  let withFormation = 0;
  for (const t of list) {
    if (String(t.logo ?? "").trim()) withLogo++;
    if (String(t.formation ?? "").trim()) withFormation++;
  }
  return { total: list.length, withLogo, withFormation };
}

function teamsStatChipsHtml(stats) {
  return `<div class="teams-stat-row" aria-label="League teams summary">
    <span class="teams-stat-chip teams-stat-chip--clubs"><span class="teams-stat-chip__label">Clubs</span><span class="teams-stat-chip__val">${stats.total}</span></span>
    <span class="teams-stat-chip teams-stat-chip--logos"><span class="teams-stat-chip__label">With crest</span><span class="teams-stat-chip__val">${stats.withLogo}</span></span>
    <span class="teams-stat-chip teams-stat-chip--formations"><span class="teams-stat-chip__label">Formations</span><span class="teams-stat-chip__val">${stats.withFormation}</span></span>
  </div>`;
}

function teamCardHtml(t) {
  const { c1, c2 } = teamAccentColors(t);
  const coach = t.coach && t.coach !== "—" ? esc(t.coach) : "—";
  const formation = t.formation?.trim() ? esc(t.formation) : "—";
  const stadium = t.stadium?.trim()
    ? `<span class="team-card__stadium">${esc(t.stadium)}</span>`
    : "";
  return `<article class="team-card team-sort-row" data-team-id="${esc(t.id)}">
    <div class="team-card__stripe" style="background: linear-gradient(90deg, ${c1} 0%, ${c2} 100%)" aria-hidden="true"></div>
    <span class="player-drag-handle team-card__drag" draggable="true" title="Drag to reorder" tabindex="-1" aria-hidden="true">⋮⋮</span>
    ${adminTeamCrestHtml(t)}
    <div class="team-card__body">
      <strong class="team-card__name">${esc(t.name)}</strong>
      <div class="team-card__meta">
        <span class="team-card__formation">${formation}</span>
        <span class="team-card__meta-sep" aria-hidden="true">·</span>
        <span class="team-card__coach">${coach}</span>
      </div>
      ${stadium}
      ${teamInstagramGapBadgeHtml(t.id)}
      <code class="team-card__id">${esc(t.id)}</code>
    </div>
    <div class="team-card__actions admin-row-actions">
      <button type="button" class="mw-btn-ghost teams-row-btn" data-edit-team="${esc(t.id)}">Edit</button>
      <button type="button" class="mw-btn-danger teams-row-btn" data-del-team="${esc(t.id)}">Remove</button>
    </div>
  </article>`;
}

function panelTeams() {
  const list = teamsForLeague(leagueFilter);
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const teamCount = list.length;
  const stats = teamsLeagueStats(list);
  const featuredTeam = list[0];
  const rosterBody = teamCount
    ? `<div class="teams-roster-wrap admin-table-wrap admin-table-wrap--sort">
        <div class="teams-list" id="teamsSortList">${list.map((t) => teamCardHtml(t)).join("")}</div>
      </div>`
    : `<div class="teams-empty">
        <div class="teams-empty__icon" aria-hidden="true"></div>
        <p class="teams-empty__title">No teams yet</p>
        <p class="teams-empty__text">Add your first club below — it will appear on the public site and in matchweek editors.</p>
      </div>`;

  return `
    <div class="mw-page teams-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Squad setup</p>
            <h2 class="mw-heading">Teams</h2>
            <p class="mw-lead">Manage clubs for each league — formation, coach, and branding used across matchweek and squads.</p>
            ${teamsStatChipsHtml(stats)}
          </div>
          <aside class="mw-hero__aside">
            <div class="teams-hero-preview">
              ${adminTeamCrestHtml(featuredTeam)}
              <div class="mw-hero-preview teams-hero-preview__box">
                <span class="mw-hero-preview-label">${esc(leagueName)}</span>
                <strong class="mw-hero-preview-title">${teamCount} team${teamCount === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${stats.withLogo} with crest${stats.withLogo === 1 ? "" : "s"}</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--teams" aria-hidden="true"></div>
          <div>
            <h3>Club roster</h3>
            <p>${teamCount} team${teamCount === 1 ? "" : "s"} · drag the <strong>⋮⋮</strong> handle to set list order on the public site.</p>
          </div>
        </div>
        <div class="teams-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
          </div>
        </div>
        ${rosterBody}
      </section>

      <section class="mw-card mw-card--striped" id="teamFormCard">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--team-add" aria-hidden="true"></div>
          <div>
            <h3 id="teamFormTitle">Add team</h3>
            <p>Formation is used in Club Spotlight and squad depth on the site. Home stadium links appear on the Stadiums tab.</p>
          </div>
        </div>
        <input type="hidden" id="teamEditId" value="" />
        <div class="row g-2 g-md-3">
          <div class="col-12 col-md-6">
            <div class="mw-field"><label for="teamName">Name</label><input id="teamName" class="mw-input" autocomplete="off" /></div>
          </div>
          <div class="col-12 col-md-6">
            <div class="mw-field"><label for="teamCity">City</label><input id="teamCity" class="mw-input" autocomplete="off" /></div>
          </div>
          <div class="col-12 col-md-6">
            <div class="mw-field"><label for="teamFormation">Formation</label><input id="teamFormation" class="mw-input" placeholder="4-3-3" autocomplete="off" /></div>
          </div>
          <div class="col-12 col-md-6">
            <div class="mw-field"><label for="teamCoach">Coach</label><input id="teamCoach" class="mw-input" autocomplete="off" /></div>
          </div>
          <div class="col-12 col-md-6">
            ${stadiumSelectField(leagueFilter, "", { id: "teamStadium", label: "Home stadium", note: "Optional. Manage the league list in the Stadiums tab, or use Compare with Transfermarkt there." })}
          </div>
          <div class="col-12 col-md-6">
            <div class="mw-field"><label for="teamLogo">Logo path</label><input id="teamLogo" class="mw-input" placeholder="./images/premierleague/arsenal.png" autocomplete="off" /></div>
          </div>
          <div class="col-12">
            <div class="mw-field"><label for="teamTmUrlForm">Transfermarkt club link</label><input id="teamTmUrlForm" class="mw-input admin-url-input" type="url" inputmode="url" placeholder="https://www.transfermarkt.com/…/verein/11" title="Paste a Transfermarkt club URL" autocomplete="off" spellcheck="false" /><span class="admin-muted" style="display:block;margin-top:6px;font-size:12px">Optional. Used by Players / Transfers / Stadiums Transfermarkt tools (needs serve.bat).</span></div>
          </div>
          <div class="col-12">
            <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmTeamFill"${
              tmSyncLocalProxyReady() ? "" : " disabled"
            } title="${
              tmSyncLocalProxyReady()
                ? "Fill coach (and stadium if empty) from Transfermarkt"
                : "Only available via serve.bat on your computer"
            }">Fill coach from Transfermarkt</button>
          </div>
          <div class="col-6 col-md-6 col-lg-3">
            <div class="mw-field"><label for="teamC1">Color 1</label><input id="teamC1" class="mw-input mw-input--color" type="color" value="#2de2e6" /></div>
          </div>
          <div class="col-6 col-md-6 col-lg-3">
            <div class="mw-field"><label for="teamC2">Color 2</label><input id="teamC2" class="mw-input mw-input--color" type="color" value="#111827" /></div>
          </div>
        </div>
        <div class="teams-form-footer">
          <button type="button" class="mw-btn-primary teams-save-btn" id="btnSaveTeam">Save team</button>
          <button type="button" class="mw-btn-ghost teams-clear-btn" id="btnNewTeam">Clear form</button>
        </div>
      </section>
    </div>
  `;
}

function squadDepthRoster(teamId) {
  if (typeof playersForTeam === "function") return playersForTeam(teamId);
  return state()
    .players.filter((p) => p.teamId === teamId)
    .sort((a, b) => Number(a.number) - Number(b.number) || String(a.name).localeCompare(b.name));
}

function squadDepthPickOptions(roster, selectedId) {
  const opts = [`<option value="">— Pick —</option>`];
  for (const p of roster) {
    const sel = p.id === selectedId ? " selected" : "";
    opts.push(
      `<option value="${esc(p.id)}"${sel}>#${esc(p.number)} ${esc(p.name)} · ${esc(p.role ?? p.pos ?? "—")}</option>`,
    );
  }
  return opts.join("");
}

function squadDepthFieldValue(depth, fieldId) {
  const gkMatch = fieldId.match(/^sdGk(\d+)$/);
  if (gkMatch) return depth.goalkeepers[Number(gkMatch[1])] ?? "";
  const slotMatch = fieldId.match(/^sdSlot(\d+)([AB])$/);
  if (slotMatch) {
    const idx = Number(slotMatch[1]);
    const which = slotMatch[2] === "A" ? 0 : 1;
    return depth.slots[idx]?.players[which] ?? "";
  }
  return "";
}

/** When a player is picked in one slot, remove them from any other slot (move, not duplicate). */
function dedupeSquadDepthPicks(depth, keepFieldId) {
  const next = SquadDepth.normalizeSquadDepth(depth);
  const keepVal = squadDepthFieldValue(next, keepFieldId);
  if (!keepVal) return next;

  for (let i = 0; i < SquadDepth.DEPTH_GK_COUNT; i++) {
    const fid = `sdGk${i}`;
    if (fid !== keepFieldId && next.goalkeepers[i] === keepVal) next.goalkeepers[i] = "";
  }
  for (let i = 0; i < SquadDepth.DEPTH_OUTFIELD_SLOTS; i++) {
    const fidA = `sdSlot${i}A`;
    if (fidA !== keepFieldId && next.slots[i].players[0] === keepVal) next.slots[i].players[0] = "";
    const fidB = `sdSlot${i}B`;
    if (fidB !== keepFieldId && next.slots[i].players[1] === keepVal) next.slots[i].players[1] = "";
  }
  return next;
}

function writeSquadDepthPicksToDom(depth) {
  for (let i = 0; i < SquadDepth.DEPTH_GK_COUNT; i++) {
    const el = $(`#sdGk${i}`);
    if (el) el.value = depth.goalkeepers[i] ?? "";
  }
  for (let i = 0; i < SquadDepth.DEPTH_OUTFIELD_SLOTS; i++) {
    const tagEl = $(`#sdTag${i}`);
    if (tagEl && !tagEl.readOnly) tagEl.value = depth.slots[i]?.tag ?? "";
    const a = $(`#sdSlot${i}A`);
    const b = $(`#sdSlot${i}B`);
    if (a) a.value = depth.slots[i]?.players[0] ?? "";
    if (b) b.value = depth.slots[i]?.players[1] ?? "";
  }
  const formEl = $("#sdFormation");
  if (formEl && depth.formation) formEl.value = depth.formation;
}

function squadDepthShortName(player) {
  if (!player) return "";
  if (typeof playerDisplayLastName === "function") return playerDisplayLastName({ player });
  if (typeof deriveLastNameFromFullName === "function") return deriveLastNameFromFullName(player.name);
  return String(player.name ?? "");
}

function renderAdminDepthPosNode(tag, players, focusFieldId, isGk = false) {
  const label = esc(String(tag ?? "—").toUpperCase());
  const namesHtml = players.length
    ? players
        .map((p) => {
          const short = squadDepthShortName(p);
          return `<span class="depth-pos-name depth-pos-name--static">${esc(short)}</span>`;
        })
        .join("")
    : `<span class="depth-empty muted">—</span>`;
  const focusAttr = focusFieldId ? ` data-sd-focus="${esc(focusFieldId)}"` : "";
  return `
    <button type="button" class="depth-pos-node${isGk ? " is-gk" : ""} sd-depth-node"${focusAttr} title="Edit ${label}">
      <div class="player-circle pitch-token depth-pos-badge">${label}</div>
      <div class="depth-pos-names">${namesHtml}</div>
    </button>
  `;
}

/** Full pitch preview (includes empty slots) for admin editing. */
function renderAdminSquadDepthPitch(team, depth, roster) {
  if (typeof SquadDepth === "undefined") return `<p class="admin-muted mb-0">Pitch preview unavailable.</p>`;
  const normalized = SquadDepth.normalizeSquadDepth(depth, team?.formation);
  const formation = normalized.formation || team?.formation || "4-2-3-1";
  const playerMap = new Map((roster ?? []).map((p) => [p.id, p]));
  const gks = normalized.goalkeepers.map((id) => playerMap.get(id)).filter(Boolean);
  const outfieldTopStart = 72;
  const outfieldTopEnd = 12;
  const markings = typeof pitchMarkingsSvg === "function" ? pitchMarkingsSvg() : "";

  const lines = SquadDepth.parseFormationLines(formation);
  const sum = lines.reduce((a, b) => a + b, 0);
  const useLines = lines.length && sum === SquadDepth.DEPTH_OUTFIELD_SLOTS;

  let builtOutfield = "";
  if (useLines) {
    let idx = 0;
    builtOutfield = lines
      .map((n, r) => {
        const row = SquadDepth.centerDmInPitchRow(
          normalized.slots.slice(idx, idx + n).map((s, j) => ({
            tag: s.tag,
            players: s.players.map((id) => playerMap.get(id)).filter(Boolean),
            slotIndex: idx + j,
          })),
        );
        idx += n;
        const top = lines.length > 1 ? outfieldTopStart - (r / (lines.length - 1)) * (outfieldTopStart - outfieldTopEnd) : 50;
        return row
          .map((slot, c) => {
            const left = ((c + 1) / (row.length + 1)) * 100;
            return `
              <div class="depth-slot" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%">
                ${renderAdminDepthPosNode(slot.tag, slot.players, `sdSlot${slot.slotIndex}A`)}
              </div>`;
          })
          .join("");
      })
      .join("");
  } else {
    builtOutfield = normalized.slots
      .map((s, i) => {
        const left = ((i + 1) / (normalized.slots.length + 1)) * 100;
        const players = s.players.map((id) => playerMap.get(id)).filter(Boolean);
        return `
          <div class="depth-slot" style="left:${left.toFixed(1)}%;top:50%">
            ${renderAdminDepthPosNode(s.tag, players, `sdSlot${i}A`)}
          </div>`;
      })
      .join("");
  }

  const chartCount = SquadDepth.countDepthPlayers(normalized);
  const teamName = team?.name ?? "Team";

  return `
    <section class="lineup-block pitch-side squad-depth-side sd-pitch-preview-side">
      <div class="lineup-team-header pitch-side-head">
        <h3 class="lineup-team-name pitch-team">${esc(teamName)}</h3>
        <span class="lineup-formation-badge">${esc(formation)}</span>
      </div>
      <div class="pitch squad-depth-pitch sd-pitch-preview">
        ${markings}
        <div class="pitch-players">
          <div class="depth-slot depth-slot--gk" style="left:50%;top:86%">${renderAdminDepthPosNode("GK", gks, "sdGk0", true)}</div>
          ${builtOutfield}
        </div>
      </div>
      <p class="sd-preview-footnote admin-muted mb-0">${chartCount} on chart · click a badge to jump to its pick</p>
    </section>
  `;
}

function squadDepthStatusMeta(depth, roster) {
  const validation = SquadDepth.validateSquadDepth(depth);
  const chartCount = SquadDepth.countDepthPlayers(depth);
  const statusClass = validation.ok ? (chartCount > 0 ? "sd-status--ok" : "sd-status--warn") : "sd-status--warn";
  const statusText = !validation.ok
    ? validation.errors[0]
    : chartCount > 0
      ? `${chartCount} player${chartCount === 1 ? "" : "s"} on chart (up to ${SquadDepth.DEPTH_CHART_SIZE}). Save anytime — picks are optional.`
      : "No players picked yet. Use Auto-fill or Seed from last XI, or pick manually.";
  return { validation, chartCount, statusClass, statusText, stats: squadDepthStats(depth, roster) };
}

function refreshSquadDepthUiFromDraft() {
  const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  const roster = team ? squadDepthRoster(team.id) : [];
  const depth = squadDepthDraft ?? readSquadDepthFromDom();
  writeSquadDepthPicksToDom(depth);

  const pitchHost = $("#sdPitchPreview");
  if (pitchHost && team) pitchHost.innerHTML = renderAdminSquadDepthPitch(team, depth, roster);

  const meta = squadDepthStatusMeta(depth, roster);
  const statusEl = $("#sdStatus");
  if (statusEl) {
    statusEl.className = `sd-status ${meta.statusClass}`;
    statusEl.textContent = meta.statusText;
  }

  const chipsHost = $("#sdStatChips");
  if (chipsHost) chipsHost.innerHTML = squadDepthStatChipsHtml(meta.stats);

  const heroMeta = $("#sdHeroMeta");
  if (heroMeta) {
    heroMeta.innerHTML = `
      <span class="mw-hero-preview-label">${esc(team?.name ?? "—")}</span>
      <strong class="mw-hero-preview-title">${esc(depth.formation)}</strong>
      <span class="mw-hero-preview-range">${meta.chartCount} on chart · ${roster.length} in squad</span>
    `;
  }

  const hint = $("#sdFormationHint");
  if (hint) {
    const summary = SquadDepth.formationSlotSummary(depth.formation);
    hint.textContent = `Slots: ${summary.label}`;
  }
}

function applySquadDepthEditorChange(changedFieldId) {
  if (!changedFieldId) return;
  squadDepthDraft = dedupeSquadDepthPicks(readSquadDepthFromDom(), changedFieldId);
  refreshSquadDepthUiFromDraft();
}

function readSquadDepthFromDom() {
  const formation = $("#sdFormation")?.value?.trim() || "4-2-3-1";
  const goalkeepers = Array.from({ length: SquadDepth.DEPTH_GK_COUNT }, (_, i) =>
    String($(`#sdGk${i}`)?.value ?? "").trim(),
  );
  const slots = Array.from({ length: SquadDepth.DEPTH_OUTFIELD_SLOTS }, (_, i) => ({
    tag: String($(`#sdTag${i}`)?.value ?? "").trim() || `S${i + 1}`,
    players: [
      String($(`#sdSlot${i}A`)?.value ?? "").trim(),
      String($(`#sdSlot${i}B`)?.value ?? "").trim(),
    ],
  }));
  return SquadDepth.normalizeSquadDepth({ formation, goalkeepers, slots }, formation);
}

function squadDepthStats(depth, roster) {
  const chartCount = SquadDepth.countDepthPlayers(depth);
  let gkFilled = 0;
  for (const id of depth.goalkeepers ?? []) {
    if (id) gkFilled++;
  }
  let slotFilled = 0;
  for (const slot of depth.slots ?? []) {
    if (slot.players?.[0]) slotFilled++;
    if (slot.players?.[1]) slotFilled++;
  }
  return {
    chartCount,
    gkFilled,
    slotFilled,
    roster: roster.length,
    maxChart: SquadDepth.DEPTH_CHART_SIZE,
  };
}

function squadDepthStatChipsHtml(stats) {
  return `<div class="squaddepth-stat-row" aria-label="Depth chart summary">
    <span class="squaddepth-stat-chip squaddepth-stat-chip--chart"><span class="squaddepth-stat-chip__label">On chart</span><span class="squaddepth-stat-chip__val">${stats.chartCount}/${stats.maxChart}</span></span>
    <span class="squaddepth-stat-chip squaddepth-stat-chip--gk"><span class="squaddepth-stat-chip__label">Keepers</span><span class="squaddepth-stat-chip__val">${stats.gkFilled}/3</span></span>
    <span class="squaddepth-stat-chip squaddepth-stat-chip--slots"><span class="squaddepth-stat-chip__label">Outfield picks</span><span class="squaddepth-stat-chip__val">${stats.slotFilled}</span></span>
    <span class="squaddepth-stat-chip squaddepth-stat-chip--squad"><span class="squaddepth-stat-chip__label">Squad</span><span class="squaddepth-stat-chip__val">${stats.roster}</span></span>
  </div>`;
}

function sdSlotPosClass(tag) {
  const t = String(tag ?? "").trim().toUpperCase();
  if (t === "GK") return "sd-slot-row--gk";
  if (["CB", "RB", "LB", "RCB", "LCB", "RWB", "LWB", "SW"].includes(t)) return "sd-slot-row--df";
  if (["CM", "DM", "AM", "CDM", "CAM", "RM", "LM", "RAM", "LAM", "RCM", "LCM"].includes(t)) return "sd-slot-row--mf";
  if (["CF", "ST", "RW", "LW", "SS", "RF", "LF"].includes(t)) return "sd-slot-row--fw";
  return "sd-slot-row--na";
}

function confirmReplaceDepthPicks(depth) {
  const count = SquadDepth.countDepthPlayers(depth);
  if (!count) return true;
  return confirm(`Replace current ${count} depth pick${count === 1 ? "" : "s"}?`);
}

function buildSquadDepthCountsByPlayer(teamId, roster) {
  const rosterIds = new Set((roster || []).map((p) => p.id));
  if (typeof FCDataStore.buildIndexedPositionCountsForPlayer === "function") {
    const countsByPlayer = {};
    for (const player of roster || []) {
      if (!rosterIds.has(player.id)) continue;
      countsByPlayer[player.id] = FCDataStore.buildIndexedPositionCountsForPlayer(player.id, teamId);
    }
    return countsByPlayer;
  }
  if (typeof SquadDepth.buildPositionCountsFromRecords === "function") {
    return SquadDepth.buildPositionCountsFromRecords(state().playerMatchPositions ?? [], {
      teamId,
      rosterIds,
      matches: state().matches ?? [],
    });
  }
  const countsByPlayer = {};
  for (const player of roster || []) {
    countsByPlayer[player.id] = positionCountsForPlayer(player.id, teamId);
  }
  return countsByPlayer;
}

function closeSquadDepthPosPreview() {
  squadDepthPosPreview = null;
  const host = $("#sdPosHistoryPreview");
  if (host) {
    host.hidden = true;
    host.innerHTML = "";
  }
}

function renderSquadDepthPosPreviewPanel() {
  const host = $("#sdPosHistoryPreview");
  if (!host || !squadDepthPosPreview) return;
  const { teamName, formation, proposal, mode } = squadDepthPosPreview;
  const staleWarn = (proposal.warnings || []).map((w) => `<p class="sd-pos-preview__warn">${esc(w)}</p>`).join("");
  const gkRows = (proposal.assignments || [])
    .filter((a) => a.kind === "gk")
    .map((a) => {
      const src =
        a.source === "history" ? "Position history" : a.source === "profile" ? "Player Info fallback" : "—";
      const name = a.playerName || (a.empty ? "— empty —" : a.playerId);
      const freq = a.countsSummary || (a.empty ? "" : "—");
      const keep = a.keptManual ? `<span class="sd-pos-preview__badge sd-pos-preview__badge--keep">kept</span>` : "";
      const repl = a.replacedManual
        ? `<span class="sd-pos-preview__badge sd-pos-preview__badge--replace">replaces manual</span>`
        : "";
      return `<tr>
        <td>${esc(a.label)}</td>
        <td>${esc(name)} ${keep}${repl}</td>
        <td>${esc(freq || "—")}</td>
        <td>${esc(src)}</td>
      </tr>`;
    })
    .join("");
  const slotRows = (proposal.assignments || [])
    .filter((a) => a.kind === "slot")
    .map((a) => {
      const src =
        a.source === "history" ? "Position history" : a.source === "profile" ? "Player Info fallback" : "—";
      const name = a.playerName || (a.empty ? "— empty —" : a.playerId);
      const freq = a.countsSummary || (a.empty ? "" : "—");
      const keep = a.keptManual ? `<span class="sd-pos-preview__badge sd-pos-preview__badge--keep">kept</span>` : "";
      const repl = a.replacedManual
        ? `<span class="sd-pos-preview__badge sd-pos-preview__badge--replace">replaces manual</span>`
        : "";
      return `<tr>
        <td>${esc(a.label)}</td>
        <td>${esc(name)} ${keep}${repl}</td>
        <td>${esc(freq || "—")}</td>
        <td>${esc(src)}</td>
      </tr>`;
    })
    .join("");
  const filled = SquadDepth.countDepthPlayers(proposal.depth);
  host.hidden = false;
  host.innerHTML = `
    <div class="sd-pos-preview__card">
      <div class="sd-pos-preview__head">
        <h4 class="sd-pos-preview__title">Position history preview · ${esc(teamName)}</h4>
        <p class="admin-muted mb-0">Formation <strong>${esc(formation)}</strong> · ${filled} proposed · not saved yet</p>
      </div>
      ${staleWarn}
      <div class="sd-pos-preview__modes" role="radiogroup" aria-label="Apply mode">
        <label class="sd-pos-preview__mode"><input type="radio" name="sdPosPreviewMode" value="all"${mode === "all" ? " checked" : ""} /> Replace all picks</label>
        <label class="sd-pos-preview__mode"><input type="radio" name="sdPosPreviewMode" value="empty"${mode === "empty" ? " checked" : ""} /> Fill empty slots only</label>
      </div>
      <p class="mw-field-note admin-muted">Suggestions are not written to the team until you <strong>Apply to editor</strong>, then <strong>Save depth chart</strong>. Manual picks stay until you choose Replace all.</p>
      <div class="sd-pos-preview__table-wrap">
        <table class="sd-pos-preview__table">
          <thead><tr><th>Slot</th><th>Proposed</th><th>Frequency</th><th>Source</th></tr></thead>
          <tbody>${gkRows}${slotRows}</tbody>
        </table>
      </div>
      <div class="sd-pos-preview__actions">
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSdPosPreviewApply">Apply to editor</button>
        <button type="button" class="mw-btn-ghost" id="btnSdPosPreviewRecalc">Recalculate</button>
        <button type="button" class="mw-btn-ghost" id="btnSdPosPreviewCancel">Cancel</button>
      </div>
    </div>`;
  host.querySelectorAll('input[name="sdPosPreviewMode"]').forEach((el) => {
    el.addEventListener("change", () => {
      if (!squadDepthPosPreview) return;
      squadDepthPosPreview.mode = el.value;
      openSquadDepthPosPreview(squadDepthPosPreview.mode);
    });
  });
  $("#btnSdPosPreviewApply")?.addEventListener("click", applySquadDepthPosPreview);
  $("#btnSdPosPreviewRecalc")?.addEventListener("click", () =>
    openSquadDepthPosPreview(squadDepthPosPreview?.mode || "all"),
  );
  $("#btnSdPosPreviewCancel")?.addEventListener("click", () => {
    closeSquadDepthPosPreview();
    toast("Position history preview discarded");
  });
}

function openSquadDepthPosPreview(mode = "all") {
  const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return;
  const roster = squadDepthRoster(team.id);
  if (!roster.length) {
    alert("Add players for this team first.");
    return;
  }
  const current = readSquadDepthFromDom();
  const countsByPlayer = buildSquadDepthCountsByPlayer(team.id, roster);
  const proposal = SquadDepth.proposeDepthFromPositionHistory(current, roster, countsByPlayer, {
    mode,
    returnMeta: true,
  });
  squadDepthPosPreview = {
    teamId: team.id,
    teamName: team.name,
    formation: current.formation,
    mode,
    proposal,
    countsByPlayer,
  };
  renderSquadDepthPosPreviewPanel();
}

function applySquadDepthPosPreview() {
  if (!squadDepthPosPreview?.proposal?.depth) return toast("No preview to apply");
  const mode = squadDepthPosPreview.mode || "all";
  const current = readSquadDepthFromDom();
  if (mode === "all" && !confirmReplaceDepthPicks(current)) return;
  squadDepthDraft = SquadDepth.normalizeSquadDepth(squadDepthPosPreview.proposal.depth, current.formation);
  writeSquadDepthPicksToDom(squadDepthDraft);
  refreshSquadDepthUiFromDraft();
  closeSquadDepthPosPreview();
  toast(
    `Applied ${SquadDepth.countDepthPlayers(squadDepthDraft)} proposed picks to the editor. Click Save depth chart to keep them.`,
  );
}

function applySquadDepthFromPositions() {
  openSquadDepthPosPreview(SquadDepth.countDepthPlayers(readSquadDepthFromDom()) ? "empty" : "all");
}

function applySquadDepthAutoFill() {
  const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return;
  const roster = squadDepthRoster(team.id);
  if (!roster.length) {
    alert("Add players for this team first.");
    return;
  }
  const current = readSquadDepthFromDom();
  if (!confirmReplaceDepthPicks(current)) return;
  squadDepthDraft = SquadDepth.autoFillDepthFromRoster(current, roster, { replaceExisting: true });
  writeSquadDepthPicksToDom(squadDepthDraft);
  refreshSquadDepthUiFromDraft();
  toast(`Auto-filled ${SquadDepth.countDepthPlayers(squadDepthDraft)} players by role`);
}

function applySquadDepthSeedFromLineup() {
  const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return;
  const sources = listLineupSources(leagueFilter, teamId, 9999, "");
  if (!sources.length) {
    alert("No saved match lineup for this team yet. Enter a lineup in Matches first, or use Seed from TM XI.");
    return;
  }
  const source = sources[0];
  const current = readSquadDepthFromDom();
  if (!confirmReplaceDepthPicks(current)) return;

  squadDepthDraft = SquadDepth.seedDepthFromLineup(current, source.lineup, (slot) => {
    const byRoster = findRosterPlayerForLineupSlot(teamId, slot);
    if (byRoster) return byRoster;
    const id = String(slot?.playerId ?? slot?.id ?? "").trim();
    if (id) return playersForTeam(teamId).find((p) => p.id === id) ?? null;
    return null;
  });
  writeSquadDepthPicksToDom(squadDepthDraft);
  refreshSquadDepthUiFromDraft();
  const n = SquadDepth.countDepthPlayers(squadDepthDraft);
  toast(n ? `Seeded ${n} from ${source.label}` : `No roster matches from ${source.label}`);
}

async function applySquadDepthSeedFromTm() {
  const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return;
  if (typeof TransfermarktSync === "undefined") return toast("Transfermarkt sync module failed to load");
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt seed needs the local server proxy");
  }
  const match = state()
    .matches.filter(
      (m) =>
        m.leagueId === leagueFilter &&
        (m.homeTeamId === team.id || m.awayTeamId === team.id) &&
        String(m.tmMatchId || "").trim(),
    )
    .sort((a, b) => (parseMwNumber(b.matchday) || 0) - (parseMwNumber(a.matchday) || 0))[0];
  if (!match) {
    return toast("No fixture with a Transfermarkt match id for this team — Compare matchweek first");
  }
  const current = readSquadDepthFromDom();
  if (!confirmReplaceDepthPicks(current)) return;

  const btn = $("#btnSdSeedTm");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  try {
    const matchId = TransfermarktSync.parseSpielberichtMatchId(match.tmMatchId) || String(match.tmMatchId);
    const parsed = await TransfermarktSync.fetchAndParseSpielberichtLineups(matchId);
    const sideIsHome = match.homeTeamId === team.id;
    const { homeSide, awaySide } = pairTmSidesToHomeAway(parsed, match.homeTeamId, match.awayTeamId);
    const tmSide = sideIsHome ? homeSide : awaySide;
    const lineup = mapTmSideToLineupSlots(tmSide, team.id);
    if (!lineup?.length) throw new Error("No starting XI found for this team on Transfermarkt");
    const formation = tmSide?.formation || "";
    if (formation && $("#sdFormation")) {
      $("#sdFormation").value = formation;
      squadDepthDraft = SquadDepth.normalizeSquadDepth(
        { ...(squadDepthDraft ?? current), formation },
        formation,
      );
    }
    const base = readSquadDepthFromDom();
    squadDepthDraft = SquadDepth.seedDepthFromLineup(base, lineup, (slot) => {
      const byRoster = findRosterPlayerForLineupSlot(teamId, slot);
      if (byRoster) return byRoster;
      const id = String(slot?.playerId ?? slot?.id ?? "").trim();
      if (id) return playersForTeam(teamId).find((p) => p.id === id) ?? null;
      return null;
    });
    writeSquadDepthPicksToDom(squadDepthDraft);
    refreshSquadDepthUiFromDraft();
    const n = SquadDepth.countDepthPlayers(squadDepthDraft);
    toast(n ? `Seeded ${n} from TM XI (${match.matchday || matchId})` : "No roster matches from Transfermarkt XI");
  } catch (err) {
    toast(err?.message || "Transfermarkt depth seed failed");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Seed from TM XI";
    }
  }
}

async function refreshTransfermarktStandings() {
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt standings need the local server proxy");
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) return toast("No Transfermarkt competition mapping — set it in Leagues");
  const season = Number($("#tmStandingsSeason")?.value ?? tmStandingsSeason);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year, for example 2025");
  }
  tmStandingsSeason = season;
  const list = $("#standingsList");
  if (!list) return;
  if (list.querySelectorAll(".st-row").length && !confirm("Replace the current standings table with Transfermarkt?")) {
    return;
  }
  const btn = $("#btnTmStandingsFetch");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  try {
    const tmRows = await TransfermarktSync.fetchAndParseTabelle(compId, season);
    const teams = teamsForLeague(leagueFilter);
    const mapped = [];
    let unmatched = 0;
    for (const row of tmRows) {
      const team = matchTmClubNameToLocal(row.clubId, row.clubName, teams);
      if (!team) {
        unmatched += 1;
        continue;
      }
      mapped.push([row.rank, team.name, row.pts]);
    }
    if (!mapped.length) throw new Error("No clubs matched your Teams list — check Transfermarkt club links");
    mapped.sort((a, b) => a[0] - b[0]);
    const renumbered = mapped.map((row, i) => [i + 1, row[1], row[2]]);
    list.innerHTML = renumbered.map(([rk, club, pts], i) => standingsRowHtml(rk, club, pts, i, teams)).join("");
    bindStandDel();
    bindStandingsClubChange();
    bindStandingsRankChange();
    bindStandingsRowDragSort();
    toast(
      unmatched
        ? `Loaded ${renumbered.length} clubs · ${unmatched} unmatched on Transfermarkt`
        : `Loaded ${renumbered.length} clubs from Transfermarkt — Save standings to keep`,
    );
  } catch (err) {
    console.error(err);
    toast(String(err?.message ?? err).slice(0, 180));
  } finally {
    if (btn) {
      btn.disabled = !(tmSyncLocalProxyReady() && resolveTmCompetitionId(leagueFilter));
      btn.textContent = "Fetch from Transfermarkt";
    }
  }
}

async function refreshTransfermarktScorers() {
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt scorers need the local server proxy");
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) return toast("No Transfermarkt competition mapping — set it in Leagues");
  const season = Number($("#tmScorersSeason")?.value ?? tmScorersSeason);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year, for example 2025");
  }
  tmScorersSeason = season;
  const list = $("#scorersList");
  if (!list) return;
  if (list.querySelectorAll(".sc-row").length && !confirm("Replace the published scorers list with Transfermarkt?")) {
    return;
  }
  const btn = $("#btnTmScorersFetch");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  try {
    const tmRows = await TransfermarktSync.fetchAndParseTorschuetzen(compId, season);
    const teams = teamsForLeague(leagueFilter);
    const mapped = [];
    let unmatched = 0;
    for (const row of tmRows) {
      const team = matchTmClubNameToLocal(row.clubId, row.clubName, teams);
      if (!team) {
        unmatched += 1;
        continue;
      }
      mapped.push([row.name, team.name, row.goals]);
    }
    if (!mapped.length) throw new Error("No scorers matched your Teams list — check Transfermarkt club links");
    const maxGoals = Math.max(0, ...mapped.map((r) => r[2]));
    list.innerHTML = mapped
      .map(([name, club, goals], i) => renderScorerRowHtml(name, club, goals, i, teams, maxGoals))
      .join("");
    bindScorerDel();
    toast(
      unmatched
        ? `Loaded ${mapped.length} scorers · ${unmatched} skipped (club not in Teams)`
        : `Loaded ${mapped.length} scorers from Transfermarkt — Save scorers to keep`,
    );
  } catch (err) {
    console.error(err);
    toast(String(err?.message ?? err).slice(0, 180));
  } finally {
    if (btn) {
      btn.disabled = !(tmSyncLocalProxyReady() && resolveTmCompetitionId(leagueFilter));
      btn.textContent = "Fetch from Transfermarkt";
    }
  }
}

async function fillTeamCoachFromTransfermarkt() {
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt fill needs the local server proxy");
  }
  const tmUrl = $("#teamTmUrlForm")?.value?.trim() || "";
  const clubId = TransfermarktTeams.parseClubIdFromUrl(tmUrl);
  if (!clubId) return toast("Paste a valid Transfermarkt club link first");
  const btn = $("#btnTmTeamFill");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  try {
    const [{ coach }, stadiumHtml] = await Promise.all([
      TransfermarktSync.fetchAndParseClubCoach(clubId),
      TransfermarktSync.fetchClubHtml(clubId),
    ]);
    const stadium = TransfermarktSync.parseClubStadiumName(stadiumHtml);
    if (coach && $("#teamCoach")) $("#teamCoach").value = coach;
    if (stadium && $("#teamStadium") && !String($("#teamStadium").value || "").trim()) {
      ensureStadiumSelectOption($("#teamStadium"), stadium);
      $("#teamStadium").value = stadium;
    }
    const editId = $("#teamEditId")?.value;
    const matchWithForm = state().matches.find(
      (m) =>
        editId &&
        (m.homeTeamId === editId || m.awayTeamId === editId) &&
        Array.isArray(m.formation) &&
        m.formation.some((f) => f && f !== "—" && /\d-\d/.test(f)),
    );
    if (matchWithForm && $("#teamFormation") && !String($("#teamFormation").value || "").trim()) {
      const form =
        matchWithForm.homeTeamId === editId
          ? matchWithForm.formation[0]
          : matchWithForm.formation[1];
      if (form && form !== "—") $("#teamFormation").value = form;
    }
    toast(
      [coach ? `Coach: ${coach}` : null, stadium ? `Stadium: ${stadium}` : null]
        .filter(Boolean)
        .join(" · ") || "Nothing parsed",
    );
  } catch (err) {
    toast(err?.message || "Transfermarkt team fill failed");
  } finally {
    if (btn) {
      btn.disabled = !tmSyncLocalProxyReady();
      btn.textContent = "Fill coach from Transfermarkt";
    }
  }
}

function panelSquadDepth() {
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const teams = teamsForLeague(leagueFilter);
  const teamId = squadDepthTeamFilter || teams[0]?.id || "";
  const team = teams.find((t) => t.id === teamId);
  const roster = team ? squadDepthRoster(team.id) : [];
  const depth = squadDepthDraft ?? SquadDepth.normalizeSquadDepth(team?.squadDepth, team?.formation);
  const gkRows = Array.from({ length: SquadDepth.DEPTH_GK_COUNT }, (_, i) => {
    return `
      <div class="sd-gk-row sd-gk-row--item">
        <label class="sd-gk-label" for="sdGk${i}"><span class="sd-gk-badge">GK</span> ${i + 1}</label>
        <div class="mw-select-wrap mw-select-wrap--compact sd-pick-wrap">
          <select id="sdGk${i}" class="sd-pick mw-select" aria-label="Goalkeeper ${i + 1}">
            ${squadDepthPickOptions(roster, depth.goalkeepers[i])}
          </select>
        </div>
      </div>`;
  }).join("");

  const slotSummary = SquadDepth.formationSlotSummary(depth.formation);
  const templateLocked = SquadDepth.hasFormationTemplate(depth.formation);

  const slotRows = depth.slots
    .map((slot, i) => {
      const posClass = sdSlotPosClass(slot.tag);
      return `
        <div class="sd-slot-row ${posClass}" id="sdSlotRow${i}">
          <div class="sd-slot-row__stripe" aria-hidden="true"></div>
          <div class="sd-slot-head">
            <span class="sd-slot-num">${i + 1}</span>
            <input id="sdTag${i}" class="sd-tag mw-input${templateLocked ? " sd-tag--locked" : ""}" value="${esc(slot.tag)}" placeholder="LB" aria-label="Slot ${i + 1} tag"${templateLocked ? " readonly" : ""} />
          </div>
          <div class="sd-slot-picks">
            <label class="sd-pick-label" for="sdSlot${i}A">Starter</label>
            <div class="mw-select-wrap mw-select-wrap--compact sd-pick-wrap">
              <select id="sdSlot${i}A" class="sd-pick mw-select" aria-label="Slot ${i + 1} starter">
                ${squadDepthPickOptions(roster, slot.players[0])}
              </select>
            </div>
            <label class="sd-pick-label" for="sdSlot${i}B">Depth</label>
            <div class="mw-select-wrap mw-select-wrap--compact sd-pick-wrap">
              <select id="sdSlot${i}B" class="sd-pick mw-select" aria-label="Slot ${i + 1} depth">
                ${squadDepthPickOptions(roster, slot.players[1])}
              </select>
            </div>
          </div>
        </div>`;
    })
    .join("");

  const meta = squadDepthStatusMeta(depth, roster);
  const chartCount = meta.chartCount;
  const stats = meta.stats;

  const emptyTeam = !team
    ? `<div class="squaddepth-empty">
        <div class="squaddepth-empty__icon" aria-hidden="true"></div>
        <p class="squaddepth-empty__title">No teams yet</p>
        <p class="squaddepth-empty__text">Add teams in the <strong>Teams</strong> tab first, then return here to build depth charts.</p>
      </div>`
    : !roster.length
      ? `<div class="squaddepth-empty">
          <div class="squaddepth-empty__icon" aria-hidden="true"></div>
          <p class="squaddepth-empty__title">No squad yet</p>
          <p class="squaddepth-empty__text">Add players for <strong>${esc(team.name)}</strong> in the <strong>Players</strong> tab first.</p>
        </div>`
      : "";

  const lineupSources = team ? listLineupSources(leagueFilter, team.id, 9999, "") : [];
  const tmSeedMatch = team
    ? state()
        .matches.filter(
          (m) =>
            m.leagueId === leagueFilter &&
            (m.homeTeamId === team.id || m.awayTeamId === team.id) &&
            String(m.tmMatchId || "").trim(),
        )
        .sort((a, b) => (parseMwNumber(b.matchday) || 0) - (parseMwNumber(a.matchday) || 0))[0]
    : null;
  const seedHint = lineupSources[0]?.label
    ? `Latest: ${lineupSources[0].label}`
    : tmSeedMatch
      ? `TM match ${tmSeedMatch.tmMatchId} available`
      : "Needs a saved match XI or TM match id";

  return `
    <div class="mw-page squaddepth-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Squad setup</p>
            <h2 class="mw-heading">Squad depth</h2>
            <p class="mw-lead">Set the formation and pick players for the public depth chart — up to <strong>3 goalkeepers</strong> and <strong>10 positions × 2</strong>. Prefer <strong>Build from Position History</strong> from Players-tab match positions, or Auto-fill / Seed from XI.</p>
            <div id="sdStatChips">${team && roster.length ? squadDepthStatChipsHtml(stats) : ""}</div>
          </div>
          <aside class="mw-hero__aside">
            <div class="squaddepth-hero-preview">
              ${adminTeamCrestHtml(team)}
              <div class="mw-hero-preview squaddepth-hero-preview__box" id="sdHeroMeta">
                <span class="mw-hero-preview-label">${esc(team?.name ?? leagueName)}</span>
                <strong class="mw-hero-preview-title">${esc(depth.formation)}</strong>
                <span class="mw-hero-preview-range">${chartCount} on chart · ${roster.length} in squad</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--depth" aria-hidden="true"></div>
          <div>
            <h3>Depth chart editor</h3>
            <p>Formation drives the 10 outfield slots. The pitch on the right mirrors the live site — edits update instantly before you save.</p>
          </div>
        </div>
        <div class="squaddepth-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="sdTeam">Team</label>
                <div class="mw-select-wrap">
                  <select id="sdTeam" class="mw-select"${teams.length ? "" : " disabled"}>
                    ${teamOptionTags(teams, teamId)}
                  </select>
                </div>
              </div>
            </div>
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="sdFormation">Formation</label>
                <input id="sdFormation" class="mw-input squaddepth-formation-input" value="${esc(depth.formation)}" placeholder="4-2-3-1" list="sdFormationList" autocomplete="off" />
                <datalist id="sdFormationList">
                  ${FORMATION_PRESETS.map((f) => `<option value="${esc(f)}"></option>`).join("")}
                </datalist>
                <p class="mw-field-note admin-muted" id="sdFormationHint">Slots: ${esc(slotSummary.label)}</p>
              </div>
            </div>
          </div>
        </div>
        ${emptyTeam}
        ${
          team && roster.length
            ? `
          <p class="sd-status ${meta.statusClass}" id="sdStatus" aria-live="polite">${esc(meta.statusText)}</p>
          <div class="sd-toolbar">
            <button type="button" class="mw-btn-ghost sd-tool-btn" id="btnSdFromPositions" title="Propose depth from Players-tab played positions. Preview first — does not auto-save or change profiles.">Build from Position History</button>
            <button type="button" class="mw-btn-ghost sd-tool-btn" id="btnSdAutoFill" title="Place squad by position/role">Auto-fill by role</button>
            <button type="button" class="mw-btn-ghost sd-tool-btn" id="btnSdSeedLineup" title="${esc(seedHint)}">Seed from last XI</button>
            <button type="button" class="mw-btn-ghost sd-tool-btn" id="btnSdSeedTm" title="${
              tmSeedMatch && tmSyncLocalProxyReady()
                ? `Fetch TM XI from match ${esc(String(tmSeedMatch.tmMatchId))} then seed`
                : tmSyncLocalProxyReady()
                  ? "Needs a fixture with a Transfermarkt match id"
                  : "Only available via serve.bat on your computer"
            }"${tmSeedMatch && tmSyncLocalProxyReady() ? "" : " disabled"}>Seed from TM XI</button>
            <span class="sd-toolbar__hint admin-muted">${esc(seedHint)}</span>
          </div>
          <div id="sdPosHistoryPreview" class="sd-pos-preview" hidden></div>
          <div class="sd-workspace">
            <div class="sd-editor-grid">
              <section class="sd-block sd-block--gk">
                <div class="sd-block__stripe sd-block__stripe--gk" aria-hidden="true"></div>
                <h4 class="sd-block-title"><span class="sd-block-title__icon sd-block-title__icon--gk" aria-hidden="true"></span>Goalkeepers <span class="sd-block-count">up to 3</span></h4>
                <div class="sd-gk-grid">${gkRows}</div>
              </section>
              <section class="sd-block sd-block--slots">
                <div class="sd-pitch-bg" aria-hidden="true">
                  <div class="sd-pitch-bg__stripes"></div>
                  <div class="sd-pitch-bg__circle"></div>
                </div>
                <div class="sd-block__stripe sd-block__stripe--outfield" aria-hidden="true"></div>
                <h4 class="sd-block-title"><span class="sd-block-title__icon sd-block-title__icon--outfield" aria-hidden="true"></span>Outfield slots <span class="sd-block-count">10 × 2 (optional)</span></h4>
                <div class="sd-slot-grid">${slotRows}</div>
              </section>
            </div>
            <aside class="sd-preview-panel" aria-label="Depth chart pitch preview">
              <div class="sd-preview-panel__head">
                <h4 class="sd-preview-panel__title">Pitch preview</h4>
                <span class="sd-preview-panel__live">Live layout</span>
              </div>
              <div class="sd-preview-panel__body" id="sdPitchPreview">
                ${renderAdminSquadDepthPitch(team, depth, roster)}
              </div>
            </aside>
          </div>
          <div class="squaddepth-form-footer">
            <button type="button" class="mw-btn-primary squaddepth-save-btn" id="btnSaveSquadDepth">Save depth chart</button>
            <button type="button" class="mw-btn-ghost squaddepth-reset-btn" id="btnResetSquadDepth">Reset picks</button>
          </div>`
            : ""
        }
      </section>
    </div>
  `;
}

function nationalDutyRowKey(entry, index) {
  return String(entry?.playerId ?? "").trim() || `nd-row-${index}`;
}

function nationalDutyStats(entries, roster) {
  const countries = new Set(entries.map((e) => String(e.country ?? "").trim()).filter(Boolean));
  const withUntil = entries.filter((e) => String(e.until ?? "").trim()).length;
  return {
    onDuty: entries.length,
    countries: countries.size,
    withUntil,
    squad: roster.length,
  };
}

function nationalDutyStatChipsHtml(stats) {
  return `<div class="nationalduty-stat-row" aria-label="National duty summary">
    <span class="nationalduty-stat-chip nationalduty-stat-chip--duty"><span class="nationalduty-stat-chip__label">On duty</span><span class="nationalduty-stat-chip__val">${stats.onDuty}</span></span>
    <span class="nationalduty-stat-chip nationalduty-stat-chip--countries"><span class="nationalduty-stat-chip__label">Countries</span><span class="nationalduty-stat-chip__val">${stats.countries}</span></span>
    <span class="nationalduty-stat-chip nationalduty-stat-chip--until"><span class="nationalduty-stat-chip__label">With return date</span><span class="nationalduty-stat-chip__val">${stats.withUntil}</span></span>
    <span class="nationalduty-stat-chip nationalduty-stat-chip--squad"><span class="nationalduty-stat-chip__label">Squad</span><span class="nationalduty-stat-chip__val">${stats.squad}</span></span>
  </div>`;
}

function nationalDutyEmptyListHtml() {
  return `<div class="nationalduty-empty-list">
    <p class="nationalduty-empty-list__text">No players on national duty yet — use <strong>Add player</strong> or <strong>Add by nationality</strong> below.</p>
  </div>`;
}

function nationalDutyWindowFromMeta(meta) {
  if (typeof FCDataStore?.getNationalDutyWindow === "function") {
    const shared = FCDataStore.getNationalDutyWindow();
    if (shared.from || shared.until || !meta) return shared;
  }
  if (typeof NationalDuty !== "undefined") {
    return NationalDuty.normalizeWindow({
      from: meta?.nationalDutyFrom,
      until: meta?.nationalDutyUntil,
    });
  }
  return {
    from: String(meta?.nationalDutyFrom ?? "").trim(),
    until: String(meta?.nationalDutyUntil ?? "").trim(),
  };
}

function nationalDutyWindowStatus(meta) {
  const window = nationalDutyWindowFromMeta(meta);
  if (typeof NationalDuty !== "undefined") return NationalDuty.windowStatus(window);
  if (!window.from && !window.until) {
    return { key: "missing", label: "Missing dates", active: false, window };
  }
  return { key: "inactive", label: "Not active", active: false, window };
}

function fifaWindowPresets(referenceDate = new Date()) {
  const y = referenceDate.getFullYear();
  const templates = [
    { key: "mar", label: "March", fromMd: "03-17", untilMd: "03-25" },
    { key: "jun", label: "June", fromMd: "06-02", untilMd: "06-10" },
    { key: "sep", label: "September", fromMd: "09-01", untilMd: "09-09" },
    { key: "oct", label: "October", fromMd: "10-06", untilMd: "10-14" },
    { key: "nov", label: "November", fromMd: "11-10", untilMd: "11-18" },
  ];
  const out = [];
  for (const year of [y - 1, y, y + 1]) {
    for (const t of templates) {
      out.push({
        id: `${t.key}${year}`,
        label: `${t.label} ${year}`,
        from: `${year}-${t.fromMd}`,
        until: `${year}-${t.untilMd}`,
      });
    }
  }
  const today = referenceDate.toISOString().slice(0, 10);
  return out
    .filter((p) => p.until >= today || p.from >= today.slice(0, 4) + "-01-01")
    .sort((a, b) => a.from.localeCompare(b.from))
    .slice(0, 6);
}

function nationalDutyWindowBarHtml(meta) {
  const status = nationalDutyWindowStatus(meta);
  const { from, until } = status.window;
  const presets = fifaWindowPresets();
  const presetBtns = presets
    .map(
      (p) =>
        `<button type="button" class="mw-btn-ghost nationalduty-preset-btn" data-nd-preset-from="${esc(p.from)}" data-nd-preset-until="${esc(p.until)}" title="${esc(p.from)} → ${esc(p.until)}">${esc(p.label)}</button>`,
    )
    .join("");
  return `<section class="mw-card mw-card--striped nationalduty-window-card">
    <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
    <div class="mw-card-head mw-card-head--icon">
      <div class="mw-card-head__icon mw-card-head__icon--duty" aria-hidden="true"></div>
      <div>
        <h3>Live window</h3>
        <p>Set this once. Every club, in every league, uses the same dates. Live Squads shows national duty only inside this range. Leave both blank to hide duty on the public site.</p>
      </div>
    </div>
    <div class="nationalduty-window-bar">
      <div class="row g-2 g-md-3 align-items-end">
        <div class="col-6 col-md-3 col-lg-2">
          <div class="mw-field mb-0">
            <label for="ndWindowFrom">From</label>
            <input id="ndWindowFrom" class="mw-input" type="date" value="${esc(from)}" />
          </div>
        </div>
        <div class="col-6 col-md-3 col-lg-2">
          <div class="mw-field mb-0">
            <label for="ndWindowUntil">Until</label>
            <input id="ndWindowUntil" class="mw-input" type="date" value="${esc(until)}" />
          </div>
        </div>
        <div class="col-12 col-md-6 col-lg-4">
          <div class="nationalduty-window-status nationalduty-window-status--${esc(status.key)}" id="ndWindowStatus">
            <span class="nationalduty-window-status__label">${esc(status.label)}</span>
          </div>
        </div>
        <div class="col-12 col-lg-auto">
          <button type="button" class="mw-btn-ghost" id="btnNdClearWindow" title="Clear both dates">Clear window</button>
        </div>
      </div>
      <div class="nationalduty-presets" aria-label="FIFA window presets">
        <span class="nationalduty-presets__label admin-muted">FIFA presets</span>
        <div class="nationalduty-presets__btns">${presetBtns}</div>
      </div>
    </div>
  </section>`;
}

function nationalDutyNationalityOptions(roster, selected = []) {
  const counts = new Map();
  for (const p of roster ?? []) {
    const nat = String(p.nationality ?? "").trim();
    if (!nat) continue;
    counts.set(nat, (counts.get(nat) || 0) + 1);
  }
  const selectedSet = new Set(selected);
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([nat, n]) => {
      const sel = selectedSet.has(nat) ? " selected" : "";
      return `<option value="${esc(nat)}"${sel}>${esc(nat)} · ${n}</option>`;
    })
    .join("");
}

function nationalDutyBulkBarHtml(roster) {
  const natOpts = nationalDutyNationalityOptions(roster);
  return `<div class="nationalduty-bulk-bar">
    <div class="nationalduty-bulk-bar__row">
      <div class="mw-field mb-0 nationalduty-bulk-bar__nats">
        <label for="ndBulkNats">Add by nationality</label>
        <div class="mw-select-wrap">
          <select id="ndBulkNats" class="mw-select" multiple size="4" aria-label="Nationalities to add"${
            natOpts ? "" : " disabled"
          }>
            ${natOpts || `<option value="">No nationalities on squad</option>`}
          </select>
        </div>
        <p class="mw-field-note admin-muted">Hold Ctrl/Cmd to pick several. Adds roster players not already on duty.</p>
      </div>
      <div class="nationalduty-bulk-bar__actions">
        <button type="button" class="mw-btn-ghost" id="btnNdAddByNat"${natOpts ? "" : " disabled"}>Add selected</button>
        <button type="button" class="mw-btn-ghost" id="btnNdApplyUntil">Apply window until</button>
        <button type="button" class="mw-btn-danger" id="btnNdClearAll">Clear all</button>
      </div>
    </div>
  </div>`;
}

function matchTmNationalDutyPlayer(tm, roster) {
  if (!tm || !roster?.length) return null;
  const exactKey = typeof TransfermarktSync !== "undefined"
    ? TransfermarktSync.normalizeNameKey(tm.name)
    : String(tm.name ?? "").toLowerCase();
  for (const p of roster) {
    const localKey = typeof TransfermarktSync !== "undefined"
      ? TransfermarktSync.normalizeNameKey(p.name)
      : String(p.name ?? "").toLowerCase();
    if (exactKey && localKey && exactKey === localKey) return p;
  }
  if (typeof TransfermarktSync === "undefined") return null;
  for (const p of roster) {
    if (
      TransfermarktSync.namesLooselyMatch(tm.name, p.name, {
        aNationality: tm.country || tm.nationalTeam,
        bNationality: p.nationality,
        aNumber: p.number,
        bNumber: p.number,
      })
    ) {
      return p;
    }
  }
  return null;
}

function nationalDutyOnDutyIds(teamId) {
  const fromDom = $("#ndList") ? readNationalDutyFromDom().map((e) => e.playerId) : null;
  if (fromDom) return new Set(fromDom);
  const team = state().teams.find((t) => t.id === teamId);
  const entries =
    typeof NationalDuty !== "undefined"
      ? NationalDuty.normalizeNationalDuty(team?.nationalDuty)
      : (team?.nationalDuty ?? []);
  return new Set(entries.map((e) => e.playerId));
}

function nationalDutyTmRowsForTeam(teamId) {
  if (!tmNationalDutyState || tmNationalDutyState.teamId !== teamId) return [];
  const roster = squadDepthRoster(teamId);
  const onDuty = nationalDutyOnDutyIds(teamId);
  const groups = [
    ...(tmNationalDutyState.senior ?? []).map((tm) => ({ ...tm, group: "senior" })),
    ...(tmNationalDutyState.youth ?? []).map((tm) => ({ ...tm, group: "youth" })),
  ];
  return groups.map((tm, index) => {
    const local = matchTmNationalDutyPlayer(tm, roster);
    return {
      key: `${tm.group}-${tm.tmPlayerId || index}-${tm.name}`,
      tm,
      local,
      alreadyOnDuty: local ? onDuty.has(local.id) : false,
    };
  });
}

function nationalDutyTmRowHtml(row) {
  const country = row.tm.country || row.tm.nationalTeam || "—";
  const teamLabel =
    row.tm.nationalTeam && row.tm.nationalTeam !== country
      ? `${country} · ${row.tm.nationalTeam}`
      : country;
  if (row.alreadyOnDuty) {
    return `<div class="nationalduty-tm__row is-added" aria-label="${esc(row.local?.name || row.tm.name)} already on duty">
      <span class="nationalduty-tm__check" aria-hidden="true">✓</span>
      <span class="nationalduty-tm__copy">
        <strong>${esc(row.local?.name || row.tm.name)}</strong>
        <span class="nationalduty-tm__meta">${esc(teamLabel)}</span>
      </span>
      <span class="nationalduty-tm__badge nationalduty-tm__badge--added">Added</span>
    </div>`;
  }
  if (!row.local) {
    return `<div class="nationalduty-tm__row is-missing" aria-label="${esc(row.tm.name)} not on squad">
      <span class="nationalduty-tm__check nationalduty-tm__check--empty" aria-hidden="true"></span>
      <span class="nationalduty-tm__copy">
        <strong>${esc(row.tm.name)}</strong>
        <span class="nationalduty-tm__meta">${esc(teamLabel)}</span>
      </span>
      <span class="nationalduty-tm__badge">Not on squad</span>
    </div>`;
  }
  const checked = row.tm.nominated ? " checked" : "";
  const kind = row.tm.nominated ? "nominated" : row.tm.group === "youth" ? "youth" : "senior";
  return `<label class="nationalduty-tm__row is-pickable${row.tm.nominated ? " is-nominated" : ""}">
    <input type="checkbox" class="nd-tm-pick" value="${esc(row.key)}" data-player-id="${esc(row.local.id)}" data-country="${esc(country)}" data-note="${esc(row.tm.group === "youth" ? row.tm.nationalTeam || "Youth" : "")}"${checked} />
    <span class="nationalduty-tm__copy">
      <strong>${esc(row.local.name)}</strong>
      <span class="nationalduty-tm__meta">${esc(teamLabel)}</span>
    </span>
    <span class="nationalduty-tm__badge nationalduty-tm__badge--${esc(kind)}">${esc(kind)}</span>
  </label>`;
}

function nationalDutyTmSyncHtml(team) {
  const teamId = team?.id ?? "";
  const localReady = tmSyncLocalProxyReady();
  const canFetch = localReady && tmSyncAvailableForTeam(team);
  const rows = teamId ? nationalDutyTmRowsForTeam(teamId) : [];
  const pickable = rows.filter((r) => r.local && !r.alreadyOnDuty);
  const added = rows.filter((r) => r.alreadyOnDuty);
  const missing = rows.filter((r) => !r.local);
  const nominated = pickable.filter((r) => r.tm.nominated);
  const status = !teamId
    ? "Select a club first."
    : !tmSyncAvailableForTeam(team)
      ? "Save a Transfermarkt club link on the Players or Teams tab first."
      : !localReady
        ? "Use serve.bat on this computer for Transfermarkt fetch."
        : rows.length
          ? `${pickable.length} to pick · ${added.length} already added · ${nominated.length} nominated`
          : "Fetch Transfermarkt internationals, then tick who belongs in this window.";

  const listHtml = rows.length
    ? `${
        pickable.length
          ? `<div class="nationalduty-tm__section">
        <h5 class="nationalduty-tm__section-title">Tick to add <span>${pickable.length}</span></h5>
        <div class="nationalduty-tm__list" id="ndTmList">${pickable.map(nationalDutyTmRowHtml).join("")}</div>
      </div>`
          : `<div class="nationalduty-tm__section"><p class="admin-muted nationalduty-tm__empty" id="ndTmList">Everyone matched from Transfermarkt is already on the duty list.</p></div>`
      }
      ${
        added.length
          ? `<div class="nationalduty-tm__section">
        <h5 class="nationalduty-tm__section-title nationalduty-tm__section-title--added">Already on duty <span>${added.length}</span></h5>
        <div class="nationalduty-tm__list nationalduty-tm__list--added">${added.map(nationalDutyTmRowHtml).join("")}</div>
      </div>`
          : ""
      }
      ${
        missing.length
          ? `<details class="nationalduty-tm__details">
        <summary>Not on squad (${missing.length})</summary>
        <div class="nationalduty-tm__list nationalduty-tm__list--missing">${missing.map(nationalDutyTmRowHtml).join("")}</div>
      </details>`
          : ""
      }`
    : `<p class="admin-muted nationalduty-tm__empty" id="ndTmList">No Transfermarkt list yet.</p>`;

  return `<div class="nationalduty-tm" id="nationalDutyTmSync">
    <div class="nationalduty-tm__head">
      <div>
        <h4 class="nationalduty-tm__title">Transfermarkt internationals</h4>
        <p class="mw-field-note admin-muted">Fetch the club page, tick players for this window, then add. Bright green cards are already on the duty list.</p>
      </div>
      <button type="button" class="mw-btn-ghost players-auto-btn" id="btnNdTmRefresh"${canFetch ? "" : " disabled"} title="${canFetch ? "Fetch Transfermarkt internationals" : localReady ? "Save a Transfermarkt club link first" : "Only available via serve.bat on your computer"}">Fetch from Transfermarkt</button>
    </div>
    <p class="nationalduty-tm__status" id="ndTmStatus">${esc(status)}</p>
    <div class="nationalduty-tm__tools${rows.length ? "" : " admin-hidden"}" id="ndTmTools">
      <button type="button" class="mw-btn-ghost" id="btnNdTmSelectNominated">Select nominated</button>
      <button type="button" class="mw-btn-ghost" id="btnNdTmSelectSeniors">Select matched seniors</button>
      <button type="button" class="mw-btn-ghost" id="btnNdTmClear">Clear ticks</button>
      <button type="button" class="mw-btn-primary" id="btnNdTmApply">Add selected to duty list</button>
    </div>
    ${listHtml}
  </div>`;
}

function nationalDutyPlayerFlagHtml(playerId) {
  const player = state().players.find((p) => p.id === playerId);
  const flag =
    player?.flag ||
    (player?.nationality?.trim() && typeof NationalityFlags !== "undefined"
      ? NationalityFlags.getFlag(player.nationality)
      : "") ||
    "";
  if (!flag) {
    return `<span class="nd-card__flag nd-card__flag--empty" aria-hidden="true"></span>`;
  }
  return `<span class="nd-card__flag" aria-hidden="true">${esc(flag)}</span>`;
}

function nationalDutyRowHtml(teamId, entry, rowKey) {
  const roster = squadDepthRoster(teamId);
  const playerOpts = squadDepthPickOptions(roster, entry.playerId);
  const key = rowKey ?? nationalDutyRowKey(entry, 0);
  return `<article class="nd-card nd-row nd-sort-row" draggable="true" data-nd-row-key="${esc(key)}">
    <div class="nd-card__stripe" aria-hidden="true"></div>
    <span class="player-drag-handle nd-card__drag" title="Drag to reorder" tabindex="-1" aria-hidden="true">⋮⋮</span>
    ${nationalDutyPlayerFlagHtml(entry.playerId)}
    <div class="nd-card__grid">
      <div class="nd-field nd-field--player">
        <label class="nd-field-label">Player</label>
        <div class="mw-select-wrap mw-select-wrap--compact nd-player-wrap">
          <select class="nd-player mw-select" aria-label="Player">${playerOpts}</select>
        </div>
      </div>
      <div class="nd-field nd-field--country">
        <label class="nd-field-label">Country</label>
        <input class="nd-country mw-input" value="${esc(entry.country ?? "")}" placeholder="Ecuador" aria-label="Country" autocomplete="off" />
      </div>
      <div class="nd-field nd-field--note">
        <label class="nd-field-label">Note</label>
        <input class="nd-note mw-input" value="${esc(entry.note ?? "")}" placeholder="FIFA window, friendly…" aria-label="Note" autocomplete="off" />
      </div>
      <div class="nd-field nd-field--until">
        <label class="nd-field-label">Until</label>
        <input class="nd-until mw-input" type="date" value="${esc(transferDateToInputValue(entry.until))}" aria-label="Until date" />
      </div>
    </div>
    <button type="button" class="mw-btn-danger nd-del" title="Remove row">×</button>
  </article>`;
}

function readNationalDutyFromDom() {
  const list = $("#ndList");
  if (!list) return [];
  return [...list.querySelectorAll(".nd-row")]
    .map((row) => ({
      playerId: row.querySelector(".nd-player")?.value?.trim() ?? "",
      country: row.querySelector(".nd-country")?.value?.trim() ?? "",
      note: row.querySelector(".nd-note")?.value?.trim() ?? "",
      until:
        transferDateFromInputValue(row.querySelector(".nd-until")?.value?.trim() ?? "") ||
        row.querySelector(".nd-until")?.value?.trim() ||
        "",
    }))
    .filter((e) => e.playerId);
}

const DUTY_REGION_ORDER = [
  "Europe",
  "South America",
  "North & Central America",
  "Africa",
  "Asia",
  "Oceania",
];

const DUTY_REGION_BY_COUNTRY = {
  albania: "Europe",
  armenia: "Europe",
  austria: "Europe",
  belgium: "Europe",
  "bosnia and herzegovina": "Europe",
  bulgaria: "Europe",
  croatia: "Europe",
  cyprus: "Europe",
  "czech republic": "Europe",
  czechia: "Europe",
  denmark: "Europe",
  england: "Europe",
  estonia: "Europe",
  finland: "Europe",
  france: "Europe",
  georgia: "Europe",
  germany: "Europe",
  greece: "Europe",
  hungary: "Europe",
  iceland: "Europe",
  ireland: "Europe",
  israel: "Europe",
  italy: "Europe",
  kazakhstan: "Europe",
  kosovo: "Europe",
  latvia: "Europe",
  lithuania: "Europe",
  luxembourg: "Europe",
  malta: "Europe",
  moldova: "Europe",
  montenegro: "Europe",
  netherlands: "Europe",
  "north macedonia": "Europe",
  "northern ireland": "Europe",
  norway: "Europe",
  poland: "Europe",
  portugal: "Europe",
  romania: "Europe",
  russia: "Europe",
  scotland: "Europe",
  serbia: "Europe",
  slovakia: "Europe",
  slovenia: "Europe",
  spain: "Europe",
  sweden: "Europe",
  switzerland: "Europe",
  turkey: "Europe",
  türkiye: "Europe",
  ukraine: "Europe",
  wales: "Europe",
  argentina: "South America",
  bolivia: "South America",
  brazil: "South America",
  chile: "South America",
  colombia: "South America",
  ecuador: "South America",
  paraguay: "South America",
  peru: "South America",
  uruguay: "South America",
  venezuela: "South America",
  canada: "North & Central America",
  "costa rica": "North & Central America",
  curacao: "North & Central America",
  "curaçao": "North & Central America",
  "dominican republic": "North & Central America",
  haiti: "North & Central America",
  honduras: "North & Central America",
  jamaica: "North & Central America",
  mexico: "North & Central America",
  usa: "North & Central America",
  "united states": "North & Central America",
  algeria: "Africa",
  "burkina faso": "Africa",
  cameroon: "Africa",
  "côte d'ivoire": "Africa",
  "ivory coast": "Africa",
  "democratic republic of the congo": "Africa",
  "dr congo": "Africa",
  egypt: "Africa",
  gabon: "Africa",
  gambia: "Africa",
  ghana: "Africa",
  guinea: "Africa",
  kenya: "Africa",
  mali: "Africa",
  mauritania: "Africa",
  morocco: "Africa",
  mozambique: "Africa",
  nigeria: "Africa",
  senegal: "Africa",
  "south africa": "Africa",
  togo: "Africa",
  tunisia: "Africa",
  uganda: "Africa",
  zambia: "Africa",
  zimbabwe: "Africa",
  afghanistan: "Asia",
  china: "Asia",
  india: "Asia",
  indonesia: "Asia",
  iran: "Asia",
  iraq: "Asia",
  japan: "Asia",
  jordan: "Asia",
  "south korea": "Asia",
  korea: "Asia",
  malaysia: "Asia",
  qatar: "Asia",
  "saudi arabia": "Asia",
  syria: "Asia",
  "united arab emirates": "Asia",
  uzbekistan: "Asia",
  vietnam: "Asia",
  australia: "Oceania",
  "new zealand": "Oceania",
};

const DUTY_POS_GROUPS = [
  { id: "GK", label: "Goalkeepers" },
  { id: "DF", label: "Defence" },
  { id: "MF", label: "Midfield" },
  { id: "FW", label: "Attack" },
];

function dutyRegionForCountry(country) {
  const key = String(country ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!key) return "Other";
  return DUTY_REGION_BY_COUNTRY[key] || "Other";
}

function dutyPosGroupForPlayer(player) {
  const pos = String(player?.pos ?? "").trim().toUpperCase();
  if (pos === "GK" || pos === "DF" || pos === "MF" || pos === "FW") return pos;
  return inferPosFromTag(player?.role || player?.pos || "");
}

function collectNationalDutyBoard(leagueId = "all") {
  const leaguesById = new Map(leagues().map((l) => [l.id, l]));
  const playersById = new Map((state().players ?? []).map((p) => [p.id, p]));
  const rows = [];
  for (const team of state().teams ?? []) {
    if (leagueId && leagueId !== "all" && team.leagueId !== leagueId) continue;
    if (team.leagueId === "worldcup") continue;
    const entries =
      typeof NationalDuty !== "undefined"
        ? NationalDuty.normalizeNationalDuty(team.nationalDuty)
        : Array.isArray(team.nationalDuty)
          ? team.nationalDuty
          : [];
    const league = leaguesById.get(team.leagueId);
    for (const entry of entries) {
      const player = playersById.get(entry.playerId) || null;
      const country = String(entry.country || player?.nationality || "").trim() || "Unknown";
      rows.push({
        playerId: entry.playerId,
        country,
        note: String(entry.note ?? "").trim(),
        until: String(entry.until ?? "").trim(),
        name: player ? stripCaptainSuffix(player.name) : "Unknown player",
        number: player?.number ?? "",
        role: String(player?.role || player?.pos || "—").trim().toUpperCase() || "—",
        pos: dutyPosGroupForPlayer(player),
        flag:
          player?.flag ||
          (typeof NationalityFlags !== "undefined" ? NationalityFlags.getFlag(country) : "") ||
          "",
        club: team.name || "—",
        clubId: team.id,
        leagueId: team.leagueId,
        league: league?.name || team.leagueId || "",
      });
    }
  }

  const byCountry = new Map();
  for (const row of rows) {
    const key = row.country.toLowerCase();
    if (!byCountry.has(key)) {
      byCountry.set(key, {
        country: row.country,
        flag: row.flag,
        region: dutyRegionForCountry(row.country),
        players: [],
      });
    }
    const bucket = byCountry.get(key);
    if (!bucket.flag && row.flag) bucket.flag = row.flag;
    bucket.players.push(row);
  }

  const countries = [...byCountry.values()].map((c) => {
    const groups = DUTY_POS_GROUPS.map((g) => ({
      ...g,
      players: c.players
        .filter((p) => p.pos === g.id)
        .sort((a, b) => {
          const ra = PLAYER_ROLE_ORDER.indexOf(a.role);
          const rb = PLAYER_ROLE_ORDER.indexOf(b.role);
          const ar = ra === -1 ? 99 : ra;
          const br = rb === -1 ? 99 : rb;
          if (ar !== br) return ar - br;
          return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
        }),
    })).filter((g) => g.players.length);
    const leftover = c.players.filter((p) => !DUTY_POS_GROUPS.some((g) => g.id === p.pos));
    if (leftover.length) {
      groups.push({ id: "OTHER", label: "Other", players: leftover });
    }
    return { ...c, groups, count: c.players.length };
  });

  const regions = [];
  const known = new Set(DUTY_REGION_ORDER);
  for (const name of [...DUTY_REGION_ORDER, "Other"]) {
    const list = countries
      .filter((c) => (known.has(c.region) ? c.region === name : name === "Other"))
      .sort((a, b) => a.country.localeCompare(b.country, undefined, { sensitivity: "base" }));
    if (!list.length) continue;
    regions.push({
      name,
      countries: list,
      players: list.reduce((n, c) => n + c.count, 0),
    });
  }
  return {
    regions,
    playerCount: rows.length,
    countryCount: countries.length,
  };
}

function nationalDutyViewSwitchHtml() {
  return `<div class="nd-view-switch" role="tablist" aria-label="National duty view">
    <button type="button" class="nd-view-switch__btn${nationalDutyView === "club" ? " is-active" : ""}" data-nd-view="club" role="tab" aria-selected="${nationalDutyView === "club" ? "true" : "false"}">By club</button>
    <button type="button" class="nd-view-switch__btn${nationalDutyView === "country" ? " is-active" : ""}" data-nd-view="country" role="tab" aria-selected="${nationalDutyView === "country" ? "true" : "false"}">By country</button>
  </div>`;
}

function nationalDutyCountryPlayerHtml(player) {
  const meta = [player.club, player.league].filter(Boolean).join(" · ");
  const extra = [player.note, player.until ? `until ${player.until}` : ""].filter(Boolean).join(" · ");
  return `<article class="ndc-player">
    <span class="ndc-player__role">${esc(player.role)}</span>
    <span class="ndc-player__num">${player.number !== "" && player.number != null ? esc(player.number) : "—"}</span>
    <div class="ndc-player__copy">
      <strong class="ndc-player__name">${esc(player.name)}</strong>
      <span class="ndc-player__club">${esc(meta)}</span>
      ${extra ? `<span class="ndc-player__note">${esc(extra)}</span>` : ""}
    </div>
  </article>`;
}

function panelNationalDutyCountry() {
  const board = collectNationalDutyBoard(nationalDutyBoardLeague);
  const leagueOpts = [
    `<option value="all"${nationalDutyBoardLeague === "all" ? " selected" : ""}>All leagues</option>`,
    ...leagues()
      .filter((l) => l.id !== "worldcup")
      .map(
        (l) =>
          `<option value="${esc(l.id)}"${l.id === nationalDutyBoardLeague ? " selected" : ""}>${esc(l.name)}</option>`,
      ),
  ].join("");
  const body = board.regions.length
    ? board.regions
        .map((region) => {
          const cards = region.countries
            .map((country) => {
              const groups = country.groups
                .map(
                  (g) => `<div class="ndc-pos">
                    <h4 class="ndc-pos__title">${esc(g.label)} <span>${g.players.length}</span></h4>
                    <div class="ndc-pos__list">${g.players.map(nationalDutyCountryPlayerHtml).join("")}</div>
                  </div>`,
                )
                .join("");
              return `<article class="ndc-country" data-ndc-search="${esc(`${country.country} ${country.region}`.toLowerCase())}">
                <header class="ndc-country__head">
                  <span class="ndc-country__flag" aria-hidden="true">${country.flag ? esc(country.flag) : ""}</span>
                  <div>
                    <h3 class="ndc-country__name">${esc(country.country)}</h3>
                    <p class="ndc-country__count">${country.count} player${country.count === 1 ? "" : "s"}</p>
                  </div>
                </header>
                ${groups}
              </article>`;
            })
            .join("");
          return `<section class="ndc-region">
            <header class="ndc-region__head">
              <h3>${esc(region.name)}</h3>
              <p>${region.countries.length} countr${region.countries.length === 1 ? "y" : "ies"} · ${region.players} player${region.players === 1 ? "" : "s"}</p>
            </header>
            <div class="ndc-country-grid">${cards}</div>
          </section>`;
        })
        .join("")
    : `<div class="nationalduty-empty">
        <div class="nationalduty-empty__icon" aria-hidden="true"></div>
        <p class="nationalduty-empty__title">No national duty saved yet</p>
        <p class="nationalduty-empty__text">Fill players on <strong>By club</strong> and save. They show up here, grouped by country and position.</p>
      </div>`;

  return `
    <div class="mw-page nationalduty-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">International windows</p>
            <h2 class="mw-heading">National duty</h2>
            <p class="mw-lead">Everyone you already saved on each club, grouped by region and country, then by position. Club and league stay on each row.</p>
            ${nationalDutyViewSwitchHtml()}
          </div>
          <aside class="mw-hero__aside">
            <div class="mw-hero-preview nationalduty-hero-preview__box">
              <span class="mw-hero-preview-label">${board.countryCount} countr${board.countryCount === 1 ? "y" : "ies"}</span>
              <strong class="mw-hero-preview-title">${board.playerCount} on duty</strong>
              <span class="mw-hero-preview-range">${nationalDutyBoardLeague === "all" ? "All leagues" : esc(leagues().find((l) => l.id === nationalDutyBoardLeague)?.name || "")}</span>
            </div>
          </aside>
        </div>
      </header>
      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--duty" aria-hidden="true"></div>
          <div>
            <h3>By country</h3>
            <p>GK, defence, midfield, then attack. Search narrows the country cards.</p>
          </div>
        </div>
        <div class="nationalduty-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="ndBoardLeague">Leagues</label>
                <div class="mw-select-wrap">
                  <select id="ndBoardLeague" class="mw-select">${leagueOpts}</select>
                </div>
              </div>
            </div>
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="ndCountrySearch">Search country</label>
                <input id="ndCountrySearch" class="mw-input" type="search" placeholder="France" autocomplete="off" />
              </div>
            </div>
          </div>
        </div>
        <div id="ndCountryBoard">${body}</div>
      </section>
    </div>`;
}

function panelNationalDuty() {
  if (nationalDutyView === "country") return panelNationalDutyCountry();
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const isWorldCup = leagueFilter === "worldcup";
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const teams = teamsForLeague(leagueFilter);
  if (!teams.length) nationalDutyTeamFilter = "";
  else if (!teams.some((t) => t.id === nationalDutyTeamFilter)) nationalDutyTeamFilter = teams[0].id;

  const teamId = nationalDutyTeamFilter;
  const team = teams.find((t) => t.id === teamId);
  const teamOpts = teamOptionTags(teams, teamId);
  const roster = team ? squadDepthRoster(team.id) : [];
  const entriesRaw =
    typeof NationalDuty !== "undefined"
      ? NationalDuty.normalizeNationalDuty(team?.nationalDuty)
      : (team?.nationalDuty ?? []);
  const entries =
    typeof NationalDuty !== "undefined"
      ? NationalDuty.sortEntriesByCountry(entriesRaw, (entry) => {
          const player = roster.find((p) => p.id === entry.playerId);
          return player?.name ?? "";
        })
      : entriesRaw;
  const count = entries.length;
  const stats = nationalDutyStats(entries, roster);
  const windowStatus = nationalDutyWindowStatus(meta);

  if (isWorldCup) {
    return `
      <div class="mw-page nationalduty-page">
        <header class="mw-hero mw-hero--stadium">
          <div class="mw-hero__atmosphere" aria-hidden="true">
            <div class="mw-hero__glow"></div>
            <div class="mw-hero__pitch"></div>
            <div class="mw-hero__markings"></div>
          </div>
          <div class="mw-hero__grid">
            <div class="mw-hero__copy">
              <p class="mw-eyebrow mw-eyebrow--live">International windows</p>
              <h2 class="mw-heading">National duty</h2>
              <p class="mw-lead">Track club players away on international duty. This applies to <strong>club leagues</strong> only — not the World Cup tournament squads.</p>
              ${nationalDutyViewSwitchHtml()}
            </div>
            <aside class="mw-hero__aside">
              <div class="mw-hero-preview nationalduty-hero-preview__box nationalduty-hero-preview--empty">
                <span class="mw-hero-preview-label">World Cup</span>
                <strong class="mw-hero-preview-title">Not available</strong>
                <span class="mw-hero-preview-range">Club leagues only</span>
              </div>
            </aside>
          </div>
        </header>
        <section class="mw-card mw-card--striped">
          <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
          <div class="mw-card-head mw-card-head--icon">
            <div class="mw-card-head__icon mw-card-head__icon--duty" aria-hidden="true"></div>
            <div>
              <h3>Switch league</h3>
              <p>Choose a domestic league below to manage national duty lists.</p>
            </div>
          </div>
          <div class="nationalduty-filter-bar">
            <div class="row g-2 g-md-3">
              <div class="col-12 col-md-6 col-lg-4">
                ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
              </div>
            </div>
          </div>
        </section>
      </div>`;
  }

  const emptyTeam = !team
    ? `<div class="nationalduty-empty">
        <div class="nationalduty-empty__icon" aria-hidden="true"></div>
        <p class="nationalduty-empty__title">No teams yet</p>
        <p class="nationalduty-empty__text">Add teams in the <strong>Teams</strong> tab first, then return here to track international duty.</p>
      </div>`
    : !roster.length
      ? `<div class="nationalduty-empty">
          <div class="nationalduty-empty__icon" aria-hidden="true"></div>
          <p class="nationalduty-empty__title">No squad yet</p>
          <p class="nationalduty-empty__text">Add players for <strong>${esc(team.name)}</strong> in the <strong>Players</strong> tab first.</p>
        </div>`
      : "";

  const listBody = entries.length
    ? entries.map((e, i) => nationalDutyRowHtml(teamId, e, nationalDutyRowKey(e, i))).join("")
    : nationalDutyEmptyListHtml();

  return `
    <div class="mw-page nationalduty-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">International windows</p>
            <h2 class="mw-heading">National duty</h2>
            <p class="mw-lead">List squad players away with their national team. The live window is shared by every club. Duty shows on Live Squads only while that window is <strong>Active now</strong>${
              windowStatus.key === "active" ? "" : ` (currently <strong>${esc(windowStatus.label)}</strong>)`
            }.</p>
            ${nationalDutyViewSwitchHtml()}
            ${team && roster.length ? nationalDutyStatChipsHtml(stats) : ""}
          </div>
          <aside class="mw-hero__aside">
            <div class="nationalduty-hero-preview">
              ${adminTeamCrestHtml(team)}
              <div class="mw-hero-preview nationalduty-hero-preview__box">
                <span class="mw-hero-preview-label">${esc(team?.name ?? "Club")}</span>
                <strong class="mw-hero-preview-title">${count} on duty</strong>
                <span class="mw-hero-preview-range">${esc(leagueName)} · ${esc(windowStatus.label)}</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      ${nationalDutyWindowBarHtml(meta)}

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--duty" aria-hidden="true"></div>
          <div>
            <h3>Duty list${team ? ` · ${esc(team.name)}` : ""}</h3>
            <p>Pick players from the club squad or bulk-add by nationality. Players are listed by country, A to Z. Country defaults from the player profile when you select them.</p>
          </div>
        </div>
        <div class="nationalduty-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="ndTeam">Club</label>
                <div class="mw-select-wrap">
                  <select id="ndTeam" class="mw-select"${teams.length ? "" : " disabled"}>${teamOpts}</select>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${
          emptyTeam
            ? emptyTeam
            : `${nationalDutyTmSyncHtml(team)}
        ${nationalDutyBulkBarHtml(roster)}
        <div class="nd-list-wrap admin-table-wrap admin-table-wrap--sort">
          <div class="nd-list" id="ndList">${listBody}</div>
        </div>
        <div class="nationalduty-form-footer">
          <button type="button" class="mw-btn-ghost nationalduty-add-btn" id="btnNdAdd">Add player</button>
          <button type="button" class="mw-btn-primary nationalduty-save-btn" id="btnSaveNationalDuty">Save for ${esc(team.name)}</button>
        </div>`
        }
      </section>
    </div>
  `;
}

function teamOptionTags(teams, selectedId, { igGaps = false } = {}) {
  return teams
    .map((t) => {
      const gap = igGaps ? teamMissingInstagramCount(t.id) : 0;
      const suffix = igGaps && gap > 0 ? ` · ${gap} no IG` : "";
      return `<option value="${esc(t.id)}"${t.id === selectedId ? " selected" : ""}>${esc(t.name)}${esc(suffix)}</option>`;
    })
    .join("");
}

function teamMissingInstagramCount(teamId) {
  if (!teamId) return 0;
  return playersForTeam(teamId).filter((p) => !playerHasInstagramLink(p) && !p.instagramNone).length;
}

function playerHasInstagramLink(p) {
  if (typeof playerInstagramUrl === "function") return Boolean(playerInstagramUrl(p));
  return Boolean(String(p?.instagram ?? "").trim());
}

/** Pending Transfermarkt Instagram reads. Nothing here is saved until you add it. */
const igTmSuggestionsByTeam = new Map();
const igGapInputDrafts = new Map();

function igTmSuggestionMap(teamId) {
  if (!igTmSuggestionsByTeam.has(teamId)) igTmSuggestionsByTeam.set(teamId, new Map());
  return igTmSuggestionsByTeam.get(teamId);
}

function igHandleLabel(url) {
  const ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(url) : String(url || "");
  const handle = ig.replace(/^https:\/\/www\.instagram\.com\/|\/$/g, "");
  return handle ? `@${handle}` : ig;
}

function playerIgGapRowHtml(player, { checked = false, suggestion = null } = {}) {
  const role = String(player.role || player.pos || "—").trim();
  if (checked) {
    return `<article class="ig-gap-row ig-gap-row--checked" data-ig-player="${esc(player.id)}">
      <span class="ig-gap-row__num">${player.number != null && player.number !== "" ? esc(player.number) : "—"}</span>
      <div class="ig-gap-row__copy">
        <strong>${esc(stripCaptainSuffix(player.name))}</strong>
        <span class="ig-gap-row__meta">${esc(role)} · Checked — no Instagram</span>
      </div>
      <button type="button" class="mw-btn-ghost ig-gap-row__undo" data-ig-undo="${esc(player.id)}">Undo</button>
    </article>`;
  }
  if (suggestion?.status === "found" && suggestion.instagram) {
    const handle = igHandleLabel(suggestion.instagram);
    return `<article class="ig-gap-row ig-gap-row--fetched" data-ig-player="${esc(player.id)}">
      <label class="ig-gap-row__pick">
        <input type="checkbox" data-ig-tm-pick="${esc(player.id)}" aria-label="Select ${esc(stripCaptainSuffix(player.name))}" />
      </label>
      <div class="ig-gap-row__copy">
        <strong>${esc(stripCaptainSuffix(player.name))}</strong>
        <a class="ig-gap-row__handle" href="${esc(suggestion.instagram)}" target="_blank" rel="noopener noreferrer">${esc(handle)}</a>
      </div>
      <div class="ig-gap-row__actions">
        <button type="button" class="mw-btn-primary ig-gap-row__save" data-ig-tm-add="${esc(player.id)}">Add</button>
        <button type="button" class="mw-btn-ghost ig-gap-row__none" data-ig-tm-dismiss="${esc(player.id)}">Skip</button>
      </div>
    </article>`;
  }
  const fetchNote =
    suggestion?.status === "none"
      ? " · No Instagram on Transfermarkt"
      : suggestion?.status === "unmatched"
        ? " · No matching Transfermarkt profile"
        : suggestion?.status === "failed"
          ? " · Could not read the profile"
          : "";
  return `<article class="ig-gap-row" data-ig-player="${esc(player.id)}">
    <span class="ig-gap-row__num">${player.number != null && player.number !== "" ? esc(player.number) : "—"}</span>
    <div class="ig-gap-row__copy">
      <strong>${esc(stripCaptainSuffix(player.name))}</strong>
      <span class="ig-gap-row__meta">${esc(role)}${esc(fetchNote)}</span>
    </div>
    <label class="ig-gap-row__field">
      <span class="visually-hidden">Instagram for ${esc(stripCaptainSuffix(player.name))}</span>
      <input class="mw-input ig-gap-row__input" data-ig-input="${esc(player.id)}" type="text" inputmode="url" placeholder="@username or Transfermarkt player link" autocomplete="off" spellcheck="false" />
    </label>
    <div class="ig-gap-row__actions">
      <button type="button" class="mw-btn-ghost ig-gap-row__fetch" data-ig-tm-fetch="${esc(player.id)}" title="Paste a Transfermarkt player page link, or match this player from the club squad">Fetch</button>
      <button type="button" class="mw-btn-primary ig-gap-row__save" data-ig-save="${esc(player.id)}">Save</button>
      <button type="button" class="mw-btn-ghost ig-gap-row__none" data-ig-none="${esc(player.id)}" title="Checked — this player has no Instagram">No IG</button>
    </div>
  </article>`;
}

function compareIgGapPlayers(a, b) {
  const na = Number(a?.number);
  const nb = Number(b?.number);
  const aOk = Number.isFinite(na) && na > 0;
  const bOk = Number.isFinite(nb) && nb > 0;
  if (aOk && bOk && na !== nb) return na - nb;
  if (aOk !== bOk) return aOk ? -1 : 1;
  return String(a?.name || "").localeCompare(String(b?.name || ""), undefined, { sensitivity: "base" });
}

function playerIgGapSectionHtml(teamId) {
  if (!teamId) return "";
  const roster = playersForTeam(teamId);
  const open = roster.filter((p) => !playerHasInstagramLink(p) && !p.instagramNone).sort(compareIgGapPlayers);
  const checked = roster.filter((p) => !playerHasInstagramLink(p) && p.instagramNone).sort(compareIgGapPlayers);
  const suggestions = igTmSuggestionMap(teamId);
  const fetched = open.filter((p) => {
    const suggestion = suggestions.get(p.id);
    return suggestion?.status === "found" && suggestion.instagram;
  });
  const stillOpen = open.filter((p) => !fetched.some((row) => row.id === p.id));
  const fetchedBody = fetched.length
    ? `<div class="ig-gap-fetched">
        <div class="ig-gap-fetched__head">
          <h4 class="ig-gap-checked__title">Fetched — not saved yet <span>${fetched.length}</span></h4>
          <button type="button" class="mw-btn-primary" id="btnIgTmAddSelected">Add selected</button>
        </div>
        <p class="ig-gap-fetch__note admin-muted">Tick the handles you want, then add them. Skip leaves the player on the open list.</p>
        <div class="ig-gap-list">${fetched.map((p) => playerIgGapRowHtml(p, { suggestion: suggestions.get(p.id) })).join("")}</div>
      </div>`
    : "";
  const openBody = stillOpen.length
    ? stillOpen.map((p) => playerIgGapRowHtml(p, { suggestion: suggestions.get(p.id) })).join("")
    : fetched.length
      ? ""
      : `<p class="ig-gap-empty">Every remaining player has an Instagram link, or is marked as checked with no account.</p>`;
  const checkedBody = checked.length
    ? `<div class="ig-gap-checked">
        <h4 class="ig-gap-checked__title">Checked — no Instagram <span>${checked.length}</span></h4>
        <div class="ig-gap-list">${checked.map((p) => playerIgGapRowHtml(p, { checked: true })).join("")}</div>
      </div>`
    : "";
  return `<section class="mw-card mw-card--striped" id="playerIgGaps">
    <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
    <div class="mw-card-head mw-card-head--icon">
      <div class="mw-card-head__icon mw-card-head__icon--player" aria-hidden="true"></div>
      <div>
        <h3>Instagram still open</h3>
        <p>${open.length === 1 ? "1 player on this squad still needs a link." : `${open.length} players on this squad still need a link.`} Paste <strong>@username</strong> and save, or paste a <strong>Transfermarkt player page</strong> then Fetch. If you already looked and they have no account, mark <strong>No IG</strong>.</p>
      </div>
    </div>
    <div class="ig-gap-summary">
      <span class="ig-gap-chip ig-gap-chip--open"><strong>${open.length}</strong> still open</span>
      <span class="ig-gap-chip ig-gap-chip--checked"><strong>${checked.length}</strong> checked, no account</span>
    </div>
    ${igGapTmFillHtml(teamId, open.length)}
    ${fetchedBody}
    ${stillOpen.length > 6 ? `<label class="ig-gap-filter"><span class="visually-hidden">Filter players still missing Instagram</span><input class="mw-input" id="playerIgGapFilter" type="search" placeholder="Filter by name, number, or position" autocomplete="off" /></label>` : ""}
    <div class="ig-gap-list" id="playerIgGapList">${openBody}</div>
    ${checkedBody}
  </section>`;
}

function igGapTmFillHtml(teamId, openCount) {
  const team = state().teams.find((t) => t.id === teamId);
  const localReady = tmSyncLocalProxyReady();
  const linked = tmSyncAvailableForTeam(team);
  const canFill = localReady && linked && openCount > 0;
  const title = !localReady
    ? "Only available via serve.bat on your computer"
    : !linked
      ? "Save this club’s Transfermarkt link on the Players squad panel first"
      : openCount
        ? "Read Instagram from each open player’s Transfermarkt profile"
        : "No open players to fetch";
  return `<div class="ig-gap-fetch">
    <button type="button" class="mw-btn-ghost" id="btnIgFromTm"${canFill ? "" : " disabled"} title="${esc(title)}">Fetch from Transfermarkt</button>
    <p class="ig-gap-fetch__note admin-muted" id="igTmFillStatus">Paste a player Transfermarkt link in a row, then Fetch. Or Fetch all by club. Handles stay here until you add them.</p>
  </div>`;
}

let igTmFetchBusy = false;
let igTmSquadCache = null;

function igNameTokens(name) {
  if (typeof TransfermarktSync === "undefined") return [];
  return TransfermarktSync.normalizeNameKey(name).split(/\s+/).filter(Boolean);
}

function igClubNamesClose(a, b) {
  if (typeof TransfermarktSync === "undefined") return false;
  const ak = TransfermarktSync.normalizeNameKey(a);
  const bk = TransfermarktSync.normalizeNameKey(b);
  if (!ak || !bk) return false;
  return ak === bk || ak.includes(bk) || bk.includes(ak);
}

function matchOpenPlayerToTmSquad(player, tmPlayers) {
  if (typeof TransfermarktSync === "undefined") return null;
  const name = stripCaptainSuffix(player?.name || "");
  if (!name) return null;
  const rows = (tmPlayers || []).filter((row) => row?.tmPlayerId && row.name);
  const localKey = TransfermarktSync.normalizeNameKey(name);
  const exact = rows.filter((row) => TransfermarktSync.normalizeNameKey(row.name) === localKey);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) {
    return (
      exact.find((row) => Number(row.number) > 0 && Number(row.number) === Number(player.number)) ||
      exact[0]
    );
  }
  const looseOpts = (row) => ({
    aNumber: player.number,
    bNumber: row.number,
    aNationality: player.nationality,
    bNationality: row.nationality,
  });
  const loose = rows.filter((row) => TransfermarktSync.namesLooselyMatch?.(name, row.name, looseOpts(row)));
  if (loose.length === 1) return loose[0];
  const sameShirt = loose.filter((row) => Number(row.number) > 0 && Number(row.number) === Number(player.number));
  if (sameShirt.length === 1) return sameShirt[0];
  const last = igNameTokens(name).at(-1);
  if (last && Number(player.number) > 0) {
    const byLast = rows.filter((row) => {
      const tokens = igNameTokens(row.name);
      return tokens.includes(last) && Number(row.number) === Number(player.number);
    });
    if (byLast.length === 1) return byLast[0];
  }
  return null;
}

function pickTmSearchRow(rows, player, team, clubId) {
  const name = stripCaptainSuffix(player?.name || "");
  const localTokens = igNameTokens(name);
  if (!localTokens.length) return null;
  const fitted = (rows || [])
    .filter((row) => row?.tmPlayerId && row.name)
    .map((row) => {
      const rowTokens = igNameTokens(row.name);
      const subset =
        rowTokens.length > 0 &&
        (rowTokens.every((token) => localTokens.includes(token)) ||
          localTokens.every((token) => rowTokens.includes(token)));
      const sameClub =
        (clubId && String(row.clubId) === String(clubId)) || igClubNamesClose(team?.name, row.club);
      const exact = TransfermarktSync.normalizeNameKey(row.name) === TransfermarktSync.normalizeNameKey(name);
      return { row, subset, sameClub, exact };
    })
    .filter((item) => item.subset || item.exact);
  const sameClub = fitted.filter((item) => item.sameClub);
  if (sameClub.length === 1) return sameClub[0].row;
  const exact = fitted.filter((item) => item.exact);
  if (exact.length === 1) return exact[0].row;
  if (fitted.length === 1) return fitted[0].row;
  return null;
}

async function tmSquadPlayersForTeam(team) {
  const clubId = TransfermarktTeams.clubIdForTeam(team);
  if (
    igTmSquadCache &&
    igTmSquadCache.teamId === team.id &&
    String(igTmSquadCache.clubId) === String(clubId)
  ) {
    return igTmSquadCache.players;
  }
  const squadHtml = await TransfermarktSync.fetchSquadHtml(clubId);
  const players = TransfermarktSync.parseSquadHtml(squadHtml);
  igTmSquadCache = { teamId: team.id, clubId, players };
  return players;
}

function captureIgGapInputDrafts() {
  document.querySelectorAll("#playerIgGaps [data-ig-input]").forEach((input) => {
    const id = input.getAttribute("data-ig-input");
    const val = String(input.value || "").trim();
    if (!id) return;
    if (val) igGapInputDrafts.set(id, val);
    else igGapInputDrafts.delete(id);
  });
}

function restoreIgGapInputDrafts() {
  document.querySelectorAll("#playerIgGaps [data-ig-input]").forEach((input) => {
    const id = input.getAttribute("data-ig-input");
    const val = id ? igGapInputDrafts.get(id) : "";
    if (val) input.value = val;
  });
}

function pastedTmPlayerId(playerId) {
  if (!playerId || typeof TransfermarktSync === "undefined") return "";
  const live = document.querySelector(`[data-ig-input="${CSS.escape(playerId)}"]`)?.value;
  const raw = String(live ?? igGapInputDrafts.get(playerId) ?? "").trim();
  return TransfermarktSync.parsePlayerIdFromUrl(raw);
}

async function resolveTmPlayerId(player, tmPlayers, team) {
  const pasted = pastedTmPlayerId(player?.id);
  if (pasted) return pasted;
  const fromSquad = matchOpenPlayerToTmSquad(player, tmPlayers);
  if (fromSquad?.tmPlayerId) return fromSquad.tmPlayerId;
  const html = await TransfermarktSync.fetchPlayerSearchHtml(stripCaptainSuffix(player.name || ""));
  const rows = TransfermarktSync.parsePlayerSearchHtml(html);
  const picked = pickTmSearchRow(rows, player, team, TransfermarktTeams.clubIdForTeam(team));
  return picked?.tmPlayerId || "";
}

async function rememberInstagramSuggestion(teamId, player, tmPlayerId) {
  const html = await TransfermarktSync.fetchPlayerHtml(tmPlayerId);
  const ig = TransfermarktSync.parsePlayerInstagram(html);
  const latest = state().players.find((p) => p.id === player.id) || player;
  if (playerHasInstagramLink(latest) || latest.instagramNone) return "skipped";
  if (ig) {
    igTmSuggestionMap(teamId).set(player.id, { status: "found", instagram: ig });
    return "found";
  }
  igTmSuggestionMap(teamId).set(player.id, { status: "none", instagram: "" });
  return "none";
}

function igTmFetchReady(team, { pastedPlayerId = "" } = {}) {
  if (!team) return "Choose a club first";
  if (typeof TransfermarktSync === "undefined") return "Transfermarkt sync module failed to load";
  if (!tmSyncLocalProxyReady()) return "Run serve.bat locally — Instagram fill needs the local server proxy";
  if (igTmFetchBusy) return "A Transfermarkt fetch is already running";
  if (pastedPlayerId) return "";
  if (typeof TransfermarktTeams === "undefined" || !TransfermarktTeams.clubIdForTeam(team)) {
    return "Save this club’s Transfermarkt link, or paste a player profile link in the row";
  }
  return "";
}

async function fillInstagramFromTransfermarkt() {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  const team = state().teams.find((t) => t.id === teamId);
  const blocked = igTmFetchReady(team);
  if (blocked) return toast(blocked);
  const targets = playersForTeam(teamId)
    .filter((p) => !playerHasInstagramLink(p) && !p.instagramNone)
    .sort(compareIgGapPlayers);
  if (!targets.length) return toast("No open players on this squad");

  const btn = $("#btnIgFromTm");
  const status = $("#igTmFillStatus");
  igTmFetchBusy = true;
  if (btn) btn.disabled = true;
  const setStatus = (text) => {
    if (status) status.textContent = text;
  };
  captureIgGapInputDrafts();
  const pending = new Map();
  let found = 0;
  let noAccount = 0;
  let unmatched = 0;
  let failed = 0;
  try {
    const needsSquad = targets.some((player) => !pastedTmPlayerId(player.id));
    setStatus(needsSquad ? "Loading the club squad…" : "Checking pasted Transfermarkt links…");
    const tmPlayers = needsSquad ? await tmSquadPlayersForTeam(team) : [];
    for (let i = 0; i < targets.length; i += 1) {
      const player = targets[i];
      setStatus(`Checking ${i + 1} of ${targets.length} · ${stripCaptainSuffix(player.name)}`);
      try {
        const tmPlayerId = pastedTmPlayerId(player.id) || (await resolveTmPlayerId(player, tmPlayers, team));
        const latest = state().players.find((p) => p.id === player.id) || player;
        if (playerHasInstagramLink(latest) || latest.instagramNone) continue;
        if (!tmPlayerId) {
          unmatched += 1;
          pending.set(player.id, { status: "unmatched", instagram: "" });
        } else {
          const outcome = await rememberInstagramSuggestion(teamId, player, tmPlayerId);
          if (outcome === "found") found += 1;
          else if (outcome === "none") noAccount += 1;
          const saved = igTmSuggestionMap(teamId).get(player.id);
          if (saved) pending.set(player.id, saved);
        }
      } catch (err) {
        console.error(err);
        pending.set(player.id, { status: "failed", instagram: "" });
        failed += 1;
      }
      if (i < targets.length - 1) await new Promise((resolve) => setTimeout(resolve, 280));
    }
    igTmSuggestionsByTeam.set(teamId, pending);
    const parts = [`${found} ready to review`];
    if (noAccount) parts.push(`${noAccount} had no Instagram on Transfermarkt`);
    if (unmatched) parts.push(`${unmatched} had no matching profile`);
    if (failed) parts.push(`${failed} could not be read`);
    toast(parts.join(" · "));
    refreshPlayerIgGapSection();
  } catch (err) {
    console.error(err);
    toast(String(err?.message ?? err).slice(0, 180));
    if (btn) btn.disabled = false;
  } finally {
    igTmFetchBusy = false;
  }
}

async function fetchInstagramForPlayer(playerId) {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  const team = state().teams.find((t) => t.id === teamId);
  captureIgGapInputDrafts();
  const pastedId = pastedTmPlayerId(playerId);
  const blocked = igTmFetchReady(team, { pastedPlayerId: pastedId });
  if (blocked) return toast(blocked);
  const player = state().players.find((p) => p.id === playerId && p.teamId === teamId);
  if (!player || playerHasInstagramLink(player) || player.instagramNone) {
    return toast("That player is no longer on the open list");
  }
  const btn = document.querySelector(`[data-ig-tm-fetch="${CSS.escape(playerId)}"]`);
  const status = $("#igTmFillStatus");
  igTmFetchBusy = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  if (status) status.textContent = `Checking ${stripCaptainSuffix(player.name)}…`;
  try {
    let tmPlayerId = pastedId;
    if (!tmPlayerId) {
      const tmPlayers = await tmSquadPlayersForTeam(team);
      tmPlayerId = await resolveTmPlayerId(player, tmPlayers, team);
    }
    if (!tmPlayerId) {
      igTmSuggestionMap(teamId).set(player.id, { status: "unmatched", instagram: "" });
      toast(`Paste a Transfermarkt player page, or no matching profile · ${stripCaptainSuffix(player.name)}`);
    } else {
      const outcome = await rememberInstagramSuggestion(teamId, player, tmPlayerId);
      if (outcome === "found") toast(`Ready to review · ${stripCaptainSuffix(player.name)}`);
      else if (outcome === "none") toast(`No Instagram on Transfermarkt · ${stripCaptainSuffix(player.name)}`);
    }
    refreshPlayerIgGapSection();
  } catch (err) {
    console.error(err);
    igTmSuggestionMap(teamId).set(player.id, { status: "failed", instagram: "" });
    toast(String(err?.message ?? err).slice(0, 180));
    refreshPlayerIgGapSection();
  } finally {
    igTmFetchBusy = false;
  }
}

function bindPlayerIgGaps() {
  const root = $("#playerIgGaps");
  if (!root || root.dataset.igBound === "1") return;
  root.dataset.igBound = "1";
  root.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest("#btnIgFromTm")) {
      fillInstagramFromTransfermarkt();
      return;
    }
    const fetchId = t.closest("[data-ig-tm-fetch]")?.getAttribute("data-ig-tm-fetch");
    if (fetchId) {
      fetchInstagramForPlayer(fetchId);
      return;
    }
    if (t.closest("#btnIgTmAddSelected")) {
      applySelectedIgTmSuggestions();
      return;
    }
    const addId = t.closest("[data-ig-tm-add]")?.getAttribute("data-ig-tm-add");
    if (addId) {
      applyIgTmSuggestion(addId);
      return;
    }
    const dismissId = t.closest("[data-ig-tm-dismiss]")?.getAttribute("data-ig-tm-dismiss");
    if (dismissId) {
      dismissIgTmSuggestion(dismissId);
      return;
    }
    const saveId = t.closest("[data-ig-save]")?.getAttribute("data-ig-save");
    const noneId = t.closest("[data-ig-none]")?.getAttribute("data-ig-none");
    const undoId = t.closest("[data-ig-undo]")?.getAttribute("data-ig-undo");
    const playerId = saveId || noneId || undoId;
    if (!playerId) return;
    if (saveId && pastedTmPlayerId(playerId)) fetchInstagramForPlayer(playerId);
    else if (saveId) savePlayerInstagramFromGap(playerId);
    else if (noneId) markPlayerInstagramNone(playerId);
    else if (undoId) markPlayerInstagramNone(playerId, false);
  });
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const input = e.target instanceof Element ? e.target.closest("[data-ig-input]") : null;
    if (!input) return;
    e.preventDefault();
    const playerId = input.getAttribute("data-ig-input");
    if (!playerId) return;
    if (pastedTmPlayerId(playerId)) fetchInstagramForPlayer(playerId);
    else savePlayerInstagramFromGap(playerId);
  });
  root.querySelector("#playerIgGapFilter")?.addEventListener("input", (e) => {
    const q = String(e.target?.value || "").trim().toLowerCase();
    root.querySelectorAll("#playerIgGapList .ig-gap-row").forEach((row) => {
      const text = row.textContent?.toLowerCase() || "";
      row.hidden = Boolean(q) && !text.includes(q);
    });
  });
}

function refreshPlayerIgGapSection({ focusNext = false } = {}) {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  const card = $("#playerIgGaps");
  if (!teamId || !card) {
    renderPanel();
    return;
  }
  captureIgGapInputDrafts();
  const wrap = document.createElement("div");
  wrap.innerHTML = playerIgGapSectionHtml(teamId);
  const next = wrap.firstElementChild;
  if (next) card.replaceWith(next);
  bindPlayerIgGaps();
  restoreIgGapInputDrafts();
  if (focusNext) document.querySelector("#playerIgGapList [data-ig-input]")?.focus();
  const open = teamMissingInstagramCount(teamId);
  const chip = document.querySelector(".players-pos-chip--ig .players-pos-chip__val");
  if (chip) chip.textContent = String(open);
  const igChip = document.querySelector(".players-pos-chip--ig");
  igChip?.classList.toggle("players-pos-chip--ig-warn", open > 0);
  igChip?.setAttribute(
    "title",
    open ? `${open} players still need an Instagram link` : "Every player has an Instagram link",
  );
  ["#playerTeamFilter", "#playerTeam"].forEach((sel) => {
    document.querySelector(sel)?.querySelectorAll("option").forEach((opt) => {
      if (!opt.value) return;
      const gap = teamMissingInstagramCount(opt.value);
      const base = String(opt.textContent || "").replace(/\s·\s\d+\s+no IG$/, "");
      opt.textContent = gap > 0 ? `${base} · ${gap} no IG` : base;
    });
  });
}

function applyIgTmSuggestion(playerId) {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  const suggestion = igTmSuggestionMap(teamId).get(playerId);
  const player = state().players.find((p) => p.id === playerId);
  const ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(suggestion?.instagram) : "";
  if (!player || !ig) return toast("That handle is no longer available");
  if (playerHasInstagramLink(player)) {
    igTmSuggestionMap(teamId).delete(playerId);
    refreshPlayerIgGapSection();
    return;
  }
  FCDataStore.upsertPlayer({ ...player, instagram: ig, instagramNone: false });
  igTmSuggestionMap(teamId).delete(playerId);
  igGapInputDrafts.delete(playerId);
  syncToAppArrays();
  toast(`Instagram added · ${stripCaptainSuffix(player.name)}`);
  refreshPlayerIgGapSection();
}

function applySelectedIgTmSuggestions() {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  const ids = [...document.querySelectorAll("#playerIgGaps [data-ig-tm-pick]:checked")].map((input) =>
    input.getAttribute("data-ig-tm-pick"),
  );
  if (!ids.length) return toast("Tick the handles you want to add");
  let added = 0;
  for (const playerId of ids) {
    const suggestion = igTmSuggestionMap(teamId).get(playerId);
    const player = state().players.find((p) => p.id === playerId);
    const ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(suggestion?.instagram) : "";
    if (!player || !ig || playerHasInstagramLink(player)) {
      igTmSuggestionMap(teamId).delete(playerId);
      continue;
    }
    FCDataStore.upsertPlayer({ ...player, instagram: ig, instagramNone: false });
    igTmSuggestionMap(teamId).delete(playerId);
    igGapInputDrafts.delete(playerId);
    added += 1;
  }
  syncToAppArrays();
  toast(added ? `Added ${added} Instagram link${added === 1 ? "" : "s"}` : "Nothing new to add");
  refreshPlayerIgGapSection();
}

function dismissIgTmSuggestion(playerId) {
  const teamId = playerTeamFilter || $("#playerTeamFilter")?.value;
  igTmSuggestionMap(teamId).delete(playerId);
  refreshPlayerIgGapSection();
}

function savePlayerInstagramFromGap(playerId) {
  const player = state().players.find((p) => p.id === playerId);
  if (!player) return;
  if (pastedTmPlayerId(playerId)) {
    fetchInstagramForPlayer(playerId);
    return;
  }
  const raw = document.querySelector(`[data-ig-input="${CSS.escape(playerId)}"]`)?.value?.trim() ?? "";
  if (!raw) return toast("Paste an @username first, or mark No IG");
  const ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(raw) : "";
  if (!ig) return toast("Invalid Instagram — use @username or an instagram.com link");
  FCDataStore.upsertPlayer({ ...player, instagram: ig, instagramNone: false });
  igTmSuggestionMap(player.teamId).delete(playerId);
  igGapInputDrafts.delete(playerId);
  syncToAppArrays();
  toast(`Instagram saved · ${stripCaptainSuffix(player.name)}`);
  refreshPlayerIgGapSection({ focusNext: true });
}

function markPlayerInstagramNone(playerId, none = true) {
  const player = state().players.find((p) => p.id === playerId);
  if (!player) return;
  FCDataStore.upsertPlayer({
    ...player,
    instagram: none ? "" : player.instagram || "",
    instagramNone: none,
  });
  if (none) igTmSuggestionMap(player.teamId).delete(playerId);
  syncToAppArrays();
  toast(
    none
      ? `Checked — no Instagram · ${stripCaptainSuffix(player.name)}`
      : `Back on the open list · ${stripCaptainSuffix(player.name)}`,
  );
  refreshPlayerIgGapSection();
}

function teamInstagramGapBadgeHtml(teamId, { compact = false } = {}) {
  const players = playersForTeam(teamId);
  if (!players.length) return "";
  const missing = teamMissingInstagramCount(teamId);
  if (missing > 0) {
    const label = compact
      ? `${missing} no IG`
      : `${missing} without Instagram`;
    return `<span class="team-ig-gap team-ig-gap--warn" title="${esc(`${missing} player${missing === 1 ? "" : "s"} missing an Instagram link`)}">${esc(label)}</span>`;
  }
  return `<span class="team-ig-gap team-ig-gap--ok" title="Every player has an Instagram link">IG complete</span>`;
}

function playerTransferPickOptions(teamId, selectedId) {
  const roster = teamId ? playersForTeam(teamId) : [];
  if (!roster.length) return `<option value="">— No players —</option>`;
  return (
    `<option value="">— Select player —</option>` +
    roster
      .map((p) => {
        const sel = p.id === selectedId ? " selected" : "";
        return `<option value="${esc(p.id)}"${sel}>${esc(p.number)} · ${esc(p.name)}</option>`;
      })
      .join("")
  );
}

function transferDestTeamOptions(teams, fromTeamId, selectedId = "") {
  const dest = teams.filter((t) => t.id !== fromTeamId);
  if (!dest.length) return `<option value="">— No other teams —</option>`;
  return (
    `<option value="">— Select club —</option>` +
    dest
      .map((t) => {
        const sel = t.id === selectedId ? " selected" : "";
        return `<option value="${esc(t.id)}"${sel}>${esc(t.name)}</option>`;
      })
      .join("")
  );
}

function standingsClubSelectHtml(clubName, teams) {
  const trimmed = String(clubName ?? "").trim();
  const opts = teams
    .map((t) => {
      const sel = t.name === trimmed ? " selected" : "";
      return `<option value="${esc(t.name)}"${sel}>${esc(t.name)}</option>`;
    })
    .join("");
  const legacy =
    trimmed && !teams.some((t) => t.name === trimmed)
      ? `<option value="${esc(trimmed)}" selected>${esc(trimmed)} (not in Teams)</option>`
      : "";
  return `<div class="mw-select-wrap mw-select-wrap--compact st-club-wrap"><select class="st-club mw-select" aria-label="Club">
    <option value="">— Select club —</option>${opts}${legacy}
  </select></div>`;
}

function teamIdForClubName(leagueId, clubName) {
  const trimmed = String(clubName ?? "").trim();
  if (!trimmed) return "";
  return teamsForLeague(leagueId).find((t) => t.name === trimmed)?.id ?? "";
}

function scorersPlayerSelectHtml(teamId, selectedPlayerName) {
  const trimmed = String(selectedPlayerName ?? "").trim();
  if (!teamId) {
    return `<div class="mw-select-wrap mw-select-wrap--compact sc-player-wrap"><select class="sc-name mw-select" disabled aria-label="Player">
      <option value="">Select club first</option>
    </select></div>`;
  }
  const players = playersForTeam(teamId);
  const opts = players
    .map((p) => {
      const sel = p.name === trimmed ? " selected" : "";
      return `<option value="${esc(p.name)}"${sel}>${esc(p.number)} · ${esc(p.name)}</option>`;
    })
    .join("");
  const legacy =
    trimmed && !players.some((p) => p.name === trimmed)
      ? `<option value="${esc(trimmed)}" selected>${esc(trimmed)} (not in squad)</option>`
      : "";
  return `<div class="mw-select-wrap mw-select-wrap--compact sc-player-wrap"><select class="sc-name mw-select" aria-label="Player">
    <option value="">— Select player —</option>${opts}${legacy}
  </select></div>`;
}

function scorersStats(rows, teams) {
  const filled = rows.filter(([name, club]) => String(name ?? "").trim() && String(club ?? "").trim()).length;
  const totalGoals = rows.reduce((s, [, , g]) => s + (Number(g) || 0), 0);
  const maxGoals = rows.reduce((m, [, , g]) => Math.max(m, Number(g) || 0), 0);
  const leader = rows.find(([name]) => String(name ?? "").trim()) ?? rows[0];
  const leaderName = leader ? String(leader[0] ?? "").trim() : "";
  const leaderClub = leader ? String(leader[1] ?? "").trim() : "";
  const leaderGoals = leader ? Number(leader[2]) || 0 : 0;
  return {
    count: rows.length,
    filled,
    totalGoals,
    maxGoals,
    leaderName,
    leaderClub,
    leaderGoals,
    teams: teams.length,
  };
}

function scorersStatChipsHtml(stats) {
  return `<div class="scorers-stat-row" aria-label="Top scorers summary">
    <span class="scorers-stat-chip scorers-stat-chip--rows"><span class="scorers-stat-chip__label">Scorers</span><span class="scorers-stat-chip__val">${stats.count}</span></span>
    <span class="scorers-stat-chip scorers-stat-chip--total"><span class="scorers-stat-chip__label">Total goals</span><span class="scorers-stat-chip__val">${stats.totalGoals}</span></span>
    <span class="scorers-stat-chip scorers-stat-chip--leader"><span class="scorers-stat-chip__label">Golden boot</span><span class="scorers-stat-chip__val">${stats.leaderGoals}</span></span>
    <span class="scorers-stat-chip scorers-stat-chip--teams"><span class="scorers-stat-chip__label">In league</span><span class="scorers-stat-chip__val">${stats.teams}</span></span>
  </div>`;
}

function scorersEmptyListHtml() {
  return `<div class="scorers-empty-list">
    <p class="scorers-empty-list__text">No scorers yet — use <strong>Add row</strong> below.</p>
  </div>`;
}

function scorersGoalsMeterHtml(goals, maxGoals) {
  const goalsNum = Number(goals) || 0;
  const max = Number(maxGoals) || 0;
  const pct = max > 0 ? Math.round((goalsNum / max) * 100) : 0;
  return `<div class="sc-goals-meter" aria-hidden="true"><span class="sc-goals-meter__fill" style="width:${pct}%"></span></div>`;
}

function scorersRankHtml(index, goals) {
  const rank = index + 1;
  const boot = rank === 1 && Number(goals) > 0 ? `<span class="sc-card__boot" title="Golden boot leader" aria-hidden="true"></span>` : "";
  return `<div class="sc-card__rank">
    <span class="sc-card__rank-num">${rank}</span>${boot}
  </div>`;
}

function renderScorerRowHtml(name, club, goals, index, teams, maxGoals = 0) {
  const team = standingsTeamForClub(club, teams);
  const teamId = team?.id ?? teamIdForClubName(leagueFilter, club);
  const tier = standingsRankTierClass(index + 1);
  return `<article class="sc-card sc-row scorer-row ${tier}" data-i="${index}">
    <div class="sc-card__stripe" aria-hidden="true"></div>
    ${scorersRankHtml(index, goals)}
    <div class="sc-card__crest" data-sc-crest>${adminTeamCrestHtml(team)}</div>
    <div class="sc-card__grid">
      <div class="sc-field sc-field--club">
        <label class="sc-field-label">Club</label>
        ${standingsClubSelectHtml(club, teams)}
      </div>
      <div class="sc-field sc-field--player sc-player-cell">
        <label class="sc-field-label">Player</label>
        ${scorersPlayerSelectHtml(teamId, name)}
      </div>
      <div class="sc-field sc-field--goals">
        <label class="sc-field-label">Goals</label>
        <input class="sc-goals scorers-input scorers-input--goals mw-input" type="number" min="0" value="${esc(goals)}" aria-label="Goals" data-sc-max="${esc(maxGoals)}" />
        ${scorersGoalsMeterHtml(goals, maxGoals)}
      </div>
    </div>
    <button type="button" class="mw-btn-danger scorers-del-btn sc-del" title="Remove row">×</button>
  </article>`;
}

function panelPlayers() {
  const teams = teamsForLeague(leagueFilter);
  const isWorldCup = leagueFilter === "worldcup";
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const isOverview = playersViewMode !== "squad";
  if (!teams.length) {
    playerTeamFilter = "";
    playerTransferPickId = "";
    playersOverviewClubFilter = "";
  } else if (playersOverviewClubFilter && !teams.some((t) => t.id === playersOverviewClubFilter)) {
    playersOverviewClubFilter = "";
  }
  if (!isOverview) {
    if (!teams.length) {
      playerTeamFilter = "";
      playerTransferPickId = "";
    } else if (!teams.some((t) => t.id === playerTeamFilter)) {
      playerTeamFilter = teams[0].id;
      playerTransferPickId = "";
      playerSearchQuery = "";
      clearTmSyncState();
    } else if (
      playerTransferPickId &&
      !playersForTeam(playerTeamFilter).some((p) => p.id === playerTransferPickId)
    ) {
      playerTransferPickId = "";
    }
  } else if (playerTeamFilter && !teams.some((t) => t.id === playerTeamFilter)) {
    playerTeamFilter = "";
    playerTransferPickId = "";
  }

  const teamId = playerTeamFilter;
  const teamOpts = teamOptionTags(teams, teamId, { igGaps: true });
  const overviewClubOpts = `<option value="">All clubs</option>${teamOptionTags(teams, playersOverviewClubFilter, { igGaps: true })}`;
  const addTeamId = $("#playerEditId")?.value
    ? $("#playerTeam")?.value || teamId || teams[0]?.id || ""
    : teamId || teams[0]?.id || "";
  const addTeamOpts = teamOptionTags(teams, addTeamId, { igGaps: true });
  const leaguePlayers = leaguePlayersForAdmin(leagueFilter);
  const teamNameById = Object.fromEntries(teams.map((t) => [t.id, t.name]));
  const overviewStats =
    p9b()?.playersOverviewStats?.(leaguePlayers, teams) || {
      total: leaguePlayers.length,
      clubs: new Set(leaguePlayers.map((p) => p.teamId)).size,
      pos: squadPositionBreakdown(leaguePlayers),
      igMissing: leaguePlayers.filter((p) => !playerHasInstagramLink(p) && !p.instagramNone).length,
    };

  const squadPlayers = teamId ? playersForTeam(teamId) : [];
  const team = teams.find((t) => t.id === teamId);
  const teamName = team?.name ?? "—";
  const playerCount = squadPlayers.length;
  const igMissing = teamId ? teamMissingInstagramCount(teamId) : overviewStats.igMissing;
  const posBreak = isOverview ? overviewStats.pos : squadPositionBreakdown(squadPlayers);

  // Search is applied live in the DOM; club / position / IG filters are applied here.
  const filteredOverview = isOverview
    ? p9b()?.filterLeaguePlayers?.(leaguePlayers, {
        teams,
        teamNameById,
        query: "",
        clubId: playersOverviewClubFilter,
        posGroup: playersPosFilter,
        igGapOnly: playersIgGapOnly,
      }) ||
      leaguePlayers.filter((p) => {
        if (playersOverviewClubFilter && p.teamId !== playersOverviewClubFilter) return false;
        if (playersPosFilter !== "all" && String(p.pos ?? "").toUpperCase() !== playersPosFilter) return false;
        if (playersIgGapOnly && (playerHasInstagramLink(p) || p.instagramNone)) return false;
        return true;
      })
    : [];
  const overviewList = isOverview
    ? p9b()?.sortPlayersForOverview?.(filteredOverview, teamNameById) || filteredOverview
    : [];

  // Squad always renders full club roster so drag-reorder keeps complete ID order;
  // position / IG / search filters hide cards in the DOM.
  const filteredSquad = !isOverview && teamId ? squadPlayers : [];

  const dragHint = isWorldCup
    ? " Drag the <strong>⠿</strong> handle on a row to reorder. For World Cup squads, set each player’s <strong>club</strong> (domestic team)."
    : " Drag the <strong>⠿</strong> handle on a row to reorder the squad list. Order saves when you drop a row and appears on the public site. <strong>Transfer</strong> moves a player to another club.";

  const posChipsHtml = `<div class="players-pos-breakdown" aria-label="Filter by position">
          ${playersPosFilterChipsHtml(posBreak, { interactive: true })}
          <button type="button" class="players-pos-chip players-pos-chip--ig${igMissing ? " players-pos-chip--ig-warn" : ""}${playersIgGapOnly ? " is-active" : ""}" data-players-ig-filter="1" aria-pressed="${playersIgGapOnly ? "true" : "false"}" title="${igMissing ? `${igMissing} players still need an Instagram link` : "Every player has an Instagram link"}"><span class="players-pos-chip__key">No IG</span><span class="players-pos-chip__val">${igMissing}</span></button>
        </div>`;

  const searchFieldHtml = teams.length
    ? `<div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field players-search-field mb-0">
                <label for="playerRosterSearch">${isOverview ? "Search league" : "Search squad"}</label>
                <div class="players-search-wrap">
                  <span class="players-search-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
                  </span>
                  <input
                    id="playerRosterSearch"
                    class="mw-input players-search-input"
                    type="search"
                    inputmode="search"
                    placeholder="${isOverview ? "Name, club, role…" : "Name, number, role…"}"
                    value="${esc(playerSearchQuery)}"
                    autocomplete="off"
                    aria-describedby="playersSearchMeta"
                  />
                  <button type="button" class="players-search-clear${playerSearchQuery.trim() ? "" : " admin-hidden"}" id="btnClearPlayerSearch" aria-label="Clear search">×</button>
                </div>
                <p class="players-search-meta admin-muted admin-hidden" id="playersSearchMeta" aria-live="polite"></p>
              </div>
            </div>`
    : "";

  const rosterBody = !teams.length
    ? `<p class="admin-muted mb-0">Add teams in the <strong>Teams</strong> tab first, then return here to manage squads.</p>`
    : isOverview
      ? `${
          overviewList.length
            ? `<p class="players-pitch-legend admin-muted mb-2">League-wide browse — Edit opens the player form; Open squad jumps to that club’s roster tools.</p>`
            : ""
        }<div class="players-roster-wrap players-roster-wrap--overview admin-table-wrap">
          <div class="players-roster-list" id="playersSortTbody">${overviewList
            .map((p) =>
              playerRosterCardHtml(p, isWorldCup, {
                mode: "overview",
                team: teams.find((t) => t.id === p.teamId),
              }),
            )
            .join("")}</div>
          <p class="players-roster-empty${overviewList.length ? " admin-hidden" : ""}" id="playersRosterEmpty">${
            overviewStats.total
              ? "No players match these filters."
              : "No players in this league yet."
          }</p>
        </div>`
      : `${
          playerCount
            ? `<p class="players-pitch-legend admin-muted mb-2">Pitch label = short name on lineup graphics (e.g. “Raya”). Drag ⠿ to reorder; Transfer sends a player to another club.</p>`
            : ""
        }<div class="players-roster-wrap admin-table-wrap admin-table-wrap--sort">
          <div class="players-roster-list" id="playersSortTbody">${filteredSquad
            .map((p) => playerRosterCardHtml(p, isWorldCup))
            .join("")}</div>
          <p class="players-roster-empty admin-hidden" id="playersRosterEmpty">No players match your search.</p>
        </div>`;

  const heroAside = isOverview
    ? `<div class="players-team-preview">
              <span class="players-team-crest players-team-crest--league" aria-hidden="true">LG</span>
              <div class="mw-hero-preview players-hero-preview">
                <span class="mw-hero-preview-label">${esc(leagueName)}</span>
                <strong class="mw-hero-preview-title">${overviewStats.total} player${overviewStats.total === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${overviewStats.clubs} club${overviewStats.clubs === 1 ? "" : "s"} with players</span>
              </div>
            </div>`
    : `<div class="players-team-preview">
              ${adminTeamCrestHtml(team)}
              <div class="mw-hero-preview players-hero-preview">
                <span class="mw-hero-preview-label">${esc(teamName)}</span>
                <strong class="mw-hero-preview-title">${playerCount} player${playerCount === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${esc(leagueName)}</span>
                ${teamId && playerCount ? `<span class="mw-hero-preview-ig">${teamInstagramGapBadgeHtml(teamId)}</span>` : ""}
              </div>
            </div>`;

  return `
    <div class="mw-page players-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Squad roster</p>
            <h2 class="mw-heading">Players</h2>
            <p class="mw-lead">${
              isOverview
                ? "Browse every player in the league, then open a club squad to reorder, transfer, or sync."
                : "Edit squad members, drag to set list order, and manage nationality flags for the public site."
            }</p>
            ${isOverview ? playersOverviewStatChipsHtml(overviewStats) : ""}
            ${posChipsHtml}
          </div>
          <aside class="mw-hero__aside">
            ${heroAside}
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon players-card-head">
          <div class="mw-card-head__icon mw-card-head__icon--squad" aria-hidden="true"></div>
          <div class="players-card-head__copy">
            <h3>${isOverview ? "Players overview" : "Squad list"}</h3>
            <p>${
              !teams.length
                ? "No teams in this league yet."
                : isOverview
                  ? `Showing ${overviewList.length} of ${overviewStats.total} in ${esc(leagueName)}. Search works across all clubs.`
                  : `${playerCount} in ${esc(teamName)}.${dragHint}`
            }</p>
          </div>
          <div class="players-card-head__actions">
            ${playersViewToggleHtml()}
            ${
              !isOverview
                ? `<button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnScrollAddPlayer">+ Add player</button>`
                : `<button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnScrollAddPlayer">+ Add player</button>`
            }
          </div>
        </div>
        <div class="players-filter-bar">
          <div class="row g-2 g-md-3 players-filter-row">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league")}
            </div>
            ${
              isOverview
                ? `<div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="playersOverviewClubFilter">Club</label>
                <div class="mw-select-wrap">
                  <select id="playersOverviewClubFilter" class="mw-select"${teams.length ? "" : " disabled"}>${overviewClubOpts}</select>
                </div>
              </div>
            </div>`
                : `<div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="playerTeamFilter">Team</label>
                <div class="mw-select-wrap">
                  <select id="playerTeamFilter" class="mw-select"${teams.length ? "" : " disabled"}>${teamOpts}</select>
                </div>
              </div>
            </div>`
            }
            ${searchFieldHtml}
          </div>
        </div>
        ${!isOverview && teamId ? tmSyncPanelHtml(team, teamId) : ""}
        ${
          !isOverview && playerCount > 0
            ? `<div class="players-toolbar">
                <div class="players-toolbar-primary">
                  <span class="players-toolbar-label">Roster tools</span>
                  <div class="players-toolbar-actions players-toolbar-actions--secondary">
                  ${
                    playerCount > 1
                      ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnAutoArrange">Auto-arrange by position</button>
                  <button type="button" class="mw-btn-ghost players-auto-btn" id="btnSortByNumber">Sort by jersey #</button>`
                      : ""
                  }
                  <button type="button" class="mw-btn-ghost players-auto-btn" id="btnFillBlankPitchLabels">Fill blank pitch labels</button>
                  </div>
                </div>
                <details class="players-toolbar-advanced">
                  <summary>Advanced / reset</summary>
                  <div class="players-toolbar-advanced__body">
                    <button type="button" class="mw-btn-danger players-auto-btn" id="btnResetClubMatchPositions" title="Clear saved match positions for every player at this club, all gameweeks">Reset match positions</button>
                    <p class="admin-muted players-toolbar-hint mb-0">Clears saved match positions for every player at this club across all gameweeks. Requires confirmation.</p>
                  </div>
                </details>
                <span class="admin-muted players-toolbar-hint">${
                  playerCount > 1
                    ? "Position / jersey tools reorder the squad. Pitch labels fill empty short names only."
                    : "Pitch labels: fill empty short names from the player’s full name (keeps a custom label if set)."
                }</span>
              </div>`
            : ""
        }
        ${rosterBody}
      </section>

      ${!isOverview && teamId ? playerIgGapSectionHtml(teamId) : ""}

      ${!isOverview && teamId ? clubMatchPosBoardHtml(teamId) : ""}

      <section class="mw-card mw-card--striped" id="playerTransferCard">
        <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--transfer" aria-hidden="true"></div>
          <div>
            <h3>Transfer player</h3>
            <p>Move a squad member to another club in this league. They are removed from the current team and added to the destination roster. Squad depth picks on the old team are cleared automatically.</p>
          </div>
        </div>
        ${
          !teams.length || !teamId
            ? `<p class="admin-muted mb-0">Select a team above to transfer players.</p>`
            : `<div class="row g-2 g-md-3 align-items-end players-transfer-row">
          <div class="col-12 col-md-4">
            <div class="mw-field">
              <label for="playerTransferPick">Player · ${esc(teamName)}</label>
              <div class="mw-select-wrap">
                <select id="playerTransferPick" class="mw-select">${playerTransferPickOptions(teamId, playerTransferPickId)}</select>
              </div>
            </div>
          </div>
          <div class="col-12 col-md-4">
            <div class="mw-field">
              <label for="playerTransferDest">Transfer to</label>
              <div class="mw-select-wrap">
                <select id="playerTransferDest" class="mw-select">${transferDestTeamOptions(teams, teamId)}</select>
              </div>
            </div>
          </div>
          <div class="col-12 col-md-4">
            <button type="button" class="mw-btn-primary w-100 players-transfer-btn" id="btnExecuteTransfer">Transfer player</button>
          </div>
        </div>`
        }
      </section>

      <section class="mw-card mw-card--striped" id="playerFormCard">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--player" aria-hidden="true"></div>
          <div>
            <h3 id="playerFormTitle">Add player</h3>
            <p>Role controls default sort order on the public squad page (GK → CB → … → CF). Mark <strong>Captain</strong> with the toggle — do not add (C) to the name.</p>
          </div>
        </div>
        <input type="hidden" id="playerEditId" value="" />
        <div id="playerProfileSummary" class="player-profile-summary admin-hidden" hidden></div>
        <div id="playerMatchPositions" class="player-match-pos admin-hidden" hidden></div>
        <div id="playerLineupSection" class="player-lineup admin-hidden" hidden></div>
        <details class="players-form-details" id="playerFormDetails" open>
          <summary class="players-form-details__summary">Player details</summary>
        <div class="row g-2 g-md-3 players-form-fields">
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerTeam">Team</label>
              <div class="mw-select-wrap">
                <select id="playerTeam" class="mw-select"${teams.length ? "" : " disabled"}>${addTeamOpts}</select>
              </div>
            </div>
          </div>
          <div class="col-6 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerNumber">Number <span class="admin-muted">(optional)</span></label>
              <input id="playerNumber" class="mw-input" type="number" min="1" max="99" inputmode="numeric" placeholder="—" />
              <p class="mw-field-note admin-muted" id="playerNumberNote">Leave blank for now — you can set the shirt number later.</p>
            </div>
          </div>
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field"><label for="playerName">Name</label><input id="playerName" class="mw-input" autocomplete="name" /></div>
          </div>
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field players-form-pitch">
              <label for="playerDisplayLastName">Pitch label <span class="admin-muted">(short)</span></label>
              <div class="players-pitch-input">
                <input
                  id="playerDisplayLastName"
                  class="mw-input"
                  maxlength="20"
                  placeholder="e.g. Saliba"
                  autocomplete="off"
                />
                <button type="button" class="players-pitch-autofill" id="btnFillPitchLabel" title="Fill from player last name">Auto-fill</button>
              </div>
              <p class="mw-field-note admin-muted" id="playerPitchNote">Shown on pitch lineups. Blank = auto from last name. Max 20 characters.</p>
            </div>
          </div>
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field players-captain-field">
              <span class="mw-field-label">Captain</span>
              <label class="players-captain-toggle" for="playerCaptain">
                <input id="playerCaptain" type="checkbox" />
                <span class="players-captain-badge" aria-hidden="true">C</span>
                <span class="players-captain-text">Club captain</span>
              </label>
              <p class="mw-field-note admin-muted" id="playerCaptainNote">Only one captain per team. Others are cleared automatically.</p>
            </div>
          </div>
          <div class="col-6 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerPos">Position group</label>
              <div class="mw-select-wrap">
                <select id="playerPos" class="mw-select">
                  <option value="">Choose…</option>
                  <option value="GK">GK · Goalkeeper</option>
                  <option value="DF">DF · Defender</option>
                  <option value="MF">MF · Midfielder</option>
                  <option value="FW">FW · Forward</option>
                </select>
              </div>
              <p class="mw-field-note admin-muted" id="playerPosNote">Broad line: goalkeeper, defence, midfield, or attack.</p>
            </div>
          </div>
          <div class="col-6 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerRole">Playing role</label>
              <input id="playerRole" class="mw-input" placeholder="CB, CM, CF…" list="playerRoleList" autocomplete="off" />
              <datalist id="playerRoleList">${PLAYER_ROLE_ORDER.map((role) => `<option value="${role}"></option>`).join("")}</datalist>
              <p class="mw-field-note admin-muted" id="playerRoleNote">Specific spot — used for default squad sort order. ST saves as CF, CDM as DM, CAM as AM.</p>
            </div>
          </div>
          ${isWorldCup ? `<div class="col-12 col-md-6 col-lg-4"><div class="mw-field"><label for="playerClub">Club</label><input id="playerClub" class="mw-input" placeholder="e.g. Barcelona, Chelsea" /></div></div>` : ""}
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerNat">Nationality</label>
              <input id="playerNat" class="mw-input" list="nationalityList" placeholder="e.g. Italy" autocomplete="off" />
              <datalist id="nationalityList">${(() => {
                const names = new Set(
                  typeof NationalityFlags !== "undefined" ? NationalityFlags.listNationalities() : [],
                );
                for (const p of state().players) {
                  if (p.nationality?.trim()) names.add(p.nationality.trim());
                }
                return [...names]
                  .sort((a, b) => a.localeCompare(b))
                  .map((n) => `<option value="${esc(n)}"></option>`)
                  .join("");
              })()}</datalist>
              <p class="player-flag-hint" id="playerFlagHint">Type nationality — flag fills automatically when known.</p>
            </div>
          </div>
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field players-form-flag">
              <label for="playerFlag">Flag emoji</label>
              <div class="player-flag-row">
                <span class="player-flag-preview" id="playerFlagPreview" aria-hidden="true">—</span>
                <input id="playerFlag" class="mw-input" placeholder="🇮🇹" autocomplete="off" />
                <button type="button" class="mw-btn-ghost players-fill-btn" id="btnFillFlag" title="Fill from nationality">Fill</button>
              </div>
            </div>
          </div>
          <div class="col-12 col-md-6 col-lg-4">
            <div class="mw-field">
              <label for="playerInstagram">Instagram <span class="admin-muted">(optional)</span></label>
              <input id="playerInstagram" class="mw-input" type="text" inputmode="text" placeholder="@username or https://instagram.com/…" autocomplete="off" spellcheck="false" />
              <p class="mw-field-note admin-muted" id="playerInstagramNote">Shows an Instagram icon on the public player profile when set.</p>
            </div>
          </div>
        </div>
        <div class="players-form-footer row g-2 mt-1">
          <div class="col-12 col-sm-auto">
            <button type="button" class="mw-btn-primary w-100" id="btnSavePlayer">Save player</button>
          </div>
        </div>
        </details>
      </section>
    </div>
  `;
}

function matchesStats(list) {
  const totalGoals = list.reduce(
    (s, m) => s + (Number(m.score?.[0]) || 0) + (Number(m.score?.[1]) || 0),
    0,
  );
  const homeWins = list.filter((m) => (Number(m.score?.[0]) || 0) > (Number(m.score?.[1]) || 0)).length;
  const awayWins = list.filter((m) => (Number(m.score?.[1]) || 0) > (Number(m.score?.[0]) || 0)).length;
  const draws = list.filter((m) => (Number(m.score?.[0]) || 0) === (Number(m.score?.[1]) || 0)).length;
  return { count: list.length, totalGoals, homeWins, awayWins, draws };
}

function matchesStatChipsHtml(stats) {
  return `<div class="matches-stat-row" aria-label="Matchweek summary">
    <span class="matches-stat-chip matches-stat-chip--fixtures"><span class="matches-stat-chip__label">Fixtures</span><span class="matches-stat-chip__val">${stats.count}</span></span>
    <span class="matches-stat-chip matches-stat-chip--goals"><span class="matches-stat-chip__label">Goals</span><span class="matches-stat-chip__val">${stats.totalGoals}</span></span>
    <span class="matches-stat-chip matches-stat-chip--home"><span class="matches-stat-chip__label">Home wins</span><span class="matches-stat-chip__val">${stats.homeWins}</span></span>
    <span class="matches-stat-chip matches-stat-chip--draws"><span class="matches-stat-chip__label">Draws</span><span class="matches-stat-chip__val">${stats.draws}</span></span>
  </div>`;
}

function matchesWeekHasResult(m) {
  if (typeof effectiveMatchStatus === "function") {
    const s = effectiveMatchStatus(m);
    return s === "FT" || s === "AET" || s === "PEN" || s === "AWD" || s === "LIVE";
  }
  const s = String(m?.status ?? "").trim().toUpperCase();
  if (s === "FT" || s === "AET" || s === "PEN" || s === "AWD" || s === "LIVE") return true;
  const hs = Number(m?.score?.[0]) || 0;
  const as = Number(m?.score?.[1]) || 0;
  return hs + as > 0 || (m?.goalEvents?.length ?? 0) > 0;
}

function matchesResultCardHtml(m) {
  const homeTeam = state().teams.find((t) => t.id === m.homeTeamId);
  const awayTeam = state().teams.find((t) => t.id === m.awayTeamId);
  const homeName = homeTeam?.name ?? m.homeTeamId;
  const awayName = awayTeam?.name ?? m.awayTeamId;
  const hScore = m.score?.[0] ?? 0;
  const aScore = m.score?.[1] ?? 0;
  const hasResult = matchesWeekHasResult(m);
  const homeWin = hasResult && hScore > aScore;
  const awayWin = hasResult && aScore > hScore;
  const status =
    typeof effectiveMatchStatus === "function"
      ? effectiveMatchStatus(m)
      : String(m.status ?? "NS").trim() || "NS";
  const scoreHtml = hasResult
    ? `<div class="match-card__scoreboard" aria-label="Score ${hScore} to ${aScore}">
        <span class="match-card__score-num${homeWin ? " match-card__score-num--win" : ""}">${esc(hScore)}</span>
        <span class="match-card__score-sep">–</span>
        <span class="match-card__score-num${awayWin ? " match-card__score-num--win" : ""}">${esc(aScore)}</span>
      </div>`
    : `<div class="match-card__scoreboard match-card__scoreboard--pending" aria-label="Result pending">
        <span class="match-card__pending">No result yet</span>
      </div>`;
  const goalsCount = (m.goalEvents ?? []).length;
  const lineupCount = (m.lineups?.home?.length ?? 0) + (m.lineups?.away?.length ?? 0);
  const detailBits = [
    goalsCount ? `${goalsCount} goal event${goalsCount === 1 ? "" : "s"}` : "",
    lineupCount ? "Lineups set" : "",
  ].filter(Boolean);

  return `<article class="match-card match-card--browse" data-match-id="${esc(m.id)}">
    <div class="match-card__stripe" aria-hidden="true"></div>
    <div class="match-card__meta">
      <span class="match-card__day">${esc(m.time ?? "—")}</span>
      <span class="match-card__status match-card__status--${esc(status.toLowerCase().replace(/\s+/g, ""))}">${esc(status)}</span>
    </div>
    <div class="match-card__fixture">
      <div class="match-card__team match-card__team--home${homeWin ? " match-card__team--win" : ""}">
        <span class="match-card__crest">${adminTeamCrestHtml(homeTeam)}</span>
        <span class="match-card__name">${esc(homeName)}</span>
      </div>
      ${scoreHtml}
      <div class="match-card__team match-card__team--away${awayWin ? " match-card__team--win" : ""}">
        <span class="match-card__crest">${adminTeamCrestHtml(awayTeam)}</span>
        <span class="match-card__name">${esc(awayName)}</span>
      </div>
    </div>
    ${
      m.stadium && m.stadium !== "—"
        ? `<p class="match-card__venue">${esc(m.stadium)}</p>`
        : ""
    }
    ${detailBits.length ? `<p class="match-card__detail-meta">${esc(detailBits.join(" · "))}</p>` : ""}
    <div class="match-card__actions">
      <button type="button" class="mw-btn-ghost matches-row-btn" data-open-mw-match="${esc(m.id)}">Open in Matchweek</button>
    </div>
  </article>`;
}

function matchesWeekTileHtml(weekNum, { count, results, published }) {
  const isPub = weekNum === published;
  const empty = count === 0;
  return `<div class="matches-week-tile${isPub ? " is-published" : ""}${empty ? " is-empty" : ""}">
    <button type="button" class="matches-week-tile__main" data-matches-week="${weekNum}">
      <span class="matches-week-tile__mw">Matchweek ${weekNum}</span>
      <span class="matches-week-tile__count">${count} fixture${count === 1 ? "" : "s"}</span>
      <span class="matches-week-tile__meta">${
        empty ? "No fixtures yet" : results ? `${results} with result${results === 1 ? "" : "s"}` : "Results pending"
      }</span>
      ${isPub ? `<span class="matches-week-tile__badge">Live site</span>` : ""}
    </button>
    ${
      count
        ? `<button type="button" class="matches-week-tile__delete" data-delete-mw="${weekNum}" title="Delete all fixtures in Matchweek ${weekNum}" aria-label="Delete Matchweek ${weekNum}">Delete</button>`
        : ""
    }
  </div>`;
}

function openMatchesInMatchweek(weekNum, matchId = "") {
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
  const nextMw = Number(weekNum) > 0 ? Number(weekNum) : meta.matchweek ?? 1;
  FCDataStore.setLeagueMeta(leagueFilter, {
    ...meta,
    matchweek: nextMw,
    matchweekTitle: isWc ? meta.matchweekTitle || "Group Stage" : `Matchweek ${nextMw}`,
  });
  if (matchId) matchEditId = matchId;
  activeTab = "league";
  renderNav();
  renderPanel();
  toast(matchId ? "Opened in Matchweek editor" : `Matchweek ${nextMw} — set up fixtures here`);
}

function matchesForBrowseWeek(leagueId, weekNum) {
  return typeof filterMatchesForLeagueWeek === "function"
    ? filterMatchesForLeagueWeek(state().matches, leagueId, weekNum)
    : state().matches.filter(
        (m) => m.leagueId === leagueId && (m.matchday === `MW ${weekNum}` || !m.matchday),
      );
}

/** Remove every fixture tagged for this club-league matchweek. */
function deleteEntireMatchweek(leagueId, weekNum) {
  const week = Number(weekNum);
  if (!leagueId || !Number.isInteger(week) || week < 1) return { ok: false, removed: 0 };
  const mwLabel = `MW ${week}`;
  const toRemove = (state().matches ?? []).filter(
    (m) => m.leagueId === leagueId && m.matchday === mwLabel,
  );
  if (!toRemove.length) return { ok: true, removed: 0 };
  for (const m of toRemove) {
    FCDataStore.removeMatch(m.id);
  }
  syncToAppArrays();
  if (matchEditId && toRemove.some((m) => m.id === matchEditId)) matchEditId = "";
  return { ok: true, removed: toRemove.length };
}

function panelMatches() {
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
  const published = meta.matchweek ?? 36;
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const ceiling = leagueMatchweekCeiling(leagueFilter);

  if (isWc) {
    const list =
      typeof filterMatchesForLeagueWeek === "function"
        ? filterMatchesForLeagueWeek(state().matches, leagueFilter, published)
        : state().matches.filter((m) => m.leagueId === leagueFilter);
    const stats = matchesStats(list.filter(matchesWeekHasResult));
    const body =
      list.length === 0
        ? `<div class="matches-empty">
            <div class="matches-empty__icon" aria-hidden="true"></div>
            <p class="matches-empty__title">No fixtures yet</p>
            <p class="matches-empty__text">Set up World Cup fixtures in the <strong>Matchweek</strong> tab.</p>
            <button type="button" class="mw-btn-primary mw-btn-primary--sm" data-open-mw-week="1">Open Matchweek</button>
          </div>`
        : `<div class="matches-list-wrap"><div class="matches-list" id="matchesList">${list
            .map((m) => matchesResultCardHtml(m))
            .join("")}</div></div>`;
    return `
      <div class="mw-page matches-page">
        <header class="mw-hero mw-hero--stadium">
          <div class="mw-hero__atmosphere" aria-hidden="true">
            <div class="mw-hero__glow"></div>
            <div class="mw-hero__pitch"></div>
            <div class="mw-hero__markings"></div>
          </div>
          <div class="mw-hero__grid">
            <div class="mw-hero__copy">
              <p class="mw-eyebrow mw-eyebrow--live">Results browser</p>
              <h2 class="mw-heading">Matches</h2>
              <p class="mw-lead">Browse World Cup fixtures and results. Use <strong>Matchweek</strong> to add or edit goals, assists, and lineups.</p>
              ${list.length ? matchesStatChipsHtml(stats) : ""}
            </div>
            <aside class="mw-hero__aside">
              <div class="mw-hero-preview matches-hero-preview__box">
                <span class="mw-hero-preview-label">World Cup</span>
                <strong class="mw-hero-preview-title">${list.length} fixture${list.length === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${esc(leagueName)}</span>
              </div>
            </aside>
          </div>
        </header>
        <section class="mw-card mw-card--striped">
          <div class="mw-card__stripe mw-card__stripe--matches" aria-hidden="true"></div>
          <div class="mw-card-head mw-card-head--icon">
            <div class="mw-card-head__icon mw-card-head__icon--matches-fixtures" aria-hidden="true"></div>
            <div>
              <h3>All fixtures</h3>
              <p>Results view · setup stays in Matchweek.</p>
            </div>
          </div>
          <div class="matches-filter-bar">
            <div class="row g-2">
              <div class="col-12 col-md-6 col-lg-4">
                ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
              </div>
            </div>
          </div>
          ${body}
        </section>
      </div>`;
  }

  const browseWeek =
    Number.isInteger(Number(matchesBrowseWeek)) && Number(matchesBrowseWeek) > 0
      ? Number(matchesBrowseWeek)
      : null;

  if (browseWeek == null) {
    const weeks = [];
    for (let n = 1; n <= ceiling; n++) {
      const list =
        typeof filterMatchesForLeagueWeek === "function"
          ? filterMatchesForLeagueWeek(state().matches, leagueFilter, n)
          : state().matches.filter(
              (m) => m.leagueId === leagueFilter && (m.matchday === `MW ${n}` || !m.matchday),
            );
      const results = list.filter(matchesWeekHasResult).length;
      weeks.push({ n, count: list.length, results });
    }
    const withFixtures = weeks.filter((w) => w.count > 0).length;
    return `
      <div class="mw-page matches-page">
        <header class="mw-hero mw-hero--stadium">
          <div class="mw-hero__atmosphere" aria-hidden="true">
            <div class="mw-hero__glow"></div>
            <div class="mw-hero__pitch"></div>
            <div class="mw-hero__markings"></div>
          </div>
          <div class="mw-hero__grid">
            <div class="mw-hero__copy">
              <p class="mw-eyebrow mw-eyebrow--live">Results browser</p>
              <h2 class="mw-heading">Matches</h2>
              <p class="mw-lead">Pick a gameweek to see results. To add fixtures, goals, or lineups, use the <strong>Matchweek</strong> tab.</p>
            </div>
            <aside class="mw-hero__aside">
              <div class="mw-hero-preview matches-hero-preview__box">
                <span class="mw-hero-preview-label">Season</span>
                <strong class="mw-hero-preview-title">${withFixtures} / ${ceiling} weeks</strong>
                <span class="mw-hero-preview-range">${esc(leagueName)} · live MW ${published}</span>
              </div>
            </aside>
          </div>
        </header>

        <section class="mw-card mw-card--striped">
          <div class="mw-card__stripe mw-card__stripe--matches" aria-hidden="true"></div>
          <div class="mw-card-head mw-card-head--icon">
            <div class="mw-card-head__icon mw-card-head__icon--matches-fixtures" aria-hidden="true"></div>
            <div>
              <h3>Gameweeks</h3>
              <p>Tap a matchweek to browse results.</p>
            </div>
          </div>
          <div class="matches-filter-bar">
            <div class="row g-2">
              <div class="col-12 col-md-6 col-lg-4">
                ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
              </div>
            </div>
          </div>
          <div class="matches-week-grid" id="matchesWeekGrid">
            ${weeks
              .map((w) =>
                matchesWeekTileHtml(w.n, {
                  count: w.count,
                  results: w.results,
                  published,
                }),
              )
              .join("")}
          </div>
        </section>
      </div>`;
  }

  const list =
    typeof filterMatchesForLeagueWeek === "function"
      ? filterMatchesForLeagueWeek(state().matches, leagueFilter, browseWeek)
      : state().matches.filter(
          (m) => m.leagueId === leagueFilter && (m.matchday === `MW ${browseWeek}` || !m.matchday),
        );
  const stats = matchesStats(list.filter(matchesWeekHasResult));
  const body =
    list.length === 0
      ? `<div class="matches-empty">
          <div class="matches-empty__icon" aria-hidden="true"></div>
          <p class="matches-empty__title">No fixtures in MW ${browseWeek}</p>
          <p class="matches-empty__text">Set this week up in the <strong>Matchweek</strong> tab.</p>
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" data-open-mw-week="${browseWeek}">Open Matchweek ${browseWeek}</button>
        </div>`
      : `<div class="matches-list-wrap"><div class="matches-list" id="matchesList">${list
          .map((m) => matchesResultCardHtml(m))
          .join("")}</div></div>`;

  return `
    <div class="mw-page matches-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Results browser</p>
            <h2 class="mw-heading">Matchweek ${browseWeek}</h2>
            <p class="mw-lead">Results for this gameweek. Setup and deep edits stay in <strong>Matchweek</strong>.</p>
            ${list.length ? matchesStatChipsHtml(stats) : ""}
          </div>
          <aside class="mw-hero__aside">
            <div class="mw-hero-preview matches-hero-preview__box">
              <span class="mw-hero-preview-label">MW ${browseWeek}</span>
              <strong class="mw-hero-preview-title">${list.length} match${list.length === 1 ? "" : "es"}</strong>
              <span class="mw-hero-preview-range">${esc(leagueName)}</span>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--matches" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon matches-week-detail-head">
          <div class="mw-card-head__icon mw-card-head__icon--matches-fixtures" aria-hidden="true"></div>
          <div class="min-w-0">
            <h3>MW ${browseWeek} results</h3>
            <p>${list.length} fixture${list.length === 1 ? "" : "s"} · browse only.</p>
          </div>
          <div class="matches-week-detail-actions">
            <button type="button" class="mw-btn-ghost" id="btnMatchesBackWeeks">← All gameweeks</button>
            <button type="button" class="mw-btn-primary mw-btn-primary--sm" data-open-mw-week="${browseWeek}">Edit in Matchweek</button>
            ${
              list.length
                ? `<button type="button" class="mw-btn-danger mw-btn-primary--sm" id="btnDeleteMatchweek" data-delete-mw="${browseWeek}">Delete matchweek</button>`
                : ""
            }
          </div>
        </div>
        <div class="matches-filter-bar">
          <div class="row g-2">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
          </div>
        </div>
        ${body}
      </section>
    </div>`;
}

function matchCardHtml(m) {
  return matchesResultCardHtml(m);
}

function standingsRows(leagueId) {
  return state().miniStandings.find((x) => x.leagueId === leagueId)?.rows ?? [];
}

function standingsGroups(leagueId) {
  const block = state().miniStandings.find((x) => x.leagueId === leagueId);
  if (!block) return [];
  if (block.groups?.length) return block.groups;
  if (leagueId === "worldcup" && block.rows?.length && typeof migrateFlatRowsToWorldCupGroups === "function") {
    return migrateFlatRowsToWorldCupGroups(block.rows);
  }
  return [];
}

function wcGroupRowHtml(groupId, rowIndex, rk, club, pts, teams) {
  return `<tr data-group="${esc(groupId)}" data-slot="${rowIndex}">
    <td class="standings-rk-col"><input class="st-rk standings-input standings-input--rk mw-input" type="number" value="${esc(rk)}" /></td>
    <td class="standings-club-col">${standingsClubSelectHtml(club, teams)}</td>
    <td class="standings-pts-col"><input class="st-pts standings-input standings-input--pts mw-input" type="number" value="${esc(pts)}" /></td>
  </tr>`;
}

function panelWorldCupStandings() {
  const teams = teamsForLeague(leagueFilter);
  const groups = standingsGroups(leagueFilter);
  const groupMap = new Map(groups.map((g) => [g.id, g.rows ?? []]));
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? "World Cup";

  const groupIds =
    typeof WORLD_CUP_GROUP_IDS !== "undefined"
      ? WORLD_CUP_GROUP_IDS
      : "ABCDEFGHIJKL".split("");
  const groupSize = typeof WORLD_CUP_GROUP_SIZE !== "undefined" ? WORLD_CUP_GROUP_SIZE : 4;

  const sections = groupIds
    .map((gid) => {
      const rows = [...(groupMap.get(gid) ?? [])];
      while (rows.length < groupSize) rows.push([rows.length + 1, "", 0]);
      const body = rows
        .slice(0, groupSize)
        .map(([rk, club, pts], i) => wcGroupRowHtml(gid, i, rk ?? i + 1, club, pts ?? 0, teams))
        .join("");
      return `
      <div class="col-12 col-md-6 col-xl-4">
        <section class="wc-group-card h-100" data-wc-group="${esc(gid)}">
          <h4 class="wc-group-card__title">Group ${esc(gid)}</h4>
          <div class="standings-table-wrap standings-table-wrap--compact">
            <table class="admin-table admin-table-compact standings-table wc-group-table" id="wcGroup${esc(gid)}">
              <thead><tr><th>#</th><th>Country</th><th>Pts</th></tr></thead>
              <tbody>${body}</tbody>
            </table>
          </div>
        </section>
      </div>`;
    })
    .join("");

  return `
    <div class="mw-page standings-page standings-page--wc">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Group stage</p>
            <h2 class="mw-heading">Standings</h2>
            <p class="mw-lead">Assign countries to groups A–L (4 per group). Change a country’s group by picking a different group slot.</p>
            <div class="standings-stat-row" aria-label="World Cup groups summary">
              <span class="standings-stat-chip standings-stat-chip--rows"><span class="standings-stat-chip__label">Groups</span><span class="standings-stat-chip__val">${groupIds.length}</span></span>
              <span class="standings-stat-chip standings-stat-chip--filled"><span class="standings-stat-chip__label">Per group</span><span class="standings-stat-chip__val">${groupSize}</span></span>
              <span class="standings-stat-chip standings-stat-chip--teams"><span class="standings-stat-chip__label">Countries</span><span class="standings-stat-chip__val">${teams.length}</span></span>
            </div>
          </div>
          <aside class="mw-hero__aside">
            <div class="mw-hero-preview standings-hero-preview__box standings-hero-preview--wc">
              <span class="mw-hero-preview-label">${esc(leagueName)}</span>
              <strong class="mw-hero-preview-title">${groupIds.length} groups</strong>
              <span class="mw-hero-preview-range">${groupSize} teams each</span>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--standings" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--standings" aria-hidden="true"></div>
          <div>
            <h3>Group standings</h3>
            <p>Countries are chosen from the <strong>Teams</strong> list. Save when all groups are set.</p>
          </div>
        </div>
        <div class="standings-filter-bar">
          <div class="row g-2 g-md-3">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
          </div>
        </div>
        <div class="row g-3 wc-groups-grid">${sections}</div>
        <div class="standings-form-footer">
          <button type="button" class="mw-btn-primary standings-save-btn" id="btnSaveStandings">Save group standings</button>
        </div>
      </section>
    </div>
  `;
}

function scorersRows(leagueId) {
  return state().topScorers.find((x) => x.leagueId === leagueId)?.rows ?? [];
}

function transfersBlock(leagueId) {
  const block = state().transfers?.find((x) => x.leagueId === leagueId);
  return typeof FCDataStore !== "undefined"
    ? FCDataStore.normalizeTransfersBlock(block ?? { leagueId })
    : { leagueId, in: [], out: [], promoted: [], loanReturn: [], loanRecall: [] };
}

function transferDirectionIncoming(mode) {
  return mode === "in" || mode === "loanReturn" || mode === "promoted";
}

function transferDateToInputValue(dateStr) {
  const s = String(dateStr ?? "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = Date.parse(s);
  if (Number.isNaN(parsed)) return "";
  const d = new Date(parsed);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function transferDateFromInputValue(iso) {
  const s = String(iso ?? "").trim();
  if (!s) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(`${s}T12:00:00`);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function transferDateSortTs(dateStr) {
  const s = String(dateStr ?? "").trim();
  if (!s) return 0;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : transferDateToInputValue(s);
  if (!iso) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? 0 : t;
  }
  const t = Date.parse(`${iso}T12:00:00`);
  return Number.isNaN(t) ? 0 : t;
}

function sortTransfersNewestFirst(rows) {
  return [...(rows ?? [])].sort((a, b) => transferDateSortTs(b?.date) - transferDateSortTs(a?.date));
}

function transferCardDateSortTs(card) {
  const iso = transferCardInputValue(card, ".tr-date");
  if (iso) return transferDateSortTs(iso);
  const label = card?.querySelector(".transfers-card__fact--date")?.textContent?.trim() ?? "";
  return transferDateSortTs(label);
}

function sortTransferSectionByDate(tableId) {
  const list = $(`#${tableId}`);
  if (!list) return 0;
  const cards = [...list.querySelectorAll(":scope > .transfers-card")];
  if (cards.length < 2) return cards.length;
  cards.sort((a, b) => transferCardDateSortTs(b) - transferCardDateSortTs(a));
  const empty = list.querySelector(":scope > .transfers-empty-row");
  for (const card of cards) list.appendChild(card);
  if (empty) list.appendChild(empty);
  stashTransferEditsFromDom();
  return cards.length;
}

/** Prefer the visible panel on new DB/manual cards so hidden sibling fields are not read. */
function transferCardActiveRoot(card) {
  if (!card) return null;
  const manual = card.querySelector(".tr-manual-panel");
  const db = card.querySelector(".tr-db-panel");
  if (manual && !manual.classList.contains("admin-hidden")) return manual;
  if (db && !db.classList.contains("admin-hidden")) return db;
  return card;
}

function transferCardQuery(card, selector) {
  const root = transferCardActiveRoot(card) || card;
  return root?.querySelector(selector) ?? null;
}

function transferCardInputValue(card, selector) {
  return transferCardQuery(card, selector)?.value?.trim() ?? "";
}

function transfersForTeam(leagueId, teamId) {
  const team = state().teams.find((t) => t.id === teamId);
  const club = team?.name ?? "";
  const block = transfersBlock(leagueId);
  const match = (t) => transferRowBelongsToTeam(leagueId, teamId, t);
  return {
    in: (block.in ?? []).filter(match),
    out: (block.out ?? []).filter(match),
    promoted: (block.promoted ?? []).filter(match),
    loanReturn: (block.loanReturn ?? []).filter(match),
    loanRecall: (block.loanRecall ?? []).filter(match),
  };
}

/** Trust the saved club stamp — rows stay valid after squad changes (recall, transfer out, etc.). */
function transferRowBelongsToTeam(leagueId, teamId, row) {
  const team = state().teams.find((t) => t.id === teamId);
  const club = team?.name ?? "";
  return Boolean(row?.player && row.club === club);
}

function mergeTeamTransfersIntoLeague(leagueId, teamId, teamLists) {
  const teamName = state().teams.find((t) => t.id === teamId)?.name ?? "";
  const block = transfersBlock(leagueId);
  const keys = FCDataStore?.TRANSFER_LIST_KEYS ?? ["in", "out", "promoted", "loanReturn", "loanRecall"];
  const stamp = (rows) => rows.map((t) => ({ ...t, club: teamName }));
  const merged = { leagueId };
  for (const key of keys) {
    const others = (block[key] ?? []).filter((t) => t.club !== teamName);
    merged[key] = [...others, ...stamp(teamLists[key] ?? [])];
  }
  return merged;
}

function rosterPlayerByName(teamId, name) {
  const n = stripCaptainSuffix(String(name ?? "").trim());
  if (!n || !teamId) return null;
  return (
    playersForTeam(teamId).find((p) => stripCaptainSuffix(p.name) === n || p.name === n) ?? null
  );
}

function nextSquadShirtNumber(teamId) {
  const nums = playersForTeam(teamId)
    .map((p) => Number(p.number))
    .filter((n) => Number.isFinite(n));
  return nums.length ? Math.max(...nums) + 1 : 1;
}

function stashTmTransferSquadPrefill(row) {
  const player = String(row?.player ?? "").trim();
  if (!player || typeof TransfermarktSync === "undefined") return;
  const pos = String(row?.pos ?? "").trim().toUpperCase();
  const role = String(row?.role ?? "").trim().toUpperCase();
  const nationality = String(row?.nationality ?? "").trim();
  if (!pos && !role && !nationality) return;
  tmTransferSquadPrefillByName.set(TransfermarktSync.normalizeNameKey(player), {
    name: player,
    pos,
    role,
    nationality,
  });
}

function lookupTmTransferSquadPrefill(playerName) {
  const name = String(playerName ?? "").trim();
  if (!name || typeof TransfermarktSync === "undefined") return null;
  const key = TransfermarktSync.normalizeNameKey(name);
  if (tmTransferSquadPrefillByName.has(key)) return tmTransferSquadPrefillByName.get(key);
  for (const entry of tmTransferSquadPrefillByName.values()) {
    if (TransfermarktSync.namesLooselyMatch?.(name, entry.name)) return entry;
  }
  return null;
}

function transferSquadDetailsHtml(teamId, playerName) {
  const name = String(playerName ?? "").trim();
  const sample = teamId ? playersForTeam(teamId).find((p) => p.nationality?.trim()) : null;
  const prefill = lookupTmTransferSquadPrefill(name);
  const suggestedNat = prefill?.nationality || sample?.nationality?.trim() || "";
  const suggestedPos = prefill?.pos || "";
  const suggestedRole = prefill?.role || "";
  return `
    <div class="tr-squad-details admin-hidden" aria-label="Squad details for ${esc(name || "player")}">
      <p class="tr-squad-details-lead">Complete roster details before adding to the squad.</p>
      <div class="tr-squad-details-grid">
        <label class="tr-squad-field">
          <span class="tr-squad-label"># <span class="admin-muted">(opt.)</span></span>
          <input class="tr-squad-num transfers-input mw-input" type="number" min="1" max="99" value="" placeholder="—" title="Optional — leave blank if unknown" />
        </label>
        <label class="tr-squad-field">
          <span class="tr-squad-label">Pos</span>
          <input class="tr-squad-pos transfers-input mw-input" placeholder="GK/DF/MF/FW" value="${esc(suggestedPos)}" />
        </label>
        <label class="tr-squad-field">
          <span class="tr-squad-label">Role</span>
          <input class="tr-squad-role transfers-input mw-input" placeholder="CB, CM, CF…" value="${esc(suggestedRole)}" />
        </label>
        <label class="tr-squad-field tr-squad-field--wide">
          <span class="tr-squad-label">Country</span>
          <input class="tr-squad-nat transfers-input mw-input" value="${esc(suggestedNat)}" placeholder="Nationality" list="trNationalityList" autocomplete="off" />
        </label>
      </div>
      <div class="tr-squad-details-actions">
        <button type="button" class="mw-btn-primary tr-squad-confirm">Add to squad</button>
        <button type="button" class="mw-btn-ghost tr-squad-cancel">Cancel</button>
      </div>
    </div>`;
}

function transferPlayerFieldHtml(mode, teamId, playerName) {
  const name = String(playerName ?? "").trim();
  const onSquad = Boolean(teamId && name && rosterPlayerByName(teamId, name));
  const isIncoming = transferDirectionIncoming(mode);
  const btnLabel = isIncoming ? (onSquad ? "Already on squad" : "Add to squad") : onSquad ? "Remove from squad" : "Not on squad";
  const disabled = isIncoming ? !name || onSquad : !name || !onSquad;
  const detailsHtml = isIncoming && !onSquad ? transferSquadDetailsHtml(teamId, name) : "";
  return `
    <div class="tr-player-field">
      <input class="tr-player transfers-input mw-input" value="${esc(name)}" placeholder="Player name" aria-label="Player" />
      <button type="button" class="mw-btn-ghost tr-roster-btn ${isIncoming ? "tr-add-squad" : "tr-remove-squad"}" title="${esc(btnLabel)}"${disabled ? " disabled" : ""}>${isIncoming ? "+ Squad" : "− Squad"}</button>
      ${detailsHtml}
    </div>`;
}

function syncTransferRosterBtn(row, teamId, mode) {
  if (!row) return;
  const input = transferCardQuery(row, ".tr-player");
  const btn = transferCardQuery(row, ".tr-roster-btn") || row.querySelector(".tr-roster-btn");
  const details = transferCardQuery(row, ".tr-squad-details") || row.querySelector(".tr-squad-details");
  if (!input || !btn) return;
  const name = input.value.trim();
  const onSquad = Boolean(name && rosterPlayerByName(teamId, name));
  const isIncoming = transferDirectionIncoming(mode);
  if (isIncoming) {
    btn.disabled = !name || onSquad;
    btn.textContent = onSquad ? "On squad" : "+ Squad";
    btn.title = onSquad ? "Already on squad" : "Add to squad — fill in number, position, role, country";
    if (onSquad) {
      details?.classList.add("admin-hidden");
      btn.classList.remove("admin-hidden");
    }
  } else {
    btn.disabled = !name || !onSquad;
    btn.textContent = "− Squad";
    btn.title = onSquad ? "Remove from squad" : "Not on squad";
  }
  syncTransferSquadStatus(row, teamId, mode);
}

function transferSquadStatusInfo(teamId, playerName, mode) {
  const name = String(playerName ?? "").trim();
  if (!name) {
    return {
      state: "empty",
      label: "Enter a player name",
      done: false,
      onSquad: false,
    };
  }
  const onSquad = Boolean(teamId && rosterPlayerByName(teamId, name));
  const isIncoming = transferDirectionIncoming(mode);
  if (isIncoming) {
    return onSquad
      ? { state: "on", label: "On squad", done: true, onSquad: true }
      : { state: "missing", label: "Not on squad — use + Squad", done: false, onSquad: false };
  }
  return onSquad
    ? { state: "still", label: "Still on squad — use − Squad", done: false, onSquad: true }
    : { state: "off", label: "Removed from squad", done: true, onSquad: false };
}

function transferSquadStatusIconSvg(state) {
  if (state === "on" || state === "off") {
    // Check mark — expected roster action done
    return `<svg class="transfers-card__squad-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`;
  }
  if (state === "still") {
    // Person still present — needs removal
    return `<svg class="transfers-card__squad-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="17" y1="8" x2="22" y2="13"/><line x1="22" y1="8" x2="17" y2="13"/></svg>`;
  }
  if (state === "missing") {
    // Person with plus — needs add
    return `<svg class="transfers-card__squad-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>`;
  }
  return `<svg class="transfers-card__squad-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>`;
}

function transferSquadStatusChipLabel(state) {
  if (state === "on") return "On squad";
  if (state === "missing") return "Add to squad";
  if (state === "still") return "Still on squad";
  if (state === "off") return "Off squad";
  return "No name";
}

function transferSquadStatusHtml(teamId, playerName, mode) {
  const info = transferSquadStatusInfo(teamId, playerName, mode);
  const tone = info.state === "empty" ? "empty" : info.done ? "done" : "needed";
  const chip = transferSquadStatusChipLabel(info.state);
  return `<span class="transfers-card__squad-status transfers-card__squad-status--${tone} transfers-card__squad-status--${info.state}" title="${esc(info.label)}" aria-label="${esc(info.label)}">${transferSquadStatusIconSvg(info.state)}<span class="transfers-card__squad-label">${esc(chip)}</span></span>`;
}

function syncTransferSquadStatus(row, teamId, mode) {
  if (!row) return;
  const el = row.querySelector(".transfers-card__squad-status");
  if (!el) return;
  const name = transferCardInputValue(row, ".tr-player");
  const next = document.createElement("template");
  next.innerHTML = transferSquadStatusHtml(teamId ?? transferTeamFilter, name, mode || row.getAttribute("data-dir") || "in").trim();
  const fresh = next.content.firstElementChild;
  if (fresh) el.replaceWith(fresh);
}

function openTransferSquadForm(row, teamId) {
  const name = transferCardInputValue(row, ".tr-player");
  if (!teamId) return toast("Choose a club first");
  if (!name) return toast("Enter a player name first");
  if (rosterPlayerByName(teamId, name)) return toast("Player is already on the squad");

  let details = row?.querySelector(".tr-squad-details");
  if (!details) {
    row?.querySelector(".tr-player-field")?.insertAdjacentHTML("beforeend", transferSquadDetailsHtml(teamId, name));
    details = row?.querySelector(".tr-squad-details");
  }
  if (!details) return;

  const prefill = lookupTmTransferSquadPrefill(name);
  if (prefill) {
    const posInput = details.querySelector(".tr-squad-pos");
    const roleInput = details.querySelector(".tr-squad-role");
    const natInput = details.querySelector(".tr-squad-nat");
    if (posInput && prefill.pos && !String(posInput.value ?? "").trim()) posInput.value = prefill.pos;
    if (roleInput && prefill.role && !String(roleInput.value ?? "").trim()) roleInput.value = prefill.role;
    if (natInput && prefill.nationality && !String(natInput.value ?? "").trim()) {
      natInput.value = prefill.nationality;
    }
  }

  details.classList.remove("admin-hidden");
  row?.querySelector(".tr-add-squad")?.classList.add("admin-hidden");
  details.querySelector(".tr-squad-pos")?.focus();
}

function closeTransferSquadForm(row) {
  const details = row?.querySelector(".tr-squad-details");
  details?.classList.add("admin-hidden");
  row?.querySelector(".tr-add-squad")?.classList.remove("admin-hidden");
}

function readTransferSquadDetails(row) {
  const details = row?.querySelector(".tr-squad-details");
  return {
    number: details?.querySelector(".tr-squad-num")?.value ?? "",
    pos: details?.querySelector(".tr-squad-pos")?.value?.trim() ?? "",
    role: details?.querySelector(".tr-squad-role")?.value?.trim() ?? "",
    nationality: details?.querySelector(".tr-squad-nat")?.value?.trim() ?? "",
  };
}

function addTransferPlayerToSquad(teamId, playerName, details = {}) {
  const name = stripCaptainSuffix(String(playerName ?? "").trim());
  if (!teamId) return toast("Choose a club first");
  if (!name) return toast("Enter a player name first");
  if (rosterPlayerByName(teamId, name)) return toast("Player is already on the squad");

  const parsedNum = parseOptionalJerseyNumber(details.number);
  if (!parsedNum.ok) return toast(parsedNum.error);
  const number = parsedNum.number;
  const pos = String(details.pos ?? "").trim().toUpperCase();
  const role = String(details.role ?? "").trim().toUpperCase();
  const nationality = String(details.nationality ?? "").trim();

  if (number != null && playersForTeam(teamId).some((p) => Number(p.number) === number)) {
    return toast(`Jersey #${number} is already used on this squad`);
  }
  if (!pos) return toast("Enter position (GK, DF, MF, or FW)");
  if (!["GK", "DF", "MF", "FW"].includes(pos)) return toast("Position must be GK, DF, MF, or FW");
  if (!role) return toast("Enter role (e.g. CB, CM, CF)");
  if (!nationality) return toast("Enter nationality / country");

  let flag = "";
  if (typeof NationalityFlags !== "undefined") flag = NationalityFlags.getFlag(nationality) || "";

  const maxOrder = playersForTeam(teamId).reduce((m, p) => Math.max(m, p.sortOrder ?? -1), -1);
  const player = {
    id: FCDataStore.makePlayerId(teamId, number, name),
    teamId,
    name,
    pos,
    role,
    flag,
    nationality,
    sortOrder: maxOrder + 1,
  };
  if (number != null) player.number = number;
  FCDataStore.upsertPlayer(player);
  syncToAppArrays();
  toast(number != null ? `${name} added to squad (#${number})` : `${name} added to squad`);
  saveTransfersFromDom({ silent: true });
  return true;
}

function removeTransferPlayerFromSquad(teamId, playerName) {
  const name = String(playerName ?? "").trim();
  if (!teamId) return toast("Choose a club first");
  if (!name) return toast("Enter a player name first");
  const player = rosterPlayerByName(teamId, name);
  if (!player) return toast("Player not found on this squad");
  if (!confirm(`Remove ${player.name} from the squad?`)) return;
  FCDataStore.removePlayer(player.id);
  syncToAppArrays();
  toast(`${player.name} removed from squad`);
  saveTransfersFromDom({ silent: true });
}

const ADMIN_TRANSFER_SECTIONS = [
  {
    key: "in",
    title: "Transfers In",
    hint: "External signings only. Academy / U21 promotions belong in <strong>Promoted</strong>. Prefer <strong>Yes, player exists</strong> to pick League → Team → Player (moves the roster and creates the paired Transfer Out). Or enter manually and use <strong>+ Squad</strong>.",
    tableId: "transfersInTable",
    btnId: "btnAddTransferIn",
    btnLabel: "+ In",
    clubHeader: "From",
    clubPlaceholder: "Previous club",
    feePlaceholder: "€5m / Free",
    showFee: true,
  },
  {
    key: "promoted",
    title: "Promoted",
    hint: "Players stepped up from this club’s academy, U21, or B team (not a market transfer). Use <strong>+ Squad</strong> and complete number, position, role, and country before adding.",
    tableId: "transfersPromotedTable",
    btnId: "btnAddTransferPromoted",
    btnLabel: "+ Promoted",
    clubHeader: "From",
    clubPlaceholder: "Academy / U21 / B team",
    feePlaceholder: "Internal",
    showFee: true,
  },
  {
    key: "out",
    title: "Transfers Out",
    hint: "Prefer <strong>Yes, player exists</strong> to pick the player and destination (moves the roster and creates the paired Transfer In). Or enter manually and use <strong>− Squad</strong>.",
    tableId: "transfersOutTable",
    btnId: "btnAddTransferOut",
    btnLabel: "+ Out",
    clubHeader: "To",
    clubPlaceholder: "Destination club",
    feePlaceholder: "€5m / Loan / Released",
    showFee: true,
  },
  {
    key: "loanReturn",
    title: "Loan Return",
    hint: "Prefer <strong>Yes, player exists</strong> to pick the player at the loan club (returns them here and creates the paired Recall). Or enter manually and use <strong>+ Squad</strong>.",
    tableId: "transfersLoanReturnTable",
    btnId: "btnAddTransferLoanReturn",
    btnLabel: "+ Loan Return",
    clubHeader: "From",
    clubPlaceholder: "Loan club",
    showFee: false,
  },
  {
    key: "loanRecall",
    title: "Recall",
    hint: "Prefer <strong>Yes, player exists</strong> to pick the player and parent club (moves them back and creates the paired Loan Return). Or enter manually and use <strong>− Squad</strong>.",
    tableId: "transfersLoanRecallTable",
    btnId: "btnAddTransferLoanRecall",
    btnLabel: "+ Recall",
    clubHeader: "To",
    clubPlaceholder: "Parent club",
    showFee: false,
  },
];

function transferCategoryLabel(key) {
  return (
    ADMIN_TRANSFER_SECTIONS.find((section) => section.key === key)?.title ??
    String(key ?? "")
  );
}

function tmTransferSuggestionKey(category, row) {
  const nameKey =
    typeof TransfermarktSync !== "undefined"
      ? TransfermarktSync.normalizeNameKey(row?.player)
      : String(row?.player ?? "").toLowerCase().trim();
  return `${category}:${nameKey}`;
}

function tmTransferLocalRowKey(category, local) {
  const id = String(local?.id ?? "").trim();
  if (id) return `${category}:id:${id}`;
  return tmTransferSuggestionKey(category, local);
}

function tmTransferUpdateKey(item) {
  return `update:${tmTransferLocalRowKey(item.category ?? item.local?.category, item.local)}`;
}

function tmTransferMoveKey(item) {
  return `move:${item.fromCategory}:${item.toCategory}:${tmTransferLocalRowKey(item.fromCategory, item.local)}`;
}

function transferPlayersMatch(a, b) {
  if (!a || !b) return false;
  if (typeof TransfermarktSync === "undefined") {
    return String(a).toLowerCase().trim() === String(b).toLowerCase().trim();
  }
  return (
    TransfermarktSync.normalizeNameKey(a) === TransfermarktSync.normalizeNameKey(b) ||
    Boolean(TransfermarktSync.namesLooselyMatch?.(a, b))
  );
}

function tmTransferCollectEntries(kind) {
  if (!tmTransferSyncState?.diff?.byCategory) return [];
  const entries = [];
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    for (const item of tmTransferSyncState.diff.byCategory[section.key]?.[kind] ?? []) {
      if (kind === "toAdd" || kind === "toRemove") {
        entries.push({
          category: section.key,
          row: item,
          key: tmTransferSuggestionKey(section.key, item),
        });
        continue;
      }
      if (kind === "toUpdate") {
        entries.push({
          ...item,
          category: section.key,
          row: item.tm,
          key: tmTransferUpdateKey(item),
        });
        continue;
      }
      entries.push({
        ...item,
        category: section.key,
        row: item.tm,
        key: tmTransferMoveKey(item),
      });
    }
  }
  return entries;
}

function tmTransferKindIgnoredSet(kind) {
  if (!tmTransferSyncState) return new Set();
  const field =
    kind === "toAdd"
      ? "ignoredAdd"
      : kind === "toRemove"
        ? "ignoredRemove"
        : kind === "toUpdate"
          ? "ignoredUpdate"
          : "ignoredMove";
  if (!tmTransferSyncState[field]) tmTransferSyncState[field] = new Set();
  return tmTransferSyncState[field];
}

function tmTransferDiffEntries(kind) {
  const ignored = tmTransferKindIgnoredSet(kind);
  return tmTransferCollectEntries(kind).filter((entry) => !ignored.has(entry.key));
}

const TM_TRANSFER_REMARK_KINDS = [
  ["toAdd", "add"],
  ["toUpdate", "update"],
  ["toReclassify", "move"],
  ["toRemove", "remove"],
];

function tmTransferRemarkEntries() {
  const out = [];
  for (const [kind, remarkKind] of TM_TRANSFER_REMARK_KINDS) {
    const ignored = tmTransferKindIgnoredSet(kind);
    for (const entry of tmTransferCollectEntries(kind)) {
      if (ignored.has(entry.key)) out.push({ ...entry, remarkKind });
    }
  }
  return out;
}

const TM_TRANSFER_SKIP_STORE = "fc_tm_transfer_skip_v1";

function readTmTransferSkipStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(TM_TRANSFER_SKIP_STORE) || "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function tmTransferSkipLists(rec) {
  const list = (key) => (Array.isArray(rec?.[key]) ? rec[key].filter(Boolean) : []);
  return { add: list("add"), remove: list("remove"), update: list("update"), move: list("move") };
}

function tmTransferSkipBucket(rec, windowKey) {
  const win = windowKey === "winter" ? "winter" : "summer";
  if (rec?.summer || rec?.winter) return tmTransferSkipLists(rec[win]);
  if (win === "summer") return tmTransferSkipLists(rec);
  return { add: [], remove: [], update: [], move: [] };
}

function tmTransferSkipRecord(teamId, season, windowKey = transferEditorWindow) {
  const rec = readTmTransferSkipStore()[teamId]?.[String(season)];
  return tmTransferSkipBucket(rec, windowKey);
}

function writeTmTransferSkipRecord(teamId, season, windowKey, rec) {
  if (!teamId) return;
  const store = readTmTransferSkipStore();
  const seasonKey = String(season);
  const prev = store[teamId]?.[seasonKey];
  const clean = (src) => ({
    add: [...new Set(src?.add ?? [])].filter(Boolean),
    remove: [...new Set(src?.remove ?? [])].filter(Boolean),
    update: [...new Set(src?.update ?? [])].filter(Boolean),
    move: [...new Set(src?.move ?? [])].filter(Boolean),
  });
  const win = windowKey === "winter" ? "winter" : "summer";
  const nextSeason = {
    summer: clean(win === "summer" ? rec : tmTransferSkipBucket(prev, "summer")),
    winter: clean(win === "winter" ? rec : tmTransferSkipBucket(prev, "winter")),
  };
  const empty = (bucket) =>
    !bucket.add.length && !bucket.remove.length && !bucket.update.length && !bucket.move.length;
  if (!store[teamId] || typeof store[teamId] !== "object") store[teamId] = {};
  if (empty(nextSeason.summer) && empty(nextSeason.winter)) {
    delete store[teamId][seasonKey];
    if (!Object.keys(store[teamId]).length) delete store[teamId];
  } else {
    store[teamId][seasonKey] = nextSeason;
  }
  try {
    localStorage.setItem(TM_TRANSFER_SKIP_STORE, JSON.stringify(store));
  } catch {
    /* quota */
  }
}

function persistTmTransferSkipsFromState() {
  if (!tmTransferSyncState?.teamId) return;
  writeTmTransferSkipRecord(tmTransferSyncState.teamId, tmTransferSyncState.season, transferEditorWindow, {
    add: [...tmTransferKindIgnoredSet("toAdd")],
    remove: [...tmTransferKindIgnoredSet("toRemove")],
    update: [...tmTransferKindIgnoredSet("toUpdate")],
    move: [...tmTransferKindIgnoredSet("toReclassify")],
  });
}

function restoreTmTransferSkipsIntoState() {
  if (!tmTransferSyncState?.teamId) return;
  const rec = tmTransferSkipRecord(
    tmTransferSyncState.teamId,
    tmTransferSyncState.season,
    transferEditorWindow,
  );
  const keep = (kind, keys) => {
    const live = new Set(tmTransferCollectEntries(kind).map((entry) => entry.key));
    return new Set(keys.filter((key) => live.has(key)));
  };
  const storedCount = rec.add.length + rec.remove.length + rec.update.length + rec.move.length;
  const nextAdd = keep("toAdd", rec.add);
  const nextRemove = keep("toRemove", rec.remove);
  const nextUpdate = keep("toUpdate", rec.update);
  const nextMove = keep("toReclassify", rec.move);
  const keptCount = nextAdd.size + nextRemove.size + nextUpdate.size + nextMove.size;
  if (storedCount && !keptCount) return;
  tmTransferSyncState.ignoredAdd = nextAdd;
  tmTransferSyncState.ignoredRemove = nextRemove;
  tmTransferSyncState.ignoredUpdate = nextUpdate;
  tmTransferSyncState.ignoredMove = nextMove;
  persistTmTransferSkipsFromState();
}

const TM_TRANSFER_CAT_FILTERS = [
  { key: "all", label: "All" },
  { key: "in", label: "Transfer In" },
  { key: "promoted", label: "Promoted" },
  { key: "out", label: "Transfer Out" },
  { key: "loanReturn", label: "Loan Return" },
  { key: "loanRecall", label: "Recall" },
];

function tmTransferEntryInCategory(entry, cat = tmTransferCategoryFilter) {
  if (!cat || cat === "all") return true;
  return entry?.category === cat || entry?.fromCategory === cat || entry?.toCategory === cat;
}

function tmTransferVisibleEntries(kind) {
  return tmTransferDiffEntries(kind).filter((entry) => tmTransferEntryInCategory(entry));
}

function tmTransferSuggestionMeta(entry) {
  const row = entry.row ?? {};
  return [
    transferCategoryLabel(entry.category),
    row.otherClub || "",
    row.fee || "",
    row.date ? transferDateFromInputValue(row.date) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function tmTransferUpdateMeta(entry) {
  const tm = entry.tm ?? entry.row ?? {};
  const changes = (entry.changes ?? []).join(", ");
  return [
    transferCategoryLabel(entry.category),
    tm.otherClub || "",
    tm.fee || "",
    tm.date ? transferDateFromInputValue(tm.date) : "",
    changes ? `update ${changes}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function tmTransferMoveMeta(entry) {
  const tm = entry.tm ?? entry.row ?? {};
  return [
    `${transferCategoryLabel(entry.fromCategory)} → ${transferCategoryLabel(entry.toCategory)}`,
    tm.otherClub || "",
    tm.fee || "",
    tm.date ? transferDateFromInputValue(tm.date) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function tmTransferSyncStatusHtml(team) {
  if (!team) return `<span class="players-tm-sync__hint admin-muted">Select a club first.</span>`;
  if (!tmSyncAvailableForTeam(team)) {
    return `<span class="players-tm-sync__hint admin-muted">Paste and save the club’s Transfermarkt link above.</span>`;
  }
  if (!tmSyncLocalProxyReady()) {
    return `<span class="players-tm-sync__hint admin-muted">Use <strong>serve.bat</strong> on your computer — Transfermarkt comparison cannot run on phone / GitHub Pages.</span>`;
  }
  if (!tmTransferSyncState) {
    return `<span class="players-tm-sync__hint admin-muted">Compare this editor with Transfermarkt for the selected season.</span>`;
  }
  const addCount = tmTransferDiffEntries("toAdd").length;
  const removeCount = tmTransferDiffEntries("toRemove").length;
  const updateCount = tmTransferDiffEntries("toUpdate").length;
  const moveCount = tmTransferDiffEntries("toReclassify").length;
  const diff = tmTransferSyncState.diff;
  const parts = [
    `${diff.tmTotal} on Transfermarkt`,
    `${diff.localTotal} in Squad Central`,
    `${diff.matched} matched`,
  ];
  if (addCount) parts.push(`${addCount} to add`);
  if (updateCount) parts.push(`${updateCount} to sync`);
  if (moveCount) parts.push(`${moveCount} to move`);
  if (removeCount) parts.push(`${removeCount} to remove`);
  const skipped = tmTransferRemarkEntries().length;
  if (skipped) parts.push(`${skipped} checked, skip for now`);
  return `<span class="players-tm-sync__hint">${esc(parts.join(" · "))}</span>`;
}

function tmTransferSyncPanelHtml(team) {
  if (!team) return "";
  if (tmTransferSyncState?.teamId !== team.id) {
    tmTransferSyncState = null;
    tmTransferSearchQuery = "";
    tmTransferResultView = "fetch";
  } else if (tmTransferSyncState) {
    restoreTmTransferSkipsIntoState();
  }
  const localReady = tmSyncLocalProxyReady();
  const canRefresh = localReady && tmSyncAvailableForTeam(team);
  const addEntries = tmTransferDiffEntries("toAdd");
  const removeEntries = tmTransferDiffEntries("toRemove");
  const updateEntries = tmTransferDiffEntries("toUpdate");
  const moveEntries = tmTransferDiffEntries("toReclassify");
  const hasOpen =
    addEntries.length || removeEntries.length || updateEntries.length || moveEntries.length;
  const suggestionHtml = (entry, kind, { remarked = false } = {}) => {
    const itemClass =
      kind === "add"
        ? "add"
        : kind === "remove"
          ? "remove"
          : kind === "update"
            ? "update"
            : "move";
    const meta =
      kind === "update"
        ? tmTransferUpdateMeta(entry)
        : kind === "move"
          ? tmTransferMoveMeta(entry)
          : tmTransferSuggestionMeta(entry);
    const label =
      kind === "add" ? "Add" : kind === "remove" ? "Remove" : kind === "update" ? "Sync" : "Move";
    const btnClass =
      kind === "add"
        ? "mw-btn-primary"
        : kind === "remove"
          ? "mw-btn-danger"
          : "mw-btn-ghost";
    const dataAttr =
      kind === "add"
        ? "data-tm-transfer-add"
        : kind === "remove"
          ? "data-tm-transfer-remove"
          : kind === "update"
            ? "data-tm-transfer-sync"
            : "data-tm-transfer-move";
    const ignoreAttr =
      kind === "add"
        ? "data-tm-transfer-ignore-add"
        : kind === "remove"
          ? "data-tm-transfer-ignore-remove"
          : kind === "update"
            ? "data-tm-transfer-ignore-update"
            : "data-tm-transfer-ignore-move";
    const playerName = entry.local?.player || entry.row?.player || "";
    const searchHay = `${playerName} ${meta}`.toLowerCase();
    return `
    <li class="players-tm-sync__item players-tm-sync__item--${itemClass}" data-tm-search="${esc(searchHay)}">
      <div class="players-tm-sync__copy">
        <strong>${esc(playerName)}</strong>
        <span class="players-tm-sync__meta">${esc(meta)}</span>
      </div>
      <div class="players-tm-sync__actions">
        <button type="button" class="${btnClass} players-tm-sync__apply" ${dataAttr}="${esc(entry.key)}">${label}</button>
        ${
          remarked
            ? `<button type="button" class="mw-btn-ghost players-tm-sync__apply" data-tm-transfer-undo="${esc(entry.key)}" data-tm-transfer-undo-kind="${esc(kind)}">Undo</button>`
            : `<button type="button" class="players-tm-sync__dismiss" ${ignoreAttr}="${esc(entry.key)}" title="Checked — leave this out of suggestions until you undo" aria-label="Skip suggestion">Skip</button>`
        }
      </div>
    </li>`;
  };
  const hasResult = Boolean(tmTransferSyncState);
  const remarkEntries = tmTransferRemarkEntries();
  const view = tmTransferResultView === "skip" ? "skip" : "fetch";
  const cat = TM_TRANSFER_CAT_FILTERS.some((item) => item.key === tmTransferCategoryFilter)
    ? tmTransferCategoryFilter
    : "all";
  const catLabel = TM_TRANSFER_CAT_FILTERS.find((item) => item.key === cat)?.label ?? "All";
  const addShown = addEntries.filter((entry) => tmTransferEntryInCategory(entry, cat));
  const removeShown = removeEntries.filter((entry) => tmTransferEntryInCategory(entry, cat));
  const updateShown = updateEntries.filter((entry) => tmTransferEntryInCategory(entry, cat));
  const moveShown = moveEntries.filter((entry) => tmTransferEntryInCategory(entry, cat));
  const remarkShown = remarkEntries.filter((entry) => tmTransferEntryInCategory(entry, cat));
  const openCount =
    addEntries.length + removeEntries.length + updateEntries.length + moveEntries.length;
  const shownOpen = addShown.length + removeShown.length + updateShown.length + moveShown.length;
  const filterPool = view === "skip" ? remarkEntries : [...addEntries, ...removeEntries, ...updateEntries, ...moveEntries];
  const catFilterHtml = hasResult
    ? `<div class="players-tm-sync__cats tm-cat-filter" role="tablist" aria-label="Filter by transfer type">${TM_TRANSFER_CAT_FILTERS.map((item) => {
        const count =
          item.key === "all"
            ? filterPool.length
            : filterPool.filter((entry) => tmTransferEntryInCategory(entry, item.key)).length;
        const on = cat === item.key;
        return `<button type="button" class="players-tm-sync__cat${on ? " is-active" : ""}" data-tm-transfer-cat="${item.key}" role="tab" aria-selected="${on ? "true" : "false"}">${esc(item.label)} <span class="tm-view-count">${count}</span></button>`;
      }).join("")}</div>`
    : "";
  const fetchEmpty = hasResult && !shownOpen
    ? `<p class="players-tm-sync__empty admin-muted mb-0">${
        cat !== "all" && hasOpen
          ? `No fetched rows in ${esc(catLabel)}.`
          : remarkEntries.length
            ? "Nothing left to review. Skipped rows are on the Skipped tab."
            : "No open suggestions — these transfer lists match Transfermarkt."
      }</p>`
    : "";
  const skipEmpty = `<p class="players-tm-sync__empty admin-muted mb-0">${
    cat !== "all" && remarkEntries.length
      ? `No skipped rows in ${esc(catLabel)}.`
      : "Nothing skipped yet. Use Skip on a fetched row to park it here. It stays out of the next compare until you undo or apply it."
  }</p>`;
  const colCount =
    (addShown.length ? 1 : 0) +
    (updateShown.length || moveShown.length ? 1 : 0) +
    (removeShown.length ? 1 : 0);
  const bulkBar =
    view === "fetch" && shownOpen
      ? `<div class="players-tm-sync__bulk">
          ${addShown.length ? `<button type="button" class="mw-btn-primary players-auto-btn" id="btnTmTransferAddAll">Add all (${addShown.length})</button>` : ""}
          ${updateShown.length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmTransferSyncAll">Sync details (${updateShown.length})</button>` : ""}
          ${moveShown.length ? `<button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmTransferMoveAll">Apply moves (${moveShown.length})</button>` : ""}
          ${removeShown.length ? `<button type="button" class="mw-btn-danger players-auto-btn" id="btnTmTransferRemoveAll">Remove all (${removeShown.length})</button>` : ""}
        </div>`
      : "";
  const showSearch = view === "fetch" ? shownOpen > 0 : remarkShown.length > 0;
  const searchBar = showSearch
    ? `<div class="players-search-field transfers-tm-search">
        <div class="players-search-wrap">
          <span class="players-search-icon" aria-hidden="true">⌕</span>
          <input
            id="tmTransferSearch"
            class="players-search-input mw-input"
            type="search"
            placeholder="${view === "skip" ? "Search skipped players…" : "Search fetched players…"}"
            value="${esc(tmTransferSearchQuery)}"
            autocomplete="off"
            enterkeyhint="search"
            aria-label="${view === "skip" ? "Search skipped Transfermarkt rows" : "Search Transfermarkt transfer suggestions"}"
          />
          <button type="button" class="players-search-clear${tmTransferSearchQuery.trim() ? "" : " admin-hidden"}" id="btnClearTmTransferSearch" aria-label="Clear search">×</button>
        </div>
        <p class="players-search-meta admin-muted${tmTransferSearchQuery.trim() ? "" : " admin-hidden"}" id="tmTransferSearchMeta" aria-live="polite"></p>
      </div>`
    : "";
  const middleCol =
    updateShown.length || moveShown.length
      ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Matched — sync / move</h4>
            <ul class="players-tm-sync__list">${[
              ...updateShown.map((entry) => suggestionHtml(entry, "update")),
              ...moveShown.map((entry) => suggestionHtml(entry, "move")),
            ].join("")}</ul>
          </div>`
      : "";

  return `
    <div class="players-tm-sync transfers-tm-sync" id="transfersTmSync">
      <div class="players-tm-sync__link-row transfers-tm-sync__controls">
        <div class="mw-field players-tm-sync__link-field">
          <label for="teamTmTransferUrl">Transfermarkt club link</label>
          <input id="teamTmTransferUrl" class="mw-input admin-url-input players-tm-url" type="url" inputmode="url" placeholder="https://www.transfermarkt.com/…/verein/11" value="${esc(tmUrlValueForTeam(team))}" title="${esc(tmUrlValueForTeam(team) || "Paste a Transfermarkt club URL")}" autocomplete="off" spellcheck="false" />
        </div>
        <button type="button" class="mw-btn-ghost players-auto-btn" id="btnSaveTmTransferUrl">Save link</button>
        <div class="mw-field transfers-tm-sync__season">
          <label for="tmTransferSeason">Season starts</label>
          <input id="tmTransferSeason" class="mw-input" type="number" min="1900" max="2100" step="1" value="${esc(tmTransferSeason)}" aria-describedby="tmTransferSeasonNote" />
        </div>
        <button type="button" class="mw-btn-ghost players-auto-btn" id="btnTmTransferRefresh"${canRefresh ? "" : " disabled"} title="${canRefresh ? "Compare transfers with Transfermarkt" : localReady ? "Save a valid Transfermarkt link first" : "Only available via serve.bat on your computer"}">Compare with Transfermarkt</button>
      </div>
      <p class="mw-field-note admin-muted transfers-tm-sync__season-note" id="tmTransferSeasonNote">Season starts is the Transfermarkt year (2026 = 2026/27). Compare only uses the <strong>${transferEditorWindow === "winter" ? "Winter" : "Summer"}</strong> list selected above, so January moves stay off the summer list.</p>
      <div class="players-tm-sync__head">
        <span class="players-tm-sync__status" id="transfersTmSyncStatus">${tmTransferSyncStatusHtml(team)}</span>
      </div>
      ${
        hasResult
          ? `<div class="nd-view-switch tm-result-switch" role="tablist" aria-label="Transfer compare results">
        <button type="button" class="nd-view-switch__btn${view === "fetch" ? " is-active" : ""}" data-tm-transfer-view="fetch" role="tab" aria-selected="${view === "fetch" ? "true" : "false"}">Fetched <span class="tm-view-count">${openCount}</span></button>
        <button type="button" class="nd-view-switch__btn${view === "skip" ? " is-active" : ""}" data-tm-transfer-view="skip" role="tab" aria-selected="${view === "skip" ? "true" : "false"}">Skipped <span class="tm-view-count">${remarkEntries.length}</span></button>
      </div>
      ${catFilterHtml}`
          : ""
      }
      ${bulkBar}
      ${searchBar}
      <div class="players-tm-sync__body${hasResult ? "" : " admin-hidden"}">
        ${
          view === "skip"
            ? remarkShown.length
              ? `<section class="tm-remark tm-remark--tab"><p class="tm-remark__lead">These stay out of Fetched on the next compare. Apply one here, or undo to send it back.</p><ul class="players-tm-sync__list" id="tmTransferRemarkList">${remarkShown.map((entry) => suggestionHtml(entry, entry.remarkKind, { remarked: true })).join("")}</ul></section>`
              : skipEmpty
            : shownOpen
            ? `<div class="players-tm-sync__cols${colCount >= 3 ? " players-tm-sync__cols--3" : ""}">
          ${
            addShown.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">On Transfermarkt — add here</h4>
            <ul class="players-tm-sync__list" id="tmTransferAddList">${addShown.map((entry) => suggestionHtml(entry, "add")).join("")}</ul>
            <p class="players-tm-sync__none admin-muted admin-hidden" id="tmTransferSearchEmpty">No players match your search.</p>
          </div>`
              : ""
          }
          ${middleCol}
          ${
            removeShown.length
              ? `<div class="players-tm-sync__col">
            <h4 class="players-tm-sync__title">Only in Squad Central — remove here</h4>
            <ul class="players-tm-sync__list">${removeShown.map((entry) => suggestionHtml(entry, "remove")).join("")}</ul>
          </div>`
              : ""
          }
        </div>`
            : fetchEmpty
        }
      </div>
    </div>`;
}

function applyTmTransferSearch() {
  const root = $("#transfersTmSync");
  if (!root) return;
  const q = tmTransferSearchQuery.trim().toLowerCase();
  const items = root.querySelectorAll(".players-tm-sync__item[data-tm-search]");
  let visible = 0;
  for (const item of items) {
    const hay = item.getAttribute("data-tm-search") ?? "";
    const show = !q || hay.includes(q);
    item.classList.toggle("admin-hidden", !show);
    if (show) visible += 1;
  }

  const meta = $("#tmTransferSearchMeta");
  if (meta) {
    meta.textContent = q ? `${visible} of ${items.length} suggestions` : "";
    meta.classList.toggle("admin-hidden", !q);
  }

  const clearBtn = $("#btnClearTmTransferSearch");
  if (clearBtn) clearBtn.classList.toggle("admin-hidden", !q);

  const addList = $("#tmTransferAddList");
  const addEmpty = $("#tmTransferSearchEmpty");
  if (addEmpty && addList) {
    const addVisible = [...addList.querySelectorAll(".players-tm-sync__item")].filter(
      (el) => !el.classList.contains("admin-hidden"),
    ).length;
    addEmpty.classList.toggle("admin-hidden", !q || addVisible > 0);
  }
}

function transferTeamKey(leagueId, teamId) {
  return `${leagueId}|${teamId}`;
}

function transferRowKey(row) {
  const id = String(row?.id ?? "").trim();
  if (id) return `id:${id}`;
  const player = stripCaptainSuffix(String(row?.player ?? "").trim());
  const other = String(row?.otherClub ?? "").trim();
  return `p:${player}|o:${other}`;
}

function mergeTransferDirectionLists(storeRows, cachedRows, leagueId, teamId) {
  const teamName = state().teams.find((t) => t.id === teamId)?.name ?? "";
  const store = storeRows ?? [];
  const cached = (cachedRows ?? [])
    .map((row) => (row?.club ? row : teamName ? { ...row, club: teamName } : row))
    .filter((row) => transferRowBelongsToTeam(leagueId, teamId, row));
  if (!cached.length) return store;

  const seen = new Set(cached.map(transferRowKey));
  const merged = [...cached];
  for (const row of store) {
    const key = transferRowKey(row);
    if (!seen.has(key)) merged.push(row);
  }
  return merged;
}

function transferListKeys() {
  return FCDataStore?.TRANSFER_LIST_KEYS ?? ["in", "out", "promoted", "loanReturn", "loanRecall"];
}

function transferRowWindow(row) {
  return row?.window === "winter" ? "winter" : "summer";
}

function transferWindowForIsoDate(iso, seasonStart) {
  const match = String(iso ?? "").trim().match(/^(\d{4})-(\d{2})-/);
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const season = Number(seasonStart);
  if (Number.isInteger(season) && year === season + 1 && month >= 1 && month <= 3) return "winter";
  if (Number.isInteger(season) && year === season && month >= 5 && month <= 10) return "summer";
  if (month >= 1 && month <= 3) return "winter";
  return "summer";
}

function fullTransferListsForTeam(leagueId, teamId) {
  const fromStore = transfersForTeam(leagueId, teamId);
  const cached = transferEditsByTeam.get(transferTeamKey(leagueId, teamId));
  const merged = {};
  for (const key of transferListKeys()) {
    const rows = cached
      ? mergeTransferDirectionLists(fromStore[key], cached[key], leagueId, teamId)
      : fromStore[key] ?? [];
    merged[key] = sortTransfersNewestFirst(rows);
  }
  return merged;
}

function filterTransferListsByWindow(lists, windowKey) {
  const win = windowKey === "winter" ? "winter" : "summer";
  const out = {};
  for (const key of transferListKeys()) {
    out[key] = (lists?.[key] ?? []).filter((row) => transferRowWindow(row) === win);
  }
  return out;
}

function stampTransferListsWindow(lists, windowKey) {
  const winter = windowKey === "winter";
  const out = {};
  for (const key of transferListKeys()) {
    out[key] = (lists?.[key] ?? []).map((row) => {
      const next = { ...row };
      if (winter) next.window = "winter";
      else delete next.window;
      return next;
    });
  }
  return out;
}

function replaceTransferWindowSlice(fullLists, windowLists, windowKey) {
  const win = windowKey === "winter" ? "winter" : "summer";
  const stamped = stampTransferListsWindow(windowLists, win);
  const out = {};
  for (const key of transferListKeys()) {
    const kept = (fullLists?.[key] ?? []).filter((row) => transferRowWindow(row) !== win);
    out[key] = sortTransfersNewestFirst([...kept, ...stamped[key]]);
  }
  return out;
}

function transferWindowCounts(leagueId, teamId) {
  const full = fullTransferListsForTeam(leagueId, teamId);
  let summer = 0;
  let winter = 0;
  for (const key of transferListKeys()) {
    for (const row of full[key] ?? []) {
      if (transferRowWindow(row) === "winter") winter += 1;
      else summer += 1;
    }
  }
  return { summer, winter };
}

function filterTmListsToWindow(tmLists, windowKey, season) {
  const win = windowKey === "winter" ? "winter" : "summer";
  const out = {};
  for (const key of transferListKeys()) {
    out[key] = (tmLists?.[key] ?? []).filter((row) => {
      const iso = transferDateToInputValue(row?.date) || String(row?.date ?? "");
      const rowWin = transferWindowForIsoDate(iso, season);
      if (!rowWin) return win === "summer";
      return rowWin === win;
    });
  }
  return out;
}

function stashTransferEditsFromDom() {
  if (!transferTeamFilter || leagueFilter === "worldcup" || !$("#transfersInTable")) return;
  const sel = $("#transferTeamFilter");
  if (sel && sel.value !== transferTeamFilter) return;
  const draft = readTransfersDraftFromDom();
  if (!draft?.teamId || !draft.lists) return;
  const full = replaceTransferWindowSlice(
    fullTransferListsForTeam(draft.leagueId, draft.teamId),
    draft.lists,
    transferEditorWindow,
  );
  transferEditsByTeam.set(transferTeamKey(draft.leagueId, draft.teamId), full);
}

function transferListsForEditor(leagueId, teamId) {
  return filterTransferListsByWindow(fullTransferListsForTeam(leagueId, teamId), transferEditorWindow);
}

function clearTransferEditsForTeam(leagueId, teamId) {
  transferEditsByTeam.delete(transferTeamKey(leagueId, teamId));
}

async function restoreLeagueTransfersFromSite(leagueId) {
  try {
    const res = await fetch(`data.json?cache=${Date.now()}`);
    if (!res.ok) throw new Error("fetch failed");
    const data = await res.json();
    const block = (data.transfers ?? []).find((x) => x.leagueId === leagueId);
    if (!block) return toast("No transfers found in data.json for this league");
    FCDataStore.setTransfers(leagueId, block);
    for (const key of [...transferEditsByTeam.keys()]) {
      if (key.startsWith(`${leagueId}|`)) transferEditsByTeam.delete(key);
    }
    syncToAppArrays();
    renderPanel();
    toast(`Transfers restored from data.json — ${leagueName(leagueId)}`);
  } catch (err) {
    console.error(err);
    alert("Could not restore transfers from data.json. Check your connection and try again.");
  }
}

function readTransfersDraftFromDom() {
  if (!transferTeamFilter || leagueFilter === "worldcup") return null;
  const teamName = state().teams.find((t) => t.id === transferTeamFilter)?.name ?? "";
  if (!teamName) return null;
  const lists = {};
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    lists[section.key] = readTransfersTable(`#${section.tableId}`, section.key, teamName);
  }
  return { leagueId: leagueFilter, teamId: transferTeamFilter, lists };
}

function saveTransfersFromDom(options = {}) {
  const { silent = false } = options;
  if (!transferTeamFilter || leagueFilter === "worldcup") return false;
  const teamName = state().teams.find((t) => t.id === transferTeamFilter)?.name ?? "";
  if (!teamName) return false;
  const teamLists = {};
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    teamLists[section.key] = sortTransfersNewestFirst(
      readTransfersTable(`#${section.tableId}`, section.key, teamName),
    );
  }
  const fullLists = replaceTransferWindowSlice(
    fullTransferListsForTeam(leagueFilter, transferTeamFilter),
    teamLists,
    transferEditorWindow,
  );
  const merged = mergeTeamTransfersIntoLeague(leagueFilter, transferTeamFilter, fullLists);
  FCDataStore.setTransfers(leagueFilter, merged);
  syncToAppArrays();
  clearTransferEditsForTeam(leagueFilter, transferTeamFilter);
  if (!silent) toast(`Transfers saved for ${teamName}`);
  return true;
}

function transfersStatChipsHtml(inCount, promotedCount, outCount, loanReturnCount, loanRecallCount) {
  return `<div class="transfers-stat-row" aria-label="Transfer summary">
    <span class="transfers-stat-chip transfers-stat-chip--in"><span class="transfers-stat-chip__label">In</span><span class="transfers-stat-chip__val">${inCount}</span></span>
    <span class="transfers-stat-chip transfers-stat-chip--promoted"><span class="transfers-stat-chip__label">Promoted</span><span class="transfers-stat-chip__val">${promotedCount}</span></span>
    <span class="transfers-stat-chip transfers-stat-chip--out"><span class="transfers-stat-chip__label">Out</span><span class="transfers-stat-chip__val">${outCount}</span></span>
    <span class="transfers-stat-chip transfers-stat-chip--return"><span class="transfers-stat-chip__label">Return</span><span class="transfers-stat-chip__val">${loanReturnCount}</span></span>
    <span class="transfers-stat-chip transfers-stat-chip--recall"><span class="transfers-stat-chip__label">Recall</span><span class="transfers-stat-chip__val">${loanRecallCount}</span></span>
  </div>`;
}

function transferFeeSummaryLabel(fee) {
  if (typeof formatTransferFeeBadge === "function") {
    return formatTransferFeeBadge(fee).label;
  }
  const raw = String(fee ?? "").trim();
  return raw || "Undisclosed";
}

function transferCardSummaryParts(t, clubLabel, { showFee = true } = {}) {
  const player = String(t?.player ?? "").trim() || "New entry";
  const club = String(t?.otherClub ?? "").trim();
  const clubLine = club ? `${clubLabel} ${club}` : `${clubLabel} —`;
  const feeLabel = showFee ? transferFeeSummaryLabel(t?.fee) : "";
  const date =
    String(t?.date ?? "").trim() ||
    transferDateFromInputValue(transferDateToInputValue(t?.date)) ||
    "";
  return { player, clubLine, feeLabel, date, showFee };
}

function transferCardSummaryHtml(t, clubLabel, opts) {
  const { player, clubLine, feeLabel, date, showFee } = transferCardSummaryParts(t, clubLabel, opts);
  const facts = [
    showFee && feeLabel
      ? `<span class="transfers-card__fact transfers-card__fact--fee">${esc(feeLabel)}</span>`
      : "",
    date
      ? `<time class="transfers-card__fact transfers-card__fact--date">${esc(date)}</time>`
      : `<span class="transfers-card__fact transfers-card__fact--muted">No date</span>`,
  ]
    .filter(Boolean)
    .join("");
  return `
    <span class="transfers-card__summary-title">${esc(player)}</span>
    <span class="transfers-card__summary-meta">
      <span class="transfers-card__summary-club">${esc(clubLine)}</span>
      <span class="transfers-card__summary-facts">${facts}</span>
    </span>`;
}

function syncTransferCardSummary(card) {
  if (!card) return;
  const mode = card.getAttribute("data-dir") || "in";
  const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode);
  const clubLabel = section?.clubHeader ?? (transferDirectionIncoming(mode) ? "From" : "To");
  const showFee = section?.showFee !== false;
  const isIncoming = transferDirectionIncoming(mode);
  const player = transferCardInputValue(card, ".tr-player");
  const otherClub = transferCardInputValue(card, isIncoming ? ".tr-from" : ".tr-to");
  const fee = showFee ? transferCardInputValue(card, ".tr-fee") : "";
  const dateRaw = transferCardInputValue(card, ".tr-date");
  const date = transferDateFromInputValue(dateRaw) || dateRaw || "";
  const summary = card.querySelector(".transfers-card__summary");
  if (!summary) return;
  summary.innerHTML = transferCardSummaryHtml({ player, otherClub, fee, date }, clubLabel, { showFee });
}

function setTransferCardFolded(card, folded) {
  if (!card) return;
  card.classList.toggle("is-folded", folded);
  const foldBtn = card.querySelector(".transfers-card__fold");
  if (foldBtn) {
    foldBtn.setAttribute("aria-expanded", folded ? "false" : "true");
    foldBtn.title = folded ? "Expand entry" : "Collapse entry";
  }
  syncTransferCardSummary(card);
}

function transferFeeFieldHtml(mode, fee) {
  const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode);
  const feePlaceholder = section?.feePlaceholder ?? "Fee";
  const feeVal = String(fee ?? "").trim();
  const freeOn = /^free(\s+transfer)?$/i.test(feeVal);
  const loanOn = /^loan$/i.test(feeVal);
  const releasedOn = /^released$/i.test(feeVal);
  return `
    <div class="tr-fee-field">
      <div class="tr-fee-presets" role="group" aria-label="Fee quick select">
        <button type="button" class="tr-fee-preset${freeOn ? " is-active" : ""}" data-fee="Free">Free</button>
        <button type="button" class="tr-fee-preset${loanOn ? " is-active" : ""}" data-fee="Loan">Loan</button>
        <button type="button" class="tr-fee-preset${releasedOn ? " is-active" : ""}" data-fee="Released">Released</button>
      </div>
      <input class="tr-fee transfers-input mw-input" value="${esc(feeVal)}" placeholder="${esc(feePlaceholder)}" aria-label="Fee" inputmode="text" autocomplete="off" />
    </div>`;
}

const TRANSFER_DB_PICK_MODES = new Set(["in", "out", "loanReturn", "loanRecall"]);

function transferSupportsDbPick(mode) {
  return TRANSFER_DB_PICK_MODES.has(mode);
}

function transferClubLeagues() {
  return leagues().filter((l) => l.id !== "worldcup");
}

function transferLeagueOptionTags(selectedId = "") {
  const opts = transferClubLeagues()
    .map((l) => `<option value="${esc(l.id)}"${l.id === selectedId ? " selected" : ""}>${esc(l.name)}</option>`)
    .join("");
  return `<option value="">— Select league —</option>${opts}`;
}

function transferTeamOptionTags(leagueId, selectedId = "", { excludeTeamId = "" } = {}) {
  const teams = teamsForLeague(leagueId).filter((t) => t.id !== excludeTeamId);
  if (!leagueId) return `<option value="">— Select league first —</option>`;
  if (!teams.length) return `<option value="">— No teams —</option>`;
  return `<option value="">— Select team —</option>${teamOptionTags(teams, selectedId)}`;
}

function makeTransferEventId() {
  return `tr_evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function transferPairDirection(mode) {
  if (mode === "in") return "out";
  if (mode === "out") return "in";
  if (mode === "loanReturn") return "loanRecall";
  if (mode === "loanRecall") return "loanReturn";
  return "";
}

/** Append one transfer row for a club without wiping other clubs in that league. */
function appendClubTransferRow(leagueId, teamId, direction, rowFields) {
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return { ok: false, error: "Team not found." };
  if (!leagueId) return { ok: false, error: "League is required." };
  const clubName = team.name;
  const row = {
    id:
      rowFields.id ||
      `${leagueId}_${direction}_${FCDataStore.slugify(rowFields.player || "row")}_${Date.now().toString(36)}`,
    player: rowFields.player,
    club: clubName,
    otherClub: rowFields.otherClub ?? "",
    date: rowFields.date || undefined,
  };
  if (rowFields.fee) row.fee = rowFields.fee;
  if (rowFields.playerId) row.playerId = rowFields.playerId;
  if (rowFields.eventId) row.eventId = rowFields.eventId;
  if ((rowFields.window ?? transferEditorWindow) === "winter") row.window = "winter";

  const cacheKey = transferTeamKey(leagueId, teamId);
  const baseLists = transferEditsByTeam.has(cacheKey)
    ? transferEditsByTeam.get(cacheKey)
    : transfersForTeam(leagueId, teamId);
  const keys = FCDataStore?.TRANSFER_LIST_KEYS ?? ["in", "out", "promoted", "loanReturn", "loanRecall"];
  const lists = {};
  for (const key of keys) lists[key] = [...(baseLists?.[key] ?? [])];
  lists[direction] = [...lists[direction], row];
  const merged = mergeTeamTransfersIntoLeague(leagueId, teamId, lists);
  FCDataStore.setTransfers(leagueId, merged);
  transferEditsByTeam.set(cacheKey, transfersForTeam(leagueId, teamId));
  return { ok: true, row };
}

function resolveJerseyBeforeMove(player, toTeamId) {
  if (!player || !toTeamId) return { ok: false, error: "Missing player or destination." };
  const num = Number(player.number);
  const taken = playersForTeam(toTeamId).some(
    (p) => p.id !== player.id && Number(p.number) === num,
  );
  if (!taken) return { ok: true, playerId: player.id };
  const suggested = nextSquadShirtNumber(toTeamId);
  const raw = prompt(
    `${player.name}: jersey #${player.number} is already used at the destination club. Enter a free number:`,
    String(suggested),
  );
  if (raw == null) return { ok: false, error: "Cancelled." };
  const nextNum = Number(raw);
  if (!Number.isFinite(nextNum) || nextNum < 1 || nextNum > 99) {
    return { ok: false, error: "Enter a jersey number between 1 and 99." };
  }
  if (playersForTeam(toTeamId).some((p) => Number(p.number) === nextNum)) {
    return { ok: false, error: `Jersey #${nextNum} is still taken.` };
  }
  FCDataStore.upsertPlayer({ ...player, number: nextNum });
  return { ok: true, playerId: player.id };
}

function transferDbPickerLabels(mode) {
  if (mode === "in") {
    return {
      pickTitle: "Select the player’s current club (source)",
      pickLeague: "Source league",
      pickTeam: "Source team",
      pickPlayer: "Player",
      needDest: false,
      destLeague: "",
      destTeam: "",
      applyLabel: "Apply transfer in",
    };
  }
  if (mode === "out") {
    return {
      pickTitle: "Select the player leaving this club",
      pickLeague: "Current league",
      pickTeam: "Current team",
      pickPlayer: "Player",
      needDest: true,
      destLeague: "Destination league",
      destTeam: "Destination team",
      applyLabel: "Apply transfer out",
    };
  }
  if (mode === "loanReturn") {
    return {
      pickTitle: "Select the player currently on loan (loan club)",
      pickLeague: "Loan league",
      pickTeam: "Loan team",
      pickPlayer: "Player",
      needDest: false,
      destLeague: "",
      destTeam: "",
      applyLabel: "Apply loan return",
    };
  }
  return {
    pickTitle: "Select the player to recall from this club",
    pickLeague: "Current league",
    pickTeam: "Current team",
    pickPlayer: "Player",
    needDest: true,
    destLeague: "Parent league",
    destTeam: "Parent team",
    applyLabel: "Apply loan recall",
  };
}

function transferDbPickerHtml(mode, homeTeamId, homeLeagueId) {
  const labels = transferDbPickerLabels(mode);
  const homeIsSource = mode === "out" || mode === "loanRecall";
  const defaultLeague = homeIsSource ? homeLeagueId : "";
  const defaultTeam = homeIsSource ? homeTeamId : "";
  const destDefaultLeague = labels.needDest ? homeLeagueId : "";
  const radioName = `tr-src-${mode}-${Math.random().toString(36).slice(2, 9)}`;
  return `
    <div class="tr-source-chooser" role="radiogroup" aria-label="Player source">
      <p class="tr-source-chooser__lead">Is this player already in our database?</p>
      <div class="tr-source-chooser__options">
        <label class="tr-source-option">
          <input type="radio" class="tr-src-mode" name="${esc(radioName)}" value="db" checked />
          <span>Yes, player exists in database</span>
        </label>
        <label class="tr-source-option">
          <input type="radio" class="tr-src-mode" name="${esc(radioName)}" value="manual" />
          <span>No, enter details manually</span>
        </label>
      </div>
    </div>
    <div class="tr-db-panel">
      <p class="tr-db-panel__hint">${esc(labels.pickTitle)}</p>
      <div class="tr-db-grid">
        <div class="transfers-card__field">
          <span class="transfers-card__label">${esc(labels.pickLeague)}</span>
          <div class="mw-select-wrap"><select class="tr-db-league mw-select" aria-label="${esc(labels.pickLeague)}">${transferLeagueOptionTags(defaultLeague)}</select></div>
        </div>
        <div class="transfers-card__field">
          <span class="transfers-card__label">${esc(labels.pickTeam)}</span>
          <div class="mw-select-wrap"><select class="tr-db-team mw-select" aria-label="${esc(labels.pickTeam)}">${transferTeamOptionTags(defaultLeague, defaultTeam)}</select></div>
        </div>
        <div class="transfers-card__field">
          <span class="transfers-card__label">${esc(labels.pickPlayer)}</span>
          <div class="mw-select-wrap"><select class="tr-db-player mw-select" aria-label="${esc(labels.pickPlayer)}">${playerTransferPickOptions(defaultTeam, "")}</select></div>
        </div>
        ${
          labels.needDest
            ? `<div class="transfers-card__field">
          <span class="transfers-card__label">${esc(labels.destLeague)}</span>
          <div class="mw-select-wrap"><select class="tr-db-dest-league mw-select" aria-label="${esc(labels.destLeague)}">${transferLeagueOptionTags(destDefaultLeague)}</select></div>
        </div>
        <div class="transfers-card__field">
          <span class="transfers-card__label">${esc(labels.destTeam)}</span>
          <div class="mw-select-wrap"><select class="tr-db-dest-team mw-select" aria-label="${esc(labels.destTeam)}">${transferTeamOptionTags(destDefaultLeague, "", { excludeTeamId: defaultTeam })}</select></div>
        </div>`
            : ""
        }
        ${
          ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode)?.showFee !== false
            ? `<div class="transfers-card__field">
          <span class="transfers-card__label">Fee</span>
          ${transferFeeFieldHtml(mode, "")}
        </div>`
            : ""
        }
        <div class="transfers-card__field">
          <span class="transfers-card__label">Date</span>
          <input class="tr-db-date tr-date transfers-input transfers-input--date mw-input" type="date" value="${esc(new Date().toISOString().slice(0, 10))}" aria-label="Transfer date" />
        </div>
      </div>
      <div class="tr-db-actions">
        <button type="button" class="mw-btn-primary mw-btn-primary--sm tr-db-apply">${esc(labels.applyLabel)}</button>
      </div>
    </div>`;
}

function transferManualFieldsHtml(mode, teamId, t) {
  const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode);
  const isIncoming = transferDirectionIncoming(mode);
  const clubClass = isIncoming ? "tr-from" : "tr-to";
  const clubLabel = section?.clubHeader ?? (isIncoming ? "From" : "To");
  const clubPlaceholder = section?.clubPlaceholder ?? "Club";
  const showFee = section?.showFee !== false;
  return `
    <div class="transfers-card__field">
      <span class="transfers-card__label">Player</span>
      ${transferPlayerFieldHtml(mode, teamId, t.player)}
    </div>
    <div class="transfers-card__field">
      <span class="transfers-card__label">${esc(clubLabel)}</span>
      <input class="${clubClass} transfers-input mw-input" value="${esc(t.otherClub ?? "")}" placeholder="${esc(clubPlaceholder)}" aria-label="${esc(clubLabel)}" />
    </div>
    ${
      showFee
        ? `<div class="transfers-card__field">
      <span class="transfers-card__label">Fee</span>
      ${transferFeeFieldHtml(mode, t.fee)}
    </div>`
        : ""
    }
    <div class="transfers-card__field">
      <span class="transfers-card__label">Date</span>
      <input class="tr-date transfers-input transfers-input--date mw-input" type="date" value="${esc(transferDateToInputValue(t.date))}" aria-label="Transfer date" />
    </div>`;
}

function setTransferCardSourceMode(card, mode) {
  if (!card) return;
  const useDb = mode === "db";
  card.classList.toggle("transfers-card--db", useDb);
  card.classList.toggle("transfers-card--manual", !useDb);
  card.querySelector(".tr-db-panel")?.classList.toggle("admin-hidden", !useDb);
  card.querySelector(".tr-manual-panel")?.classList.toggle("admin-hidden", useDb);
  syncTransferCardSummary(card);
}

function refreshTransferDbTeamSelect(card) {
  const leagueSel = card.querySelector(".tr-db-league");
  const teamSel = card.querySelector(".tr-db-team");
  const playerSel = card.querySelector(".tr-db-player");
  if (!teamSel || !leagueSel) return;
  const leagueId = leagueSel.value;
  teamSel.innerHTML = transferTeamOptionTags(leagueId, "");
  if (playerSel) playerSel.innerHTML = playerTransferPickOptions("", "");
}

function refreshTransferDbPlayerSelect(card) {
  const teamSel = card.querySelector(".tr-db-team");
  const playerSel = card.querySelector(".tr-db-player");
  if (!playerSel) return;
  playerSel.innerHTML = playerTransferPickOptions(teamSel?.value ?? "", "");
}

function refreshTransferDbDestTeamSelect(card) {
  const destLeagueSel = card.querySelector(".tr-db-dest-league");
  const destTeamSel = card.querySelector(".tr-db-dest-team");
  const sourceTeamId = card.querySelector(".tr-db-team")?.value ?? "";
  if (!destTeamSel || !destLeagueSel) return;
  destTeamSel.innerHTML = transferTeamOptionTags(destLeagueSel.value, "", {
    excludeTeamId: sourceTeamId,
  });
}

function applyDbLinkedTransferFromCard(card) {
  const mode = card.getAttribute("data-dir") || "in";
  if (!transferSupportsDbPick(mode)) return;
  const homeTeamId = transferTeamFilter;
  const homeLeagueId = leagueFilter;
  const homeTeam = state().teams.find((t) => t.id === homeTeamId);
  if (!homeTeam || !homeTeamId) return toast("Choose a club first");

  const playerId = card.querySelector(".tr-db-player")?.value?.trim() ?? "";
  if (!playerId) return toast("Select a player");

  const player = state().players.find((p) => p.id === playerId);
  if (!player) return toast("Player not found in database");

  const sourceTeamId = card.querySelector(".tr-db-team")?.value?.trim() ?? "";
  const sourceLeagueId = card.querySelector(".tr-db-league")?.value?.trim() ?? "";
  const destTeamId = card.querySelector(".tr-db-dest-team")?.value?.trim() ?? "";
  const destLeagueId = card.querySelector(".tr-db-dest-league")?.value?.trim() ?? "";

  let fromTeamId = "";
  let toTeamId = "";
  let otherTeamId = "";
  let otherLeagueId = "";
  let homeDirection = mode;
  let otherDirection = transferPairDirection(mode);

  if (mode === "in" || mode === "loanReturn") {
    fromTeamId = sourceTeamId;
    toTeamId = homeTeamId;
    otherTeamId = sourceTeamId;
    otherLeagueId = sourceLeagueId || state().teams.find((t) => t.id === sourceTeamId)?.leagueId || "";
    if (!fromTeamId) return toast("Select the player’s current team");
    if (fromTeamId === homeTeamId) return toast("Player is already on this club");
  } else {
    fromTeamId = sourceTeamId || homeTeamId;
    toTeamId = destTeamId;
    otherTeamId = destTeamId;
    otherLeagueId = destLeagueId || state().teams.find((t) => t.id === destTeamId)?.leagueId || "";
    if (!toTeamId) return toast(mode === "out" ? "Select the destination team" : "Select the parent team");
    if (fromTeamId === toTeamId) return toast("Source and destination must differ");
    if (fromTeamId !== homeTeamId) {
      return toast(
        `Select a player currently at ${homeTeam.name} (the club you are editing).`,
      );
    }
  }

  if (player.teamId !== fromTeamId) {
    return toast("Selected player is not on the chosen source team — refresh and try again");
  }

  const otherTeam = state().teams.find((t) => t.id === otherTeamId);
  if (!otherTeam || !otherLeagueId) {
    return toast("The other club must exist in the database to create the paired transfer record");
  }

  const feeInput = card.querySelector(".tr-db-panel .tr-fee")?.value?.trim() || "";
  const dateRaw = card.querySelector(".tr-db-panel .tr-db-date, .tr-db-panel .tr-date")?.value?.trim() || "";
  const date =
    transferDateFromInputValue(dateRaw) ||
    dateRaw ||
    transferDateFromInputValue(new Date().toISOString().slice(0, 10));
  const showFee = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode)?.showFee !== false;
  const fee = showFee ? feeInput || undefined : undefined;
  const defaultLoanFee = mode === "loanReturn" || mode === "loanRecall" ? "Loan" : undefined;
  const feeFinal = fee || defaultLoanFee;

  const fromName = state().teams.find((t) => t.id === fromTeamId)?.name ?? fromTeamId;
  const toName = state().teams.find((t) => t.id === toTeamId)?.name ?? toTeamId;
  const pairLabel = otherDirection === "out" || otherDirection === "in"
    ? `Transfer ${otherDirection === "out" ? "Out" : "In"}`
    : otherDirection === "loanRecall"
      ? "Loan Recall"
      : "Loan Return";

  if (
    !confirm(
      `${player.name}: ${fromName} → ${toName}\n\nThis will:\n• Move the existing player record (no duplicate)\n• Add ${transferCategoryLabel(homeDirection)} for ${homeTeam.name}\n• Add ${pairLabel} for ${otherTeam.name}\n\nContinue?`,
    )
  ) {
    return;
  }

  stashTransferEditsFromDom();

  const jersey = resolveJerseyBeforeMove(
    state().players.find((p) => p.id === playerId) || player,
    toTeamId,
  );
  if (!jersey.ok) return toast(jersey.error || "Could not resolve jersey number");

  const moved = FCDataStore.transferPlayer(jersey.playerId, toTeamId, { fromTeamId });
  if (!moved.ok) return alert(moved.error);

  const eventId = makeTransferEventId();
  const finalPlayerId = moved.player?.id || jersey.playerId;
  const playerName = moved.player?.name || player.name;

  const homeRow = {
    player: playerName,
    otherClub: otherTeam.name,
    fee: feeFinal,
    date,
    playerId: finalPlayerId,
    eventId,
  };
  const otherRow = {
    player: playerName,
    otherClub: homeTeam.name,
    fee: feeFinal,
    date,
    playerId: finalPlayerId,
    eventId,
  };

  const homeAdd = appendClubTransferRow(homeLeagueId, homeTeamId, homeDirection, homeRow);
  if (!homeAdd.ok) return alert(homeAdd.error || "Failed to save home transfer row");

  const otherAdd = appendClubTransferRow(otherLeagueId, otherTeamId, otherDirection, otherRow);
  if (!otherAdd.ok) return alert(otherAdd.error || "Failed to save paired transfer row");

  syncToAppArrays();
  clearTransferEditsForTeam(homeLeagueId, homeTeamId);
  clearTransferEditsForTeam(otherLeagueId, otherTeamId);
  toast(`${playerName} moved · paired ${transferCategoryLabel(homeDirection)} / ${pairLabel} saved`);
  renderPanel();
}

function transferTableRowHtml(mode, teamId, t, i, { folded = true } = {}) {
  const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === mode);
  const isIncoming = transferDirectionIncoming(mode);
  const clubLabel = section?.clubHeader ?? (isIncoming ? "From" : "To");
  const showFee = section?.showFee !== false;
  const sortKey = t.id || `${mode}-${i}`;
  const foldedClass = folded ? " is-folded" : "";
  const hasPlayer = Boolean(String(t.player ?? "").trim());
  const showDbChooser = transferSupportsDbPick(mode) && !hasPlayer;
  const summary = transferCardSummaryHtml(
    {
      player: t.player,
      otherClub: t.otherClub,
      fee: showFee ? t.fee : "",
      date: t.date || transferDateFromInputValue(transferDateToInputValue(t.date)),
    },
    clubLabel,
    { showFee },
  );
  const homeLeagueId = state().teams.find((x) => x.id === teamId)?.leagueId || leagueFilter;
  return `
    <article
      class="tr-sort-row transfers-card transfers-row transfers-row--${esc(mode)}${foldedClass}${showDbChooser ? " transfers-card--db" : ""}"
      role="listitem"
      data-i="${i}"
      data-dir="${esc(mode)}"
      data-id="${esc(t.id ?? "")}"
      data-player-id="${esc(t.playerId ?? "")}"
      data-event-id="${esc(t.eventId ?? "")}"
      data-tr-sort-key="${esc(sortKey)}"
    >
      <div class="transfers-card__top">
        <span class="player-drag-handle transfers-drag-handle" draggable="true" title="Drag to set public Transfers tab order" tabindex="-1" aria-hidden="true">
          <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.6"/><circle cx="10" cy="3" r="1.6"/><circle cx="4" cy="9" r="1.6"/><circle cx="10" cy="9" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/></svg>
        </span>
        <button
          type="button"
          class="transfers-card__fold"
          aria-expanded="${folded ? "false" : "true"}"
          title="${folded ? "Expand entry" : "Collapse entry"}"
        >
          <span class="transfers-card__chevron" aria-hidden="true"></span>
          <span class="transfers-card__summary">${summary}</span>
        </button>
        <div class="transfers-card__actions">
          ${transferSquadStatusHtml(teamId, t.player, mode)}
          <button type="button" class="mw-btn-danger transfers-del-btn tr-del" title="Remove this transfer entry" aria-label="Remove entry">
            <span class="transfers-del-btn__x" aria-hidden="true">×</span>
            <span class="transfers-del-btn__label">Remove</span>
          </button>
        </div>
      </div>
      <div class="transfers-card__body">
        ${
          showDbChooser
            ? `${transferDbPickerHtml(mode, teamId, homeLeagueId)}
        <div class="tr-manual-panel admin-hidden">
          ${transferManualFieldsHtml(mode, teamId, t)}
        </div>`
            : transferManualFieldsHtml(mode, teamId, t)
        }
      </div>
    </article>`;
}

function transferInRowHtml(teamId, t, i) {
  return transferTableRowHtml("in", teamId, t, i);
}

function transferOutRowHtml(t, i) {
  return transferTableRowHtml("out", transferTeamFilter, t, i);
}

function panelTransfers() {
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;

  if (leagueFilter === "worldcup") {
    return `
      <div class="mw-page transfers-page">
        <header class="mw-hero mw-hero--stadium">
          <div class="mw-hero__atmosphere" aria-hidden="true">
            <div class="mw-hero__glow"></div>
            <div class="mw-hero__pitch"></div>
            <div class="mw-hero__markings"></div>
          </div>
          <div class="mw-hero__grid">
            <div class="mw-hero__copy">
              <p class="mw-eyebrow mw-eyebrow--live">Market moves</p>
              <h2 class="mw-heading">Transfers</h2>
              <p class="mw-lead">Transfers are not used for the <strong>World Cup</strong>. Switch to a club league to manage market moves.</p>
            </div>
            <aside class="mw-hero__aside">
              <div class="mw-hero-preview transfers-hero-preview transfers-hero-preview--empty">
                <span class="mw-hero-preview-label">${esc(leagueName)}</span>
                <strong class="mw-hero-preview-title">Not available</strong>
                <span class="mw-hero-preview-range">Club leagues only</span>
              </div>
            </aside>
          </div>
        </header>
        <section class="mw-card mw-card--striped">
          <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
          <div class="mw-card-head mw-card-head--icon">
            <div class="mw-card-head__icon mw-card-head__icon--transfer" aria-hidden="true"></div>
            <div>
              <h3>Switch league</h3>
              <p>Choose a domestic league below to edit incoming, outgoing, loan return, and recall lists.</p>
            </div>
          </div>
          <div class="transfers-filter-bar">
            <div class="row g-2 g-md-3">
              <div class="col-12 col-md-6 col-lg-4">
                ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league")}
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  const teams = teamsForLeague(leagueFilter);
  if (!teams.length) transferTeamFilter = "";
  else if (!teams.some((t) => t.id === transferTeamFilter)) transferTeamFilter = teams[0].id;

  const team = state().teams.find((t) => t.id === transferTeamFilter);
  const teamOpts = teamOptionTags(teams, transferTeamFilter);
  const scoped = transferTeamFilter
    ? transferListsForEditor(leagueFilter, transferTeamFilter)
    : { in: [], out: [], promoted: [], loanReturn: [], loanRecall: [] };
  const inCount = scoped.in.length;
  const promotedCount = scoped.promoted.length;
  const outCount = scoped.out.length;
  const loanReturnCount = scoped.loanReturn.length;
  const loanRecallCount = scoped.loanRecall.length;
  const windowCounts = transferTeamFilter
    ? transferWindowCounts(leagueFilter, transferTeamFilter)
    : { summer: 0, winter: 0 };
  const windowLabel = transferEditorWindow === "winter" ? "Winter" : "Summer";

  const transferSectionsHtml = ADMIN_TRANSFER_SECTIONS.map((section) => {
    const rows = scoped[section.key] ?? [];
    const rowHtml =
      section.key === "in"
        ? rows.map((t, i) => transferInRowHtml(transferTeamFilter, t, i)).join("")
        : rows.map((t, i) => transferTableRowHtml(section.key, transferTeamFilter, t, i)).join("");
    const emptyRow =
      rows.length === 0
        ? `<div class="transfers-empty-row" role="status"><span class="transfers-empty-msg">No ${esc(section.title.toLowerCase())} in the ${transferEditorWindow === "winter" ? "winter" : "summer"} window — use <strong>${esc(section.btnLabel)}</strong> below.</span></div>`
        : "";
    return `
        <section class="transfers-section transfers-section--${esc(section.key)}">
          <div class="transfers-section__stripe" aria-hidden="true"></div>
          <div class="transfers-section__head">
            <div class="transfers-section__icon transfers-section__icon--${esc(section.key)}" aria-hidden="true"></div>
            <div class="transfers-section__copy">
              <h4 class="transfers-section-title">${esc(section.title)}${team ? ` · ${esc(team.name)}` : ""}</h4>
              <p class="transfers-section-hint">${section.hint}</p>
            </div>
            <span class="transfers-section-count" aria-label="${rows.length} entries">${rows.length}</span>
          </div>
          <div class="transfers-list-wrap">
            <div class="transfers-card-list" id="${esc(section.tableId)}" role="list">${rowHtml}${emptyRow}</div>
          </div>
          <div class="transfers-section-actions">
            <button type="button" class="mw-btn-ghost transfers-sort-btn" data-sort-transfers="${esc(section.key)}" ${rows.length ? "" : " disabled"}>Sort by date</button>
            <button type="button" class="mw-btn-ghost transfers-add-btn transfers-add-btn--${esc(section.key)}" id="${esc(section.btnId)}">${esc(section.btnLabel)}</button>
          </div>
        </section>`;
  }).join("");

  return `
    <div class="mw-page transfers-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Market moves</p>
            <h2 class="mw-heading">Transfers</h2>
            <p class="mw-lead">Choose league and club — set <strong>In</strong>, <strong>Promoted</strong>, <strong>Out</strong>, <strong>Loan Return</strong>, and <strong>Recall</strong> for that team. For market moves, pick an existing player (League → Team → Player) to reuse the roster record and auto-create the paired opposite entry.</p>
            ${transfersStatChipsHtml(inCount, promotedCount, outCount, loanReturnCount, loanRecallCount)}
          </div>
          <aside class="mw-hero__aside">
            <div class="transfers-team-preview">
              ${adminTeamCrestHtml(team)}
              <div class="mw-hero-preview transfers-hero-preview">
                <span class="mw-hero-preview-label">${esc(team?.name ?? "Select club")}</span>
                <strong class="mw-hero-preview-title">${inCount + promotedCount + outCount + loanReturnCount + loanRecallCount} move${inCount + promotedCount + outCount + loanReturnCount + loanRecallCount === 1 ? "" : "s"}</strong>
                <span class="mw-hero-preview-range">${esc(leagueName)} · ${windowLabel}</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--transfer" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--transfer" aria-hidden="true"></div>
          <div>
            <h3>Club transfers</h3>
            <p>Edits apply to the selected club and the selected window only. Summer rows stay put when you switch to Winter. Save when that window’s lists are ready — or restore from <code>data.json</code> to undo local changes.</p>
          </div>
        </div>
        <div class="transfers-filter-bar">
          <div class="row g-2 g-md-3 transfers-filter-row">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league")}
            </div>
            <div class="col-12 col-md-6 col-lg-4">
              <div class="mw-field mb-0">
                <label for="transferTeamFilter">Club</label>
                <div class="mw-select-wrap">
                  <select id="transferTeamFilter" class="mw-select"${teams.length ? "" : " disabled"}>${teamOpts}</select>
                </div>
              </div>
            </div>
            <div class="col-12">
              <div class="tm-window-row">
                <div class="nd-view-switch tm-window-switch" role="tablist" aria-label="Transfer window">
                  <button type="button" class="nd-view-switch__btn${transferEditorWindow === "summer" ? " is-active" : ""}" data-transfer-window="summer" role="tab" aria-selected="${transferEditorWindow === "summer" ? "true" : "false"}">Summer <span class="tm-view-count">${windowCounts.summer}</span></button>
                  <button type="button" class="nd-view-switch__btn${transferEditorWindow === "winter" ? " is-active" : ""}" data-transfer-window="winter" role="tab" aria-selected="${transferEditorWindow === "winter" ? "true" : "false"}">Winter <span class="tm-view-count">${windowCounts.winter}</span></button>
                </div>
                <p class="mw-field-note admin-muted mb-0">Rows already entered stay on <strong>Summer</strong>. Use <strong>Winter</strong> for the January window so the two lists never mix.</p>
              </div>
            </div>
          </div>
        </div>

        ${tmTransferSyncPanelHtml(team)}

        <p class="transfers-order-hint admin-muted">Each list saves <strong>newest date first</strong> on the public Transfers tab. Use <strong>Sort by date</strong> after editing dates, then Save. Drag ⠿ is optional preview only.</p>

        <div class="transfers-sections">${transferSectionsHtml}</div>

        <div class="transfers-form-footer">
          <button type="button" class="mw-btn-primary transfers-save-btn" id="btnSaveTransfers">Save transfers for ${esc(team?.name ?? "club")}</button>
          <button type="button" class="mw-btn-ghost transfers-restore-btn" id="btnRestoreTransfers">Restore from data.json</button>
        </div>
      </section>
      <datalist id="trNationalityList">${nationalityDatalistHtml()}</datalist>
    </div>
  `;
}

function standingsStats(rows, teams) {
  const filled = rows.filter(([, club]) => String(club ?? "").trim()).length;
  const withPts = rows.filter(([, , pts]) => Number(pts) > 0).length;
  const sorted = [...rows].sort((a, b) => (Number(b[2]) || 0) - (Number(a[2]) || 0));
  const leader = sorted.find(([, club]) => String(club ?? "").trim()) ?? sorted[0];
  const leaderClub = leader ? String(leader[1] ?? "").trim() : "";
  const leaderPts = leader ? Number(leader[2]) || 0 : 0;
  const maxPts = rows.reduce((m, [, , pts]) => Math.max(m, Number(pts) || 0), 0);
  return {
    count: rows.length,
    filled,
    withPts,
    leaderClub,
    leaderPts,
    maxPts,
    teams: teams.length,
  };
}

function standingsStatChipsHtml(stats) {
  return `<div class="standings-stat-row" aria-label="Standings summary">
    <span class="standings-stat-chip standings-stat-chip--rows"><span class="standings-stat-chip__label">Rows</span><span class="standings-stat-chip__val">${stats.count}</span></span>
    <span class="standings-stat-chip standings-stat-chip--filled"><span class="standings-stat-chip__label">Clubs set</span><span class="standings-stat-chip__val">${stats.filled}</span></span>
    <span class="standings-stat-chip standings-stat-chip--leader"><span class="standings-stat-chip__label">Leader</span><span class="standings-stat-chip__val">${stats.leaderPts} pts</span></span>
    <span class="standings-stat-chip standings-stat-chip--teams"><span class="standings-stat-chip__label">In league</span><span class="standings-stat-chip__val">${stats.teams}</span></span>
  </div>`;
}

function standingsEmptyListHtml() {
  return `<div class="standings-empty-list">
    <p class="standings-empty-list__text">No standings rows yet — use <strong>Add row</strong> below.</p>
  </div>`;
}

function standingsRankTierClass(rk) {
  const n = Number(rk) || 0;
  if (n === 1) return "st-card--gold";
  if (n === 2) return "st-card--silver";
  if (n === 3) return "st-card--bronze";
  return "";
}

function standingsTeamForClub(clubName, teams) {
  const trimmed = String(clubName ?? "").trim();
  if (!trimmed) return null;
  return teams.find((t) => t.name === trimmed) ?? null;
}

function standingsRowHtml(rk, club, pts, i, teams) {
  const team = standingsTeamForClub(club, teams);
  const tier = standingsRankTierClass(rk);
  const key = `st-row-${i}-${String(club || "empty").replace(/\s+/g, "_")}`;
  return `<article class="st-card st-row st-sort-row ${tier}" data-i="${i}" data-st-row-key="${esc(key)}">
    <div class="st-card__stripe" aria-hidden="true"></div>
    <span class="player-drag-handle st-card__drag" draggable="true" title="Drag to set table position" tabindex="-1" aria-hidden="true">⋮⋮</span>
    <div class="st-field st-field--rank">
      <label class="st-field-label">#</label>
      <input class="st-rk standings-input standings-input--rk mw-input" type="number" value="${esc(rk)}" aria-label="Rank" min="1" />
    </div>
    <div class="st-card__crest" data-st-crest>${adminTeamCrestHtml(team)}</div>
    <div class="st-card__grid">
      <div class="st-field st-field--club">
        <label class="st-field-label">Club</label>
        ${standingsClubSelectHtml(club, teams)}
      </div>
      <div class="st-field st-field--pts">
        <label class="st-field-label">Pts</label>
        <input class="st-pts standings-input standings-input--pts mw-input" type="number" value="${esc(pts)}" aria-label="Points" min="0" />
      </div>
    </div>
    <button type="button" class="mw-btn-danger standings-del-btn st-del" title="Remove row">×</button>
  </article>`;
}

function panelStandings() {
  if (leagueFilter === "worldcup") return panelWorldCupStandings();

  const teams = teamsForLeague(leagueFilter);
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const rows = standingsRows(leagueFilter);
  const stats = standingsStats(rows, teams);
  const leaderTeam = standingsTeamForClub(stats.leaderClub, teams);
  const listBody = rows.length
    ? rows.map(([rk, club, pts], i) => standingsRowHtml(rk, club, pts, i, teams)).join("")
    : standingsEmptyListHtml();

  const emptyTeams = !teams.length
    ? `<div class="standings-empty">
        <div class="standings-empty__icon" aria-hidden="true"></div>
        <p class="standings-empty__title">No teams yet</p>
        <p class="standings-empty__text">Add teams in the <strong>Teams</strong> tab first, then return here to build the league table.</p>
      </div>`
    : "";

  return `
    <div class="mw-page standings-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">League table</p>
            <h2 class="mw-heading">Standings</h2>
            <p class="mw-lead">Edit the mini table shown on the public site. Clubs are chosen from the <strong>Teams</strong> list for this league.</p>
            ${rows.length ? standingsStatChipsHtml(stats) : ""}
          </div>
          <aside class="mw-hero__aside">
            <div class="standings-hero-preview">
              ${adminTeamCrestHtml(leaderTeam)}
              <div class="mw-hero-preview standings-hero-preview__box">
                <span class="mw-hero-preview-label">${esc(stats.leaderClub || leagueName)}</span>
                <strong class="mw-hero-preview-title">${stats.leaderClub ? `${stats.leaderPts} pts` : `${rows.length} club${rows.length === 1 ? "" : "s"}`}</strong>
                <span class="mw-hero-preview-range">${stats.leaderClub ? "Table leader" : `Top ${rows.length || 10} table`}</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--standings" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--standings" aria-hidden="true"></div>
          <div>
            <h3>Top ${rows.length || 10} standings</h3>
            <p>Drag the <strong>⋮⋮</strong> handle to set table position, or edit rank numbers. Top three rows get gold, silver, and bronze styling on the public widget.</p>
          </div>
        </div>
        <div class="standings-filter-bar">
          <div class="row g-2 g-md-3 align-items-end">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
            ${
              emptyTeams
                ? ""
                : `<div class="col-6 col-md-3 col-lg-2">
              <div class="mw-field mb-0">
                <label for="tmStandingsSeason">Season starts</label>
                <input id="tmStandingsSeason" class="mw-input" type="number" min="1900" max="2100" step="1" value="${esc(tmStandingsSeason)}" />
              </div>
            </div>
            <div class="col-6 col-md-3 col-lg-3">
              <button type="button" class="mw-btn-ghost players-auto-btn w-100" id="btnTmStandingsFetch"${
                tmSyncLocalProxyReady() && resolveTmCompetitionId(leagueFilter) ? "" : " disabled"
              } title="${
                tmSyncLocalProxyReady()
                  ? resolveTmCompetitionId(leagueFilter)
                    ? "Replace table from Transfermarkt (serve.bat)"
                    : "Set Transfermarkt competition id in Leagues first"
                  : "Only available via serve.bat on your computer"
              }">Fetch from Transfermarkt</button>
            </div>`
            }
          </div>
        </div>
        ${
          emptyTeams
            ? emptyTeams
            : `<div class="standings-list-wrap admin-table-wrap--sort">
          <div class="standings-list" id="standingsList">${listBody}</div>
        </div>
        <div class="standings-form-footer">
          <button type="button" class="mw-btn-ghost standings-add-btn" id="btnAddStandRow">Add row</button>
          <button type="button" class="mw-btn-primary standings-save-btn" id="btnSaveStandings">Save standings</button>
        </div>`
        }
      </section>
    </div>
  `;
}

function findTeamMatchForWeek(leagueId, teamId, week) {
  if (!leagueId || !teamId || !(week > 0)) return null;
  const mwLabel = `MW ${week}`;
  return (
    state().matches.find(
      (m) =>
        m.leagueId === leagueId &&
        (m.homeTeamId === teamId || m.awayTeamId === teamId) &&
        (m.matchday === mwLabel || parseMwNumber(m.matchday) === week),
    ) ?? null
  );
}

function matchLogSideForTeam(match, teamId) {
  if (!match || !teamId) return null;
  if (match.homeTeamId === teamId) return "home";
  if (match.awayTeamId === teamId) return "away";
  return null;
}

function matchLogGaForPlayer(match, teamId, playerName) {
  const key =
    typeof transferPlayerNameKey === "function"
      ? transferPlayerNameKey(playerName)
      : String(playerName ?? "")
          .toLowerCase()
          .trim();
  let goals = 0;
  let assists = 0;
  if (!key || !match) return { goals, assists };
  const side = matchLogSideForTeam(match, teamId);
  for (const ev of match.goalEvents ?? []) {
    if (side && ev.side && ev.side !== side) continue;
    const own = typeof isOwnGoalType === "function" && isOwnGoalType(ev.type);
    if (!own && transferPlayerNameKey(ev.scorer) === key) goals += 1;
    if (transferPlayerNameKey(ev.assist) === key) assists += 1;
  }
  return { goals, assists };
}

function matchLogRowHtml(player, slot, ga) {
  const inXi = Boolean(slot);
  const tag = slot?.tag ?? "";
  const mins = slot?.minutes != null && slot?.minutes !== "" ? slot.minutes : "";
  const yc = !!slot?.yellow;
  const rc = !!slot?.red;
  return `<tr class="matchlog-row" data-player-id="${esc(player.id)}">
    <td class="matchlog-player">
      <span class="matchlog-num">${esc(player.number ?? "—")}</span>
      <span class="matchlog-name">${esc(stripCaptainSuffix(player.name))}</span>
    </td>
    <td>
      <label class="matchlog-inxi">
        <input type="checkbox" class="ml-inxi"${inXi ? " checked" : ""} aria-label="In starting XI" />
      </label>
    </td>
    <td>
      <input class="ml-pos mw-input" type="text" value="${esc(tag)}" placeholder="CB" maxlength="6" aria-label="Position" ${inXi ? "" : "disabled"} />
    </td>
    <td class="matchlog-ga" title="From Matchweek goal events">${ga.goals}</td>
    <td class="matchlog-ga" title="From Matchweek goal events">${ga.assists}</td>
    <td>
      <input class="ml-mins mw-input" type="number" min="0" max="120" value="${esc(mins)}" placeholder="—" aria-label="Minutes" ${inXi ? "" : "disabled"} />
    </td>
    <td>
      <input type="checkbox" class="ml-yc" aria-label="Yellow card"${yc ? " checked" : ""}${inXi ? "" : " disabled"} />
    </td>
    <td>
      <input type="checkbox" class="ml-rc" aria-label="Red card"${rc ? " checked" : ""}${inXi ? "" : " disabled"} />
    </td>
  </tr>`;
}

function lineupTagRoleRank(tag) {
  const t = String(tag ?? "").trim().toUpperCase();
  const idx = PLAYER_ROLE_ORDER.indexOf(t);
  return idx !== -1 ? idx : PLAYER_ROLE_ORDER.length;
}

function primaryPlayedTallyTag(tallies) {
  return tallies?.[0]?.tag ?? "";
}

function getPositionTallyOrder(leagueId, teamId) {
  const meta = FCDataStore.getLeagueMeta(leagueId);
  const map = meta?.positionTallyOrder;
  if (!map || typeof map !== "object" || Array.isArray(map)) return null;
  const ids = map[teamId];
  return Array.isArray(ids) && ids.length ? ids.map(String) : null;
}

function savePositionTallyOrder(leagueId, teamId, orderedIds) {
  if (!leagueId || !teamId || !orderedIds?.length) return;
  const meta = FCDataStore.getLeagueMeta(leagueId);
  const prev =
    meta?.positionTallyOrder && typeof meta.positionTallyOrder === "object" && !Array.isArray(meta.positionTallyOrder)
      ? { ...meta.positionTallyOrder }
      : {};
  prev[teamId] = orderedIds.map(String);
  FCDataStore.setLeagueMeta(leagueId, { positionTallyOrder: prev });
  syncToAppArrays();
}

function getPositionTallyCountedMap(leagueId, teamId) {
  const meta = FCDataStore.getLeagueMeta(leagueId);
  const map = meta?.positionTallyCounted;
  if (!map || typeof map !== "object" || Array.isArray(map)) return {};
  const teamMap = map[teamId];
  return teamMap && typeof teamMap === "object" && !Array.isArray(teamMap) ? { ...teamMap } : {};
}

function isPositionTallyCounted(leagueId, teamId, key, isManual) {
  const map = getPositionTallyCountedMap(leagueId, teamId);
  if (Object.prototype.hasOwnProperty.call(map, key)) return !!map[key];
  return !isManual;
}

function savePositionTallyCounted(leagueId, teamId, key, counted) {
  if (!leagueId || !teamId || !key) return;
  const meta = FCDataStore.getLeagueMeta(leagueId);
  const all =
    meta?.positionTallyCounted && typeof meta.positionTallyCounted === "object" && !Array.isArray(meta.positionTallyCounted)
      ? { ...meta.positionTallyCounted }
      : {};
  const teamMap = { ...(all[teamId] && typeof all[teamId] === "object" ? all[teamId] : {}) };
  teamMap[key] = !!counted;
  all[teamId] = teamMap;
  FCDataStore.setLeagueMeta(leagueId, { positionTallyCounted: all });
  syncToAppArrays();
}

function talliesFromTagCounts(counts) {
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Non-roster names from Matchweek lineups, aggregated like roster tallies. */
function collectManualSeasonTallyEntries(teamId, leagueId) {
  if (!teamId || !leagueId || typeof positionTrailEndWeekForLeague !== "function") return [];
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueId)) return [];
  const endWeek = positionTrailEndWeekForLeague(leagueId);
  if (!(endWeek > 0)) return [];

  const byKey = new Map();
  const matchesAll = state().matches.filter((m) => m.leagueId === leagueId);

  for (let week = 1; week <= endWeek; week++) {
    const mwLabel = `MW ${week}`;
    const matches = matchesAll.filter(
      (m) =>
        (m.homeTeamId === teamId || m.awayTeamId === teamId) &&
        (m.matchday === mwLabel ||
          (typeof parseMatchweekNumber === "function" && parseMatchweekNumber(m.matchday) === week)),
    );
    const weekKeys = new Set();
    for (const m of matches) {
      const side = m.homeTeamId === teamId ? m.lineups?.home : m.lineups?.away;
      if (!side?.length) continue;
      for (const slot of side) {
        if (!slot?.name) continue;
        const tag = String(slot.tag ?? "").trim().toUpperCase();
        if (!tag) continue;
        if (findRosterPlayerForLineupSlot(teamId, slot)) continue;
        const name = stripCaptainSuffix(slot.name);
        const norm = typeof normLineupName === "function" ? normLineupName(name) : String(name).trim().toLowerCase();
        const number = slot.number ?? "—";
        const key = `m:${number}|${norm}`;
        if (weekKeys.has(key)) continue;
        weekKeys.add(key);
        let row = byKey.get(key);
        if (!row) {
          row = { key, number, name, counts: new Map() };
          byKey.set(key, row);
        }
        row.counts.set(tag, (row.counts.get(tag) || 0) + 1);
      }
    }
  }

  return [...byKey.values()].map((row) => ({
    key: row.key,
    isManual: true,
    number: row.number,
    name: row.name,
    tallies: talliesFromTagCounts(row.counts),
    p: null,
  }));
}

function compareSeasonTallyEntries(a, b) {
  const rankA = lineupTagRoleRank(primaryPlayedTallyTag(a.tallies));
  const rankB = lineupTagRoleRank(primaryPlayedTallyTag(b.tallies));
  if (rankA !== rankB) return rankA - rankB;
  const an = Number(a.number);
  const bn = Number(b.number);
  const aNum = Number.isFinite(an) && an > 0 ? an : 999;
  const bNum = Number.isFinite(bn) && bn > 0 ? bn : 999;
  return aNum - bNum || String(a.name).localeCompare(String(b.name));
}

function seasonTallyEntriesForTeam(team, leagueId) {
  if (!team || typeof playerPositionTallies !== "function") return [];
  const roster = playersForTeam(team.id)
    .map((p) => ({
      key: String(p.id),
      isManual: false,
      number: p.number,
      name: stripCaptainSuffix(p.name),
      tallies: playerPositionTallies(p, leagueId),
      p,
    }))
    .filter((e) => e.tallies.length);
  const manuals = collectManualSeasonTallyEntries(team.id, leagueId);
  const entries = [...roster, ...manuals].map((e) => ({
    ...e,
    counted: isPositionTallyCounted(leagueId, team.id, e.key, e.isManual),
  }));

  const custom = getPositionTallyOrder(leagueId, team.id);
  const sortGroup = (list) => {
    if (custom?.length) {
      const rank = new Map(custom.map((id, i) => [id, i]));
      list.sort((a, b) => {
        const ra = rank.has(a.key) ? rank.get(a.key) : 1e9;
        const rb = rank.has(b.key) ? rank.get(b.key) : 1e9;
        if (ra !== rb) return ra - rb;
        return compareSeasonTallyEntries(a, b);
      });
    } else {
      list.sort(compareSeasonTallyEntries);
    }
  };

  const counted = entries.filter((e) => e.counted);
  const ignored = entries.filter((e) => !e.counted);
  sortGroup(counted);
  sortGroup(ignored);
  return { counted, ignored };
}

function seasonTallyAppearanceMeta(match, teamId, week, tag) {
  const side = matchLogSideForTeam(match, teamId);
  const oppId = side === "home" ? match?.awayTeamId : match?.homeTeamId;
  const opp = oppId ? state().teams.find((t) => t.id === oppId) : null;
  const score = Array.isArray(match?.score) ? match.score : null;
  const scoreLabel =
    score && Number.isFinite(Number(score[0])) && Number.isFinite(Number(score[1]))
      ? `${score[0]}–${score[1]}`
      : "";
  const venue = side === "home" ? "H" : side === "away" ? "A" : "";
  return {
    week,
    tag: String(tag ?? "").trim().toUpperCase(),
    matchday: match?.matchday || `MW ${week}`,
    opponent: opp?.name || "Opponent",
    venue,
    scoreLabel,
    status: String(match?.status ?? "").trim(),
  };
}

/** Match-by-match starts for a season tally row, grouped by position tag. */
function seasonTallyAppearancesByTag(entry, teamId, leagueId) {
  if (!entry || !teamId || !leagueId) return [];
  const byTag = new Map();
  const push = (app) => {
    if (!app?.tag) return;
    const list = byTag.get(app.tag) ?? [];
    list.push(app);
    byTag.set(app.tag, list);
  };

  if (!entry.isManual && entry.p && typeof playerLineupPositionStarts === "function") {
    for (const { week, tag } of playerLineupPositionStarts(entry.p, leagueId)) {
      const match = findTeamMatchForWeek(leagueId, teamId, week);
      push(seasonTallyAppearanceMeta(match, teamId, week, tag));
    }
  } else if (entry.isManual && typeof positionTrailEndWeekForLeague === "function") {
    const endWeek = positionTrailEndWeekForLeague(leagueId);
    const targetNorm =
      typeof normLineupName === "function" ? normLineupName(entry.name) : String(entry.name ?? "").trim().toLowerCase();
    const targetNum = String(entry.number ?? "").trim();
    for (let week = 1; week <= endWeek; week++) {
      const match = findTeamMatchForWeek(leagueId, teamId, week);
      if (!match) continue;
      const side = matchLogSideForTeam(match, teamId);
      const lineup = side ? match.lineups?.[side] ?? [] : [];
      for (const slot of lineup) {
        if (!slot?.name) continue;
        if (findRosterPlayerForLineupSlot(teamId, slot)) continue;
        const name = stripCaptainSuffix(slot.name);
        const norm = typeof normLineupName === "function" ? normLineupName(name) : String(name).trim().toLowerCase();
        const number = String(slot.number ?? "—").trim();
        if (norm !== targetNorm || number !== targetNum) continue;
        const tag = String(slot.tag ?? "").trim().toUpperCase();
        if (!tag) continue;
        push(seasonTallyAppearanceMeta(match, teamId, week, tag));
        break;
      }
    }
  }

  const order = new Map((entry.tallies ?? []).map((t, i) => [t.tag, i]));
  return [...byTag.entries()]
    .map(([tag, apps]) => ({
      tag,
      count: apps.length,
      apps: apps.sort((a, b) => a.week - b.week),
    }))
    .sort((a, b) => (order.get(a.tag) ?? 99) - (order.get(b.tag) ?? 99) || b.count - a.count || a.tag.localeCompare(b.tag));
}

function matchLogTallyDetailHtml(entry, teamId, leagueId) {
  const groups = seasonTallyAppearancesByTag(entry, teamId, leagueId);
  if (!groups.length) {
    return `<div class="matchlog-tally-detail" hidden data-tally-detail="${esc(entry.key)}">
      <p class="admin-muted mb-0">No match starts found for this player.</p>
    </div>`;
  }
  const sections = groups
    .map((g) => {
      const label =
        typeof lineupTagDisplayName === "function" ? lineupTagDisplayName(g.tag) : g.tag;
      const rows = g.apps
        .map((app) => {
          const bits = [
            app.matchday,
            app.venue ? `vs ${app.opponent} (${app.venue})` : `vs ${app.opponent}`,
            app.scoreLabel,
            app.status && app.status !== "NS" ? app.status : "",
          ]
            .filter(Boolean)
            .join(" · ");
          return `<li class="matchlog-tally-match">${esc(bits)}</li>`;
        })
        .join("");
      return `<section class="matchlog-tally-pos">
        <h5 class="matchlog-tally-pos__title"><span>${esc(g.tag)}</span> ${esc(label)} · ${g.count}</h5>
        <ul class="matchlog-tally-matches">${rows}</ul>
      </section>`;
    })
    .join("");
  return `<div class="matchlog-tally-detail" hidden data-tally-detail="${esc(entry.key)}">${sections}</div>`;
}

function matchLogTallyRowHtml(entry, { draggable, teamId, leagueId }) {
  const bits = entry.tallies.map((t) => `${esc(t.tag)}×${t.count}`).join(" · ");
  const manualBadge = entry.isManual
    ? `<span class="matchlog-tally-manual" title="Entered manually in Matchweek (not on roster)">Manual</span>`
    : "";
  const handle = draggable
    ? `<span class="player-drag-handle matchlog-tally-handle" title="Drag to reorder" aria-hidden="true">
        <svg width="12" height="16" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true"><circle cx="4" cy="3" r="1.6"/><circle cx="10" cy="3" r="1.6"/><circle cx="4" cy="9" r="1.6"/><circle cx="10" cy="9" r="1.6"/><circle cx="4" cy="15" r="1.6"/><circle cx="10" cy="15" r="1.6"/></svg>
      </span>`
    : `<span class="matchlog-tally-handle matchlog-tally-handle--off" aria-hidden="true"></span>`;
  return `<li class="matchlog-tally-row${draggable ? " player-sort-row" : " matchlog-tally-row--off"}${entry.isManual ? " matchlog-tally-row--manual" : ""}"${draggable ? ' draggable="true"' : ""} data-tally-key="${esc(entry.key)}">
    <div class="matchlog-tally-main">
      <label class="matchlog-tally-check" title="${entry.counted ? "Counted in position totals" : "Not counted — tick to include"}">
        <input type="checkbox" class="ml-tally-count"${entry.counted ? " checked" : ""} aria-label="Count in position totals" />
      </label>
      ${handle}
      <button type="button" class="matchlog-tally-open" aria-expanded="false" title="Show matches by position">
        <span class="matchlog-tally-name">${esc(entry.number ?? "—")} · ${esc(entry.name)}${manualBadge}</span>
        <span class="matchlog-tally-bits">${bits}</span>
      </button>
    </div>
    ${matchLogTallyDetailHtml(entry, teamId, leagueId)}
  </li>`;
}

function matchLogSeasonTallyHtml(team, leagueId) {
  if (!team || typeof playerPositionTallies !== "function") return "";
  const { counted, ignored } = seasonTallyEntriesForTeam(team, leagueId);
  if (!counted.length && !ignored.length) {
    return `<div class="matchlog-tally-block"><p class="matchlog-tally-title">Season position counts</p><p class="admin-muted mb-0">No starts logged yet for this squad.</p></div>`;
  }
  const countedHtml = counted.map((e) => matchLogTallyRowHtml(e, { draggable: true, teamId: team.id, leagueId })).join("");
  const ignoredHtml = ignored.map((e) => matchLogTallyRowHtml(e, { draggable: false, teamId: team.id, leagueId })).join("");
  return `<div class="matchlog-tally-block">
    <p class="matchlog-tally-title">Season position counts</p>
    <p class="admin-muted matchlog-tally-hint">Tick to include in counts. Tap a player to see which matches they started in each position. Manual Matchweek names (not on roster) start unticked. Drag counted rows to reorder.</p>
    <ul class="matchlog-tally-list" id="matchLogTallyList">${countedHtml || `<li class="matchlog-tally-empty admin-muted">No players counted yet.</li>`}</ul>
    ${
      ignored.length
        ? `<p class="matchlog-tally-sub">Not counted</p>
           <ul class="matchlog-tally-list matchlog-tally-list--off" id="matchLogTallyIgnored">${ignoredHtml}</ul>`
        : ""
    }
  </div>`;
}

function panelMatchLog() {
  const teams = teamsForLeague(leagueFilter);
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
  if (!matchLogTeamFilter || !teams.some((t) => t.id === matchLogTeamFilter)) {
    matchLogTeamFilter = teams[0]?.id ?? "";
  }
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const published = Number(meta.matchweek) || 1;
  if (!(matchLogWeek > 0)) matchLogWeek = published;
  const ceiling = Math.max(leagueMatchweekCeiling(leagueFilter), matchLogWeek, published);

  const teamOpts = teams
    .map((t) => `<option value="${esc(t.id)}"${t.id === matchLogTeamFilter ? " selected" : ""}>${esc(t.name)}</option>`)
    .join("");
  const weekOpts = Array.from({ length: ceiling }, (_, i) => {
    const n = i + 1;
    return `<option value="${n}"${matchLogWeek === n ? " selected" : ""}>Matchweek ${n}</option>`;
  }).join("");

  const team = teams.find((t) => t.id === matchLogTeamFilter);
  const match = !isWc && team ? findTeamMatchForWeek(leagueFilter, team.id, matchLogWeek) : null;
  const side = match ? matchLogSideForTeam(match, team.id) : null;
  const lineup = side ? match.lineups?.[side] ?? [] : [];
  const squad = team ? playersForTeam(team.id) : [];
  const oppId = match ? (side === "home" ? match.awayTeamId : match.homeTeamId) : "";
  const opp = oppId ? state().teams.find((t) => t.id === oppId) : null;

  let body = "";
  if (isWc) {
    body = `<div class="matchlog-empty"><p>Match log is for club leagues. Use Matchweek for World Cup fixtures.</p></div>`;
  } else if (!teams.length) {
    body = `<div class="matchlog-empty"><p>Add teams first, then return here.</p></div>`;
  } else if (!match) {
    body = `<div class="matchlog-empty"><p>No fixture for <strong>${esc(team?.name ?? "this team")}</strong> in Matchweek ${matchLogWeek}.</p><p class="admin-muted">Add the fixture in Matchweek / Matches first.</p></div>`;
  } else if (!squad.length) {
    body = `<div class="matchlog-empty"><p>No players on this squad yet.</p></div>`;
  } else {
    const rows = squad
      .map((p) => {
        const slot =
          lineup.find((s) => findRosterPlayerForLineupSlot(team.id, s)?.id === p.id) || null;
        const ga = matchLogGaForPlayer(match, team.id, p.name);
        return matchLogRowHtml(p, slot, ga);
      })
      .join("");
    body = `
      <div class="matchlog-fixture-meta admin-muted">
        ${esc(side === "home" ? "Home" : "Away")} vs ${esc(opp?.name ?? "—")} · ${esc(match.matchday ?? `MW ${matchLogWeek}`)} · ${esc(match.status ?? "NS")}
        · Goals/assists edit in <strong>Matchweek</strong>
      </div>
      <div class="matchlog-table-wrap">
        <table class="matchlog-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>XI</th>
              <th>Pos</th>
              <th>G</th>
              <th>A</th>
              <th>Min</th>
              <th>YC</th>
              <th>RC</th>
            </tr>
          </thead>
          <tbody id="matchLogBody">${rows}</tbody>
        </table>
      </div>
      ${matchLogSeasonTallyHtml(team, leagueFilter)}
      <div class="matchlog-footer">
        <button type="button" class="mw-btn-ghost" id="btnMatchLogClearXi" title="Uncheck every XI box">Clear XI</button>
        <button type="button" class="mw-btn-ghost" id="btnMatchLogFillPos" title="Fill empty Pos from each player profile role">Fill empty Pos</button>
        <button type="button" class="mw-btn-primary" id="btnSaveMatchLog">Save match log</button>
      </div>`;
  }

  return `
    <div class="mw-page matchlog-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Player logs</p>
            <h2 class="mw-heading">Match log</h2>
            <p class="mw-lead">Per-player positions for a club matchweek. Prefills from Matchweek lineups — edit and save without re-keying.</p>
          </div>
          <aside class="mw-hero__aside">
            <div class="matchweek-broadcast">
              <span class="matchweek-broadcast__eyebrow">${esc(leagueName)}</span>
              <strong class="matchweek-broadcast__title">${esc(team?.name ?? "Pick a team")}</strong>
              <span class="matchweek-broadcast__range">MW ${matchLogWeek}</span>
            </div>
          </aside>
        </div>
      </header>
      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe" aria-hidden="true"></div>
        <div class="matchlog-filters row g-2 g-md-3">
          <div class="col-12 col-md-4">${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}</div>
          <div class="col-12 col-md-4">
            <div class="mw-field mb-0">
              <label for="matchLogTeam">Team</label>
              <div class="mw-select-wrap">
                <select id="matchLogTeam" class="mw-select"${teams.length ? "" : " disabled"}>${teamOpts || "<option value=\"\">—</option>"}</select>
              </div>
            </div>
          </div>
          <div class="col-12 col-md-4">
            <div class="mw-field mb-0">
              <label for="matchLogWeek">Matchweek</label>
              <div class="mw-select-wrap">
                <select id="matchLogWeek" class="mw-select"${isWc ? " disabled" : ""}>${weekOpts}</select>
              </div>
            </div>
          </div>
        </div>
        ${body}
      </section>
    </div>`;
}

function panelScorers() {
  const teams = teamsForLeague(leagueFilter);
  const leagueName = leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter;
  const liveRows =
    typeof topScorerRowsFromMatches === "function"
      ? topScorerRowsFromMatches(leagueFilter, 50).map((r) => [r.name, r.club, r.value])
      : [];
  const storedRows = scorersRows(leagueFilter);
  const rows = liveRows.length ? liveRows : storedRows;
  const stats = scorersStats(rows, teams);
  const leaderTeam = standingsTeamForClub(stats.leaderClub, teams);
  const listBody = storedRows.length
    ? storedRows.map(([name, club, goals], i) => renderScorerRowHtml(name, club, goals, i, teams, stats.maxGoals)).join("")
    : scorersEmptyListHtml();

  const livePreview = liveRows.length
    ? `<div class="scorers-live-preview">
        <p class="scorers-live-preview__title">Live from match goal events</p>
        <ol class="scorers-live-preview__list">
          ${liveRows
            .slice(0, 10)
            .map(
              ([name, club, goals], i) =>
                `<li><span class="scorers-live-rank">${i + 1}</span> ${esc(name)} <span class="admin-muted">(${esc(club)})</span> — <strong>${goals}</strong></li>`,
            )
            .join("")}
        </ol>
      </div>`
    : `<p class="admin-muted scorers-live-empty">No goal events yet — enter scorers in Matchweek fixtures. Public Top Scorers will use live events when available.</p>`;

  const emptyTeams = !teams.length
    ? `<div class="scorers-empty">
        <div class="scorers-empty__icon" aria-hidden="true"></div>
        <p class="scorers-empty__title">No teams yet</p>
        <p class="scorers-empty__text">Add teams in the <strong>Teams</strong> tab first, then return here to build the top scorers chart.</p>
      </div>`
    : "";

  const leaderLine = stats.leaderName
    ? `${stats.leaderName} · ${stats.leaderGoals} goal${stats.leaderGoals === 1 ? "" : "s"}`
    : "No scorers yet";

  return `
    <div class="mw-page scorers-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
          <div class="mw-hero__markings"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow mw-eyebrow--live">Goal charts</p>
            <h2 class="mw-heading">Top scorers</h2>
            <p class="mw-lead">The public site ranks scorers from <strong>Matchweek goal events</strong>. Sync below to refresh the published list for export.</p>
            ${rows.length ? scorersStatChipsHtml(stats) : ""}
          </div>
          <aside class="mw-hero__aside">
            <div class="scorers-hero-preview">
              ${adminTeamCrestHtml(leaderTeam)}
              <div class="mw-hero-preview scorers-hero-preview__box">
                <span class="mw-hero-preview-label">${esc(stats.leaderClub || leagueName)}</span>
                <strong class="mw-hero-preview-title">${stats.leaderName ? esc(stats.leaderName) : `${rows.length} scorer${rows.length === 1 ? "" : "s"}`}</strong>
                <span class="mw-hero-preview-range">${esc(leaderLine)}</span>
              </div>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--scorers" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--scorers" aria-hidden="true"></div>
          <div>
            <h3>Live preview</h3>
            <p>Aggregated from decided matches (week ≤ live matchweek). Own goals excluded.</p>
          </div>
        </div>
        <div class="scorers-filter-bar">
          <div class="row g-2 g-md-3 align-items-end">
            <div class="col-12 col-md-6 col-lg-4">
              ${leagueSelect("leagueFilter", leagueFilter, "mw-field mw-field--league mb-0")}
            </div>
            ${
              emptyTeams
                ? ""
                : `<div class="col-6 col-md-3 col-lg-2">
              <div class="mw-field mb-0">
                <label for="tmScorersSeason">Season starts</label>
                <input id="tmScorersSeason" class="mw-input" type="number" min="1900" max="2100" step="1" value="${esc(tmScorersSeason)}" />
              </div>
            </div>
            <div class="col-6 col-md-3 col-lg-3">
              <button type="button" class="mw-btn-ghost players-auto-btn w-100" id="btnTmScorersFetch"${
                tmSyncLocalProxyReady() && resolveTmCompetitionId(leagueFilter) ? "" : " disabled"
              } title="${
                tmSyncLocalProxyReady()
                  ? resolveTmCompetitionId(leagueFilter)
                    ? "Fill published list from Transfermarkt (serve.bat)"
                    : "Set Transfermarkt competition id in Leagues first"
                  : "Only available via serve.bat on your computer"
              }">Fetch from Transfermarkt</button>
            </div>`
            }
          </div>
        </div>
        ${emptyTeams || livePreview}
        ${
          emptyTeams
            ? ""
            : `<div class="scorers-form-footer scorers-form-footer--sync">
          <button type="button" class="mw-btn-primary scorers-save-btn" id="btnSyncScorersFromMatches">Sync published list from matches</button>
        </div>`
        }
      </section>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--scorers" aria-hidden="true"></div>
        <div class="mw-card-head mw-card-head--icon">
          <div class="mw-card-head__icon mw-card-head__icon--scorers" aria-hidden="true"></div>
          <div>
            <h3>Published list (fallback / export)</h3>
            <p>${storedRows.length} stored row${storedRows.length === 1 ? "" : "s"}. Manual edits still work after sync if you need an override.</p>
          </div>
        </div>
        ${
          emptyTeams
            ? ""
            : `<div class="scorers-list-wrap">
          <div class="scorers-list" id="scorersList">${listBody}</div>
        </div>
        <div class="scorers-form-footer">
          <button type="button" class="mw-btn-ghost scorers-add-btn" id="btnAddScorerRow">Add row</button>
          <button type="button" class="mw-btn-primary scorers-save-btn" id="btnSaveScorers">Save scorers</button>
        </div>`
        }
      </section>
    </div>
  `;
}

const HIST_AUDIT_ISSUE_LABELS = {
  missing_player_id: "Missing player ID",
  missing_player: "Missing player",
  orphan_player_ref: "Orphan player ref (pre-Phase-5 suspect)",
  missing_match_id: "Missing match ID",
  missing_match: "Missing match",
  invalid_team: "Invalid team",
  ambiguous_club: "Blank historical club",
  mismatched_club_fixture: "Club ≠ fixture sides",
  duplicate_player_match: "Duplicate player–match",
  invalid_position: "Invalid position",
  invalid_position_tag: "Invalid position tag",
  played_without_position: "Played without position",
  invalid_status: "Invalid status",
};

function refreshHistAuditCache() {
  if (typeof FCDataStore.buildPlayerMatchPositionRepairProposals !== "function") {
    histAuditCache = { audit: FCDataStore.auditPlayerMatchPositions?.() || { issues: [], summary: {}, totalRecords: 0, validRecords: 0, attentionRecords: 0 }, proposals: [] };
    return histAuditCache;
  }
  histAuditCache = FCDataStore.buildPlayerMatchPositionRepairProposals();
  return histAuditCache;
}

function histAuditProposalForIssue(issue, proposals) {
  const recordId =
    issue.recordId ||
    issue.id ||
    (issue.playerId && issue.matchId ? `${issue.playerId}__${issue.matchId}` : "");
  return (proposals || []).find(
    (p) =>
      p.recordId === recordId &&
      (p.issueTypes || []).includes(issue.type),
  );
}

function panelHistoryAudit() {
  const pack = refreshHistAuditCache();
  const audit = pack.audit || { issues: [], summary: {}, totalRecords: 0, validRecords: 0, attentionRecords: 0 };
  const proposals = pack.proposals || [];
  const q = histAuditSearch.trim().toLowerCase();
  const filter = histAuditFilter || "all";

  const filtered = (audit.issues || []).filter((issue) => {
    if (filter !== "all" && issue.type !== filter) return false;
    if (!q) return true;
    const blob = [
      issue.playerId,
      issue.playerName,
      issue.matchId,
      issue.teamId,
      issue.teamName,
      issue.homeTeamName,
      issue.awayTeamName,
      issue.matchday,
      issue.position,
      issue.status,
      issue.type,
      HIST_AUDIT_ISSUE_LABELS[issue.type] || "",
    ]
      .join(" ")
      .toLowerCase();
    return blob.includes(q);
  });

  const summaryChips = Object.entries(audit.summary || {})
    .filter(([type]) => type !== "invalid_position_tag")
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(
      ([type, n]) =>
        `<button type="button" class="hist-audit-chip${filter === type ? " is-active" : ""}" data-hist-filter="${esc(type)}">${esc(HIST_AUDIT_ISSUE_LABELS[type] || type)} <strong>${n}</strong></button>`,
    )
    .join("");

  const rows = filtered
    .map((issue) => {
      const recordId =
        issue.recordId ||
        (issue.playerId && issue.matchId ? `${issue.playerId}__${issue.matchId}` : `row-${issue.type}`);
      const proposal = histAuditProposalForIssue(issue, proposals);
      const proposalId = proposal?.id || "";
      const checked = proposalId && histAuditSelected.has(proposalId) ? " checked" : "";
      const canSelect = Boolean(proposal && proposal.proposed && !proposal.requiresManual);
      const playerLabel = issue.playerName
        ? `${esc(issue.playerName)} <code>${esc(issue.playerId)}</code>`
        : `<code title="Unresolved player id">${esc(issue.playerId || "—")}</code>`;
      const fixture =
        issue.homeTeamName || issue.awayTeamName
          ? `${esc(issue.homeTeamName || issue.homeTeamId || "?")} vs ${esc(issue.awayTeamName || issue.awayTeamId || "?")}`
          : esc(issue.matchId || "—");
      const suggestion = proposal
        ? proposal.requiresManual
          ? `<span class="hist-audit-sug hist-audit-sug--manual">Manual investigation · ${esc(proposal.confidence)}</span><div class="admin-muted hist-audit-evidence">${esc(proposal.evidence || proposal.reason || "")}</div>`
          : `<span class="hist-audit-sug hist-audit-sug--ok">${esc(proposal.action)} · ${esc(proposal.confidence)}</span><div class="admin-muted hist-audit-evidence">${esc(proposal.evidence || proposal.reason || "")}</div>
             <div class="hist-audit-diff"><span>Before</span> <code>${esc(JSON.stringify({ playerId: proposal.original?.playerId, teamId: proposal.original?.teamId, position: proposal.original?.position, status: proposal.original?.status }))}</code></div>
             <div class="hist-audit-diff"><span>After</span> <code>${esc(JSON.stringify({ playerId: proposal.proposed?.playerId, teamId: proposal.proposed?.teamId, position: proposal.proposed?.position, status: proposal.proposed?.status }))}</code></div>`
        : `<span class="hist-audit-sug hist-audit-sug--manual">Review only</span>`;
      return `<tr data-hist-record="${esc(recordId)}">
        <td>${canSelect ? `<input type="checkbox" data-hist-select="${esc(proposalId)}" aria-label="Select repair"${checked} />` : "—"}</td>
        <td>${playerLabel}</td>
        <td><code>${esc(issue.matchId || "—")}</code><div class="admin-muted">${esc(issue.matchday || "—")}${issue.matchTime ? ` · ${esc(issue.matchTime)}` : ""}</div></td>
        <td>${fixture}</td>
        <td>${esc(issue.teamName || issue.teamId || "—")}<div class="admin-muted"><code>${esc(issue.teamId || "")}</code></div></td>
        <td>${esc(issue.status || "—")} / ${esc(issue.position || "—")}</td>
        <td><span class="hist-audit-issue">${esc(HIST_AUDIT_ISSUE_LABELS[issue.type] || issue.type)}</span></td>
        <td>${suggestion}</td>
      </tr>`;
    })
    .join("");

  const applyable = proposals.filter((p) => p.proposed && !p.requiresManual).length;
  const selectedCount = [...histAuditSelected].filter((id) => proposals.some((p) => p.id === id && p.proposed && !p.requiresManual)).length;
  const backupNote = histAuditLastBackup
    ? `<p class="admin-muted mb-0">Last backup in session: ${esc(histAuditLastBackup.createdAt)} · ${histAuditLastBackup.records?.length || 0} record(s)</p>`
    : `<p class="admin-muted mb-0">No repair backup in this session yet.</p>`;
  const applyLog = histAuditLastApplyLog
    ? `<div class="hist-audit-log"><strong>Last apply:</strong> ${histAuditLastApplyLog.applied} changed · ${histAuditLastApplyLog.skipped} skipped · ${esc(histAuditLastApplyLog.at)}</div>`
    : "";

  return `
    <div class="mw-page hist-audit-page">
      <header class="mw-hero mw-hero--stadium">
        <div class="mw-hero__atmosphere" aria-hidden="true">
          <div class="mw-hero__glow"></div>
          <div class="mw-hero__pitch"></div>
        </div>
        <div class="mw-hero__grid">
          <div class="mw-hero__copy">
            <p class="mw-eyebrow">Integrity</p>
            <h2 class="mw-heading">Historical data audit</h2>
            <p class="mw-lead">Inspect <code>playerMatchPositions</code> issues (including pre-Phase-5 orphan ids). Audit is read-only until you export a backup and confirm selected repairs. Nothing is auto-fixed.</p>
          </div>
          <aside class="mw-hero__aside">
            <div class="mw-hero-preview">
              <span class="mw-hero-preview-label">Records</span>
              <strong class="mw-hero-preview-title">${audit.totalRecords}</strong>
              <span class="mw-hero-preview-range">${audit.validRecords} valid · ${audit.attentionRecords} need attention · ${proposals.length} proposals</span>
            </div>
          </aside>
        </div>
      </header>

      <section class="mw-card mw-card--striped">
        <div class="mw-card__stripe mw-card__stripe--form" aria-hidden="true"></div>
        <div class="mw-card-head">
          <h3>Issue breakdown</h3>
          <p>Warnings are not always errors. Orphan player refs are never auto-reassigned without your selection and confirmation.</p>
        </div>
        <div class="hist-audit-chips">
          <button type="button" class="hist-audit-chip${filter === "all" ? " is-active" : ""}" data-hist-filter="all">All issues <strong>${(audit.issues || []).length}</strong></button>
          ${summaryChips}
        </div>
        <div class="hist-audit-toolbar">
          <input id="histAuditSearch" class="mw-input" type="search" placeholder="Search player id, match, club…" value="${esc(histAuditSearch)}" />
          <button type="button" class="mw-btn-ghost" id="btnHistAuditRefresh">Re-run audit</button>
          <button type="button" class="mw-btn-ghost" id="btnHistAuditExportIssues">Export issues JSON</button>
        </div>
        <div class="hist-audit-table-wrap">
          <table class="hist-audit-table">
            <thead>
              <tr>
                <th>Select</th>
                <th>Player</th>
                <th>Match</th>
                <th>Fixture</th>
                <th>Historical club</th>
                <th>Status / pos</th>
                <th>Issue</th>
                <th>Suggested action</th>
              </tr>
            </thead>
            <tbody>
              ${
                rows ||
                `<tr><td colspan="8" class="admin-muted">No issues in this filter${q ? " / search" : ""}.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="mw-card">
        <div class="mw-card-head">
          <h3>Safe repair preview</h3>
          <p>${applyable} proposal${applyable === 1 ? "" : "s"} could be applied after backup. Duplicates and low-confidence orphans stay manual-only. Selected: <strong id="histAuditSelectedCount">${selectedCount}</strong></p>
        </div>
        <div class="hist-audit-repair">
          <button type="button" class="mw-btn-ghost" id="btnHistAuditSelectApplyable">Select all applyable</button>
          <button type="button" class="mw-btn-ghost" id="btnHistAuditClearSelect">Clear selection</button>
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnHistAuditBackup" ${selectedCount ? "" : "disabled"}>1. Export backup of selected</button>
          <label class="hist-audit-ack"><input type="checkbox" id="histAuditBackupAck"${histAuditBackupAck ? " checked" : ""}${histAuditLastBackup ? "" : " disabled"} /> I downloaded / saved the backup</label>
          <button type="button" class="mw-btn-danger" id="btnHistAuditApply" ${selectedCount && histAuditBackupAck ? "" : "disabled"}>2. Apply selected repairs</button>
        </div>
        ${backupNote}
        ${applyLog}
        <p class="mw-field-note admin-muted mb-0">Repairs never rewrite unselected rows, never delete duplicates automatically, and never use current club alone as historical club evidence. Manual source is preserved.</p>
      </section>

      ${panelDatasetReconciliation()}
      ${panelMatchRecovery83a()}
      ${panelProvenance83b()}
      ${panelSourceConflictResolution83c()}
    </div>
  `;
}

function panelDatasetReconciliation() {
  const preview = recon82Cache;
  const snap = preview?.snapshots;
  const matches = preview?.matchCatalog;
  const positions = preview?.positions;
  const filter = recon82Filter || "summary";
  const q = (recon82Search || "").trim().toLowerCase();

  const summaryBlock = !preview
    ? `<p class="admin-muted mb-0">${recon82Loading ? "Comparing local Admin data to data.json…" : recon82Error ? esc(recon82Error) : "Click “Load reconciliation preview” to compare isolated copies of local vs published. No apply/merge/import in this phase."}</p>`
    : `<div class="recon82-meta">
        <div><span class="admin-muted">Local</span><strong>rev ${esc(String(snap.local.revision))}</strong><div class="admin-muted">${snap.local.matches} matches · ${snap.local.positions} positions</div></div>
        <div><span class="admin-muted">Published</span><strong>rev ${esc(String(snap.published.revision))}</strong><div class="admin-muted">${snap.published.matches} matches · ${snap.published.positions} positions</div></div>
        <div><span class="admin-muted">Firebase</span><strong>${esc(snap.firebase?.status || "NOT_VERIFIED")}</strong></div>
      </div>
      <div class="recon82-chips">
        <button type="button" class="hist-audit-chip${filter === "summary" ? " is-active" : ""}" data-recon82-filter="summary">Summary</button>
        <button type="button" class="hist-audit-chip${filter === "pub_matches" ? " is-active" : ""}" data-recon82-filter="pub_matches">Published-only matches <strong>${matches.publishedOnly.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "local_matches" ? " is-active" : ""}" data-recon82-filter="local_matches">Local-only matches <strong>${matches.localOnly.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "match_conflicts" ? " is-active" : ""}" data-recon82-filter="match_conflicts">Shared match diffs <strong>${matches.sharedConflicts.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "dup_matches" ? " is-active" : ""}" data-recon82-filter="dup_matches">Potential duplicates <strong>${matches.potentialDuplicates.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "pub_pos" ? " is-active" : ""}" data-recon82-filter="pub_pos">Published-only positions <strong>${positions.publishedOnly.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "local_pos" ? " is-active" : ""}" data-recon82-filter="local_pos">Local-only positions <strong>${positions.localOnly.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "source" ? " is-active" : ""}" data-recon82-filter="source">Source conflicts <strong>${positions.sourceConflicts.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "position" ? " is-active" : ""}" data-recon82-filter="position">Position conflicts <strong>${positions.positionConflicts.length}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "manual" ? " is-active" : ""}" data-recon82-filter="manual">Manual investigation</button>
      </div>`;

  let tableHtml = "";
  if (preview && filter === "summary") {
    tableHtml = `<ul class="recon82-summary-list">
      <li>Shared matches <strong>${matches.shared}</strong> · identical core fields <strong>${matches.sharedIdentical}</strong> · field diffs <strong>${matches.sharedConflicts.length}</strong> (see filter; often time formatting)</li>
      <li>Published-only matches <strong>${matches.publishedOnly.length}</strong> · valid historical <strong>${matches.publishedOnly.filter((m) => m.classification === "valid_historical_match").length}</strong></li>
      <li>Local-only matches <strong>${matches.localOnly.length}</strong> · preserve all pending review</li>
      <li>Positions: shared <strong>${positions.shared}</strong> · business-identical <strong>${positions.sharedIdenticalBusiness}</strong> · published-only <strong>${positions.publishedOnly.length}</strong> (${positions.publishedOnlyOnSharedMatches} on shared matches / ${positions.publishedOnlyOnPublishedOnlyMatches} need match restore) · local-only <strong>${positions.localOnly.length}</strong></li>
      <li>Conflicts: source lineup→manual <strong>${positions.sourceConflicts.length}</strong> · position value <strong>${positions.positionConflicts.length}</strong></li>
      <li class="admin-muted">Read-only preview only — no Apply / Merge / Import / Publish controls in Phase 8.2.</li>
    </ul>`;
  } else if (preview && filter === "pub_matches") {
    const rows = matches.publishedOnly.filter((m) => !q || JSON.stringify(m).toLowerCase().includes(q));
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Match ID</th><th>Fixture</th><th>When</th><th>Score</th><th>Positions</th><th>Class</th></tr></thead><tbody>${
      rows
        .map(
          (m) => `<tr>
        <td><code>${esc(m.id)}</code><div class="admin-muted">${esc(m.leagueId)} · ${esc(m.matchday)}</div></td>
        <td>${esc(m.homeTeamName)} vs ${esc(m.awayTeamName)}<div class="admin-muted"><code>${esc(m.homeTeamId)}</code> / <code>${esc(m.awayTeamId)}</code></div></td>
        <td>${esc(m.time || "—")}<div class="admin-muted">${esc(m.status || "")}</div></td>
        <td>${Array.isArray(m.score) ? esc(m.score.join("–")) : "—"}<div class="admin-muted">G ${m.goalscorers} · A ${m.assists}</div></td>
        <td>${m.positionCount}</td>
        <td><span class="hist-audit-sug hist-audit-sug--ok">${esc(m.classification)}</span></td>
      </tr>`,
        )
        .join("") || `<tr><td colspan="6" class="admin-muted">No rows</td></tr>`
    }</tbody></table></div>`;
  } else if (preview && filter === "local_matches") {
    const rows = matches.localOnly.filter((m) => !q || JSON.stringify(m).toLowerCase().includes(q));
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Match ID</th><th>Fixture</th><th>When</th><th>Score</th><th>Positions</th><th>Class</th></tr></thead><tbody>${
      rows
        .map(
          (m) => `<tr>
        <td><code>${esc(m.id)}</code></td>
        <td>${esc(m.homeTeamName)} vs ${esc(m.awayTeamName)}</td>
        <td>${esc(m.time || "—")} · ${esc(m.matchday || "")}</td>
        <td>${Array.isArray(m.score) ? esc(m.score.join("–")) : "—"}</td>
        <td>${m.positionCount}</td>
        <td>${esc(m.classification)}</td>
      </tr>`,
        )
        .join("") || `<tr><td colspan="6" class="admin-muted">No rows</td></tr>`
    }</tbody></table></div>`;
  } else if (preview && filter === "match_conflicts") {
    const rows = matches.sharedConflicts.filter((m) => !q || JSON.stringify(m).toLowerCase().includes(q));
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Match ID</th><th>Changed</th><th>Local</th><th>Published</th></tr></thead><tbody>${
      rows
        .map(
          (m) => `<tr>
        <td><code>${esc(m.id)}</code></td>
        <td>${esc((m.changed || []).join(", "))}</td>
        <td class="admin-muted">${esc(m.local?.time || "")} · ${Array.isArray(m.local?.score) ? esc(m.local.score.join("–")) : ""}</td>
        <td class="admin-muted">${esc(m.published?.time || "")} · ${Array.isArray(m.published?.score) ? esc(m.published.score.join("–")) : ""}</td>
      </tr>`,
        )
        .join("") || `<tr><td colspan="4" class="admin-muted">No shared match field diffs</td></tr>`
    }</tbody></table></div>`;
  } else if (preview && filter === "dup_matches") {
    const rows = matches.potentialDuplicates.filter((m) => !q || JSON.stringify(m).toLowerCase().includes(q));
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Local ID</th><th>Published ID</th><th>Confidence</th><th>Evidence</th></tr></thead><tbody>${
      rows
        .map(
          (m) => `<tr>
        <td><code>${esc(m.localId)}</code></td>
        <td><code>${esc(m.publishedId)}</code></td>
        <td>${esc(m.confidence)}</td>
        <td class="admin-muted">${esc(m.note || "")}</td>
      </tr>`,
        )
        .join("") || `<tr><td colspan="4" class="admin-muted">No potential duplicates detected</td></tr>`
    }</tbody></table></div>`;
  } else if (preview && (filter === "pub_pos" || filter === "local_pos" || filter === "manual")) {
    let rows =
      filter === "local_pos"
        ? positions.localOnly
        : filter === "manual"
          ? [
              ...positions.publishedOnly.filter((r) => r.classification === "manual_investigation_required"),
              ...positions.localOnly.filter((r) => r.classification === "manual_investigation_required"),
              ...matches.publishedOnly.filter((m) => m.classification === "manual_investigation_required"),
              ...matches.potentialDuplicates.filter((d) => d.confidence !== "high"),
            ]
          : positions.publishedOnly;
    rows = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q)).slice(0, 400);
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Record / Match</th><th>Player</th><th>Pos / status</th><th>Source</th><th>Class</th></tr></thead><tbody>${
      rows
        .map((r) => {
          if (r.localId && r.publishedId) {
            return `<tr><td><code>${esc(r.localId)}</code> ↔ <code>${esc(r.publishedId)}</code></td><td colspan="2">Duplicate suspect</td><td>${esc(r.confidence)}</td><td>${esc(r.note || "")}</td></tr>`;
          }
          if (r.homeTeamName && !r.playerId) {
            return `<tr><td><code>${esc(r.id)}</code></td><td colspan="3">${esc(r.homeTeamName)} vs ${esc(r.awayTeamName)}</td><td>${esc(r.classification)}</td></tr>`;
          }
          return `<tr>
          <td><code>${esc(r.id || r.matchId || "")}</code><div class="admin-muted">${esc(r.matchId || "")}</div></td>
          <td>${esc(r.playerName || "—")}<div class="admin-muted"><code>${esc(r.playerId || "")}</code></div></td>
          <td>${esc(r.position || "—")} / ${esc(r.status || "—")}</td>
          <td>${esc(r.source || "—")}</td>
          <td>${esc(r.classification || "—")}</td>
        </tr>`;
        })
        .join("") || `<tr><td colspan="5" class="admin-muted">No rows</td></tr>`
    }</tbody></table></div>${rows.length >= 400 ? `<p class="admin-muted">Showing first 400 — export JSON for full list.</p>` : ""}`;
  } else if (preview && (filter === "source" || filter === "position")) {
    const rows = (filter === "source" ? positions.sourceConflicts : positions.positionConflicts)
      .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q))
      .slice(0, 400);
    tableHtml = `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Player / match</th><th>Local</th><th>Published</th><th>Changed</th><th>Recommendation</th></tr></thead><tbody>${
      rows
        .map(
          (r) => `<tr>
        <td>${esc(r.playerName || "—")}<div class="admin-muted"><code>${esc(r.id)}</code></div><div class="admin-muted">${esc(r.fixture)} · ${esc(r.matchday || "")}</div></td>
        <td>${esc(r.local?.position)} / ${esc(r.local?.status)} · ${esc(r.local?.source)}<div class="admin-muted">${esc(r.local?.updatedAt || "")}</div></td>
        <td>${esc(r.published?.position)} / ${esc(r.published?.status)} · ${esc(r.published?.source)}<div class="admin-muted">${esc(r.published?.updatedAt || "")}</div></td>
        <td>${esc((r.changed || []).join(", "))}</td>
        <td class="admin-muted">${esc(r.recommendation || "")}</td>
      </tr>`,
        )
        .join("") || `<tr><td colspan="5" class="admin-muted">No conflicts</td></tr>`
    }</tbody></table></div>`;
  }

  return `
      <section class="mw-card recon82-section">
        <div class="mw-card-head">
          <h3>Dataset Reconciliation</h3>
          <p>Phase 8.2 read-only preview of local <code>fc_data_v1</code> vs published <code>data.json</code>. Compares isolated copies only. No merge, import, publish, or Firebase write.</p>
        </div>
        <div class="hist-audit-toolbar">
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnRecon82Load" ${recon82Loading ? "disabled" : ""}>${recon82Loading ? "Loading…" : "Load reconciliation preview"}</button>
          <input id="recon82Search" class="mw-input" type="search" placeholder="Search player, match ID, fixture…" value="${esc(recon82Search)}" ${preview ? "" : "disabled"} />
          <button type="button" class="mw-btn-ghost" id="btnRecon82Export" ${preview ? "" : "disabled"}>Export reconciliation JSON</button>
        </div>
        ${summaryBlock}
        ${tableHtml}
      </section>`;
}

function bindDatasetReconciliation() {
  if (activeTab !== "historyaudit") return;

  $$("[data-recon82-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      recon82Filter = btn.getAttribute("data-recon82-filter") || "summary";
      renderPanel();
    });
  });

  $("#recon82Search")?.addEventListener("change", (e) => {
    recon82Search = e.target.value || "";
    renderPanel();
  });
  $("#recon82Search")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      recon82Search = e.target.value || "";
      renderPanel();
    }
  });

  $("#btnRecon82Load")?.addEventListener("click", async () => {
    if (typeof FCDataStore.buildDatasetReconciliationAgainstDataJson !== "function") {
      return toast("Reconciliation API unavailable");
    }
    recon82Loading = true;
    recon82Error = null;
    renderPanel();
    try {
      recon82Cache = await FCDataStore.buildDatasetReconciliationAgainstDataJson({ skipFirebase: true });
      recon82Filter = "summary";
      toast("Reconciliation preview loaded (read-only)");
    } catch (err) {
      recon82Error = String(err?.message || err);
      recon82Cache = null;
      toast("Reconciliation failed");
    } finally {
      recon82Loading = false;
      renderPanel();
    }
  });

  $("#btnRecon82Export")?.addEventListener("click", () => {
    if (!recon82Cache) return toast("Load preview first");
    const blob = new Blob([JSON.stringify(recon82Cache, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `phase82-reconciliation-preview-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast("Exported reconciliation preview JSON");
  });

  bindMatchRecovery83a();
}

function panelMatchRecovery83a() {
  const preview = matchRec83Cache;
  const filter = matchRec83Filter || "all";
  const q = (matchRec83Search || "").trim().toLowerCase();
  const tallies = preview?.tallies;
  const candidates = preview?.candidates || [];
  const filtered = candidates.filter((c) => {
    if (filter === "eligible" && c.eligibility !== "eligible") return false;
    if (filter === "blocked" && c.eligibility !== "blocked") return false;
    if (filter === "manual" && c.eligibility !== "manual_review") return false;
    if (!q) return true;
    return JSON.stringify(c).toLowerCase().includes(q);
  });

  const selectedEligible = [...matchRec83Selected].filter((id) =>
    candidates.some((c) => c.id === id && c.eligibility === "eligible"),
  );
  const driftNote = preview?.requiresFreshReview
    ? `<div class="match-rec83-warn">Snapshot differs from Phase 8.2 baseline — review fresh counts before recovering.<ul>${(preview.baselineComparison?.drift || [])
        .map((d) => `<li>${esc(d)}</li>`)
        .join("")}</ul></div>`
    : preview
      ? `<p class="admin-muted mb-0">Current match catalog counts match the Phase 8.2 baseline.</p>`
      : "";

  const rows = filtered
    .map((c) => {
      const canSelect = c.eligibility === "eligible";
      const checked = canSelect && matchRec83Selected.has(c.id) ? " checked" : "";
      const badge =
        c.eligibility === "eligible"
          ? `<span class="hist-audit-sug hist-audit-sug--ok">eligible</span>`
          : c.eligibility === "blocked"
            ? `<span class="hist-audit-sug hist-audit-sug--manual">blocked</span>`
            : `<span class="hist-audit-sug hist-audit-sug--manual">manual review</span>`;
      return `<tr>
        <td>${canSelect ? `<input type="checkbox" data-match-rec83-select="${esc(c.id)}" aria-label="Select ${esc(c.id)}"${checked} />` : "—"}</td>
        <td><code>${esc(c.id)}</code><div class="admin-muted">${esc(c.leagueId)}</div></td>
        <td>${esc(c.matchday || "—")}<div class="admin-muted">${esc(c.time || "")}</div></td>
        <td>${esc(c.homeTeamName)} vs ${esc(c.awayTeamName)}<div class="admin-muted"><code>${esc(c.homeTeamId)}</code> / <code>${esc(c.awayTeamId)}</code></div></td>
        <td>${Array.isArray(c.score) ? esc(c.score.join("–")) : "—"}<div class="admin-muted">${esc(c.status || "")}</div></td>
        <td>${c.publishedPositionCount}<div class="admin-muted">not restored in 8.3A</div></td>
        <td>${badge}<div class="admin-muted">${esc((c.reasons || []).join("; ") || "OK")}</div></td>
      </tr>`;
    })
    .join("");

  const backupReady = Boolean(matchRec83Backup?.json);
  const canApply =
    selectedEligible.length > 0 && backupReady && matchRec83BackupAck && !matchRec83Applying && preview;

  const lastLog = matchRec83LastLog
    ? `<div class="hist-audit-log"><strong>Last recovery log:</strong> ${esc(matchRec83LastLog.operationId)} · restored ${matchRec83LastLog.restoredMatchIds?.length || 0} · skipped ${matchRec83LastLog.skipped?.length || 0} · ${esc(matchRec83LastLog.at || "")}</div>`
    : "";

  return `
      <section class="mw-card match-rec83-section">
        <div class="mw-card-head">
          <h3>Match Recovery</h3>
          <p>Phase 8.3A controlled restore of <strong>published-only match catalog rows</strong> from <code>data.json</code> into local Admin. Does <strong>not</strong> restore <code>playerMatchPositions</code>. Local-only matches stay untouched. Firebase is not used.</p>
        </div>
        <div class="hist-audit-toolbar">
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnMatchRec83Load" ${matchRec83Loading ? "disabled" : ""}>${matchRec83Loading ? "Validating…" : "Load / refresh match recovery preview"}</button>
          <input id="matchRec83Search" class="mw-input" type="search" placeholder="Search match ID, team, matchweek…" value="${esc(matchRec83Search)}" ${preview ? "" : "disabled"} />
        </div>
        ${
          !preview
            ? `<p class="admin-muted mb-0">${matchRec83Error ? esc(matchRec83Error) : "Load a fresh preview before selecting matches. Stale Phase 8.2 counts are never applied silently."}</p>`
            : `<div class="recon82-meta">
                <div><span class="admin-muted">Eligible</span><strong>${tallies.eligible}</strong></div>
                <div><span class="admin-muted">Blocked</span><strong>${tallies.blocked}</strong></div>
                <div><span class="admin-muted">Manual review</span><strong>${tallies.manualReview}</strong></div>
                <div><span class="admin-muted">Selected</span><strong id="matchRec83SelectedCount">${selectedEligible.length}</strong></div>
                <div><span class="admin-muted">Will add</span><strong>${selectedEligible.length}</strong></div>
                <div><span class="admin-muted">Existing local unchanged</span><strong>${tallies.existingLocalMatchesUnchanged}</strong></div>
              </div>
              ${driftNote}
              <div class="recon82-chips">
                <button type="button" class="hist-audit-chip${filter === "all" ? " is-active" : ""}" data-match-rec83-filter="all">All candidates <strong>${tallies.candidates}</strong></button>
                <button type="button" class="hist-audit-chip${filter === "eligible" ? " is-active" : ""}" data-match-rec83-filter="eligible">Eligible <strong>${tallies.eligible}</strong></button>
                <button type="button" class="hist-audit-chip${filter === "blocked" ? " is-active" : ""}" data-match-rec83-filter="blocked">Blocked <strong>${tallies.blocked}</strong></button>
                <button type="button" class="hist-audit-chip${filter === "manual" ? " is-active" : ""}" data-match-rec83-filter="manual">Manual review <strong>${tallies.manualReview}</strong></button>
              </div>
              <div class="hist-audit-table-wrap">
                <table class="hist-audit-table">
                  <thead>
                    <tr>
                      <th>Select</th>
                      <th>Match ID</th>
                      <th>Matchweek / date</th>
                      <th>Home vs Away</th>
                      <th>Score</th>
                      <th>Published positions</th>
                      <th>Eligibility</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows || `<tr><td colspan="7" class="admin-muted">No candidates in this filter</td></tr>`}
                  </tbody>
                </table>
              </div>
              <div class="hist-audit-repair match-rec83-actions">
                <button type="button" class="mw-btn-ghost" id="btnMatchRec83SelectEligible">Select all eligible</button>
                <button type="button" class="mw-btn-ghost" id="btnMatchRec83Clear">Clear selection</button>
                <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnMatchRec83Backup" ${selectedEligible.length ? "" : "disabled"}>1. Download exact local backup</button>
                <label class="hist-audit-ack"><input type="checkbox" id="matchRec83BackupAck"${matchRec83BackupAck ? " checked" : ""}${backupReady ? "" : " disabled"} /> I downloaded / saved the backup</label>
                <button type="button" class="mw-btn-danger" id="btnMatchRec83Apply" ${canApply ? "" : "disabled"}>${matchRec83Applying ? "Applying…" : "2. Restore selected matches"}</button>
              </div>
              <p class="mw-field-note admin-muted mb-0">Backup preserves the exact local revision (no bump on download). Recovery adds only selected published match IDs; players, teams, and all position records stay unchanged. No Firebase / publish.</p>
              ${lastLog}`
        }
      </section>`;
}

function bindMatchRecovery83a() {
  if (activeTab !== "historyaudit") return;

  const syncApplyState = () => {
    const preview = matchRec83Cache;
    const candidates = preview?.candidates || [];
    const selectedEligible = [...matchRec83Selected].filter((id) =>
      candidates.some((c) => c.id === id && c.eligibility === "eligible"),
    );
    const countEl = $("#matchRec83SelectedCount");
    if (countEl) countEl.textContent = String(selectedEligible.length);
    const backupBtn = $("#btnMatchRec83Backup");
    const applyBtn = $("#btnMatchRec83Apply");
    const ack = $("#matchRec83BackupAck");
    if (backupBtn) backupBtn.disabled = selectedEligible.length === 0;
    if (ack) ack.disabled = !matchRec83Backup?.json;
    if (applyBtn) {
      applyBtn.disabled = !(
        selectedEligible.length > 0 &&
        matchRec83Backup?.json &&
        matchRec83BackupAck &&
        !matchRec83Applying
      );
    }
  };

  $$("[data-match-rec83-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      matchRec83Filter = btn.getAttribute("data-match-rec83-filter") || "all";
      renderPanel();
    });
  });

  $("#matchRec83Search")?.addEventListener("change", (e) => {
    matchRec83Search = e.target.value || "";
    renderPanel();
  });
  $("#matchRec83Search")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      matchRec83Search = e.target.value || "";
      renderPanel();
    }
  });

  $("#btnMatchRec83Load")?.addEventListener("click", async () => {
    if (typeof FCDataStore.buildMatchRecoveryPreviewAgainstDataJson !== "function") {
      return toast("Match recovery API unavailable");
    }
    matchRec83Loading = true;
    matchRec83Error = null;
    renderPanel();
    try {
      matchRec83Cache = await FCDataStore.buildMatchRecoveryPreviewAgainstDataJson();
      matchRec83Selected = new Set();
      matchRec83Backup = null;
      matchRec83BackupAck = false;
      matchRec83Filter = "all";
      toast(
        matchRec83Cache.requiresFreshReview
          ? "Match recovery preview loaded — baseline drift detected; review carefully"
          : `Match recovery preview: ${matchRec83Cache.tallies.eligible} eligible / ${matchRec83Cache.tallies.blocked} blocked`,
      );
    } catch (err) {
      matchRec83Error = String(err?.message || err);
      matchRec83Cache = null;
      toast("Match recovery preview failed");
    } finally {
      matchRec83Loading = false;
      renderPanel();
    }
  });

  $$("[data-match-rec83-select]").forEach((el) => {
    el.addEventListener("change", () => {
      const id = el.getAttribute("data-match-rec83-select");
      if (!id) return;
      const row = (matchRec83Cache?.candidates || []).find((c) => c.id === id);
      if (!row || row.eligibility !== "eligible") {
        el.checked = false;
        return toast("Blocked / manual-review matches cannot be selected");
      }
      if (el.checked) matchRec83Selected.add(id);
      else matchRec83Selected.delete(id);
      matchRec83BackupAck = false;
      const ack = $("#matchRec83BackupAck");
      if (ack) ack.checked = false;
      syncApplyState();
    });
  });

  $("#btnMatchRec83SelectEligible")?.addEventListener("click", () => {
    const ids = (matchRec83Cache?.candidates || [])
      .filter((c) => c.eligibility === "eligible")
      .map((c) => c.id);
    matchRec83Selected = new Set(ids);
    matchRec83BackupAck = false;
    renderPanel();
  });

  $("#btnMatchRec83Clear")?.addEventListener("click", () => {
    matchRec83Selected = new Set();
    matchRec83BackupAck = false;
    renderPanel();
  });

  $("#matchRec83BackupAck")?.addEventListener("change", (e) => {
    matchRec83BackupAck = Boolean(e.target.checked);
    syncApplyState();
  });

  $("#btnMatchRec83Backup")?.addEventListener("click", () => {
    if (typeof FCDataStore.exportExactLocalBackupForRecovery !== "function") {
      return toast("Backup API unavailable");
    }
    try {
      const pack = FCDataStore.exportExactLocalBackupForRecovery();
      matchRec83Backup = pack;
      matchRec83BackupAck = false;
      const blob = new Blob([pack.json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = pack.filename;
      a.click();
      toast(`Backup downloaded (${pack.preview.matches} matches · checksum ${pack.checksum}) — tick acknowledgement to continue`);
      renderPanel();
    } catch (err) {
      toast(String(err?.message || err));
    }
  });

  $("#btnMatchRec83Apply")?.addEventListener("click", async () => {
    const preview = matchRec83Cache;
    if (!preview) return toast("Load preview first");
    const selected = [...matchRec83Selected].filter((id) =>
      (preview.candidates || []).some((c) => c.id === id && c.eligibility === "eligible"),
    );
    if (!selected.length) return toast("Select eligible matches first");
    if (!matchRec83Backup?.json || !matchRec83BackupAck) {
      return alert("Download an exact local backup and tick the acknowledgement before restoring matches.");
    }
    const list = selected.map((id) => `• ${id}`).join("\n");
    if (
      !confirm(
        `Restore ${selected.length} published match${selected.length === 1 ? "" : "es"} into local Admin?\n\n` +
          `This adds match catalog rows only. playerMatchPositions, players, and teams will not change.\n` +
          `Existing local matches will not be overwritten.\n\nSelected IDs:\n${list.slice(0, 4000)}`,
      )
    ) {
      return;
    }
    matchRec83Applying = true;
    renderPanel();
    try {
      const result = await FCDataStore.applySelectedMatchRecovery({
        selectedIds: selected,
        backupAck: true,
        confirmed: true,
        previewFingerprint: preview.snapshots?.local?.fingerprint || null,
        backupMeta: {
          filename: matchRec83Backup.filename,
          checksum: matchRec83Backup.checksum,
          revisionPreserved: true,
        },
      });
      if (!result.ok) {
        alert(
          `Match recovery aborted: ${result.error || "unknown"}\n${result.message || ""}\n` +
            (result.skipped?.length ? `Skipped: ${result.skipped.map((s) => `${s.id} (${s.reason})`).join("; ")}` : ""),
        );
        if (result.error === "stale_snapshot") {
          matchRec83Cache = null;
          matchRec83Selected = new Set();
          matchRec83Backup = null;
          matchRec83BackupAck = false;
        }
        return;
      }
      matchRec83LastLog = result.log;
      if (result.log) {
        const blob = new Blob([JSON.stringify(result.log, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `phase83a-match-recovery-log-${result.operationId}.json`;
        a.click();
      }
      syncToAppArrays();
      matchRec83Selected = new Set();
      matchRec83BackupAck = false;
      matchRec83Cache = null;
      toast(
        `Restored ${result.restored.length} match${result.restored.length === 1 ? "" : "es"} · positions unchanged · verification ${result.verification?.ok ? "OK" : "FAILED"}`,
      );
    } catch (err) {
      alert(String(err?.message || err));
    } finally {
      matchRec83Applying = false;
      renderPanel();
    }
  });

  syncApplyState();
  bindProvenance83b();
}

function panelProvenance83b() {
  const audit = prov83bCache;
  const filter = prov83bFilter || "summary";
  const q = (prov83bSearch || "").trim().toLowerCase();
  const sum = audit?.reconciliationSummary;

  let body = `<p class="admin-muted mb-0">${prov83bLoading ? "Running read-only provenance audit…" : prov83bError ? esc(prov83bError) : "Load a fresh provenance audit against current local + data.json. No Apply / Merge / Resolve."}</p>`;

  if (audit) {
    const chips = `
      <div class="recon82-chips">
        <button type="button" class="hist-audit-chip${filter === "summary" ? " is-active" : ""}" data-prov83b-filter="summary">Summary</button>
        <button type="button" class="hist-audit-chip${filter === "local_matches" ? " is-active" : ""}" data-prov83b-filter="local_matches">Local-only matches <strong>${sum.localOnlyMatches}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "local_pos" ? " is-active" : ""}" data-prov83b-filter="local_pos">Local-only positions <strong>${sum.localOnlyPositions}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "source" ? " is-active" : ""}" data-prov83b-filter="source">Source conflicts <strong>${sum.sourceConflicts}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "position" ? " is-active" : ""}" data-prov83b-filter="position">Position conflicts <strong>${sum.positionConflicts}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "provenance" ? " is-active" : ""}" data-prov83b-filter="provenance">Provenance</button>
      </div>`;

    if (filter === "summary") {
      body = `${chips}<ul class="recon82-summary-list">
        <li>Local rev <code>${esc(String(audit.snapshots.local.revision))}</code> · ${audit.snapshots.local.matches} matches · ${audit.snapshots.local.positions} positions</li>
        <li>Published rev <code>${esc(String(audit.snapshots.published.revision))}</code> · ${audit.snapshots.published.matches} matches · ${audit.snapshots.published.positions} positions</li>
        <li>Local-only matches <strong>${sum.localOnlyMatches}</strong> · Local-only positions <strong>${sum.localOnlyPositions}</strong></li>
        <li>Source conflicts <strong>${sum.sourceConflicts}</strong> · Position conflicts <strong>${sum.positionConflicts}</strong></li>
        <li class="admin-muted">Read-only — classifications are evidence labels, not auto-repairs.</li>
      </ul>`;
    } else if (filter === "local_matches") {
      const rows = (audit.localOnlyMatches || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));
      body = `${chips}<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Match</th><th>Fixture</th><th>Positions</th><th>Class</th><th>Evidence</th></tr></thead><tbody>${
        rows
          .map(
            (r) => `<tr>
          <td><code>${esc(r.id)}</code><div class="admin-muted">${esc(r.leagueId)} · ${esc(r.matchday)}</div></td>
          <td>${esc(r.homeTeamName)} vs ${esc(r.awayTeamName)}<div class="admin-muted">${esc(r.time || "")} · ${Array.isArray(r.score) ? esc(r.score.join("–")) : ""}</div></td>
          <td>${r.linkedPositionCount}</td>
          <td>${esc(r.classification)}</td>
          <td class="admin-muted">${esc((r.originEvidence || []).join(" · "))}</td>
        </tr>`,
          )
          .join("") || `<tr><td colspan="5" class="admin-muted">No rows</td></tr>`
      }</tbody></table></div>`;
    } else if (filter === "local_pos") {
      const rows = (audit.localOnlyPositions || [])
        .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q))
        .slice(0, 400);
      body = `${chips}<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Record</th><th>Player</th><th>Match</th><th>Pos/Status/Source</th><th>Class</th></tr></thead><tbody>${
        rows
          .map(
            (r) => `<tr>
          <td><code>${esc(r.id)}</code></td>
          <td>${esc(r.playerName || "—")}<div class="admin-muted"><code>${esc(r.playerId || "")}</code></div></td>
          <td>${esc(r.fixture || r.matchId)}<div class="admin-muted">${esc(r.matchday || "")}</div></td>
          <td>${esc(r.position)} / ${esc(r.status)} / ${esc(r.source)}</td>
          <td>${esc(r.classification)}</td>
        </tr>`,
          )
          .join("") || `<tr><td colspan="5" class="admin-muted">No rows</td></tr>`
      }</tbody></table></div>${rows.length >= 400 ? `<p class="admin-muted">Showing first 400 — export JSON for full IDs.</p>` : ""}`;
    } else if (filter === "source" || filter === "position") {
      const list = filter === "source" ? audit.sourceConflicts : audit.positionConflicts;
      const rows = (list || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q)).slice(0, 400);
      body = `${chips}<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Player / match</th><th>Local</th><th>Published</th><th>Class</th><th>Recommendation</th></tr></thead><tbody>${
        rows
          .map(
            (r) => `<tr>
          <td>${esc(r.playerName || "—")}<div class="admin-muted"><code>${esc(r.id)}</code></div><div class="admin-muted">${esc(r.fixture)}</div></td>
          <td>${esc(r.local?.position)} / ${esc(r.local?.status)} / ${esc(r.local?.source)}</td>
          <td>${esc(r.published?.position)} / ${esc(r.published?.status)} / ${esc(r.published?.source)}</td>
          <td>${esc(r.sourceConflictClass || r.positionConflictClass || "")}</td>
          <td class="admin-muted">${esc(r.phase1Recommendation || r.positionConflictClass || "")}</td>
        </tr>`,
          )
          .join("") || `<tr><td colspan="5" class="admin-muted">No rows</td></tr>`
      }</tbody></table></div>`;
    } else if (filter === "provenance") {
      body = `${chips}<div class="recon82-summary-list">
        <p><strong>Confirmed</strong></p><ul>${(audit.provenance.confirmed || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p><strong>Likely</strong></p><ul>${(audit.provenance.likely || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p><strong>Uncertain</strong></p><ul>${(audit.provenance.uncertain || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>`;
    }
  }

  return `
      <section class="mw-card match-rec83-section">
        <div class="mw-card-head">
          <h3>Provenance &amp; conflict audit</h3>
          <p>Phase 8.3B read-only investigation of local-only matches/positions and shared conflicts. Does not modify datasets.</p>
        </div>
        <div class="hist-audit-toolbar">
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnProv83bLoad" ${prov83bLoading ? "disabled" : ""}>${prov83bLoading ? "Auditing…" : "Load provenance audit"}</button>
          <input id="prov83bSearch" class="mw-input" type="search" placeholder="Search player, match, record ID…" value="${esc(prov83bSearch)}" ${audit ? "" : "disabled"} />
          <button type="button" class="mw-btn-ghost" id="btnProv83bExport" ${audit ? "" : "disabled"}>Export audit JSON</button>
        </div>
        ${body}
      </section>`;
}

function bindProvenance83b() {
  if (activeTab !== "historyaudit") return;

  $$("[data-prov83b-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      prov83bFilter = btn.getAttribute("data-prov83b-filter") || "summary";
      renderPanel();
    });
  });

  $("#prov83bSearch")?.addEventListener("change", (e) => {
    prov83bSearch = e.target.value || "";
    renderPanel();
  });
  $("#prov83bSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      prov83bSearch = e.target.value || "";
      renderPanel();
    }
  });

  $("#btnProv83bLoad")?.addEventListener("click", async () => {
    if (typeof FCDataStore.buildProvenanceAuditAgainstDataJson !== "function") {
      return toast("Provenance audit API unavailable");
    }
    prov83bLoading = true;
    prov83bError = null;
    renderPanel();
    try {
      prov83bCache = await FCDataStore.buildProvenanceAuditAgainstDataJson();
      prov83bFilter = "summary";
      toast(
        `Provenance audit: ${prov83bCache.reconciliationSummary.localOnlyMatches} local-only matches · ${prov83bCache.reconciliationSummary.localOnlyPositions} local-only positions`,
      );
    } catch (err) {
      prov83bError = String(err?.message || err);
      prov83bCache = null;
      toast("Provenance audit failed");
    } finally {
      prov83bLoading = false;
      renderPanel();
    }
  });

  $("#btnProv83bExport")?.addEventListener("click", () => {
    if (!prov83bCache) return toast("Load audit first");
    const blob = new Blob([JSON.stringify(prov83bCache, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `phase83b-provenance-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast("Exported provenance audit JSON");
  });

  bindSourceConflictResolution83c();
}

function panelSourceConflictResolution83c() {
  const preview = src83cCache;
  const filter = src83cFilter || "eligible";
  const q = (src83cSearch || "").trim().toLowerCase();
  const tallies = preview?.tallies;

  const selectedEligible = [...src83cSelected].filter((id) =>
    (preview?.eligible || []).some((e) => e.id === id),
  );

  let body = `<p class="admin-muted mb-0">${src83cLoading ? "Comparing local vs data.json for source-only conflicts…" : src83cError ? esc(src83cError) : "Load a fresh preview. Proposed mutation is source only: lineup → manual. No silent resolve-all."}</p>`;

  if (preview) {
    const drift = preview.requiresFreshReview
      ? `<div class="match-rec83-warn">Baseline differs from Phase 8.3B — review before applying.<ul>${(preview.baselineComparison?.drift || [])
          .map((d) => `<li>${esc(d)}</li>`)
          .join("")}</ul></div>`
      : `<p class="admin-muted mb-0">Fresh snapshot matches Phase 8.3B baseline counts.</p>`;

    const rowsSource =
      filter === "excluded"
        ? (preview.excluded || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q)).slice(0, 400)
        : (preview.eligible || []).filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q)).slice(0, 400);

    const table =
      filter === "excluded"
        ? `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Record ID</th><th>Reason</th><th>Local → Published source</th></tr></thead><tbody>${
            rowsSource
              .map(
                (r) => `<tr>
              <td><code>${esc(r.id)}</code></td>
              <td>${esc(r.reason)}</td>
              <td>${esc(r.localSource || "")} → ${esc(r.publishedSource || "")}</td>
            </tr>`,
              )
              .join("") || `<tr><td colspan="3" class="admin-muted">No excluded rows in filter</td></tr>`
          }</tbody></table></div>`
        : `<div class="hist-audit-table-wrap"><table class="hist-audit-table"><thead><tr><th>Select</th><th>Player / record</th><th>Match</th><th>Team</th><th>Source</th><th>Field proof</th></tr></thead><tbody>${
            rowsSource
              .map((r) => {
                const checked = src83cSelected.has(r.id) ? " checked" : "";
                return `<tr>
              <td><input type="checkbox" data-src83c-select="${esc(r.id)}" aria-label="Select ${esc(r.id)}"${checked} /></td>
              <td>${esc(r.playerName || "—")}<div class="admin-muted"><code>${esc(r.id)}</code></div></td>
              <td>${esc(r.fixture)}<div class="admin-muted">${esc(r.matchday || "")}</div></td>
              <td>${esc(r.teamName || r.teamId)}</td>
              <td><code>lineup</code> → <code>manual</code></td>
              <td class="admin-muted">Only source differs (player/match/team/status/position/notes/season identical)</td>
            </tr>`;
              })
              .join("") || `<tr><td colspan="6" class="admin-muted">No eligible rows</td></tr>`
          }</tbody></table></div>`;

    const backupReady = Boolean(src83cBackup?.json);
    const canApply =
      selectedEligible.length > 0 && backupReady && src83cBackupAck && !src83cApplying && preview;

    const lastLog = src83cLastLog
      ? `<div class="hist-audit-log"><strong>Last resolution log:</strong> ${esc(src83cLastLog.operationId)} · updated ${src83cLastLog.updatedIds?.length || 0} · skipped ${src83cLastLog.skipped?.length || 0}</div>`
      : "";

    body = `
      <div class="recon82-meta">
        <div><span class="admin-muted">Eligible (source-only)</span><strong>${tallies.eligible}</strong></div>
        <div><span class="admin-muted">Excluded</span><strong>${tallies.excluded}</strong></div>
        <div><span class="admin-muted">Position conflicts excluded</span><strong>${tallies.positionConflictsExcluded || 0}</strong></div>
        <div><span class="admin-muted">Source+business excluded</span><strong>${tallies.sourcePlusBusinessExcluded || 0}</strong></div>
        <div><span class="admin-muted">Selected</span><strong id="src83cSelectedCount">${selectedEligible.length}</strong></div>
        <div><span class="admin-muted">Local-only positions kept</span><strong>${tallies.localOnlyPositionsPreserved}</strong></div>
      </div>
      ${drift}
      <p class="mw-field-note">Proposed action changes <strong>only</strong> <code>source</code>: <code>lineup</code> → <code>manual</code>. No other fields (including <code>updatedAt</code>) are modified.</p>
      <div class="recon82-chips">
        <button type="button" class="hist-audit-chip${filter === "eligible" ? " is-active" : ""}" data-src83c-filter="eligible">Eligible <strong>${tallies.eligible}</strong></button>
        <button type="button" class="hist-audit-chip${filter === "excluded" ? " is-active" : ""}" data-src83c-filter="excluded">Excluded <strong>${tallies.excluded}</strong></button>
      </div>
      ${table}
      <div class="hist-audit-repair match-rec83-actions">
        <button type="button" class="mw-btn-ghost" id="btnSrc83cSelectEligible">Select all eligible</button>
        <button type="button" class="mw-btn-ghost" id="btnSrc83cClear">Clear selection</button>
        <button type="button" class="mw-btn-ghost" id="btnSrc83cExport">Export preview JSON</button>
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSrc83cBackup" ${selectedEligible.length ? "" : "disabled"}>1. Download exact local backup</button>
        <label class="hist-audit-ack"><input type="checkbox" id="src83cBackupAck"${src83cBackupAck ? " checked" : ""}${backupReady ? "" : " disabled"} /> I downloaded / saved the backup</label>
        <button type="button" class="mw-btn-danger" id="btnSrc83cApply" ${canApply ? "" : "disabled"}>${src83cApplying ? "Applying…" : "2. Apply source→manual on selected"}</button>
      </div>
      <p class="mw-field-note admin-muted mb-0">Excluded records are never in Select all. Rollback: Overview → Import JSON using the exact pre-apply backup. Phase 8.3C implementation does not auto-run live apply.</p>
      ${lastLog}`;
  }

  return `
      <section class="mw-card match-rec83-section">
        <div class="mw-card-head">
          <h3>Source Conflict Resolution</h3>
          <p>Phase 8.3C controlled resolution for <strong>source-only</strong> conflicts (local <code>lineup</code> vs published <code>manual</code>) when all business fields match. Does not resolve position conflicts or local-only records.</p>
        </div>
        <div class="hist-audit-toolbar">
          <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSrc83cLoad" ${src83cLoading ? "disabled" : ""}>${src83cLoading ? "Loading…" : "Load / refresh source conflict preview"}</button>
          <input id="src83cSearch" class="mw-input" type="search" placeholder="Search player, match, record ID…" value="${esc(src83cSearch)}" ${preview ? "" : "disabled"} />
        </div>
        ${body}
      </section>`;
}

function bindSourceConflictResolution83c() {
  if (activeTab !== "historyaudit") return;

  const syncApply = () => {
    const selectedEligible = [...src83cSelected].filter((id) =>
      (src83cCache?.eligible || []).some((e) => e.id === id),
    );
    const el = $("#src83cSelectedCount");
    if (el) el.textContent = String(selectedEligible.length);
    const backupBtn = $("#btnSrc83cBackup");
    const applyBtn = $("#btnSrc83cApply");
    const ack = $("#src83cBackupAck");
    if (backupBtn) backupBtn.disabled = selectedEligible.length === 0;
    if (ack) ack.disabled = !src83cBackup?.json;
    if (applyBtn) {
      applyBtn.disabled = !(
        selectedEligible.length > 0 &&
        src83cBackup?.json &&
        src83cBackupAck &&
        !src83cApplying
      );
    }
  };

  $$("[data-src83c-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      src83cFilter = btn.getAttribute("data-src83c-filter") || "eligible";
      renderPanel();
    });
  });

  $("#src83cSearch")?.addEventListener("change", (e) => {
    src83cSearch = e.target.value || "";
    renderPanel();
  });
  $("#src83cSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      src83cSearch = e.target.value || "";
      renderPanel();
    }
  });

  $("#btnSrc83cLoad")?.addEventListener("click", async () => {
    if (typeof FCDataStore.buildSourceConflictResolutionPreviewAgainstDataJson !== "function") {
      return toast("Source conflict API unavailable");
    }
    src83cLoading = true;
    src83cError = null;
    renderPanel();
    try {
      src83cCache = await FCDataStore.buildSourceConflictResolutionPreviewAgainstDataJson({
        localSourceName: location.origin.includes(":8080")
          ? "fc_data_v1 @ :8080"
          : `fc_data_v1 @ ${location.host}`,
      });
      src83cSelected = new Set();
      src83cBackup = null;
      src83cBackupAck = false;
      src83cFilter = "eligible";
      toast(
        src83cCache.requiresFreshReview
          ? "Source conflict preview loaded — baseline drift detected"
          : `Eligible source-only conflicts: ${src83cCache.tallies.eligible}`,
      );
    } catch (err) {
      src83cError = String(err?.message || err);
      src83cCache = null;
      toast("Source conflict preview failed");
    } finally {
      src83cLoading = false;
      renderPanel();
    }
  });

  $$("[data-src83c-select]").forEach((el) => {
    el.addEventListener("change", () => {
      const id = el.getAttribute("data-src83c-select");
      if (!id) return;
      if (!(src83cCache?.eligible || []).some((e) => e.id === id)) {
        el.checked = false;
        return toast("Only eligible source-only rows can be selected");
      }
      if (el.checked) src83cSelected.add(id);
      else src83cSelected.delete(id);
      src83cBackupAck = false;
      const ack = $("#src83cBackupAck");
      if (ack) ack.checked = false;
      syncApply();
    });
  });

  $("#btnSrc83cSelectEligible")?.addEventListener("click", () => {
    src83cSelected = new Set((src83cCache?.eligible || []).map((e) => e.id));
    src83cBackupAck = false;
    renderPanel();
  });

  $("#btnSrc83cClear")?.addEventListener("click", () => {
    src83cSelected = new Set();
    src83cBackupAck = false;
    renderPanel();
  });

  $("#btnSrc83cExport")?.addEventListener("click", () => {
    if (!src83cCache) return toast("Load preview first");
    const blob = new Blob([JSON.stringify(src83cCache, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `phase83c-source-conflict-preview-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast("Exported source conflict preview JSON");
  });

  $("#src83cBackupAck")?.addEventListener("change", (e) => {
    src83cBackupAck = Boolean(e.target.checked);
    syncApply();
  });

  $("#btnSrc83cBackup")?.addEventListener("click", () => {
    if (typeof FCDataStore.exportExactLocalBackupForRecovery !== "function") {
      return toast("Backup API unavailable");
    }
    try {
      const pack = FCDataStore.exportExactLocalBackupForRecovery({
        kind: "fc_data_v1-source-conflict-backup",
        filename: `fc_data_v1-source-conflict-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
      });
      src83cBackup = pack;
      src83cBackupAck = false;
      const blob = new Blob([pack.json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = pack.filename;
      a.click();
      toast(`Backup downloaded (checksum ${pack.checksum}) — tick acknowledgement to continue`);
      renderPanel();
    } catch (err) {
      toast(String(err?.message || err));
    }
  });

  $("#btnSrc83cApply")?.addEventListener("click", async () => {
    const preview = src83cCache;
    if (!preview) return toast("Load preview first");
    const selected = [...src83cSelected].filter((id) =>
      (preview.eligible || []).some((e) => e.id === id),
    );
    if (!selected.length) return toast("Select eligible rows first");
    if (!src83cBackup?.json || !src83cBackupAck) {
      return alert("Download an exact local backup and tick the acknowledgement before applying.");
    }
    const list = selected.map((id) => `• ${id}`).join("\n");
    if (
      !confirm(
        `Apply source lineup → manual on ${selected.length} selected record${selected.length === 1 ? "" : "s"}?\n\n` +
          `Only the source field will change. Business fields and updatedAt stay unchanged.\n` +
          `Local-only positions/matches and position conflicts are not included.\n\nSelected IDs:\n${list.slice(0, 4000)}`,
      )
    ) {
      return;
    }
    src83cApplying = true;
    renderPanel();
    try {
      const result = await FCDataStore.applySelectedSourceConflictResolutions({
        selectedIds: selected,
        backupAck: true,
        confirmed: true,
        previewFingerprint: preview.previewFingerprint,
        datasetFingerprintAtPreview: preview.snapshots?.local?.fingerprint || null,
        backupMeta: {
          filename: src83cBackup.filename,
          checksum: src83cBackup.checksum,
          revisionPreserved: true,
        },
      });
      if (!result.ok) {
        alert(
          `Source resolution aborted: ${result.error || "unknown"}\n${result.message || ""}\n` +
            (result.skipped?.length
              ? `Skipped: ${result.skipped.map((s) => `${s.id} (${s.reason})`).join("; ")}`
              : ""),
        );
        if (result.error === "stale_snapshot" || result.error === "stale_preview") {
          src83cCache = null;
          src83cSelected = new Set();
          src83cBackup = null;
          src83cBackupAck = false;
        }
        return;
      }
      src83cLastLog = result.log;
      if (result.log) {
        const blob = new Blob([JSON.stringify(result.log, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `phase83c-source-resolution-log-${result.operationId}.json`;
        a.click();
      }
      syncToAppArrays();
      src83cSelected = new Set();
      src83cBackupAck = false;
      src83cCache = null;
      toast(
        `Updated ${result.updated.length} source field${result.updated.length === 1 ? "" : "s"} · verification ${result.verification?.ok ? "OK" : "FAILED"}`,
      );
    } catch (err) {
      alert(String(err?.message || err));
    } finally {
      src83cApplying = false;
      renderPanel();
    }
  });

  syncApply();
}

function bindHistoryAudit() {
  if (activeTab !== "historyaudit") return;

  const syncSelectedCount = () => {
    const el = $("#histAuditSelectedCount");
    const pack = histAuditCache || refreshHistAuditCache();
    const n = [...histAuditSelected].filter((id) =>
      (pack.proposals || []).some((p) => p.id === id && p.proposed && !p.requiresManual),
    ).length;
    if (el) el.textContent = String(n);
    const backupBtn = $("#btnHistAuditBackup");
    const applyBtn = $("#btnHistAuditApply");
    const ack = $("#histAuditBackupAck");
    if (backupBtn) backupBtn.disabled = n === 0;
    if (ack) ack.disabled = !histAuditLastBackup;
    if (applyBtn) applyBtn.disabled = !(n > 0 && histAuditBackupAck);
  };

  $$("[data-hist-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      histAuditFilter = btn.getAttribute("data-hist-filter") || "all";
      renderPanel();
    });
  });

  $("#histAuditSearch")?.addEventListener("change", (e) => {
    histAuditSearch = e.target.value || "";
    renderPanel();
  });
  $("#histAuditSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      histAuditSearch = e.target.value || "";
      renderPanel();
    }
  });

  $("#btnHistAuditRefresh")?.addEventListener("click", () => {
    histAuditCache = null;
    renderPanel();
    toast("Audit refreshed");
  });

  $("#btnHistAuditExportIssues")?.addEventListener("click", () => {
    const pack = refreshHistAuditCache();
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `position-history-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    toast("Exported audit + proposals JSON");
  });

  $$("[data-hist-select]").forEach((el) => {
    el.addEventListener("change", () => {
      const id = el.getAttribute("data-hist-select");
      if (!id) return;
      if (el.checked) histAuditSelected.add(id);
      else histAuditSelected.delete(id);
      histAuditBackupAck = false;
      const ack = $("#histAuditBackupAck");
      if (ack) ack.checked = false;
      syncSelectedCount();
    });
  });

  $("#btnHistAuditSelectApplyable")?.addEventListener("click", () => {
    const pack = refreshHistAuditCache();
    histAuditSelected = new Set(
      (pack.proposals || []).filter((p) => p.proposed && !p.requiresManual).map((p) => p.id),
    );
    histAuditBackupAck = false;
    renderPanel();
  });

  $("#btnHistAuditClearSelect")?.addEventListener("click", () => {
    histAuditSelected = new Set();
    histAuditBackupAck = false;
    renderPanel();
  });

  $("#histAuditBackupAck")?.addEventListener("change", (e) => {
    histAuditBackupAck = Boolean(e.target.checked);
    syncSelectedCount();
  });

  $("#btnHistAuditBackup")?.addEventListener("click", () => {
    const pack = refreshHistAuditCache();
    const selected = (pack.proposals || []).filter((p) => histAuditSelected.has(p.id) && p.proposed && !p.requiresManual);
    if (!selected.length) return toast("Select applyable proposals first");
    const records = selected.map((p) => p.original).filter(Boolean);
    const json =
      typeof FCDataStore.exportPlayerMatchPositionsBackup === "function"
        ? FCDataStore.exportPlayerMatchPositionsBackup(records, { proposalIds: selected.map((p) => p.id) })
        : JSON.stringify({ records }, null, 2);
    histAuditLastBackup = { createdAt: new Date().toISOString(), records, json };
    histAuditBackupAck = false;
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `playerMatchPositions-repair-backup-${Date.now()}.json`;
    a.click();
    toast(`Backup exported (${records.length} record${records.length === 1 ? "" : "s"}) — tick the acknowledgement to enable Apply`);
    renderPanel();
  });

  $("#btnHistAuditApply")?.addEventListener("click", () => {
    const pack = refreshHistAuditCache();
    const selected = (pack.proposals || []).filter((p) => histAuditSelected.has(p.id) && p.proposed && !p.requiresManual);
    if (!selected.length) return toast("Nothing selected");
    if (!histAuditBackupAck || !histAuditLastBackup) {
      return alert("Export a backup and tick the acknowledgement before applying repairs.");
    }
    const lines = selected
      .map((p) => `• ${p.action} ${p.recordId}: ${JSON.stringify(p.original)} → ${JSON.stringify(p.proposed)}`)
      .join("\n");
    if (
      !confirm(
        `Apply ${selected.length} selected repair${selected.length === 1 ? "" : "s"}?\n\n` +
          `Only these rows will change. Unselected records stay intact.\n\n${lines.slice(0, 3500)}`,
      )
    ) {
      return;
    }
    const result = FCDataStore.applyPlayerMatchPositionRepairs(selected, {
      backupAck: true,
      requireBackup: true,
    });
    if (!result.ok) return alert(result.error || "Repair failed");
    histAuditLastApplyLog = {
      at: new Date().toISOString(),
      applied: result.applied?.length || 0,
      skipped: result.skipped?.length || 0,
      details: result.applied,
    };
    if (result.backup?.json) {
      histAuditLastBackup = {
        createdAt: result.backup.createdAt || new Date().toISOString(),
        records: result.backup.records || [],
        json: result.backup.json,
      };
    }
    histAuditSelected = new Set();
    histAuditBackupAck = false;
    histAuditCache = null;
    syncToAppArrays();
    toast(`Applied ${result.applied.length} repair${result.applied.length === 1 ? "" : "s"} · ${result.skipped.length} skipped`);
    renderPanel();
  });

  syncSelectedCount();
  bindDatasetReconciliation();
}

function panelSettings() {
  return `
    <section class="admin-card">
      <h2>Security</h2>
      <p class="admin-muted">PIN is stored locally (not encrypted). Use a private device only.</p>
      <div class="admin-field"><label>New PIN</label><input id="newPin" type="password" /></div>
      <div class="admin-actions"><button type="button" class="admin-btn primary" id="btnChangePin">Update PIN</button></div>
    </section>
  `;
}

function renderPanel() {
  const main = $("#adminMain");
  if (!main) return;

  const map = {
    overview: panelOverview,
    leagues: panelLeagues,
    stadiums: panelStadiums,
    league: panelLeague,
    teams: panelTeams,
    squaddepth: panelSquadDepth,
    nationalduty: panelNationalDuty,
    players: panelPlayers,
    matches: panelMatches,
    standings: panelStandings,
    matchlog: panelMatchLog,
    scorers: panelScorers,
    transfers: panelTransfers,
    historyaudit: panelHistoryAudit,
    settings: panelSettings,
  };

  // Staged drafts (TM fetch / copy / team swap / just-saved) win once.
  // Otherwise snapshot the live editor — a leftover persist must not overwrite later tag/card edits.
  clearMwFormationTagTimer();
  if (activeTab === "league") {
    if (!mwEditorDraftStaged) mwEditorDraft = readMwEditorDraft();
  } else {
    mwEditorDraft = null;
    mwEditorDraftStaged = false;
  }
  if (activeTab !== "squaddepth") {
    squadDepthDraft = null;
    squadDepthPosPreview = null;
  }
  main.innerHTML = map[activeTab]?.() ?? "";
  mwEditorDraft = null;
  mwEditorDraftStaged = false;
  squadDepthDraft = null;
  bindLeagueSelect();
  bindPanelHandlers();
}

function bindLeagueSelect() {
  const sel = $("#leagueFilter");
  if (!sel) return;
  sel.value = leagueFilter;
  sel.addEventListener("change", () => {
    if (!confirmLeaveMatchPosWorkspace()) {
      sel.value = leagueFilter;
      return;
    }
    if (matchPosWorkspaceDirty()) {
      playerMatchPosDirty = false;
      clubMatchPosDirty = false;
    }
    clearPhase9dContext();
    leagueFilter = sel.value;
    playerTeamFilter = "";
    playerTransferPickId = "";
    playerSearchQuery = "";
    playersOverviewClubFilter = "";
    playersPosFilter = "all";
    playersIgGapOnly = false;
    matchLogTeamFilter = "";
    matchLogWeek = 0;
    clearTmSyncState();
    squadDepthTeamFilter = "";
    nationalDutyTeamFilter = "";
    if (activeTab === "transfers") stashTransferEditsFromDom();
    transferTeamFilter = "";
    mwClubFilter = "";
    mwFixturesView = "matches";
    mwLineupPage = 1;
    matchEditId = "";
    matchesBrowseWeek = null;
    stadiumEditName = "";
    tmStadiumSyncState = null;
    tmMatchdaySyncState = null;
    renderPanel();
  });
}

function bindPanelHandlers() {
  for (const btn of document.querySelectorAll("[data-overview-tab]")) {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-overview-tab");
      if (!confirmLeaveLeagueForm()) return;
      if (!confirmLeaveMatchPosWorkspace()) return;
      leagueFormDirty = false;
      if (matchPosWorkspaceDirty()) {
        playerMatchPosDirty = false;
        clubMatchPosDirty = false;
      }
      if (next !== "players" && next !== "league") clearPhase9dContext();
      activeTab = next;
      renderNav();
      renderPanel();
    });
  }
  for (const btn of document.querySelectorAll("[data-overview-tm-league]")) {
    btn.addEventListener("click", () => {
      const nextLeague = btn.getAttribute("data-overview-tm-league") || "";
      if (!nextLeague) return;
      if (!confirmLeaveLeagueForm()) return;
      leagueFormDirty = false;
      leagueFilter = nextLeague;
      activeTab = "teams";
      renderNav();
      renderPanel();
    });
  }

  $("#btnExport")?.addEventListener("click", () => {
    try {
      const json = FCDataStore.exportJson();
      JSON.parse(json);
      const blob = new Blob([json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "data.json";
      a.click();
      pushExportLog("download");
      toast("Saved as data.json — commit this file for GitHub (publish intentionally)");
      const logWrap = $(".overview-export-log");
      if (logWrap) logWrap.outerHTML = renderExportLogHtml();
    } catch (e) {
      alert(`Export failed: ${e.message || e}`);
    }
  });

  $("#btnExportCopy")?.addEventListener("click", async () => {
    try {
      const json = FCDataStore.exportJson();
      JSON.parse(json);
      await navigator.clipboard.writeText(json);
      pushExportLog("copy");
      toast("Copied — paste into data.json in the project folder");
      const logWrap = $(".overview-export-log");
      if (logWrap) logWrap.outerHTML = renderExportLogHtml();
    } catch {
      alert("Copy failed — use Download data.json instead");
    }
  });

  $("#btnOverviewBackup")?.addEventListener("click", () => {
    try {
      if (typeof FCDataStore.exportBackupJson !== "function") {
        return toast("Backup helper unavailable — use Download data.json");
      }
      const { json, preview } = FCDataStore.exportBackupJson();
      const blob = new Blob([json], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `fc_data_v1-backup-${Date.now()}.json`;
      a.click();
      pushExportLog("download");
      toast(
        `Verified backup downloaded · ${preview?.playerMatchPositions ?? "?"} positions · ${preview?.players ?? "?"} players`,
      );
    } catch (e) {
      alert(`Backup failed (file not claimed successful): ${e.message || e}`);
    }
  });

  $("#btnOverviewSyncCheck")?.addEventListener("click", async () => {
    if (typeof FCDataStore.buildPublishSyncStatus !== "function") {
      return toast("Sync status helper unavailable");
    }
    overviewSyncStatusLoading = true;
    renderPanel();
    try {
      overviewSyncStatus = await FCDataStore.buildPublishSyncStatus();
      toast(`Sync check · ${overviewSyncStatus.verdict || "unknown"}`);
    } catch (e) {
      overviewSyncStatus = {
        verdict: "unknown",
        messages: [String(e?.message || e)],
        local: {},
        dataJson: { available: false, error: String(e?.message || e) },
        firebase: { available: false, error: "not checked" },
      };
      alert(`Sync check failed: ${e.message || e}`);
    } finally {
      overviewSyncStatusLoading = false;
      renderPanel();
    }
  });

  $("#btnImport")?.addEventListener("click", () => {
    overviewImportPreview = null;
    const card = $("#importCard");
    card?.classList.remove("admin-hidden");
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    $("#importText")?.focus();
    const conf = $("#btnImportConfirm");
    if (conf) conf.disabled = true;
  });
  $("#btnImportCancel")?.addEventListener("click", () => {
    overviewImportPreview = null;
    $("#importCard")?.classList.add("admin-hidden");
  });
  $("#btnImportValidate")?.addEventListener("click", () => {
    try {
      const text = $("#importText")?.value ?? "";
      const result = FCDataStore.importJson(text, { previewOnly: true });
      overviewImportPreview = result.preview;
      const el = $("#importPreview");
      if (el && result.preview) {
        el.textContent = `Validated · rev ${result.preview.dataRevision} · players ${result.preview.players} · matches ${result.preview.matches} · positions ${result.preview.playerMatchPositions}${result.preview.exportedAt ? ` · exported ${result.preview.exportedAt}` : ""}`;
      }
      const conf = $("#btnImportConfirm");
      if (conf) conf.disabled = false;
      toast("Backup structure OK — review totals, then Apply");
    } catch (e) {
      overviewImportPreview = null;
      const conf = $("#btnImportConfirm");
      if (conf) conf.disabled = true;
      alert(`Validation failed: ${e.message || e}`);
    }
  });
  $("#btnImportConfirm")?.addEventListener("click", () => {
    try {
      const text = $("#importText")?.value ?? "";
      if (!overviewImportPreview) {
        return alert("Validate the backup first.");
      }
      const p = overviewImportPreview;
      if (
        !confirm(
          `Replace the current local dataset?\n\nIncoming: players ${p.players}, matches ${p.matches}, positions ${p.playerMatchPositions}, rev ${p.dataRevision}\n\nCurrent local data will be overwritten in this browser after confirmation.`,
        )
      ) {
        return;
      }
      const result = FCDataStore.importJson(text, { confirmed: true, requireConfirm: true });
      if (!result.ok) return alert(result.error || "Import blocked");
      overviewImportPreview = null;
      overviewSyncStatus = null;
      syncToAppArrays();
      toast("Import applied — reload main site");
      renderPanel();
    } catch (e) {
      alert("Import failed: " + e.message);
    }
  });

  $("#btnReset")?.addEventListener("click", () => {
    const card = $("#resetConfirmCard");
    card?.classList.remove("admin-hidden");
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  $("#btnResetCancel")?.addEventListener("click", () => $("#resetConfirmCard")?.classList.add("admin-hidden"));
  $("#btnResetConfirm")?.addEventListener("click", () => {
    FCDataStore.resetToSeed();
    syncToAppArrays();
    toast("Reset complete");
    renderPanel();
  });

  $("#btnFirebaseSignIn")?.addEventListener("click", async () => {
    if (typeof FCFirebase === "undefined") return toast("Firebase module not loaded");
    const email = $("#firebaseEmail")?.value ?? "";
    const password = $("#firebasePassword")?.value ?? "";
    if (!email || !password) return toast("Enter Firebase email and password");
    try {
      await FCFirebase.signIn(email, password);
      toast("Signed in to Firebase");
      renderPanel();
    } catch (err) {
      const text =
        typeof FCFirebase.formatAuthError === "function"
          ? FCFirebase.formatAuthError(err)
          : err?.message || "Firebase sign-in failed";
      alert(text);
    }
  });

  $("#btnFirebaseSignOut")?.addEventListener("click", async () => {
    try {
      await FCFirebase?.signOut?.();
      toast("Signed out of Firebase");
      renderPanel();
    } catch (err) {
      alert(err?.message || "Sign-out failed");
    }
  });

  $("#btnPublishFirebase")?.addEventListener("click", async () => {
    if (typeof FCFirebase === "undefined" || !FCFirebase.isConfigured()) {
      return toast("Configure firebase-config.js first");
    }
    if (!FCFirebase.isSignedIn()) return toast("Sign in to Firebase first");
    const local = state();
    const syncHint = overviewSyncStatus
      ? `Last sync verdict: ${overviewSyncStatus.verdict}\n${(overviewSyncStatus.messages || []).join("\n")}\n\n`
      : "Tip: run Check sync status first if you have not compared sources recently.\n\n";
    if (
      !confirm(
        `${syncHint}Publish CURRENT local data to Firebase?\n\nLocal rev ${local.dataRevision} · ${(local.playerMatchPositions || []).length} positions · ${(local.players || []).length} players\n\nThis overwrites the live Firebase published docs. It does not update repo data.json.`,
      )
    ) {
      return;
    }
    const btn = $("#btnPublishFirebase");
    if (btn) btn.disabled = true;
    try {
      const payload = JSON.parse(FCDataStore.exportJson());
      await FCFirebase.publishState(payload);
      overviewSyncStatus = null;
      toast("Published to Firebase — live site will pick up on refresh");
      renderPanel();
    } catch (err) {
      console.error(err);
      const msg =
        typeof FCFirebase.formatAuthError === "function"
          ? FCFirebase.formatAuthError(err)
          : err?.message || "Firebase publish failed";
      alert(msg);
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  if (typeof FCFirebase !== "undefined" && FCFirebase.isConfigured() && !globalThis.__FC_FIREBASE_AUTH_BOUND__) {
    globalThis.__FC_FIREBASE_AUTH_BOUND__ = true;
    FCFirebase.onAuthChange(() => {
      if (activeTab === "overview") renderPanel();
    });
  }

  $("#btnSaveMeta")?.addEventListener("click", () => {
    const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
    const num = Number($("#mwNum")?.value) || 36;
    const title = $("#mwTitle")?.value.trim() || (isWc ? "Group Stage" : `Matchweek ${num}`);
    const trailRaw = $("#mwPosTrailEnd")?.value;
    const trailEnd = Number(trailRaw);
    const patch = {
      matchweek: isWc ? 1 : num,
      matchweekTitle: title,
      dateRange: $("#mwRange")?.value.trim() ?? "",
    };
    if (!isWc) {
      patch.positionTrailEndWeek =
        Number.isInteger(trailEnd) && trailEnd > 0 ? trailEnd : 0;
    }
    FCDataStore.setLeagueMeta(leagueFilter, patch);
    syncToAppArrays();
    toast(isWc ? "Tournament header saved" : "Matchweek saved");
    renderPanel();
  });

  bindMatchweekFilterSelect();

  bindLeagues();
  bindMatchweek();
  bindStadiums();
  bindTeams();
  bindSquadDepth();
  bindNationalDuty();
  bindPlayers();
  bindMatches();
  bindStandings();
  bindMatchLog();
  bindScorers();
  bindTransfers();
  bindHistoryAudit();

  $("#btnChangePin")?.addEventListener("click", () => {
    const p = $("#newPin").value;
    if (!p || p.length < 4) {
      alert("PIN must be at least 4 characters");
      return;
    }
    FCDataStore.setPin(p);
    toast("PIN updated");
  });
}

function isOwnGoalType(type) {
  const t = String(type ?? "").trim().toLowerCase();
  return t === "own goal" || t === "own-goal" || t === "og";
}

function findScorerSideForGoal(scorer, homeTeamId, awayTeamId, lineups) {
  const name = String(scorer ?? "").trim();
  if (!name) return null;
  const inList = (list) => (list ?? []).some((p) => String(p.name ?? "").trim() === name);
  if (inList(lineups?.home)) return "home";
  if (inList(lineups?.away)) return "away";
  if (homeTeamId && playersForTeam(homeTeamId).some((p) => p.name === name)) return "home";
  if (awayTeamId && playersForTeam(awayTeamId).some((p) => p.name === name)) return "away";
  return null;
}

function goalCreditedSideForSave(ev, homeTeamId, awayTeamId, lineups) {
  const stored = ev?.side === "away" ? "away" : "home";
  if (!isOwnGoalType(ev?.type)) return stored;
  const scorerSide = findScorerSideForGoal(ev?.scorer, homeTeamId, awayTeamId, lineups);
  if (scorerSide) return scorerSide === "home" ? "away" : "home";
  return stored === "home" ? "away" : "home";
}

function normalizeGoalEventsForSave(events, homeTeamId, awayTeamId, lineups) {
  return (events ?? []).map((ev) => ({
    ...ev,
    side: goalCreditedSideForSave(ev, homeTeamId, awayTeamId, lineups),
  }));
}

function readGoalEventsFromDom() {
  return Array.from(document.querySelectorAll(".ge-row"))
    .map((row) => {
      const assist = readGoalEventPlayerFromDom(row, "assist");
      const type = readGoalEventTypeFromDom(row);
      return {
        minute: Number(row.querySelector(".ge-min")?.value) || 0,
        side: row.querySelector(".ge-side")?.value === "away" ? "away" : "home",
        scorer: readGoalEventPlayerFromDom(row, "scorer"),
        assist: assist || null,
        type: type || undefined,
      };
    })
    .filter((g) => g.scorer);
}

function readLineupSlotExtras(slotEl) {
  const minsRaw = slotEl.querySelector(".lineup-mins")?.value;
  const minutesNum = Number(minsRaw);
  const yellow = !!slotEl.querySelector(".lineup-yc")?.checked;
  const red = !!slotEl.querySelector(".lineup-rc")?.checked;
  const extras = {};
  if (minsRaw !== "" && minsRaw != null && Number.isFinite(minutesNum)) {
    extras.minutes = Math.max(0, Math.min(120, Math.trunc(minutesNum)));
  }
  extras.yellow = yellow;
  extras.red = red;
  return extras;
}

function readLineupSlotFromDom(slot) {
  const tag = slot.querySelector(".lineup-tag")?.value.trim() ?? "";
  const captain = !!slot.querySelector(".lineup-cap")?.checked;
  const mode = slot.querySelector(".lineup-mode")?.value === "manual" ? "manual" : "roster";
  const extras = readLineupSlotExtras(slot);

  if (mode === "roster") {
    const pid = slot.querySelector(".lineup-pick")?.value;
    if (!pid) return null;
    const p = state().players.find((x) => x.id === pid);
    if (!p) return null;
    const isCap = captain || playerNameMarksCaptain(p.name);
    return {
      tag: tag || p.role || p.pos,
      number: p.number,
      name: stripCaptainSuffix(p.name),
      flag: p.flag ?? "",
      nationality: p.nationality ?? "",
      captain: isCap,
      ...extras,
    };
  }

  const name = stripCaptainSuffix(slot.querySelector(".lineup-man-name")?.value.trim() ?? "");
  const number = Number(slot.querySelector(".lineup-man-num")?.value);
  if (!name || !Number.isFinite(number)) return null;

  const nationality = slot.querySelector(".lineup-man-nat")?.value.trim() ?? "";
  let flag = slot.querySelector(".lineup-man-flag")?.value.trim() ?? "";
  if (!flag && nationality && typeof NationalityFlags !== "undefined") {
    flag = NationalityFlags.getFlag(nationality) || "";
  }

  const roleTag = tag || inferPosFromTag(tag);

  const isCap = captain || playerNameMarksCaptain(slot.querySelector(".lineup-man-name")?.value);

  return {
    tag: roleTag,
    number,
    name,
    flag,
    nationality,
    captain: isCap,
    ...extras,
  };
}

function readLineupFromDom(side) {
  return Array.from(document.querySelectorAll(`.admin-lineup-slot[data-side="${side}"]`))
    .map((slot) => readLineupSlotFromDom(slot))
    .filter(Boolean);
}

function applyLineupRosterAdds(homeTeamId, awayTeamId) {
  let added = 0;
  for (const side of ["home", "away"]) {
    const teamId = side === "home" ? homeTeamId : awayTeamId;
    for (const slot of document.querySelectorAll(`.admin-lineup-slot[data-side="${side}"]`)) {
      if (slot.querySelector(".lineup-mode")?.value !== "manual") continue;
      if (!slot.querySelector(".lineup-add-roster")?.checked) continue;

      const name = slot.querySelector(".lineup-man-name")?.value.trim() ?? "";
      const number = Number(slot.querySelector(".lineup-man-num")?.value);
      if (!name || !Number.isFinite(number)) continue;

      const tag = slot.querySelector(".lineup-tag")?.value.trim() ?? "";
      const pos = inferPosFromTag(tag);
      const nationality = slot.querySelector(".lineup-man-nat")?.value.trim() ?? "";
      let flag = slot.querySelector(".lineup-man-flag")?.value.trim() ?? "";
      if (!flag && nationality && typeof NationalityFlags !== "undefined") {
        flag = NationalityFlags.getFlag(nationality) || "";
      }

      const id = FCDataStore.makePlayerId(teamId, number, name);
      const existing = state().players.find((p) => p.id === id);
      FCDataStore.upsertPlayer({
        id,
        teamId,
        number,
        name,
        pos: existing?.pos ?? pos,
        role: tag || existing?.role || pos,
        flag: flag || existing?.flag || "",
        nationality: nationality || existing?.nationality || "",
      });
      added += 1;
    }
  }
  if (added) syncToAppArrays();
  return added;
}

function resolveGoalEventTeamIds(row) {
  const host =
    row?.closest("[data-ws-home-id][data-ws-away-id]") ||
    row?.closest("[data-mw-workspace-row]");
  const home =
    host?.getAttribute("data-ws-home-id") ||
    $("#matchHome")?.value ||
    "";
  const away =
    host?.getAttribute("data-ws-away-id") ||
    $("#matchAway")?.value ||
    "";
  return { home, away };
}

function bindGoalEventDeletes() {
  document.querySelectorAll(".ge-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".ge-row")?.remove();
    });
  });
}

function bindGoalEventRowHandlers() {
  document.querySelectorAll(".ge-row").forEach((row) => {
    if (row.dataset.geBound === "1") return;
    row.dataset.geBound = "1";

    for (const kind of ["scorer", "assist"]) {
      const modeSel = row.querySelector(`.ge-${kind}-mode`);
      const rosterEl = row.querySelector(`.ge-${kind}-roster`);
      const manualEl = row.querySelector(`.ge-${kind}-manual`);
      const man = row.querySelector(`.ge-${kind}-man`);
      const emptyLabel = goalEventEmptyLabel(kind);

      const syncMode = () => {
        const manual = modeSel?.value === "manual";
        rosterEl?.classList.toggle("admin-hidden", manual);
        manualEl?.classList.toggle("admin-hidden", !manual);
      };

      modeSel?.addEventListener("change", () => {
        const sides = resolveGoalEventTeamIds(row);
        const teamId = row.querySelector(".ge-side")?.value === "away" ? sides.away : sides.home;
        const pick = row.querySelector(`.ge-${kind}-pick`);
        if (modeSel.value === "roster") {
          let val = pick?.value ?? "";
          if (man?.value.trim()) {
            const hit = findRosterPlayerByName(teamId, man.value.trim());
            if (hit) val = hit.name;
          }
          if (rosterEl) {
            rosterEl.innerHTML = renderGoalEventPlayerPickHtml(kind, teamId, val, emptyLabel);
            bindPlayerSearchCombos(rosterEl);
          }
        } else if (modeSel.value === "manual" && pick?.value && man) {
          man.value = pick.value;
        }
        syncMode();
      });

      syncMode();
    }

    const typeSel = row.querySelector(".ge-type-select");
    const typeCustom = row.querySelector(".ge-type-custom");
    typeSel?.addEventListener("change", () => {
      const custom = typeSel.value === "__custom__";
      typeCustom?.classList.toggle("admin-hidden", !custom);
      if (!custom) typeCustom && (typeCustom.value = "");
    });
  });

  bindPlayerSearchCombos();
}

function recalculateTmMatchdayDiff() {
  if (!tmMatchdaySyncState || typeof TransfermarktSync === "undefined") return;
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const mw = tmMatchdaySyncState.matchweek || meta.matchweek || 36;
  const mwTag = `MW ${mw}`;
  const localMatches =
    typeof filterMatchesForLeagueWeek === "function"
      ? filterMatchesForLeagueWeek(state().matches, leagueFilter, mw)
      : state().matches.filter((m) => m.leagueId === leagueFilter && (m.matchday === mwTag || !m.matchday));
  const teams = teamsForLeague(leagueFilter).map((t) => ({
    id: t.id,
    name: t.name,
    stadium: t.stadium,
    clubId: typeof TransfermarktTeams !== "undefined" ? TransfermarktTeams.clubIdForTeam(t) : null,
  }));
  tmMatchdaySyncState.diff = TransfermarktSync.compareMatchday({
    localMatches,
    tmFixtures: tmMatchdaySyncState.tmFixtures,
    teams,
  });
}

function tmGoalsForSave(goals) {
  return (goals ?? [])
    .map((g) => ({
      minute: Number(g.minute) || 0,
      side: g.side === "away" ? "away" : "home",
      scorer: String(g.scorer ?? "").trim(),
      assist: String(g.assist ?? "").trim() || null,
      type: g.type === "og" || g.type === "own" ? "og" : g.type || "goal",
    }))
    .filter((g) => g.scorer);
}

function buildMatchFromTmFixture(tm, matchweek) {
  const home = state().teams.find((t) => t.id === tm.homeTeamId);
  const away = state().teams.find((t) => t.id === tm.awayTeamId);
  const stadium = String(home?.stadium ?? "").trim() || "—";
  if (stadium && stadium !== "—") FCDataStore.addLeagueStadium(leagueFilter, stadium);
  const id = `${leagueFilter}_mw${matchweek}_${FCDataStore.slugify(home?.name ?? "h")}_${FCDataStore.slugify(away?.name ?? "a")}`;
  return {
    id,
    leagueId: leagueFilter,
    matchday: `MW ${matchweek}`,
    status: tm.score ? "FT" : "NS",
    time: tm.timeLabel || "—",
    stadium,
    homeTeamId: tm.homeTeamId,
    awayTeamId: tm.awayTeamId,
    score: tm.score ? [tm.score[0], tm.score[1]] : [0, 0],
    scorers: [],
    goalEvents: tmGoalsForSave(tm.goals),
    possession: [],
    momentum: 0.5,
    formation: ["—", "—"],
    lineups: { home: [], away: [] },
    tmMatchId: tm.tmMatchId ? String(tm.tmMatchId) : "",
  };
}

function patchMatchFromTm(local, tm, changes) {
  const next = { ...local };
  const changeSet = new Set(changes ?? []);
  if (changeSet.has("score") && tm.score) {
    next.score = [tm.score[0], tm.score[1]];
    next.status = "FT";
  }
  if (changeSet.has("time") && tm.timeLabel) next.time = tm.timeLabel;
  if (changeSet.has("goals") && (tm.goals ?? []).length) {
    next.goalEvents = tmGoalsForSave(tm.goals);
  }
  if (tm.tmMatchId) next.tmMatchId = String(tm.tmMatchId);
  return next;
}

function loadMwReviewQueue() {
  try {
    const raw = sessionStorage.getItem(MW_REVIEW_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    mwReviewQueue = Array.isArray(parsed) ? parsed.filter((row) => row && row.queueId && row.draft) : [];
  } catch {
    mwReviewQueue = [];
  }
}

function persistMwReviewQueue() {
  try {
    sessionStorage.setItem(MW_REVIEW_QUEUE_KEY, JSON.stringify(mwReviewQueue));
  } catch {
    /* quota / private mode */
  }
}

function nextMwReviewQueueId() {
  return `rq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function cloneMwReviewValue(value) {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value ?? null));
  }
}

function findMwReviewItem(queueId) {
  return mwReviewQueue.find((row) => row.queueId === queueId) || null;
}

function currentMwReviewItem() {
  return mwReviewQueueId ? findMwReviewItem(mwReviewQueueId) : null;
}

function mwReviewQueueForLeague(leagueId = leagueFilter) {
  return mwReviewQueue.filter((row) => !row.leagueId || row.leagueId === leagueId);
}

function proposedMatchIdForTeams(homeTeamId, awayTeamId, matchweek) {
  const home = state().teams.find((t) => t.id === homeTeamId);
  const away = state().teams.find((t) => t.id === awayTeamId);
  const week = Number(matchweek) || 1;
  return `${leagueFilter}_mw${week}_${FCDataStore.slugify(home?.name ?? "h")}_${FCDataStore.slugify(away?.name ?? "a")}`;
}

function localHasNamedLineup(match) {
  const home = match?.lineups?.home ?? [];
  const away = match?.lineups?.away ?? [];
  return namedLineupCount(home) > 0 || namedLineupCount(away) > 0;
}

function localHasGoalEvents(match) {
  return (match?.goalEvents ?? []).some((g) => String(g?.scorer ?? "").trim());
}

function upsertMwReviewItem(item) {
  const keyExisting = item.existingId || "";
  const keyDraft = item.draft?.id || "";
  const found = mwReviewQueue.find((row) => {
    if (keyExisting && row.existingId === keyExisting) return true;
    if (keyDraft && row.draft?.id === keyDraft && row.mode === item.mode) return true;
    return false;
  });
  if (found) {
    found.mode = item.mode;
    found.existingId = item.existingId || found.existingId;
    found.source = item.source || found.source;
    found.reviewed = false;
    found.leagueId = item.leagueId || found.leagueId;
    found.draft = item.draft;
    found.localSnapshot = item.localSnapshot ?? found.localSnapshot;
    if (item.changes) {
      found.changes = [...new Set([...(found.changes || []), ...item.changes])];
    }
    persistMwReviewQueue();
    return found;
  }
  const next = { ...item, queueId: item.queueId || nextMwReviewQueueId() };
  mwReviewQueue.push(next);
  persistMwReviewQueue();
  return next;
}

function persistOpenMwReviewFromDom() {
  const item = currentMwReviewItem();
  if (!item || !$("#mwMatchEditor")) return;
  persistMwEditorDraftFromDom();
  syncOpenMwReviewDraft(mwEditorDraft);
}

function syncOpenMwReviewDraft(draft) {
  const item = currentMwReviewItem();
  if (!item || !draft) return;
  item.draft = {
    ...item.draft,
    ...draft,
    id: item.mode === "update" ? item.existingId || draft.id : draft.id || item.draft?.id,
  };
  persistMwReviewQueue();
}

function leaveMwReviewEditor({ persist = true } = {}) {
  if (persist) persistOpenMwReviewFromDom();
  mwReviewQueueId = "";
}

function dropMwReviewItem(queueId) {
  mwReviewQueue = mwReviewQueue.filter((row) => row.queueId !== queueId);
  if (mwReviewQueueId === queueId) mwReviewQueueId = "";
  persistMwReviewQueue();
}

function enqueueTmAddDraft(entry, matchweek, source = "tm-add", { omitGoals = false } = {}) {
  const built = buildMatchFromTmFixture(entry, matchweek);
  if (omitGoals) built.goalEvents = [];
  const existing = state().matches.find((m) => m.id === built.id);
  if (existing) {
    const changes = omitGoals ? ["score", "time"] : ["score", "time", "goals"];
    return enqueueTmSyncDraft({ local: existing, tm: entry, changes }, source, {
      confirmReplace: false,
      omitGoals,
    });
  }
  return upsertMwReviewItem({
    mode: "create",
    existingId: "",
    source,
    reviewed: false,
    leagueId: leagueFilter,
    draft: built,
    localSnapshot: null,
    changes: omitGoals
      ? ["fixture", "score", "time"].filter(Boolean)
      : ["fixture", "score", "time", "goals"],
  });
}

function enqueueTmSyncDraft(entry, source = "tm-sync", { confirmReplace = false, omitGoals = false } = {}) {
  const local = entry.local;
  if (!local) return null;
  const keepGoals = localHasGoalEvents(local);
  const keepXi = localHasNamedLineup(local);
  let applyGoals = !keepGoals && !omitGoals;
  if (!omitGoals && keepGoals && confirmReplace && (entry.tm?.goals ?? []).length) {
    applyGoals = confirm("Replace current goal events with Transfermarkt scorers and assists?");
  }
  let changes = (entry.changes ?? []).filter((c) => c !== "goals" || applyGoals);
  if (omitGoals) changes = changes.filter((c) => c !== "goals");
  const next = patchMatchFromTm(cloneMwReviewValue(local), entry.tm, changes);
  if (keepXi) next.lineups = cloneMwReviewValue(local.lineups) || { home: [], away: [] };
  if ((keepGoals && !applyGoals) || omitGoals) {
    next.goalEvents = cloneMwReviewValue(local.goalEvents) || [];
  }
  next.formation = cloneMwReviewValue(local.formation) || next.formation;
  return upsertMwReviewItem({
    mode: "update",
    existingId: local.id,
    source,
    reviewed: false,
    leagueId: leagueFilter,
    draft: next,
    localSnapshot: cloneMwReviewValue(local),
    changes,
  });
}

function enqueueTmAdds(entries, matchweek, source, opts) {
  return (entries ?? []).map((entry) => enqueueTmAddDraft(entry, matchweek, source, opts)).filter(Boolean);
}

function enqueueTmSyncs(entries, source, confirmReplace, opts) {
  return (entries ?? [])
    .map((entry) => enqueueTmSyncDraft(entry, source, { confirmReplace, ...(opts || {}) }))
    .filter(Boolean);
}

function applySsEnrichmentToDraft(draft, enrich, { applyGoals = true, applyLineups = true } = {}) {
  const next = cloneMwReviewValue(draft) || {};
  const changeTags = [];
  if (enrich?.eventId) {
    next.sofaScoreEventId = String(enrich.eventId);
    changeTags.push("sofaScoreEventId");
  }
  if (applyLineups && enrich?.lineups) {
    const { homeSide, awaySide } = pairSsSidesToHomeAway(
      enrich.lineups,
      next.homeTeamId,
      next.awayTeamId,
    );
    const homeLineup = mapTmSideToLineupSlots(homeSide, next.homeTeamId);
    const awayLineup = mapTmSideToLineupSlots(awaySide, next.awayTeamId);
    if (homeLineup.length || awayLineup.length) {
      next.lineups = {
        home: homeLineup.length ? homeLineup : next.lineups?.home || [],
        away: awayLineup.length ? awayLineup : next.lineups?.away || [],
      };
      next.formation = [
        homeSide?.formation || next.formation?.[0] || "4-2-3-1",
        awaySide?.formation || next.formation?.[1] || "4-3-3",
      ];
      changeTags.push("lineups");
    }
  }
  if (applyGoals && (enrich?.goalEvents ?? []).length) {
    next.goalEvents = tmGoalsForSave(enrich.goalEvents);
    changeTags.push("goals");
    const hs = next.goalEvents.filter((g) => g.side === "home" && g.type !== "og").length;
    const as = next.goalEvents.filter((g) => g.side === "away" && g.type !== "og").length;
    const ogHome = next.goalEvents.filter((g) => g.side === "home" && g.type === "og").length;
    const ogAway = next.goalEvents.filter((g) => g.side === "away" && g.type === "og").length;
    next.score = [hs + ogAway, as + ogHome];
    if (next.status === "NS" && next.score[0] + next.score[1] > 0) next.status = "FT";
  }
  return { draft: next, changeTags };
}

function findMwReviewItemForMatch(matchId) {
  const id = String(matchId ?? "");
  if (!id) return null;
  return (
    mwReviewQueue.find(
      (row) =>
        row.leagueId === leagueFilter &&
        (row.existingId === id || row.draft?.id === id),
    ) || null
  );
}

function enqueueSsWeekPatch(baseMatch, enrich, { applyGoals, applyLineups, source = "ss-week" } = {}) {
  if (!baseMatch || !enrich) return null;
  const existingItem = findMwReviewItemForMatch(baseMatch.id);
  const baseDraft = existingItem
    ? cloneMwReviewValue(existingItem.draft)
    : cloneMwReviewValue(baseMatch);
  const { draft, changeTags } = applySsEnrichmentToDraft(baseDraft, enrich, {
    applyGoals,
    applyLineups,
  });
  if (!changeTags.length && !enrich.error) return existingItem;
  const prevChanges = existingItem?.changes ?? [];
  const mergedChanges = [...new Set([...prevChanges, ...changeTags])];
  if (enrich.error) mergedChanges.push("ss-error");
  return upsertMwReviewItem({
    mode: existingItem?.mode === "create" || !state().matches.find((m) => m.id === baseMatch.id) ? (existingItem?.mode || "create") : "update",
    existingId:
      existingItem?.mode === "create"
        ? ""
        : baseMatch.id && state().matches.find((m) => m.id === baseMatch.id)
          ? baseMatch.id
          : existingItem?.existingId || "",
    source,
    reviewed: false,
    leagueId: leagueFilter,
    draft,
    localSnapshot:
      existingItem?.localSnapshot ||
      (state().matches.find((m) => m.id === baseMatch.id)
        ? cloneMwReviewValue(baseMatch)
        : null),
    changes: mergedChanges,
  });
}

function openMwReviewItem(queueId) {
  persistOpenMwReviewFromDom();
  const item = findMwReviewItem(queueId);
  if (!item) return;
  mwReviewQueueId = item.queueId;
  mwCreatingFixture = item.mode === "create";
  matchEditId = item.mode === "update" ? item.existingId || item.draft?.id || "" : "";
  stageMwEditorDraft(cloneMwReviewValue(item.draft));
  renderPanel();
  $("#mwMatchEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function markCurrentMwReviewReviewed() {
  persistOpenMwReviewFromDom();
  const item = currentMwReviewItem();
  if (!item) return toast("Open a queued match first");
  item.reviewed = true;
  persistMwReviewQueue();
  toast("Marked reviewed — not saved yet");
  renderPanel();
}

function compileMatchRecordFromParts({
  home,
  away,
  idHint,
  prev,
  time,
  stadium,
  score,
  statusPick,
  matchdayRaw,
  stageValue,
  formation,
  lineups,
  goalEventsRaw,
  tmMatchId,
  sofaScoreEventId,
  fbrefMatchId,
  formationVerification,
  tacticalFormations,
  entryReview,
  applyRosterAdds = false,
}) {
  if (!home || !away) return { error: "Choose home and away teams" };
  if (home === away) return { error: "Home and away must differ" };

  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const mw = meta.matchweek ?? 36;
  const isWc = typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter);
  const rosterAdded = applyRosterAdds ? applyLineupRosterAdds(home, away) : 0;
  const nextLineups = resolveLineupsForSave(lineups || { home: [], away: [] }, prev);
  const hasLineup = namedLineupCount(nextLineups.home) > 0 || namedLineupCount(nextLineups.away) > 0;
  const goalEvents = normalizeGoalEventsForSave(goalEventsRaw ?? [], home, away, hasLineup ? nextLineups : prev?.lineups);
  const scorePair = Array.isArray(score) ? [Number(score[0]) || 0, Number(score[1]) || 0] : [0, 0];
  let status = String(statusPick ?? "").trim().toUpperCase() || "NS";
  if (status === "NS" && (scorePair[0] + scorePair[1] > 0 || goalEvents.length > 0)) status = "FT";

  const pickedMw = Number(matchdayRaw);
  const keptMw = parseMwNumber(prev?.matchday);
  const weekNum =
    Number.isInteger(pickedMw) && pickedMw > 0 ? pickedMw : keptMw > 0 ? keptMw : Number(mw) || 1;
  const matchday = isWc
    ? typeof matchdayForSavedFixture === "function"
      ? matchdayForSavedFixture(leagueFilter, meta, stageValue)
      : String(stageValue ?? "").trim() || meta.matchweekTitle || "Group Stage"
    : `MW ${weekNum}`;
  const stageSlug = isWc
    ? FCDataStore.slugify(stageValue || meta.matchweekTitle || "stage")
    : `mw${weekNum}`;
  const existingByHint = idHint ? state().matches.find((x) => x.id === idHint) : null;
  const id =
    idHint ||
    `${leagueFilter}_${stageSlug}_${FCDataStore.slugify(state().teams.find((t) => t.id === home)?.name ?? "h")}_${FCDataStore.slugify(state().teams.find((t) => t.id === away)?.name ?? "a")}`;

  const saved = {
    id,
    leagueId: leagueFilter,
    matchday,
    status,
    time: String(time ?? "").trim() || "—",
    stadium: String(stadium ?? "").trim() || "—",
    homeTeamId: home,
    awayTeamId: away,
    score: scorePair,
    scorers: prev?.scorers ?? [],
    goalEvents,
    possession: prev?.possession ?? [],
    momentum: prev?.momentum ?? 0.5,
    formation: resolveFormationForSave(formation, prev),
    lineups: {
      home: Array.isArray(nextLineups.home) ? nextLineups.home : [],
      away: Array.isArray(nextLineups.away) ? nextLineups.away : [],
    },
    formationVerification: stampFormationVerification(formationVerification, prev?.formationVerification),
    tacticalFormations: tacticalFormations || prev?.tacticalFormations,
    entryReview: entryReview || prev?.entryReview,
    ...(Number.isFinite(Number(prev?.sortOrder)) ? { sortOrder: Number(prev.sortOrder) } : {}),
    tmMatchId:
      (typeof TransfermarktSync !== "undefined" && TransfermarktSync.parseSpielberichtMatchId
        ? TransfermarktSync.parseSpielberichtMatchId(tmMatchId)
        : String(tmMatchId ?? "").trim()) ||
      prev?.tmMatchId ||
      "",
    sofaScoreEventId:
      (typeof SofaScoreSync !== "undefined" && SofaScoreSync.parseEventId
        ? SofaScoreSync.parseEventId(sofaScoreEventId)
        : String(sofaScoreEventId ?? "").trim()) ||
      prev?.sofaScoreEventId ||
      "",
    fbrefMatchId: fbrefMatchId || prev?.fbrefMatchId || "",
  };
  return { saved, rosterAdded, existingByHint: Boolean(existingByHint) };
}

function compileMatchRecordFromDom() {
  persistOpenMwReviewFromDom();
  const review = currentMwReviewItem();
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const editId =
    review?.mode === "update"
      ? review.existingId || ""
      : review
        ? review.draft?.id || ""
        : $("#matchEditId")?.value || matchEditId || "";
  const prev = editId ? state().matches.find((x) => x.id === editId) : null;
  const pickedMw = Number($("#matchMw")?.value);
  return compileMatchRecordFromParts({
    home,
    away,
    idHint: editId,
    prev,
    time: $("#matchTime")?.value,
    stadium: $("#matchStadium")?.value,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    statusPick: $("#matchStatus")?.value,
    matchdayRaw: Number.isInteger(pickedMw) && pickedMw > 0 ? pickedMw : parseMwNumber(prev?.matchday || review?.draft?.matchday),
    stageValue: $("#matchStage")?.value,
    formation: [$("#matchFormHome")?.value.trim() || "—", $("#matchFormAway")?.value.trim() || "—"],
    lineups: { home: readLineupFromDom("home"), away: readLineupFromDom("away") },
    goalEventsRaw: readGoalEventsFromDom(),
    tmMatchId: $("#matchTmId")?.value,
    sofaScoreEventId: $("#matchSsId")?.value,
    fbrefMatchId: prev?.fbrefMatchId || review?.draft?.fbrefMatchId || "",
    formationVerification: readFormationVerificationFromDom(),
    tacticalFormations: readTacticalFormationsFromDom(),
    entryReview: readEntryReviewFromDom(prev?.entryReview),
    applyRosterAdds: true,
  });
}

function compileMatchRecordFromDraft(item) {
  const draft = item?.draft || {};
  const prev = item.existingId
    ? state().matches.find((x) => x.id === item.existingId)
    : state().matches.find((x) => x.id === draft.id);
  const idHint = item.mode === "update" ? item.existingId || draft.id : draft.id;
  return compileMatchRecordFromParts({
    home: draft.homeTeamId,
    away: draft.awayTeamId,
    idHint,
    prev: prev || item.localSnapshot || null,
    time: draft.time,
    stadium: draft.stadium,
    score: draft.score,
    statusPick: draft.status,
    matchdayRaw: parseMwNumber(draft.matchday),
    stageValue: draft.matchday,
    formation: draft.formation,
    lineups: draft.lineups,
    goalEventsRaw: draft.goalEvents,
    tmMatchId: draft.tmMatchId,
    sofaScoreEventId: draft.sofaScoreEventId,
    fbrefMatchId: draft.fbrefMatchId,
    formationVerification: draft.formationVerification,
    tacticalFormations: draft.tacticalFormations,
    entryReview: draft.entryReview,
    applyRosterAdds: false,
  });
}

function formationValueIsSet(value) {
  const s = String(value ?? "").trim();
  return Boolean(s && s !== "—" && s !== "-");
}

/** Keep historical XI when the editor submits empty slots (results-first saves). */
function resolveLineupsForSave(incoming, prev) {
  const nextHome = Array.isArray(incoming?.home) ? incoming.home : [];
  const nextAway = Array.isArray(incoming?.away) ? incoming.away : [];
  const prevHome = Array.isArray(prev?.lineups?.home) ? prev.lineups.home : [];
  const prevAway = Array.isArray(prev?.lineups?.away) ? prev.lineups.away : [];
  return {
    home: namedLineupCount(nextHome) > 0 ? nextHome : namedLineupCount(prevHome) > 0 ? prevHome : nextHome,
    away: namedLineupCount(nextAway) > 0 ? nextAway : namedLineupCount(prevAway) > 0 ? prevAway : nextAway,
  };
}

/** Keep historical formation when the editor submits blank / em dash values. */
function resolveFormationForSave(formation, prev) {
  const nextH = Array.isArray(formation) ? String(formation[0] ?? "").trim() : "";
  const nextA = Array.isArray(formation) ? String(formation[1] ?? "").trim() : "";
  const prevH = Array.isArray(prev?.formation) ? String(prev.formation[0] ?? "").trim() : "";
  const prevA = Array.isArray(prev?.formation) ? String(prev.formation[1] ?? "").trim() : "";
  return [
    formationValueIsSet(nextH) ? nextH : formationValueIsSet(prevH) ? prevH : "—",
    formationValueIsSet(nextA) ? nextA : formationValueIsSet(prevA) ? prevA : "—",
  ];
}

/**
 * Upsert played match positions from named XI slots only.
 * Empty optional XI → clear leftover lineup seeds for that side (manual rows kept).
 */
function seedMatchPositionsFromSavedLineups(match) {
  if (!match?.id || typeof FCDataStore.upsertPlayerMatchPositions !== "function") return 0;
  const sides = [
    [match.homeTeamId, match.lineups?.home],
    [match.awayTeamId, match.lineups?.away],
  ];
  let cleared = 0;
  let written = 0;
  const seen = new Set();
  for (const [teamId, slots] of sides) {
    if (!teamId) continue;
    const named = namedLineupCount(slots);
    if (named <= 0) {
      if (typeof FCDataStore.clearLineupSeededPositionsForMatch === "function") {
        cleared += FCDataStore.clearLineupSeededPositionsForMatch(match.id, { teamId });
      }
      continue;
    }
    const writes = [];
    for (const slot of slots || []) {
      const tag = String(slot?.tag ?? "").trim().toUpperCase();
      if (!tag || !String(slot?.name ?? "").trim()) continue;
      const player = findRosterPlayerForLineupSlot(teamId, slot);
      if (!player?.id || seen.has(player.id)) continue;
      seen.add(player.id);
      writes.push({
        playerId: player.id,
        matchId: match.id,
        season: String(match.leagueId ?? ""),
        teamId,
        position: tag,
        status: "played",
        notes: "",
        source: "lineup",
      });
    }
    if (writes.length) written += FCDataStore.upsertPlayerMatchPositions(writes);
  }
  return written || (cleared ? -cleared : 0);
}

function saveCurrentMwMatch() {
  const compiled = compileMatchRecordFromDom();
  if (compiled.error) return alert(compiled.error);
  FCDataStore.upsertMatch(compiled.saved);
  const posN = seedMatchPositionsFromSavedLineups(compiled.saved);
  const queueId = currentMwReviewItem()?.queueId || "";
  if (queueId) dropMwReviewItem(queueId);
  matchEditId = compiled.saved.id;
  mwReviewQueueId = "";
  mwCreatingFixture = false;
  stageMwEditorDraft(compiled.saved);
  syncToAppArrays();
  const parts = [];
  if (compiled.rosterAdded) {
    parts.push(`${compiled.rosterAdded} player${compiled.rosterAdded === 1 ? "" : "s"} added to roster`);
  }
  if (posN > 0) parts.push(`${posN} match position${posN === 1 ? "" : "s"} seeded`);
  if (posN < 0) parts.push(`${-posN} stale lineup position${-posN === 1 ? "" : "s"} cleared`);
  toast(parts.length ? `Match saved · ${parts.join(" · ")}` : "Match saved");
  renderPanel();
}

function saveAllReviewedMwMatches() {
  persistOpenMwReviewFromDom();
  const reviewed = mwReviewQueueForLeague().filter((row) => row.reviewed);
  if (!reviewed.length) return toast("Mark matches reviewed first");
  const openId = mwReviewQueueId;
  let savedN = 0;
  let lastSaved = null;
  for (const item of reviewed) {
    const compiled =
      item.queueId === openId && $("#mwMatchEditor")
        ? compileMatchRecordFromDom()
        : compileMatchRecordFromDraft(item);
    if (compiled.error) {
      toast(compiled.error);
      continue;
    }
    FCDataStore.upsertMatch(compiled.saved);
    seedMatchPositionsFromSavedLineups(compiled.saved);
    dropMwReviewItem(item.queueId);
    savedN += 1;
    lastSaved = compiled.saved;
  }
  if (!savedN) return;
  if (lastSaved) {
    matchEditId = lastSaved.id;
    mwCreatingFixture = false;
    stageMwEditorDraft(lastSaved);
  }
  syncToAppArrays();
  toast(`Saved ${savedN} reviewed match${savedN === 1 ? "" : "es"}`);
  renderPanel();
}

function mwReviewChangeTagsHtml(changes, opts = {}) {
  let tags = (changes ?? []).filter(Boolean);
  if (opts.local || opts.tm) {
    tags = p9a()?.expandMatchdayChangeTags?.(tags, opts.local, opts.tm) || tags;
  }
  if (!tags.length) return "";
  const label = (c) => {
    if (c === "sofaScoreEventId") return "SS id";
    if (c === "ss-error") return "SS error";
    if (c === "lineups") return "XI";
    if (c === "goals") return "goals";
    if (c === "goalscorers") return "goalscorers";
    if (c === "assists") return "assists";
    if (c === "score") return "score";
    if (c === "status") return "status";
    if (c === "time") return "time";
    if (c === "fixture" || c === "new") return "new fixture";
    return c;
  };
  const tone = (c) => {
    if (c === "ss-error") return "danger";
    if (c === "new" || c === "fixture") return "new";
    if (c === "score" || c === "status") return "score";
    if (c === "goalscorers" || c === "goals") return "goals";
    if (c === "assists") return "assists";
    if (c === "time") return "time";
    return "goals";
  };
  return `<span class="mw-review-queue__tags">${tags
    .map((c) => `<span class="mw-pill mw-pill--${tone(c)} mw-change-tag">${esc(label(c))}</span>`)
    .join("")}</span>`;
}

function mwReviewQueueHtml() {
  const rows = mwReviewQueueForLeague();
  if (!rows.length) return "";
  const reviewedN = rows.filter((r) => r.reviewed).length;
  const items = rows
    .map((row) => {
      const d = row.draft || {};
      const home = state().teams.find((t) => t.id === d.homeTeamId)?.name || "Home";
      const away = state().teams.find((t) => t.id === d.awayTeamId)?.name || "Away";
      const score = Array.isArray(d.score) ? `${d.score[0] ?? 0}–${d.score[1] ?? 0}` : "–";
      const mwLabel = String(d.matchday || "").trim() || "—";
      const modeLabel = row.mode === "update" ? "Update" : "New";
      const revLabel = row.reviewed ? "Reviewed" : "Not reviewed";
      const active = mwReviewQueueId === row.queueId ? " is-active" : "";
      const goalsN = (d.goalEvents ?? []).filter((g) => String(g?.scorer ?? "").trim()).length;
      const xiN = namedLineupCount(d.lineups?.home) + namedLineupCount(d.lineups?.away);
      const changeTags = mwReviewChangeTagsHtml(row.changes, {
        local: row.localSnapshot,
        tm: row.draft,
      });
      return `<li class="mw-review-queue__item${active}${row.mode === "update" ? " is-update" : " is-new"}">
        <div class="mw-review-queue__copy">
          <strong>${esc(home)} vs ${esc(away)}</strong>
          <span class="mw-review-queue__meta">${esc(mwLabel)} · ${esc(score)} · ${esc(modeLabel)} · ${esc(revLabel)}${goalsN ? ` · ${goalsN} goals` : ""}${xiN ? ` · XI ${xiN}` : ""}</span>
          ${changeTags}
        </div>
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-mw-review-open="${esc(row.queueId)}">Open</button>
      </li>`;
    })
    .join("");
  return `<div class="mw-review-queue" id="mwReviewQueue">
    <div class="mw-review-queue__head">
      <div>
        <h4 class="mw-review-queue__title">Review queue</h4>
        <p class="mw-review-queue__hint admin-muted">Fetched matches stay here until you save. ${reviewedN} of ${rows.length} marked reviewed.</p>
      </div>
      <div class="mw-review-queue__actions">
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" id="btnMarkAllReviewedMw">Mark all reviewed</button>
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSaveAllReviewedMw"${reviewedN ? "" : " disabled"}>Save All Reviewed</button>
      </div>
    </div>
    <ul class="mw-review-queue__list">${items}</ul>
  </div>`;
}

function mwReviewBannerHtml(item) {
  if (!item) return "";
  const isUpdate = item.mode === "update";
  const kept =
    isUpdate && (localHasNamedLineup(item.localSnapshot) || localHasGoalEvents(item.localSnapshot))
      ? `<p class="mw-review-banner__note">Saved lineup/goals kept. Fetch again to replace.</p>`
      : "";
  return `<div class="mw-review-banner" role="status">
    <p class="mw-review-banner__title">Reviewing fetched data — not saved until you click Save Match.</p>
    <p class="mw-review-banner__badge">${isUpdate ? `Update existing fixture · ${esc(item.existingId || item.draft?.id || "")}` : "New fixture"}</p>
    ${kept}
  </div>`;
}

loadMwReviewQueue();

function maybeUpdateMatchweekDateRangeFromTm() {
  const dates = (tmMatchdaySyncState?.tmFixtures ?? [])
    .map((f) => f.dateIso)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (!dates.length) return;
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  if (String(meta.dateRange ?? "").trim()) return;
  const fmt = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const range =
    dates[0] === dates[dates.length - 1]
      ? fmt(dates[0])
      : `${fmt(dates[0])} – ${fmt(dates[dates.length - 1])}`;
  FCDataStore.setLeagueMeta(leagueFilter, { ...meta, dateRange: range });
}

async function refreshTransfermarktMatchday() {
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter)) {
    return toast("World Cup fixtures are managed manually");
  }
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt comparison needs the local server proxy");
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) return toast("No Transfermarkt competition mapping for this league — set it in Leagues");

  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const mwFromInput = Number($("#mwNum")?.value);
  const matchweek = Number.isInteger(mwFromInput) && mwFromInput > 0 ? mwFromInput : meta.matchweek ?? 36;
  const season = Number($("#tmMatchdaySeason")?.value ?? tmMatchdaySeason);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year, for example 2025");
  }
  tmMatchdaySeason = season;

  const btn = $("#btnTmMatchdayRefresh");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Comparing…";
  }
  try {
    const mwTag = `MW ${matchweek}`;
    const localMatches =
      typeof filterMatchesForLeagueWeek === "function"
        ? filterMatchesForLeagueWeek(state().matches, leagueFilter, matchweek)
        : state().matches.filter((m) => m.leagueId === leagueFilter && (m.matchday === mwTag || !m.matchday));
    const teams = teamsForLeague(leagueFilter).map((t) => ({
      id: t.id,
      name: t.name,
      stadium: t.stadium,
      clubId: TransfermarktTeams.clubIdForTeam(t),
    }));
    const result = await TransfermarktSync.fetchAndCompareMatchday({
      localMatches,
      teams,
      compId,
      season,
      matchday: matchweek,
    });
    tmMatchdaySyncState = {
      ...result,
      leagueId: leagueFilter,
      matchweek,
      season,
      ignoredAdd: new Set(),
      ignoredUpdate: new Set(),
      ignoredRemove: new Set(),
    };
    const diff = tmMatchdayVisibleDiff();
    toast(
      diff.toAdd.length || diff.toUpdate.length || diff.toRemove.length
        ? `Transfermarkt: ${diff.toAdd.length} to add · ${diff.toUpdate.length} to sync · ${diff.toRemove.length} to remove`
        : "Matchweek matches Transfermarkt",
    );
    renderPanel();
  } catch (err) {
    console.error(err);
    const msg = String(err?.message ?? err);
    if (looksLikeHtmlToast(msg)) {
      toast("Transfermarkt comparison only works with serve.bat on your computer");
    } else {
      toast(msg.slice(0, 180));
    }
  } finally {
    if (btn) {
      const ready = tmSyncLocalProxyReady() && Boolean(resolveTmCompetitionId(leagueFilter));
      btn.disabled = !ready;
      btn.textContent = "Compare with Transfermarkt";
    }
  }
}

async function importTransfermarktMatchweekRange() {
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter)) {
    return toast("World Cup fixtures are managed manually");
  }
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally â€” matchweek import needs the local server proxy");
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) return toast("No Transfermarkt competition mapping â€” set it in Leagues");
  const season = Number($("#tmMatchdaySeason")?.value ?? tmMatchdaySeason);
  let from = Number($("#tmMatchdayImportFrom")?.value ?? tmMatchdayImportFrom);
  let to = Number($("#tmMatchdayImportTo")?.value ?? tmMatchdayImportTo);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year");
  }
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1 || from > 50 || to > 50) {
    return toast("Enter a valid MW range (1â€“50)");
  }
  if (from > to) {
    const tmp = from;
    from = to;
    to = tmp;
  }
  tmMatchdaySeason = season;
  tmMatchdayImportFrom = from;
  tmMatchdayImportTo = to;
  const weeks = to - from + 1;
  if (
    !confirm(
      `Import matchweeks ${from}â€“${to} (${weeks} week${weeks === 1 ? "" : "s"}) from Transfermarkt?\n\nMatches will be queued for review. Nothing is saved until you Save Match or Save All Reviewed.`,
    )
  ) {
    return;
  }

  const btn = $("#btnTmMatchdayImportRange");
  const compareBtn = $("#btnTmMatchdayRefresh");
  if (compareBtn) compareBtn.disabled = true;
  let added = 0;
  let synced = 0;
  let failed = 0;
  const teams = teamsForLeague(leagueFilter).map((t) => ({
    id: t.id,
    name: t.name,
    stadium: t.stadium,
    clubId: TransfermarktTeams.clubIdForTeam(t),
  }));

  try {
    for (let mw = from; mw <= to; mw++) {
      if (btn) {
        btn.disabled = true;
        btn.textContent = `Importing MW ${mw}/${to}â€¦`;
      }
      try {
        const mwTag = `MW ${mw}`;
        const localMatches =
          typeof filterMatchesForLeagueWeek === "function"
            ? filterMatchesForLeagueWeek(state().matches, leagueFilter, mw)
            : state().matches.filter(
                (m) => m.leagueId === leagueFilter && (m.matchday === mwTag || !m.matchday),
              );
        const result = await TransfermarktSync.fetchAndCompareMatchday({
          localMatches,
          teams,
          compId,
          season,
          matchday: mw,
        });
        tmMatchdaySyncState = {
          ...result,
          leagueId: leagueFilter,
          matchweek: mw,
          season,
          ignoredAdd: new Set(),
          ignoredUpdate: new Set(),
          ignoredRemove: new Set(),
        };
        const queuedAdds = enqueueTmAdds(result.diff?.toAdd ?? [], mw, "tm-import");
        const queuedSyncs = enqueueTmSyncs(result.diff?.toUpdate ?? [], "tm-import", false);
        added += queuedAdds.length;
        synced += queuedSyncs.length;
      } catch (err) {
        console.error(`MW ${mw}`, err);
        failed += 1;
      }
      await new Promise((r) => setTimeout(r, 180));
    }
    toast(
      [
        `Queued MW ${from}–${to} for review`,
        `+${added} new`,
        `${synced} updates`,
        failed ? `${failed} failed` : null,
        "nothing saved yet",
      ]
        .filter(Boolean)
        .join(" · "),
    );
    renderPanel();
  } finally {
    if (btn) {
      const ready = tmSyncLocalProxyReady() && Boolean(resolveTmCompetitionId(leagueFilter));
      btn.disabled = !ready;
      btn.textContent = "Import MW range";
    }
    if (compareBtn) {
      const ready = tmSyncLocalProxyReady() && Boolean(resolveTmCompetitionId(leagueFilter));
      compareBtn.disabled = !ready;
    }
  }
}

async function fetchGameweekHybrid() {
  if (typeof isWorldCupLeague === "function" && isWorldCupLeague(leagueFilter)) {
    return toast("World Cup fixtures are managed manually");
  }
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (typeof SofaScoreSync === "undefined") {
    return toast("SofaScore sync module failed to load");
  }
  if (!tmSyncLocalProxyReady() || !SofaScoreSync.isLocalProxyHost?.()) {
    return toast("Run serve.bat locally — Fetch gameweek needs the local server proxy");
  }
  const compId = resolveTmCompetitionId(leagueFilter);
  if (!compId) return toast("No Transfermarkt competition mapping for this league — set it in Leagues");

  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const mwFromInput = Number($("#mwNum")?.value);
  const matchweek = Number.isInteger(mwFromInput) && mwFromInput > 0 ? mwFromInput : meta.matchweek ?? 36;
  const season = Number($("#tmMatchdaySeason")?.value ?? tmMatchdaySeason);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year, for example 2025");
  }
  tmMatchdaySeason = season;

  if (
    !confirm(
      `Fetch MW ${matchweek}?\n\nTransfermarkt: fixtures + scores\nSofaScore: goals and assists\n\nStarting XIs are optional and not fetched by default.\nQueued for review — nothing saved until Save Match / Save All Reviewed.`,
    )
  ) {
    return;
  }
  const wantSsLineups = confirm(
    `Also fetch SofaScore starting XIs for MW ${matchweek}?\n\nChoose Cancel for results-only (recommended).\nOK = include optional XIs in the review queue.`,
  );

  const btn = $("#btnFetchGameweek");
  const compareBtn = $("#btnTmMatchdayRefresh");
  const importBtn = $("#btnTmMatchdayImportRange");
  const setBusy = (busy, label) => {
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy ? label || "Fetching…" : "Fetch gameweek";
    }
    if (compareBtn) compareBtn.disabled = busy;
    if (importBtn) importBtn.disabled = busy;
  };

  setBusy(true, "Fetching TM…");
  setMatchweekTmSyncStatusText(`MW ${matchweek}: fetching Transfermarkt fixtures…`);

  let tmAdded = 0;
  let tmSynced = 0;
  let ssIds = 0;
  let ssEnriched = 0;
  let ssGoals = 0;
  let ssLineups = 0;
  let ssFailed = 0;

  try {
    const mwTag = `MW ${matchweek}`;
    const localMatches =
      typeof filterMatchesForLeagueWeek === "function"
        ? filterMatchesForLeagueWeek(state().matches, leagueFilter, matchweek)
        : state().matches.filter((m) => m.leagueId === leagueFilter && (m.matchday === mwTag || !m.matchday));
    const teams = teamsForLeague(leagueFilter).map((t) => ({
      id: t.id,
      name: t.name,
      stadium: t.stadium,
      clubId: TransfermarktTeams.clubIdForTeam(t),
    }));

    const result = await TransfermarktSync.fetchAndCompareMatchday({
      localMatches,
      teams,
      compId,
      season,
      matchday: matchweek,
    });
    tmMatchdaySyncState = {
      ...result,
      leagueId: leagueFilter,
      matchweek,
      season,
      ignoredAdd: new Set(),
      ignoredUpdate: new Set(),
      ignoredRemove: new Set(),
    };

    const omitGoals = { omitGoals: true };
    tmAdded = enqueueTmAdds(result.diff?.toAdd ?? [], matchweek, "gw-fetch", omitGoals).length;
    tmSynced = enqueueTmSyncs(result.diff?.toUpdate ?? [], "gw-fetch", false, omitGoals).length;

    setBusy(true, "Fetching SS round…");
    setMatchweekTmSyncStatusText(
      `TM ${result.tmFixtures?.length ?? 0} fixtures · queued +${tmAdded} / ${tmSynced} updates · resolving SofaScore ids…`,
    );

    const roundEvents = await SofaScoreSync.fetchRoundEvents(leagueFilter, season, matchweek);
    const fixtureBases = [];
    const seenIds = new Set();

    for (const row of mwReviewQueueForLeague()) {
      const d = row.draft;
      if (!d?.homeTeamId || !d?.awayTeamId) continue;
      const week = parseMwNumber(d.matchday);
      if (week > 0 && week !== matchweek) continue;
      const id = d.id || row.existingId;
      if (id && seenIds.has(id)) continue;
      if (id) seenIds.add(id);
      fixtureBases.push({
        matchId: id || `${d.homeTeamId}_${d.awayTeamId}`,
        homeTeamId: d.homeTeamId,
        awayTeamId: d.awayTeamId,
        homeName: state().teams.find((t) => t.id === d.homeTeamId)?.name || "",
        awayName: state().teams.find((t) => t.id === d.awayTeamId)?.name || "",
        time: d.time || "",
        base: d,
        fromQueue: true,
      });
    }
    for (const m of localMatches) {
      if (seenIds.has(m.id)) continue;
      seenIds.add(m.id);
      fixtureBases.push({
        matchId: m.id,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        homeName: state().teams.find((t) => t.id === m.homeTeamId)?.name || "",
        awayName: state().teams.find((t) => t.id === m.awayTeamId)?.name || "",
        time: m.time || "",
        base: m,
        fromQueue: false,
      });
    }

    const mapped = SofaScoreSync.matchRoundEventsToFixtures(roundEvents, fixtureBases, {
      leagueId: leagueFilter,
    });
    const withIds = mapped.filter((f) => f.sofaScoreEventId);
    ssIds = withIds.length;

    const localsWithAssists = mapped.filter((f) => {
      const local = state().matches.find((m) => m.id === f.matchId) || f.base;
      return (local?.goalEvents ?? []).some((g) => String(g?.assist ?? "").trim());
    });
    let applyGoals = true;
    if (localsWithAssists.length) {
      applyGoals = confirm(
        `${localsWithAssists.length} match${localsWithAssists.length === 1 ? "" : "es"} already have assists saved. Replace goal events with SofaScore goals+assists for this week?`,
      );
    }

    let applyLineups = Boolean(wantSsLineups);
    if (applyLineups) {
      const localsWithXi = mapped.filter((f) => {
        const local = state().matches.find((m) => m.id === f.matchId) || f.base;
        return typeof localHasNamedLineup === "function"
          ? localHasNamedLineup(local)
          : namedLineupCount(local?.lineups?.home) + namedLineupCount(local?.lineups?.away) > 0;
      });
      if (localsWithXi.length) {
        applyLineups = confirm(
          `${localsWithXi.length} match${localsWithXi.length === 1 ? "" : "es"} already have a starting XI saved. Replace XIs with SofaScore for this week?`,
        );
      }
    }

    setBusy(true, applyLineups ? "Fetching XI…" : "Fetching goals…");
    setMatchweekTmSyncStatusText(
      `TM ${result.tmFixtures?.length ?? 0} fixtures · SS ${ssIds} ids · fetching goals and assists${applyLineups ? " + XIs" : ""}…`,
    );

    const enrichRows = await SofaScoreSync.fetchWeekEnrichment(
      withIds.map((f) => f.sofaScoreEventId),
      { lineups: applyLineups },
    );
    const byEventId = new Map(enrichRows.map((r) => [String(r.eventId), r]));

    for (const fix of withIds) {
      const enrich = byEventId.get(String(fix.sofaScoreEventId));
      if (!enrich) {
        ssFailed += 1;
        continue;
      }
      if (enrich.error && !enrich.lineups && !(enrich.goalEvents ?? []).length) {
        ssFailed += 1;
        enqueueSsWeekPatch(fix.base, { eventId: fix.sofaScoreEventId, error: enrich.error }, {
          applyGoals: false,
          applyLineups: false,
          source: "gw-fetch",
        });
        continue;
      }
      const item = enqueueSsWeekPatch(
        fix.base,
        {
          eventId: fix.sofaScoreEventId,
          lineups: enrich.lineups,
          goalEvents: enrich.goalEvents,
          error: enrich.error || "",
        },
        {
          applyGoals,
          applyLineups,
          source: "gw-fetch",
        },
      );
      if (item?.changes?.includes("goals")) ssGoals += 1;
      if (item?.changes?.includes("lineups")) ssLineups += 1;
      if (!enrich.error) ssEnriched += 1;
      else ssFailed += 1;
    }

    const statusText = [
      `TM ${result.tmFixtures?.length ?? 0} fixtures`,
      `SS ${ssIds} ids`,
      `goals ${ssEnriched}/${ssIds || 0}`,
      ssGoals ? `${ssGoals} with scorers` : null,
      applyLineups ? `XI ${ssLineups}/${ssIds || 0}` : "XI skipped",
      ssFailed ? `${ssFailed} SS errors` : null,
      `queued +${tmAdded}/${tmSynced} updates`,
    ]
      .filter(Boolean)
      .join(" · ");
    mwGameweekFetchStatus = { leagueId: leagueFilter, matchweek, text: statusText };
    toast(statusText);
    renderPanel();
  } catch (err) {
    console.error(err);
    const msg = String(err?.message ?? err);
    mwGameweekFetchStatus = {
      leagueId: leagueFilter,
      matchweek,
      text: `Fetch gameweek failed: ${msg.slice(0, 120)}`,
    };
    toast(msg.slice(0, 180));
    renderPanel();
  } finally {
    const ready = tmSyncLocalProxyReady() && Boolean(resolveTmCompetitionId(leagueFilter));
    setBusy(false);
    if (compareBtn) compareBtn.disabled = !ready;
    if (importBtn) importBtn.disabled = !ready;
  }
}

function markAllMwReviewReviewed() {
  persistOpenMwReviewFromDom();
  const rows = mwReviewQueueForLeague();
  if (!rows.length) return toast("Review queue is empty");
  for (const row of rows) row.reviewed = true;
  persistMwReviewQueue();
  toast(`Marked ${rows.length} match${rows.length === 1 ? "" : "es"} reviewed — not saved yet`);
  renderPanel();
}

function maybeAdvanceLiveMatchweek(week) {
  const n = Number(week);
  if (!Number.isInteger(n) || n < 1) return;
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const cur = Number(meta.matchweek) || 0;
  if (n > cur) applySelectedMatchweek(n);
}

function applyTmMatchdayAdd(key) {
  const entry = tmMatchdayVisibleDiff()?.toAdd?.find((row) => tmMatchdayFixtureKey(row) === key);
  if (!entry || !tmMatchdaySyncState) return;
  const item = enqueueTmAddDraft(entry, tmMatchdaySyncState.matchweek, "tm-add");
  toast(`Queued ${entry.homeTeamName} vs ${entry.awayTeamName} for review — nothing saved yet`);
  if (item) openMwReviewItem(item.queueId);
  else renderPanel();
}

function applyTmMatchdaySync(key) {
  const entry = tmMatchdayVisibleDiff()?.toUpdate?.find((row) => tmMatchdayFixtureKey(row) === key);
  if (!entry) return;
  const item = enqueueTmSyncDraft(entry, "tm-sync", { confirmReplace: true });
  toast(`Queued update for ${entry.tm.homeTeamName} vs ${entry.tm.awayTeamName} — nothing saved yet`);
  if (item) openMwReviewItem(item.queueId);
  else renderPanel();
}

function applyTmMatchdayRemove(key) {
  const entry = tmMatchdayVisibleDiff()?.toRemove?.find((row) => tmMatchdayFixtureKey(row) === key);
  if (!entry) return;
  if (!confirm("Remove this fixture?")) return;
  FCDataStore.removeMatch(entry.id);
  if (matchEditId === entry.id) matchEditId = "";
  syncToAppArrays();
  recalculateTmMatchdayDiff();
  toast("Fixture removed");
  renderPanel();
}

function applyAllTmMatchdayAdds() {
  const entries = tmMatchdayVisibleDiff()?.toAdd ?? [];
  if (!entries.length || !tmMatchdaySyncState) return;
  const queued = enqueueTmAdds(entries, tmMatchdaySyncState.matchweek, "tm-add");
  toast(`Queued ${queued.length} fixture${queued.length === 1 ? "" : "s"} for review — nothing saved yet`);
  renderPanel();
}

function applyAllTmMatchdaySyncs() {
  const entries = tmMatchdayVisibleDiff()?.toUpdate ?? [];
  if (!entries.length) return;
  const queued = enqueueTmSyncs(entries, "tm-sync", false);
  toast(`Queued ${queued.length} update${queued.length === 1 ? "" : "s"} for review — nothing saved yet`);
  renderPanel();
}

function applyAllTmMatchdayRemoves() {
  const entries = tmMatchdayVisibleDiff()?.toRemove ?? [];
  if (!entries.length) return;
  if (!confirm(`Remove ${entries.length} fixture${entries.length === 1 ? "" : "s"} only in Squad Central?`)) {
    return;
  }
  for (const entry of entries) {
    FCDataStore.removeMatch(entry.id);
    if (matchEditId === entry.id) matchEditId = "";
  }
  syncToAppArrays();
  recalculateTmMatchdayDiff();
  toast(`Removed ${entries.length} fixture${entries.length === 1 ? "" : "s"}`);
  renderPanel();
}

function ignoreTmMatchdaySuggestion(kind, key) {
  if (!tmMatchdaySyncState) return;
  if (!tmMatchdaySyncState.ignoredAdd) tmMatchdaySyncState.ignoredAdd = new Set();
  if (!tmMatchdaySyncState.ignoredUpdate) tmMatchdaySyncState.ignoredUpdate = new Set();
  if (!tmMatchdaySyncState.ignoredRemove) tmMatchdaySyncState.ignoredRemove = new Set();
  const map = {
    add: tmMatchdaySyncState.ignoredAdd,
    update: tmMatchdaySyncState.ignoredUpdate,
    remove: tmMatchdaySyncState.ignoredRemove,
  };
  map[kind]?.add(key);
  toast("Suggestion ignored");
  renderPanel();
}

function bindTmMatchdaySync() {
  $("#tmMatchdaySeason")?.addEventListener("change", (e) => {
    const season = Number(e.target.value);
    if (Number.isInteger(season)) tmMatchdaySeason = season;
  });
  $("#btnTmMatchdayRefresh")?.addEventListener("click", refreshTransfermarktMatchday);
  $("#btnFetchGameweek")?.addEventListener("click", fetchGameweekHybrid);
  $("#btnTmMatchdayImportRange")?.addEventListener("click", importTransfermarktMatchweekRange);
  $("#tmMatchdayImportFrom")?.addEventListener("change", (e) => {
    const n = Number(e.target.value);
    if (Number.isInteger(n)) tmMatchdayImportFrom = n;
  });
  $("#tmMatchdayImportTo")?.addEventListener("change", (e) => {
    const n = Number(e.target.value);
    if (Number.isInteger(n)) tmMatchdayImportTo = n;
  });
  $("#btnTmMatchdayAddAll")?.addEventListener("click", applyAllTmMatchdayAdds);
  $("#btnTmMatchdaySyncAll")?.addEventListener("click", applyAllTmMatchdaySyncs);
  $("#btnTmMatchdayRemoveAll")?.addEventListener("click", applyAllTmMatchdayRemoves);
  $("#matchweekTmSync")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const add = target?.closest("[data-tm-matchday-add]");
    if (add) return applyTmMatchdayAdd(add.getAttribute("data-tm-matchday-add"));
    const sync = target?.closest("[data-tm-matchday-sync]");
    if (sync) return applyTmMatchdaySync(sync.getAttribute("data-tm-matchday-sync"));
    const remove = target?.closest("[data-tm-matchday-remove]");
    if (remove) return applyTmMatchdayRemove(remove.getAttribute("data-tm-matchday-remove"));
    const ignoreAdd = target?.closest("[data-tm-matchday-ignore-add]");
    if (ignoreAdd) {
      return ignoreTmMatchdaySuggestion("add", ignoreAdd.getAttribute("data-tm-matchday-ignore-add"));
    }
    const ignoreUpdate = target?.closest("[data-tm-matchday-ignore-update]");
    if (ignoreUpdate) {
      return ignoreTmMatchdaySuggestion(
        "update",
        ignoreUpdate.getAttribute("data-tm-matchday-ignore-update"),
      );
    }
    const ignoreRemove = target?.closest("[data-tm-matchday-ignore-remove]");
    if (ignoreRemove) {
      return ignoreTmMatchdaySuggestion(
        "remove",
        ignoreRemove.getAttribute("data-tm-matchday-ignore-remove"),
      );
    }
  });
}

function bindFixtureCardDrag() {
  if (mwClubFilter || mwFixturesView === "lineups") return;
  const list = document.querySelector(".mw-fixture-list");
  if (!list || list.dataset.fixtureDragBound === "1") return;
  list.dataset.fixtureDragBound = "1";

  let draggedId = null;
  let touchCol = null;
  let touchMoved = false;

  const colFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".mw-fixture-sort") : null;
  };

  const placeBefore = (pointer, target) => {
    const rect = target.getBoundingClientRect();
    const sameRow = Math.abs(pointer.y - (rect.top + rect.height / 2)) < rect.height * 0.35;
    return sameRow ? pointer.x < rect.left + rect.width / 2 : pointer.y < rect.top + rect.height / 2;
  };

  const moveCol = (id, target, before) => {
    const dragged = list.querySelector(`[data-match-id="${CSS.escape(id)}"]`);
    if (!dragged || dragged === target) return;
    list.querySelectorAll(".mw-fixture-sort").forEach((c) => c.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");
    list.insertBefore(dragged, before ? target : target.nextSibling);
  };

  const persistOrder = () => {
    const ids = [...list.querySelectorAll(".mw-fixture-sort")]
      .map((c) => c.getAttribute("data-match-id"))
      .filter(Boolean);
    if (!ids.length || typeof FCDataStore.reorderMatches !== "function") return;
    FCDataStore.reorderMatches(ids);
    syncToAppArrays();
    toast("Fixture order saved");
    list.querySelectorAll(".mw-fixture-sort").forEach((c) => c.classList.remove("is-drag-over"));
  };

  list.addEventListener("pointerdown", (e) => {
    const col = e.target.closest(".mw-fixture-sort");
    if (!col || !list.contains(col)) return;
    col.draggable = !e.target.closest("button, a, input, select, textarea");
  });

  list.addEventListener("dragstart", (e) => {
    if (e.target.closest("button, a, input, select, textarea")) {
      e.preventDefault();
      return;
    }
    const col = e.target.closest(".mw-fixture-sort");
    if (!col) return;
    draggedId = col.getAttribute("data-match-id");
    col.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedId ?? "");
    }
  });

  list.addEventListener("dragend", (e) => {
    const col = e.target.closest(".mw-fixture-sort");
    col?.classList.remove("is-dragging");
    draggedId = null;
    list.querySelectorAll(".mw-fixture-sort").forEach((c) => c.classList.remove("is-drag-over"));
  });

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".mw-fixture-sort");
    if (!target || !draggedId || target.getAttribute("data-match-id") === draggedId) return;
    moveCol(draggedId, target, placeBefore({ x: e.clientX, y: e.clientY }, target));
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    persistOrder();
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      if (e.target.closest("button, a, input, select, textarea")) return;
      const col = e.target.closest(".mw-fixture-sort");
      if (!col || !list.contains(col)) return;
      touchCol = col;
      touchMoved = false;
      touchCol.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchCol) return;
      e.preventDefault();
      touchMoved = true;
      const touch = e.touches[0];
      const target = colFromPoint(touch.clientX, touch.clientY);
      const id = touchCol.getAttribute("data-match-id");
      if (!target || !id || target === touchCol) return;
      moveCol(id, target, placeBefore({ x: touch.clientX, y: touch.clientY }, target));
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchCol) return;
    touchCol.classList.remove("is-dragging");
    if (touchMoved) persistOrder();
    touchCol = null;
    touchMoved = false;
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function bindMatchweek() {
  if (activeTab !== "league") return;

  const refreshForTeams = () => renderPanel();

  $("#matchHome")?.addEventListener("change", () => {
    const homeId = $("#matchHome")?.value;
    const homeTeam = state().teams.find((t) => t.id === homeId);
    const homeStadium = String(homeTeam?.stadium ?? "").trim();
    const draft =
      readMwEditorDraft() ?? {
        id: matchEditId || "",
        time: $("#matchTime")?.value ?? "",
        stadium: $("#matchStadium")?.value ?? "",
        homeTeamId: homeId,
        awayTeamId: $("#matchAway")?.value,
        score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
        status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
        formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
        goalEvents: readGoalEventsFromDom(),
        lineups: { home: readLineupFromDom("home"), away: readLineupFromDom("away") },
      };
    draft.homeTeamId = homeId;
    if (homeStadium && homeStadium !== "—") draft.stadium = homeStadium;
    stageMwEditorDraft(draft);
    renderPanel();
  });
  $("#matchAway")?.addEventListener("change", refreshForTeams);

  $("#goalEventsBody")?.addEventListener("change", (e) => {
    const t = e.target;
    if (t instanceof HTMLElement && t.classList.contains("ge-side")) {
      refreshGoalEventRowPlayers(t.closest(".ge-row"));
      return;
    }
  });

  $("#btnAddGoal")?.addEventListener("click", () => {
    const tbody = $("#goalEventsBody");
    const homeId = $("#matchHome")?.value;
    const awayId = $("#matchAway")?.value;
    if (!tbody || !homeId) return toast("Choose home team first");
    const i = tbody.querySelectorAll(".ge-row").length;
    tbody.insertAdjacentHTML("beforeend", renderGoalEventRowHtml({}, i, homeId, awayId, null));
    bindGoalEventDeletes();
    bindGoalEventRowHandlers();
  });

  bindGoalEventDeletes();
  bindGoalEventRowHandlers();
  bindCopyLineupHandlers();

  bindLineupSlotHandlers();
  bindFormationVerificationEditor();

  document.querySelectorAll("[data-fv-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      persistMwEditorDraftFromDom();
      mwFormationVerifyFilter = btn.getAttribute("data-fv-filter") || "all";
      mwLineupPage = 1;
      renderPanel();
    });
  });
  document.querySelectorAll("[data-mw-entry-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      persistMwEditorDraftFromDom();
      mwEntryReviewFilter = btn.getAttribute("data-mw-entry-filter") || "all";
      mwLineupPage = 1;
      renderPanel();
    });
  });
  document.querySelectorAll("[data-mw-status-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      persistMwEditorDraftFromDom();
      const next = btn.getAttribute("data-mw-status-filter") || "all";
      mwStatusFilter = mwStatusFilter === next && btn.closest(".matchweek-stat-row") ? "all" : next;
      mwLineupPage = 1;
      renderPanel();
      document.querySelector(".matchweek-fixtures-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  $("#mwFixtureSearch")?.addEventListener("input", () => {
    mwFixtureSearch = $("#mwFixtureSearch")?.value || "";
  });
  $("#mwFixtureSearch")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      persistMwEditorDraftFromDom();
      mwFixtureSearch = $("#mwFixtureSearch")?.value || "";
      renderPanel();
      $("#mwFixtureSearch")?.focus();
    }
  });
  $("#mwFixtureSearch")?.addEventListener("change", () => {
    persistMwEditorDraftFromDom();
    mwFixtureSearch = $("#mwFixtureSearch")?.value || "";
    renderPanel();
  });
  $("#mwClubFilter")?.addEventListener("change", () => {
    persistMwEditorDraftFromDom();
    mwClubFilter = $("#mwClubFilter")?.value || "";
    mwLineupPage = 1;
    renderPanel();
  });
  document.querySelectorAll("[data-mw-fixtures-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      persistMwEditorDraftFromDom();
      const view = btn.getAttribute("data-mw-fixtures-view") || "matches";
      mwFixturesView = view === "workspace" ? "workspace" : view === "lineups" ? "lineups" : "matches";
      if (mwFixturesView === "lineups") mwLineupPage = 1;
      renderPanel();
    });
  });
  document.querySelectorAll("[data-mw-lineup-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      persistMwEditorDraftFromDom();
      const raw = btn.getAttribute("data-mw-lineup-page") || "";
      if (raw === "prev") mwLineupPage -= 1;
      else if (raw === "next") mwLineupPage += 1;
      else {
        const n = Number(raw);
        if (Number.isInteger(n) && n > 0) mwLineupPage = n;
      }
      renderPanel();
      $("#mwLineupReviewList")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
  document.querySelectorAll("[data-mw-open-match-layout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      persistMwEditorDraftFromDom();
      leaveMwReviewEditor({ persist: true });
      mwFixturesView = "matches";
      matchEditId = btn.getAttribute("data-mw-open-match-layout") || "";
      renderPanel();
      $("#mwMatchEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const onFormationChange = (side) => {
    refreshMwLineupPitchPreviews();
    clearMwFormationTagTimer();
    mwFormationTagTimer = setTimeout(() => {
      mwFormationTagTimer = null;
      applyFormationTagsToSide(side);
    }, 280);
  };
  $("#matchFormHome")?.addEventListener("input", () => onFormationChange("home"));
  $("#matchFormAway")?.addEventListener("input", () => onFormationChange("away"));
  $("#matchFormHome")?.addEventListener("change", () => applyFormationTagsToSide("home"));
  $("#matchFormAway")?.addEventListener("change", () => applyFormationTagsToSide("away"));
  const lineupGrid = document.querySelector(".mw-lineups-grid");
  lineupGrid?.addEventListener("change", (e) => {
    if (e.target instanceof Element && e.target.closest(".admin-lineup-slot")) {
      refreshMwLineupPitchPreviews();
    }
  });
  lineupGrid?.addEventListener("input", (e) => {
    if (e.target instanceof Element && e.target.closest(".admin-lineup-slot")) {
      refreshMwLineupPitchPreviews();
    }
  });

  const startNewFixture = () => {
    leaveMwReviewEditor({ persist: true });
    matchEditId = "";
    mwCreatingFixture = true;
    stageMwEditorDraft(null);
    renderPanel();
    $("#mwMatchEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("#btnNewMwMatch")?.addEventListener("click", startNewFixture);
  $("#btnNewMwMatchEmpty")?.addEventListener("click", startNewFixture);
  $("#btnNewMwMatchCollapsed")?.addEventListener("click", startNewFixture);

  const closeEditorToList = () => {
    closeMwEditor();
    renderPanel();
    document.querySelector(".matchweek-fixtures-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  $("#btnCancelMwMatch")?.addEventListener("click", closeEditorToList);
  $("#btnCloseMwEditor")?.addEventListener("click", closeEditorToList);

  document.querySelectorAll("[data-edit-mw-match]").forEach((btn) => {
    btn.addEventListener("click", () => {
      leaveMwReviewEditor({ persist: true });
      mwCreatingFixture = false;
      matchEditId = btn.getAttribute("data-edit-mw-match") || "";
      stageMwEditorDraft(null);
      renderPanel();
      $("#mwMatchEditor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  document.querySelectorAll("[data-record-pos-match]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const matchId = btn.getAttribute("data-record-pos-match") || "";
      const side = btn.getAttribute("data-record-pos-side") === "away" ? "away" : "home";
      if (!matchId) return;
      navigateMatchweekToPlayersPositions(matchId, side);
    });
  });

  document.querySelectorAll("[data-mw-review-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openMwReviewItem(btn.getAttribute("data-mw-review-open") || "");
    });
  });
  $("#btnMarkMwReviewed")?.addEventListener("click", markCurrentMwReviewReviewed);
  $("#btnMarkAllReviewedMw")?.addEventListener("click", markAllMwReviewReviewed);
  $("#btnSaveAllReviewedMw")?.addEventListener("click", saveAllReviewedMwMatches);
  $("#btnSaveAllReviewedMwEditor")?.addEventListener("click", saveAllReviewedMwMatches);

  document.querySelectorAll("[data-del-mw-match]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!confirm("Remove this fixture?")) return;
      const id = btn.getAttribute("data-del-mw-match");
      FCDataStore.removeMatch(id);
      if (matchEditId === id) matchEditId = "";
      syncToAppArrays();
      toast("Fixture removed");
      renderPanel();
    });
  });

  $("#btnSaveMwMatch")?.addEventListener("click", saveCurrentMwMatch);

  bindMatchweekWorkspace();
  bindTmMatchdaySync();
  bindFixtureCardDrag();
}

function bindCopyLineupHandlers() {
  const meta = FCDataStore.getLeagueMeta(leagueFilter);
  const currentMw = meta.matchweek ?? 36;

  document.querySelectorAll("[data-copy-lineup]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const side = btn.getAttribute("data-copy-lineup");
      if (side !== "home" && side !== "away") return;
      const teamId = side === "home" ? $("#matchHome")?.value : $("#matchAway")?.value;
      if (!teamId) return toast("Choose the team first");

      const sources = listLineupSources(leagueFilter, teamId, currentMw, matchEditId || "");
      if (!sources.length) return toast("No earlier lineup found for this team");

      const sel = document.querySelector(`[data-lineup-source="${side}"]`);
      const source = getLineupSourceByMatchId(sources, sel?.value ?? "");
      if (!source?.lineup?.length) return toast("Selected match has no lineup");

      applyCopiedLineupToEditor(side, source.lineup, source.label);
    });
  });

  document.querySelectorAll("[data-ss-fetch-lineup]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const side = btn.getAttribute("data-ss-fetch-lineup");
      if (side !== "home" && side !== "away") return;
      fetchSofaScoreLineupsForEditor([side]);
    });
  });
  $("#btnSsFetchBothLineups")?.addEventListener("click", () => {
    fetchSofaScoreLineupsForEditor(["home", "away"]);
  });
  $("#btnTmFetchGoalsAssists")?.addEventListener("click", () => {
    fetchTransfermarktGoalsAssistsForEditor();
  });

  bindLineupRosterPickHandlers();
}

function bindLineupRosterPickHandlers() {
  document.querySelectorAll("[data-roster-pick]").forEach((root) => {
    const side = root.getAttribute("data-roster-pick");
    if (side !== "home" && side !== "away") return;

    const onPickChange = (cb) => {
      if (cb.checked && syncRosterPickCount(side) > LINEUP_SLOTS) {
        cb.checked = false;
        syncRosterPickCount(side);
        toast(`Maximum ${LINEUP_SLOTS} players in the XI`);
        return;
      }
      syncRosterPickCount(side);
    };

    root.querySelectorAll("[data-roster-pick-id]").forEach((cb) => {
      cb.addEventListener("change", () => onPickChange(cb));
    });
    root.querySelectorAll("[data-roster-manual-keep]").forEach((cb) => {
      cb.addEventListener("change", () => onPickChange(cb));
    });

    root.querySelector(`[data-roster-pick-apply="${side}"]`)?.addEventListener("click", () => {
      applyRosterPicksToEditor(side);
    });

    root.querySelector(`[data-roster-pick-clear="${side}"]`)?.addEventListener("click", () => {
      root.querySelectorAll("[data-roster-pick-id]").forEach((cb) => {
        cb.checked = false;
      });
      root.querySelectorAll("[data-roster-manual-keep]").forEach((cb) => {
        cb.checked = false;
      });
      root.querySelector("[data-roster-manual-list]")?.replaceChildren();
      syncRosterPickCount(side);
      toast(`Cleared ${side} roster picks`);
    });

    root.querySelector(`[data-roster-manual-add="${side}"]`)?.addEventListener("click", () => {
      const nameInput = root.querySelector("[data-roster-manual-add-name]");
      const numInput = root.querySelector("[data-roster-manual-add-num]");
      const name = stripCaptainSuffix(String(nameInput?.value || "").trim());
      if (!name) return toast("Enter a manual player name");
      if (syncRosterPickCount(side) >= LINEUP_SLOTS) return toast(`Maximum ${LINEUP_SLOTS} players in the XI`);
      const numRaw = numInput?.value;
      const number = numRaw === "" || numRaw == null ? "" : Number(numRaw);
      if (number !== "" && (!Number.isFinite(number) || number < 0 || number > 99)) {
        return toast("Shirt number must be 0–99");
      }
      const list = root.querySelector("[data-roster-manual-list]");
      if (!list) return;
      const label = `${number !== "" && Number.isFinite(number) ? number : "—"} · ${name}`;
      const row = document.createElement("label");
      row.className = "mw-roster-pick__row mw-roster-pick__row--manual";
      row.setAttribute("data-roster-manual-chip", "1");
      row.innerHTML = `<input type="checkbox" data-roster-manual-keep checked />
        <span class="mw-roster-pick__name">${esc(label)}</span>
        <span class="mw-roster-pick__meta admin-muted">Manual</span>
        <button type="button" class="mw-roster-pick__chip-x" data-roster-manual-remove aria-label="Remove ${esc(name)}">×</button>
        <input type="hidden" data-roster-manual-name value="${esc(name)}" />
        <input type="hidden" data-roster-manual-num value="${esc(number === "" || !Number.isFinite(number) ? "" : number)}" />
        <input type="hidden" data-roster-manual-cap value="" />`;
      const keepCb = row.querySelector("[data-roster-manual-keep]");
      keepCb?.addEventListener("change", () => onPickChange(keepCb));
      row.querySelector("[data-roster-manual-remove]")?.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        row.remove();
        syncRosterPickCount(side);
      });
      list.appendChild(row);
      if (nameInput) nameInput.value = "";
      if (numInput) numInput.value = "";
      syncRosterPickCount(side);
    });

    root.querySelectorAll("[data-roster-manual-remove]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.closest("[data-roster-manual-chip]")?.remove();
        syncRosterPickCount(side);
      });
    });

    syncRosterPickCount(side);
  });
}

function bindPlayerSearchCombos(scope = document) {
  const root = scope?.querySelectorAll ? scope : document;
  root.querySelectorAll(".mw-player-combo").forEach((combo) => {
    if (combo.dataset.bound === "1") return;
    combo.dataset.bound = "1";

    const input = combo.querySelector(".mw-player-combo__input");
    const hidden =
      combo.querySelector(".lineup-pick") ||
      combo.querySelector(".ge-scorer-pick") ||
      combo.querySelector(".ge-assist-pick");
    const list = combo.querySelector(".mw-player-combo__list");
    if (!input || !hidden || !list) return;

    const teamId = combo.getAttribute("data-team-id") || "";
    const valueMode = combo.getAttribute("data-value-mode") === "name" ? "name" : "id";
    const emptyLabel = combo.getAttribute("data-empty-label") || "";
    const roster = () => playersForTeam(teamId);

    const storedValue = (p) => (valueMode === "name" ? String(p?.name ?? "") : String(p?.id ?? ""));
    const findByStored = (val) => {
      const v = String(val ?? "").trim();
      if (!v) return null;
      if (valueMode === "name") return findRosterPlayerByName(teamId, v);
      return roster().find((x) => x.id === v) ?? null;
    };

    const closeList = () => {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      list.querySelectorAll(".mw-player-combo__opt.is-active").forEach((el) => el.classList.remove("is-active"));
    };

    const openFiltered = (query) => {
      const q = String(query ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
      const slot = combo.closest(".admin-lineup-slot");
      const grid = combo.closest("[data-lineup-grid]");
      const taken = new Set();
      if (grid && slot) {
        grid.querySelectorAll(".admin-lineup-slot").forEach((other) => {
          if (other === slot) return;
          const id = other.querySelector(".lineup-pick")?.value;
          if (id) taken.add(id);
        });
      }
      const players = roster().filter((p) => !taken.has(p.id) || p.id === hidden.value);
      const matches = !q
        ? players
        : players.filter((p) => {
            const label = lineupPlayerComboLabel(p).toLowerCase();
            const name = String(p.name ?? "").toLowerCase();
            const num = String(p.number ?? "");
            return label.includes(q) || name.includes(q) || num.includes(q);
          });

      const rows = [];
      if (emptyLabel) {
        const clearActive = !hidden.value ? " is-active" : "";
        rows.push(
          `<li role="option" class="mw-player-combo__opt mw-player-combo__opt--clear${clearActive}" data-value="" tabindex="-1">${esc(emptyLabel)}</li>`,
        );
      }

      if (!matches.length && q) {
        rows.push(`<li class="mw-player-combo__empty">No match</li>`);
      } else {
        for (const p of matches) {
          const val = storedValue(p);
          const active = val && val === hidden.value ? " is-active" : "";
          rows.push(
            `<li role="option" class="mw-player-combo__opt${active}" data-value="${esc(val)}" tabindex="-1">${esc(lineupPlayerComboLabel(p))}</li>`,
          );
        }
      }

      list.innerHTML = rows.join("");
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
    };

    const pickValue = (value) => {
      const v = String(value ?? "");
      if (!v) {
        hidden.value = "";
        input.value = "";
        closeList();
        hidden.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      const p = findByStored(v);
      if (!p) {
        hidden.value = valueMode === "name" ? v : "";
        input.value = valueMode === "name" ? v : "";
        closeList();
        hidden.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      hidden.value = storedValue(p);
      input.value = lineupPlayerComboLabel(p);
      closeList();
      hidden.dispatchEvent(new Event("change", { bubbles: true }));
    };

    const restoreOrResolve = () => {
      if (hidden.value) {
        const p = findByStored(hidden.value);
        input.value = p ? lineupPlayerComboLabel(p) : valueMode === "name" ? hidden.value : "";
        if (!p && valueMode !== "name") hidden.value = "";
        return;
      }
      const typed = input.value.trim().toLowerCase();
      if (!typed) {
        input.value = "";
        return;
      }
      if (emptyLabel && typed === emptyLabel.toLowerCase()) {
        pickValue("");
        return;
      }
      const hit = roster().find((p) => {
        const label = lineupPlayerComboLabel(p).toLowerCase();
        const name = String(p.name ?? "").toLowerCase();
        return label === typed || name === typed;
      });
      if (hit) pickValue(storedValue(hit));
      else input.value = "";
    };

    input.addEventListener("focus", () => {
      input.select();
      openFiltered("");
    });

    input.addEventListener("input", () => {
      if (hidden.value) {
        const p = findByStored(hidden.value);
        const label = p ? lineupPlayerComboLabel(p) : "";
        if (input.value !== label) hidden.value = "";
      }
      openFiltered(input.value);
    });

    input.addEventListener("keydown", (e) => {
      const opts = Array.from(list.querySelectorAll(".mw-player-combo__opt"));
      const active = list.querySelector(".mw-player-combo__opt.is-active");
      let idx = opts.indexOf(active);

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (list.hidden) openFiltered(input.value);
        const nextOpts = Array.from(list.querySelectorAll(".mw-player-combo__opt"));
        idx = nextOpts.indexOf(list.querySelector(".mw-player-combo__opt.is-active"));
        const next = nextOpts.length
          ? nextOpts[Math.min(nextOpts.length - 1, Math.max(0, idx) + (idx < 0 ? 0 : 1))]
          : null;
        nextOpts.forEach((el) => el.classList.remove("is-active"));
        next?.classList.add("is-active");
        next?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (list.hidden) openFiltered(input.value);
        const nextOpts = Array.from(list.querySelectorAll(".mw-player-combo__opt"));
        idx = nextOpts.indexOf(list.querySelector(".mw-player-combo__opt.is-active"));
        const prev = nextOpts.length ? nextOpts[Math.max(0, (idx < 0 ? 0 : idx) - 1)] : null;
        nextOpts.forEach((el) => el.classList.remove("is-active"));
        prev?.classList.add("is-active");
        prev?.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        const chosen = list.querySelector(".mw-player-combo__opt.is-active") || opts[0];
        if (!list.hidden && chosen) {
          e.preventDefault();
          pickValue(chosen.getAttribute("data-value") ?? "");
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        restoreOrResolve();
        closeList();
        input.blur();
      }
    });

    list.addEventListener("mousedown", (e) => {
      const opt = e.target.closest(".mw-player-combo__opt");
      if (!opt) return;
      e.preventDefault();
      pickValue(opt.getAttribute("data-value") ?? "");
    });

    input.addEventListener("blur", () => {
      window.setTimeout(() => {
        if (combo.contains(document.activeElement)) return;
        restoreOrResolve();
        closeList();
      }, 120);
    });
  });
}

function bindLineupPlayerCombos() {
  bindPlayerSearchCombos();
}

function renumberLineupSlots(side) {
  const grid = document.querySelector(`[data-lineup-grid="${side}"]`);
  if (!grid) return;
  grid.querySelectorAll(".admin-lineup-slot").forEach((slot, i) => {
    slot.setAttribute("data-i", String(i));
    slot.setAttribute("data-lineup-slot-key", `${side}-${i}`);
    const idx = slot.querySelector(".lineup-slot-idx");
    if (idx) idx.textContent = `#${i + 1}`;
  });
}

function applyFormationTagsToSide(side, { toastMsg = false } = {}) {
  const formInput = side === "home" ? $("#matchFormHome") : $("#matchFormAway");
  const formation =
    String(formInput?.value ?? "").trim() || (side === "home" ? "4-2-3-1" : "4-3-3");
  const tags = getLineupFormationTags(formation);
  const slots = document.querySelectorAll(`.admin-lineup-slot[data-side="${side}"]`);
  slots.forEach((slot, i) => {
    const tagInput = slot.querySelector(".lineup-tag");
    if (tagInput) tagInput.value = tags[i] || "";
  });
  renumberLineupSlots(side);
  refreshMwLineupPitchPreviews();
  if (toastMsg) toast(`${side === "home" ? "Home" : "Away"} tags · ${formation}`);
  return formation;
}

function bindLineupDragSort(side) {
  const list = document.querySelector(`[data-lineup-grid="${side}"]`);
  if (!list || list.dataset.lineupDragBound === "1") return;
  list.dataset.lineupDragBound = "1";

  let draggedKey = null;
  let touchRow = null;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".lineup-sort-row") : null;
  };

  const finishReorder = () => {
    renumberLineupSlots(side);
    applyFormationTagsToSide(side);
  };

  list.addEventListener("dragstart", (e) => {
    const handle = e.target.closest(".lineup-drag-handle");
    if (!handle || !list.contains(handle)) return;
    const row = handle.closest(".lineup-sort-row");
    if (!row) return;
    draggedKey = row.getAttribute("data-lineup-slot-key");
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedKey ?? "");
    }
  });

  list.addEventListener("dragend", () => {
    list.querySelector(".lineup-sort-row.is-dragging")?.classList.remove("is-dragging");
    draggedKey = null;
    list.querySelectorAll(".lineup-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    finishReorder();
  });

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".lineup-sort-row");
    if (!target || !draggedKey || target.getAttribute("data-lineup-slot-key") === draggedKey) return;
    const dragged = list.querySelector(`[data-lineup-slot-key="${CSS.escape(draggedKey)}"]`);
    if (!dragged) return;
    list.querySelectorAll(".lineup-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");
    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(dragged, target);
    else list.insertBefore(dragged, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".lineup-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    list.querySelectorAll(".lineup-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    finishReorder();
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      const handle = e.target.closest(".lineup-drag-handle");
      if (!handle || !list.contains(handle)) return;
      touchRow = handle.closest(".lineup-sort-row");
      touchRow?.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchRow) return;
      e.preventDefault();
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === touchRow || !list.contains(target)) return;
      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) list.insertBefore(touchRow, target);
      else list.insertBefore(touchRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchRow) return;
    touchRow.classList.remove("is-dragging");
    touchRow = null;
    list.querySelectorAll(".lineup-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    finishReorder();
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function persistMwEditorDraftFromDom() {
  const existing = readMwEditorDraft();
  if (!existing && !matchEditId && !$("#mwMatchEditor")) return;
  const home = $("#matchHome")?.value;
  const away = $("#matchAway")?.value;
  const draft = existing ?? {
    id: matchEditId || "",
    time: $("#matchTime")?.value ?? "",
    stadium: $("#matchStadium")?.value ?? "",
    homeTeamId: home,
    awayTeamId: away,
    score: [Number($("#matchHomeScore")?.value) || 0, Number($("#matchAwayScore")?.value) || 0],
    status: String($("#matchStatus")?.value ?? "").trim().toUpperCase() || "NS",
    formation: [$("#matchFormHome")?.value?.trim() || "4-2-3-1", $("#matchFormAway")?.value?.trim() || "4-3-3"],
    goalEvents: readGoalEventsFromDom(),
    lineups: { home: [], away: [] },
    tmMatchId: String($("#matchTmId")?.value ?? "").trim(),
    sofaScoreEventId: String($("#matchSsId")?.value ?? "").trim(),
    fbrefMatchId: String($("#matchFbrefId")?.value ?? "").trim(),
  };
  draft.formation = [
    $("#matchFormHome")?.value?.trim() || draft.formation?.[0] || "4-2-3-1",
    $("#matchFormAway")?.value?.trim() || draft.formation?.[1] || "4-3-3",
  ];
  draft.lineups = {
    home: readLineupFromDom("home"),
    away: readLineupFromDom("away"),
  };
  draft.tmMatchId = String($("#matchTmId")?.value ?? "").trim();
  draft.sofaScoreEventId = String($("#matchSsId")?.value ?? "").trim();
  draft.fbrefMatchId = String($("#matchFbrefId")?.value ?? "").trim();
  draft.formationVerification = readFormationVerificationFromDom();
  draft.tacticalFormations = readTacticalFormationsFromDom();
  draft.entryReview = readEntryReviewFromDom(draft.entryReview);
  if (Number($("#matchMw")?.value) > 0) draft.matchday = `MW ${Number($("#matchMw").value)}`;
  // Snapshot only — do not stage. A leftover persist after Fetch XI was
  // winning on the next Save and restoring TM tags/cards over live edits.
  mwEditorDraft = draft;
  mwEditorDraftStaged = false;
  syncOpenMwReviewDraft(draft);
}

function bindLineupSlotHandlers() {
  document.querySelectorAll(".admin-lineup-slot").forEach((slot) => {
    const modeSel = slot.querySelector(".lineup-mode");
    const rosterFields = slot.querySelector(".lineup-roster-fields");
    const manualFields = slot.querySelector(".lineup-manual-fields");
    const addWrap = slot.querySelector(".lineup-add-roster-wrap");

    const syncMode = () => {
      const manual = modeSel?.value === "manual";
      rosterFields?.classList.toggle("admin-hidden", manual);
      manualFields?.classList.toggle("admin-hidden", !manual);
      addWrap?.classList.toggle("admin-hidden", !manual);
    };

    modeSel?.addEventListener("change", () => {
      syncMode();
      refreshMwLineupPitchPreviews();
    });
    syncMode();
  });

  bindLineupPlayerCombos();
  bindLineupDragSort("home");
  bindLineupDragSort("away");
  bindMwPitchSwapHandlers();

  document.querySelectorAll("[data-apply-form-tags]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const side = btn.getAttribute("data-apply-form-tags");
      if (side === "home" || side === "away") applyFormationTagsToSide(side, { toastMsg: true });
    });
  });

  document.querySelectorAll(".lineup-pick").forEach((sel) => {
    sel.addEventListener("change", () => {
      const p = state().players.find((x) => x.id === sel.value);
      const slot = sel.closest(".admin-lineup-slot");
      const tag = slot?.querySelector(".lineup-tag");
      // Keep formation tags; only fill role when the slot tag is empty.
      if (p && tag && !tag.value.trim()) tag.value = p.role || p.pos;
      const capBox = slot?.querySelector(".lineup-cap");
      if (capBox && p) capBox.checked = playerNameMarksCaptain(p.name) || capBox.checked;
      refreshMwLineupPitchPreviews();
    });
  });

  document.querySelectorAll(".lineup-man-nat").forEach((natInput) => {
    natInput.addEventListener("change", () => {
      if (typeof NationalityFlags === "undefined") return;
      const slot = natInput.closest(".admin-lineup-slot");
      const flagInput = slot?.querySelector(".lineup-man-flag");
      const nat = natInput.value.trim();
      const suggested = NationalityFlags.getFlag(nat);
      if (suggested && flagInput && !flagInput.value.trim()) flagInput.value = suggested;
    });
  });
}

function syncToAppArrays() {
  if (typeof TEAMS === "undefined") return;
  const s = state();
  const replace = (arr, next) => {
    arr.length = 0;
    arr.push(...next);
  };
  replace(TEAMS, s.teams);
  replace(PLAYERS, s.players);
  replace(MATCHES, s.matches);
  replace(MINI_STANDINGS, s.miniStandings);
  replace(TOP_SCORERS, s.topScorers);
  if (typeof TRANSFERS !== "undefined") replace(TRANSFERS, s.transfers ?? []);
  if (typeof rebuildTeamIndex === "function") rebuildTeamIndex();
  if (typeof rebuildLineupRosterIndex === "function") rebuildLineupRosterIndex();
}

function recalculateTmStadiumDiff() {
  if (!tmStadiumSyncState || typeof TransfermarktSync === "undefined") return;
  const teams = teamsForLeague(leagueFilter).map((t) => ({
    id: t.id,
    name: t.name,
    stadium: t.stadium,
    clubId: typeof TransfermarktTeams !== "undefined" ? TransfermarktTeams.clubIdForTeam(t) : null,
  }));
  tmStadiumSyncState.diff = TransfermarktSync.compareLeagueStadiums({
    localNames: stadiumsForLeague(leagueFilter),
    teams,
    tmByTeamId: tmStadiumSyncState.tmByTeamId,
  });
}

function retargetStadiumName(from, to) {
  const fromN = String(from ?? "").trim();
  const toN = String(to ?? "").trim();
  if (!toN) return false;
  const list = stadiumsForLeague(leagueFilter);
  const hasFrom = Boolean(fromN && list.includes(fromN));
  const hasTo = list.includes(toN);

  if (hasFrom && fromN !== toN) {
    if (!hasTo) {
      FCDataStore.renameLeagueStadium(leagueFilter, fromN, toN);
      return true;
    }
    for (const t of teamsForLeague(leagueFilter)) {
      if (String(t.stadium ?? "").trim() === fromN) {
        FCDataStore.upsertTeam({ ...t, stadium: toN });
      }
    }
    for (const m of state().matches ?? []) {
      if (m.leagueId === leagueFilter && String(m.stadium ?? "").trim() === fromN) {
        FCDataStore.upsertMatch({ ...m, stadium: toN });
      }
    }
    FCDataStore.removeLeagueStadium(leagueFilter, fromN);
    return true;
  }

  FCDataStore.addLeagueStadium(leagueFilter, toN);
  return true;
}

function linkTeamStadium(teamId, stadiumName) {
  const team = state().teams.find((t) => t.id === teamId);
  const name = String(stadiumName ?? "").trim();
  if (!team || !name) return false;
  FCDataStore.addLeagueStadium(leagueFilter, name);
  FCDataStore.upsertTeam({ ...team, stadium: name });
  return true;
}

async function refreshTransfermarktStadiums() {
  if (leagueFilter === "worldcup") return toast("World Cup venues are managed manually");
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt comparison needs the local server proxy");
  }
  const teams = teamsForLeague(leagueFilter).map((t) => ({
    id: t.id,
    name: t.name,
    stadium: t.stadium,
    clubId: TransfermarktTeams.clubIdForTeam(t),
  }));
  if (!teams.some((t) => t.clubId)) {
    return toast("Save Transfermarkt club links on Teams first");
  }
  const btn = $("#btnTmStadiumRefresh");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Comparing…";
  }
  try {
    const result = await TransfermarktSync.fetchAndCompareLeagueStadiums({
      localNames: stadiumsForLeague(leagueFilter),
      teams,
    });
    tmStadiumSyncState = {
      ...result,
      leagueId: leagueFilter,
      ignoredAdd: new Set(),
      ignoredLink: new Set(),
      ignoredRename: new Set(),
      ignoredRemove: new Set(),
    };
    const diff = tmStadiumVisibleDiff();
    toast(
      diff.toAdd.length || diff.toLink.length || diff.toRename.length || diff.toRemove.length
        ? `Transfermarkt: ${diff.toAdd.length} to add · ${diff.toLink.length} to link · ${diff.toRename.length} to rename · ${diff.toRemove.length} unused`
        : "Stadiums match Transfermarkt",
    );
    renderPanel();
  } catch (err) {
    console.error(err);
    const msg = String(err?.message ?? err);
    if (looksLikeHtmlToast(msg)) {
      toast("Transfermarkt comparison only works with serve.bat on your computer");
    } else {
      toast(msg.slice(0, 180));
    }
  } finally {
    if (btn) {
      const withTm = teamsForLeague(leagueFilter).some((t) => tmSyncAvailableForTeam(t));
      btn.disabled = !tmSyncLocalProxyReady() || !withTm;
      btn.textContent = "Compare with Transfermarkt";
    }
  }
}

function applyTmStadiumAdd(nameKey) {
  const entry = tmStadiumVisibleDiff()?.toAdd?.find((row) => tmStadiumNameKey(row.name) === nameKey);
  if (!entry) return;
  FCDataStore.addLeagueStadium(leagueFilter, entry.name);
  recalculateTmStadiumDiff();
  toast(`${entry.name} added`);
  renderPanel();
}

function applyTmStadiumLink(teamId) {
  const entry = tmStadiumVisibleDiff()?.toLink?.find((row) => row.teamId === teamId);
  if (!entry) return;
  if (!linkTeamStadium(teamId, entry.to)) return;
  syncToAppArrays();
  recalculateTmStadiumDiff();
  toast(`${entry.teamName} → ${entry.to}`);
  renderPanel();
}

function applyTmStadiumRename(renameKey) {
  const entry = tmStadiumVisibleDiff()?.toRename?.find(
    (row) => `${row.teamId}:${tmStadiumNameKey(row.from)}:${tmStadiumNameKey(row.to)}` === renameKey,
  );
  if (!entry) return;
  retargetStadiumName(entry.from, entry.to);
  linkTeamStadium(entry.teamId, entry.to);
  syncToAppArrays();
  recalculateTmStadiumDiff();
  toast(`${entry.from} → ${entry.to}`);
  renderPanel();
}

function applyTmStadiumRemove(nameKey) {
  const entry = tmStadiumVisibleDiff()?.toRemove?.find((row) => tmStadiumNameKey(row.name) === nameKey);
  if (!entry) return;
  if (!confirm(`Remove unused stadium “${entry.name}”?`)) return;
  FCDataStore.removeLeagueStadium(leagueFilter, entry.name);
  recalculateTmStadiumDiff();
  toast(`${entry.name} removed`);
  renderPanel();
}

function applyAllTmStadiumAdds() {
  const entries = tmStadiumVisibleDiff()?.toAdd ?? [];
  if (!entries.length) return;
  for (const entry of entries) FCDataStore.addLeagueStadium(leagueFilter, entry.name);
  recalculateTmStadiumDiff();
  toast(`Added ${entries.length} stadium${entries.length === 1 ? "" : "s"}`);
  renderPanel();
}

function applyAllTmStadiumLinks() {
  const entries = tmStadiumVisibleDiff()?.toLink ?? [];
  if (!entries.length) return;
  for (const entry of entries) linkTeamStadium(entry.teamId, entry.to);
  syncToAppArrays();
  recalculateTmStadiumDiff();
  toast(`Linked ${entries.length} club${entries.length === 1 ? "" : "s"}`);
  renderPanel();
}

function applyAllTmStadiumRenames() {
  const entries = tmStadiumVisibleDiff()?.toRename ?? [];
  if (!entries.length) return;
  const seen = new Set();
  for (const entry of entries) {
    const pair = `${tmStadiumNameKey(entry.from)}→${tmStadiumNameKey(entry.to)}`;
    if (!seen.has(pair)) {
      seen.add(pair);
      retargetStadiumName(entry.from, entry.to);
    }
    linkTeamStadium(entry.teamId, entry.to);
  }
  syncToAppArrays();
  recalculateTmStadiumDiff();
  toast(`Applied ${entries.length} rename${entries.length === 1 ? "" : "s"}`);
  renderPanel();
}

function applyAllTmStadiumRemoves() {
  const entries = tmStadiumVisibleDiff()?.toRemove ?? [];
  if (!entries.length) return;
  if (!confirm(`Remove ${entries.length} unused stadium${entries.length === 1 ? "" : "s"}?`)) return;
  for (const entry of entries) FCDataStore.removeLeagueStadium(leagueFilter, entry.name);
  recalculateTmStadiumDiff();
  toast(`Removed ${entries.length} stadium${entries.length === 1 ? "" : "s"}`);
  renderPanel();
}

function ignoreTmStadiumSuggestion(kind, key) {
  if (!tmStadiumSyncState) return;
  if (!tmStadiumSyncState.ignoredAdd) tmStadiumSyncState.ignoredAdd = new Set();
  if (!tmStadiumSyncState.ignoredLink) tmStadiumSyncState.ignoredLink = new Set();
  if (!tmStadiumSyncState.ignoredRename) tmStadiumSyncState.ignoredRename = new Set();
  if (!tmStadiumSyncState.ignoredRemove) tmStadiumSyncState.ignoredRemove = new Set();
  const map = {
    add: tmStadiumSyncState.ignoredAdd,
    link: tmStadiumSyncState.ignoredLink,
    rename: tmStadiumSyncState.ignoredRename,
    remove: tmStadiumSyncState.ignoredRemove,
  };
  map[kind]?.add(key);
  toast("Suggestion ignored");
  renderPanel();
}

function bindTmStadiumSync() {
  $("#btnTmStadiumRefresh")?.addEventListener("click", refreshTransfermarktStadiums);
  $("#btnTmStadiumAddAll")?.addEventListener("click", applyAllTmStadiumAdds);
  $("#btnTmStadiumLinkAll")?.addEventListener("click", applyAllTmStadiumLinks);
  $("#btnTmStadiumRenameAll")?.addEventListener("click", applyAllTmStadiumRenames);
  $("#btnTmStadiumRemoveAll")?.addEventListener("click", applyAllTmStadiumRemoves);
  $("#stadiumsTmSync")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const add = target?.closest("[data-tm-stadium-add]");
    if (add) return applyTmStadiumAdd(add.getAttribute("data-tm-stadium-add"));
    const link = target?.closest("[data-tm-stadium-link]");
    if (link) return applyTmStadiumLink(link.getAttribute("data-tm-stadium-link"));
    const rename = target?.closest("[data-tm-stadium-rename]");
    if (rename) return applyTmStadiumRename(rename.getAttribute("data-tm-stadium-rename"));
    const remove = target?.closest("[data-tm-stadium-remove]");
    if (remove) return applyTmStadiumRemove(remove.getAttribute("data-tm-stadium-remove"));
    const ignoreAdd = target?.closest("[data-tm-stadium-ignore-add]");
    if (ignoreAdd) {
      return ignoreTmStadiumSuggestion("add", ignoreAdd.getAttribute("data-tm-stadium-ignore-add"));
    }
    const ignoreLink = target?.closest("[data-tm-stadium-ignore-link]");
    if (ignoreLink) {
      return ignoreTmStadiumSuggestion("link", ignoreLink.getAttribute("data-tm-stadium-ignore-link"));
    }
    const ignoreRename = target?.closest("[data-tm-stadium-ignore-rename]");
    if (ignoreRename) {
      return ignoreTmStadiumSuggestion(
        "rename",
        ignoreRename.getAttribute("data-tm-stadium-ignore-rename"),
      );
    }
    const ignoreRemove = target?.closest("[data-tm-stadium-ignore-remove]");
    if (ignoreRemove) {
      return ignoreTmStadiumSuggestion(
        "remove",
        ignoreRemove.getAttribute("data-tm-stadium-ignore-remove"),
      );
    }
  });
}

function bindStadiums() {
  if (activeTab !== "stadiums") return;

  $("#btnNewStadium")?.addEventListener("click", () => {
    stadiumEditName = "";
    renderPanel();
  });

  $("#btnPruneUnlinkedStadiums")?.addEventListener("click", () => {
    const n = unlinkedStadiumsForLeague(leagueFilter).length;
    if (!n) return toast("No unlinked stadiums");
    if (!confirm(`Remove ${n} unlinked stadium${n === 1 ? "" : "s"} from this league?`)) return;
    const removed = syncLeagueStadiumsToTeamLinks(leagueFilter);
    if (tmStadiumSyncState?.leagueId === leagueFilter) recalculateTmStadiumDiff();
    toast(removed ? `Removed ${removed} unlinked stadium${removed === 1 ? "" : "s"}` : "Stadium list synced");
    renderPanel();
  });

  $("#btnSaveStadium")?.addEventListener("click", () => {
    const name = $("#stadiumName")?.value.trim();
    if (!name) return alert("Stadium name required");
    const prev = $("#stadiumEditName")?.value.trim();
    if (prev) {
      if (prev === name) {
        stadiumEditName = "";
        renderPanel();
        return toast("No changes");
      }
      if (!FCDataStore.renameLeagueStadium(leagueFilter, prev, name)) {
        return alert("Could not rename — check the name is unique");
      }
      syncToAppArrays();
      stadiumEditName = "";
      if (tmStadiumSyncState?.leagueId === leagueFilter) recalculateTmStadiumDiff();
      toast("Stadium updated");
      renderPanel();
      return;
    }
    if (!FCDataStore.addLeagueStadium(leagueFilter, name)) {
      return alert("That stadium already exists");
    }
    if (tmStadiumSyncState?.leagueId === leagueFilter) recalculateTmStadiumDiff();
    toast("Stadium added");
    renderPanel();
  });

  document.querySelectorAll("[data-edit-stadium]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stadiumEditName = btn.getAttribute("data-edit-stadium") || "";
      renderPanel();
      $("#stadiumName")?.focus();
    });
  });

  document.querySelectorAll("[data-del-stadium]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.getAttribute("data-del-stadium");
      if (!name || !confirm(`Remove “${name}” from this league?`)) return;
      FCDataStore.removeLeagueStadium(leagueFilter, name);
      if (stadiumEditName === name) stadiumEditName = "";
      if (tmStadiumSyncState?.leagueId === leagueFilter) recalculateTmStadiumDiff();
      toast("Stadium removed");
      renderPanel();
    });
  });

  bindTmStadiumSync();
}

function bindTeamRowDragSort() {
  const list = $("#teamsSortList");
  if (!list || list.dataset.teamDragBound === "1") return;
  list.dataset.teamDragBound = "1";

  let draggedId = null;
  let touchRow = null;
  let touchMoved = false;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".team-sort-row") : null;
  };

  const persistOrder = () => {
    const ids = [...list.querySelectorAll(".team-sort-row")]
      .map((r) => r.getAttribute("data-team-id"))
      .filter(Boolean);
    if (!ids.length || !leagueFilter) return;
    FCDataStore.reorderLeagueTeams(leagueFilter, ids);
    syncToAppArrays();
    toast("Club order saved");
    list.querySelectorAll(".team-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
  };

  list.addEventListener("dragstart", (e) => {
    const handle = e.target.closest(".player-drag-handle");
    if (!handle) return;
    const row = handle.closest(".team-sort-row");
    if (!row) return;
    draggedId = row.getAttribute("data-team-id");
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedId ?? "");
    }
  });

  list.addEventListener("dragend", (e) => {
    const row = e.target.closest(".team-sort-row");
    row?.classList.remove("is-dragging");
    draggedId = null;
    list.querySelectorAll(".team-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
  });

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".team-sort-row");
    if (!target || !draggedId || target.getAttribute("data-team-id") === draggedId) return;

    const dragged = list.querySelector(`[data-team-id="${CSS.escape(draggedId)}"]`);
    if (!dragged) return;

    list.querySelectorAll(".team-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(dragged, target);
    else list.insertBefore(dragged, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".team-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    persistOrder();
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      const handle = e.target.closest(".player-drag-handle");
      if (!handle || !list.contains(handle)) return;
      touchRow = handle.closest(".team-sort-row");
      touchMoved = false;
      touchRow?.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchRow) return;
      e.preventDefault();
      touchMoved = true;
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === touchRow) return;

      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) list.insertBefore(touchRow, target);
      else list.insertBefore(touchRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchRow) return;
    touchRow.classList.remove("is-dragging");
    if (touchMoved) persistOrder();
    touchRow = null;
    touchMoved = false;
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function bindTeams() {
  $("#btnTmTeamFill")?.addEventListener("click", () => fillTeamCoachFromTransfermarkt());

  $("#btnNewTeam")?.addEventListener("click", () => {
    $("#teamEditId").value = "";
    $("#teamFormTitle").textContent = "Add team";
    $("#teamName").value = "";
    $("#teamCity").value = "";
    $("#teamFormation").value = "";
    $("#teamCoach").value = "";
    $("#teamLogo").value = "";
    if ($("#teamStadium")) $("#teamStadium").value = "";
    if ($("#teamTmUrlForm")) {
      $("#teamTmUrlForm").value = "";
      $("#teamTmUrlForm").title = "Paste a Transfermarkt club URL";
    }
  });

  $("#btnSaveTeam")?.addEventListener("click", () => {
    const editId = $("#teamEditId").value;
    const name = $("#teamName").value.trim();
    if (!name) return alert("Name required");
    const id = editId || `${leagueFilter}_${FCDataStore.slugify(name)}`;
    const formation = $("#teamFormation").value.trim();
    const prev = editId ? state().teams.find((t) => t.id === editId) : null;
    let sortOrder = prev?.sortOrder;
    if (sortOrder == null && !editId) {
      const maxOrder = teamsForLeague(leagueFilter).reduce((m, t) => Math.max(m, t.sortOrder ?? -1), -1);
      sortOrder = maxOrder + 1;
    }
    const tmUrl = $("#teamTmUrlForm")?.value?.trim() || "";
    const tmId =
      typeof TransfermarktTeams !== "undefined" ? TransfermarktTeams.parseClubIdFromUrl(tmUrl) : null;
    if (tmUrl && !tmId) {
      return alert("Transfermarkt link must include /verein/123 (or be just the club id number)");
    }
    const stadium = $("#teamStadium")?.value?.trim() || "";
    const team = {
      id,
      leagueId: leagueFilter,
      name,
      city: $("#teamCity").value.trim() || name,
      formation: formation || undefined,
      coach: $("#teamCoach").value.trim() || "—",
      colors: [$("#teamC1").value, $("#teamC2").value],
      logo: $("#teamLogo").value.trim() || undefined,
      stadium: stadium || undefined,
    };
    if (sortOrder != null) team.sortOrder = sortOrder;
    if (prev?.squadDepth) team.squadDepth = prev.squadDepth;
    if (tmId) {
      team.transfermarktUrl = tmUrl;
      team.transfermarktId = tmId;
    }
    FCDataStore.upsertTeam(team);
    if (stadium) FCDataStore.addLeagueStadium(leagueFilter, stadium);
    if (!stadium && prev?.stadium) {
      const stored = state().teams.find((t) => t.id === id);
      if (stored) {
        delete stored.stadium;
        FCDataStore.upsertTeam(stored);
      }
    }
    if (!tmId) {
      const stored = state().teams.find((t) => t.id === id);
      if (stored) {
        delete stored.transfermarktUrl;
        delete stored.transfermarktId;
        FCDataStore.upsertTeam(stored);
      }
    }
    syncToAppArrays();
    toast("Team saved");
    renderPanel();
  });

  document.querySelectorAll("[data-edit-team]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = state().teams.find((x) => x.id === btn.getAttribute("data-edit-team"));
      if (!t) return;
      $("#teamEditId").value = t.id;
      $("#teamFormTitle").textContent = "Edit team";
      $("#teamName").value = t.name;
      $("#teamCity").value = t.city ?? "";
      $("#teamFormation").value = t.formation ?? "";
      $("#teamCoach").value = t.coach ?? "";
      $("#teamLogo").value = t.logo ?? "";
      if ($("#teamStadium")) {
        ensureStadiumSelectOption($("#teamStadium"), t.stadium);
        $("#teamStadium").value = String(t.stadium ?? "").trim() || "";
      }
      if ($("#teamTmUrlForm")) {
        const tmFormUrl = tmUrlValueForTeam(t);
        $("#teamTmUrlForm").value = tmFormUrl;
        $("#teamTmUrlForm").title = tmFormUrl || "Paste a Transfermarkt club URL";
      }
      $("#teamC1").value = t.colors?.[0] ?? "#2de2e6";
      $("#teamC2").value = t.colors?.[1] ?? "#111827";
    });
  });

  document.querySelectorAll("[data-del-team]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-team");
      if (!confirm("Remove team and its players/matches?")) return;
      FCDataStore.removeTeam(id);
      syncToAppArrays();
      toast("Team removed");
      renderPanel();
    });
  });

  bindTeamRowDragSort();
}

function bindSquadDepth() {
  document.querySelectorAll(".sd-pick").forEach((sel) => {
    sel.addEventListener("change", (e) => {
      applySquadDepthEditorChange(e.target?.id ?? "");
    });
  });

  document.querySelectorAll(".sd-tag").forEach((input) => {
    input.addEventListener("change", () => {
      squadDepthDraft = readSquadDepthFromDom();
      refreshSquadDepthUiFromDraft();
    });
  });

  $("#sdTeam")?.addEventListener("change", () => {
    squadDepthTeamFilter = $("#sdTeam")?.value ?? "";
    squadDepthDraft = null;
    squadDepthPosPreview = null;
    renderPanel();
  });

  $("#sdFormation")?.addEventListener("change", () => {
    squadDepthDraft = SquadDepth.syncDepthFormation(
      readSquadDepthFromDom(),
      $("#sdFormation")?.value?.trim() || "4-2-3-1",
    );
    renderPanel();
  });

  $("#btnSdFromPositions")?.addEventListener("click", () => applySquadDepthFromPositions());
  $("#btnSdAutoFill")?.addEventListener("click", () => applySquadDepthAutoFill());
  $("#btnSdSeedLineup")?.addEventListener("click", () => applySquadDepthSeedFromLineup());
  $("#btnSdSeedTm")?.addEventListener("click", () => applySquadDepthSeedFromTm());

  $("#sdPitchPreview")?.addEventListener("click", (e) => {
    const node = e.target.closest("[data-sd-focus]");
    if (!node) return;
    const fieldId = node.getAttribute("data-sd-focus");
    const field = fieldId ? document.getElementById(fieldId) : null;
    if (!field) return;
    field.focus();
    field.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const row = field.closest(".sd-slot-row, .sd-gk-row");
    row?.classList.add("sd-row--flash");
    setTimeout(() => row?.classList.remove("sd-row--flash"), 900);
  });

  $("#btnSaveSquadDepth")?.addEventListener("click", () => {
    const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
    const team = state().teams.find((t) => t.id === teamId);
    if (!team) return alert("Select a team");
    const depth = readSquadDepthFromDom();
    const check = SquadDepth.validateSquadDepth(depth);
    if (!check.ok) {
      alert(check.errors.join("\n"));
      return;
    }
    FCDataStore.upsertTeam({ ...team, squadDepth: depth, formation: depth.formation });
    syncToAppArrays();
    squadDepthDraft = SquadDepth.normalizeSquadDepth(depth, depth.formation);
    toast("Squad depth saved");
    refreshSquadDepthUiFromDraft();
  });

  $("#btnResetSquadDepth")?.addEventListener("click", () => {
    const teamId = $("#sdTeam")?.value ?? squadDepthTeamFilter;
    const team = state().teams.find((t) => t.id === teamId);
    if (!team) return;
    if (!confirm(`Clear depth chart picks for ${team.name}?`)) return;
    const formation = $("#sdFormation")?.value?.trim() || team.formation || "4-2-3-1";
    squadDepthDraft = SquadDepth.emptySquadDepth(formation);
    FCDataStore.upsertTeam({ ...team, squadDepth: squadDepthDraft });
    syncToAppArrays();
    toast("Depth chart cleared");
    writeSquadDepthPicksToDom(squadDepthDraft);
    refreshSquadDepthUiFromDraft();
  });
}

function bindNationalDutyPlayerAuto(selectEl) {
  selectEl?.addEventListener("change", () => {
    const row = selectEl.closest(".nd-row");
    const countryInput = row?.querySelector(".nd-country");
    if (!countryInput || countryInput.value.trim()) return;
    const p = state().players.find((x) => x.id === selectEl.value);
    if (p?.nationality?.trim()) countryInput.value = p.nationality.trim();
    sortNationalDutyList(row?.parentElement);
    const flagEl = row?.querySelector(".nd-card__flag");
    if (flagEl && p) {
      const flag =
        p.flag ||
        (p.nationality?.trim() && typeof NationalityFlags !== "undefined"
          ? NationalityFlags.getFlag(p.nationality)
          : "") ||
        "";
      if (flag) {
        flagEl.textContent = flag;
        flagEl.classList.remove("nd-card__flag--empty");
      }
    }
  });
}

function bindNationalDutyRowDragSort() {
  const list = $("#ndList");
  if (!list || list.dataset.ndDragBound === "1") return;
  list.dataset.ndDragBound = "1";

  let draggedKey = null;
  let touchRow = null;
  let touchMoved = false;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".nd-sort-row") : null;
  };

  list.addEventListener("dragstart", (e) => {
    const row = e.target.closest(".nd-sort-row");
    if (!row) return;
    draggedKey = row.getAttribute("data-nd-row-key");
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedKey ?? "");
    }
  });

  list.addEventListener("dragend", (e) => {
    const row = e.target.closest(".nd-sort-row");
    row?.classList.remove("is-dragging");
    draggedKey = null;
    list.querySelectorAll(".nd-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
  });

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".nd-sort-row");
    if (!target || !draggedKey || target.getAttribute("data-nd-row-key") === draggedKey) return;

    const dragged = list.querySelector(`[data-nd-row-key="${CSS.escape(draggedKey)}"]`);
    if (!dragged) return;

    list.querySelectorAll(".nd-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(dragged, target);
    else list.insertBefore(dragged, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".nd-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    list.querySelectorAll(".nd-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      const handle = e.target.closest(".player-drag-handle");
      if (!handle || !list.contains(handle)) return;
      touchRow = handle.closest(".nd-sort-row");
      touchMoved = false;
      touchRow?.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchRow) return;
      e.preventDefault();
      touchMoved = true;
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === touchRow) return;

      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) list.insertBefore(touchRow, target);
      else list.insertBefore(touchRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchRow) return;
    touchRow.classList.remove("is-dragging");
    touchRow = null;
    touchMoved = false;
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function bindNationalDutyTableHandlers() {
  document.querySelectorAll(".nd-country").forEach((input) => {
    input.addEventListener("change", () => sortNationalDutyList(input.closest("#ndList")));
  });

  document.querySelectorAll(".nd-player").forEach((sel) => bindNationalDutyPlayerAuto(sel));
  bindNationalDutyRowDragSort();

  document.querySelectorAll(".nd-del").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.closest(".nd-row")?.remove();
      const list = $("#ndList");
      if (list && !list.querySelector(".nd-row")) {
        list.innerHTML = nationalDutyEmptyListHtml();
      }
    });
  });
}

function sortNationalDutyList(list) {
  if (!list || typeof NationalDuty === "undefined") return;
  const rows = [...list.querySelectorAll(".nd-row")];
  rows.sort((a, b) => {
    const byCountry = NationalDuty.compareCountryName(
      a.querySelector(".nd-country")?.value ?? "",
      b.querySelector(".nd-country")?.value ?? "",
    );
    if (byCountry !== 0) return byCountry;
    const na = a.querySelector(".nd-player")?.selectedOptions?.[0]?.textContent ?? "";
    const nb = b.querySelector(".nd-player")?.selectedOptions?.[0]?.textContent ?? "";
    return na.localeCompare(nb, undefined, { sensitivity: "base" });
  });
  for (const row of rows) list.appendChild(row);
}

function appendNationalDutyRows(teamId, entries) {
  const list = $("#ndList");
  if (!list || !entries?.length) return 0;
  list.querySelector(".nationalduty-empty-list")?.remove();
  let added = 0;
  for (const entry of entries) {
    const key = `nd-row-${Date.now()}-${added}`;
    list.insertAdjacentHTML("beforeend", nationalDutyRowHtml(teamId, entry, key));
    const row = list.querySelector(`[data-nd-row-key="${CSS.escape(key)}"]`);
    const sel = row?.querySelector(".nd-player");
    bindNationalDutyPlayerAuto(sel);
    row?.querySelector(".nd-del")?.addEventListener("click", () => {
      row.remove();
      if (!list.querySelector(".nd-row")) list.innerHTML = nationalDutyEmptyListHtml();
    });
    added += 1;
  }
  sortNationalDutyList(list);
  return added;
}

function saveNationalDutyWindowFromInputs({ toastMsg = true } = {}) {
  const fromRaw = $("#ndWindowFrom")?.value?.trim() ?? "";
  const untilRaw = $("#ndWindowUntil")?.value?.trim() ?? "";
  const from =
    typeof NationalDuty !== "undefined" ? NationalDuty.normalizeIsoDate(fromRaw) : fromRaw;
  const until =
    typeof NationalDuty !== "undefined" ? NationalDuty.normalizeIsoDate(untilRaw) : untilRaw;
  if (from && until && from > until) {
    toast("Window From must be on or before Until");
    return false;
  }
  FCDataStore.setNationalDutyWindow({ from, until });
  const status = nationalDutyWindowStatus({ nationalDutyFrom: from, nationalDutyUntil: until });
  const statusEl = $("#ndWindowStatus");
  if (statusEl) {
    statusEl.className = `nationalduty-window-status nationalduty-window-status--${status.key}`;
    const label = statusEl.querySelector(".nationalduty-window-status__label");
    if (label) label.textContent = status.label;
  }
  if (toastMsg) toast(`Live window · ${status.label} · every club`);
  return true;
}

function bindNationalDutyWindow() {
  const onChange = () => saveNationalDutyWindowFromInputs({ toastMsg: true });
  $("#ndWindowFrom")?.addEventListener("change", onChange);
  $("#ndWindowUntil")?.addEventListener("change", onChange);
  $("#btnNdClearWindow")?.addEventListener("click", () => {
    if ($("#ndWindowFrom")) $("#ndWindowFrom").value = "";
    if ($("#ndWindowUntil")) $("#ndWindowUntil").value = "";
    saveNationalDutyWindowFromInputs({ toastMsg: true });
  });
  document.querySelectorAll("[data-nd-preset-from]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const from = btn.getAttribute("data-nd-preset-from") || "";
      const until = btn.getAttribute("data-nd-preset-until") || "";
      if ($("#ndWindowFrom")) $("#ndWindowFrom").value = from;
      if ($("#ndWindowUntil")) $("#ndWindowUntil").value = until;
      saveNationalDutyWindowFromInputs({ toastMsg: true });
    });
  });
}

function bindNationalDutyBulk() {
  $("#btnNdAddByNat")?.addEventListener("click", () => {
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    if (!teamId) return toast("Choose a club first");
    const select = $("#ndBulkNats");
    const picked = [...(select?.selectedOptions ?? [])]
      .map((o) => o.value.trim())
      .filter(Boolean);
    if (!picked.length) return toast("Select one or more nationalities");
    const pickedSet = new Set(picked.map((n) => n.toLowerCase()));
    const onDuty = new Set(readNationalDutyFromDom().map((e) => e.playerId));
    const roster = squadDepthRoster(teamId);
    const toAdd = [];
    for (const p of roster) {
      if (onDuty.has(p.id)) continue;
      const nat = String(p.nationality ?? "").trim();
      if (!nat || !pickedSet.has(nat.toLowerCase())) continue;
      toAdd.push({
        playerId: p.id,
        country: nat,
        note: "",
        until: "",
      });
      onDuty.add(p.id);
    }
    if (!toAdd.length) return toast("No new players for those nationalities");
    const n = appendNationalDutyRows(teamId, toAdd);
    toast(`Added ${n} player${n === 1 ? "" : "s"} by nationality`);
  });

  $("#btnNdApplyUntil")?.addEventListener("click", () => {
    const untilIso =
      typeof NationalDuty !== "undefined"
        ? NationalDuty.normalizeIsoDate($("#ndWindowUntil")?.value?.trim() ?? "")
        : ($("#ndWindowUntil")?.value?.trim() ?? "");
    if (!untilIso) return toast("Set the league Until date first");
    const displayUntil = transferDateFromInputValue(untilIso) || untilIso;
    const rows = [...document.querySelectorAll("#ndList .nd-row")];
    if (!rows.length) return toast("No duty rows to update");
    let filled = 0;
    for (const row of rows) {
      const input = row.querySelector(".nd-until");
      if (!input) continue;
      if (String(input.value ?? "").trim()) continue;
      input.value = untilIso;
      filled += 1;
    }
    toast(
      filled
        ? `Applied until ${displayUntil} to ${filled} row${filled === 1 ? "" : "s"}`
        : "Every row already has an until date",
    );
  });

  $("#btnNdClearAll")?.addEventListener("click", () => {
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    const team = state().teams.find((t) => t.id === teamId);
    if (!team) return toast("Choose a club first");
    const list = $("#ndList");
    const count = list?.querySelectorAll(".nd-row").length ?? 0;
    if (!count) return toast("Duty list is already empty");
    if (!confirm(`Clear all ${count} national duty row${count === 1 ? "" : "s"} for ${team.name}?`)) {
      return;
    }
    if (list) list.innerHTML = nationalDutyEmptyListHtml();
    toast("Duty list cleared — Save to keep");
  });
}

function refreshNationalDutyTmPanel() {
  const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  const mount = $("#nationalDutyTmSync");
  if (!mount || !team) return;
  mount.outerHTML = nationalDutyTmSyncHtml(team);
  bindNationalDutyTm();
}

async function refreshTransfermarktNationalDuty() {
  const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
  const team = state().teams.find((t) => t.id === teamId);
  if (!team) return toast("Choose a club first");
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt module failed to load");
  }
  if (!TransfermarktSync.isLocalProxyHost?.()) {
    return toast("Use serve.bat on this computer for Transfermarkt fetch");
  }
  const clubId = TransfermarktTeams.clubIdForTeam(team);
  if (!clubId) return toast("Save a Transfermarkt club link first");

  const btn = $("#btnNdTmRefresh");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Fetching…";
  }
  try {
    const parsed = await TransfermarktSync.fetchAndParseNationalspieler(clubId);
    tmNationalDutyState = {
      teamId,
      clubId,
      senior: parsed.senior ?? [],
      youth: parsed.youth ?? [],
      previous: parsed.previous ?? [],
    };
    refreshNationalDutyTmPanel();
    const matched = nationalDutyTmRowsForTeam(teamId).filter((r) => r.local).length;
    toast(
      `Transfermarkt · ${(parsed.senior ?? []).length} senior · ${(parsed.youth ?? []).length} youth · ${matched} on squad`,
    );
  } catch (err) {
    const msg = String(err?.message || err || "Transfermarkt fetch failed");
    toast(looksLikeHtmlToast(msg) ? "Transfermarkt fetch failed — restart serve.bat" : msg);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Fetch from Transfermarkt";
    }
  }
}

function bindNationalDutyTm() {
  $("#btnNdTmRefresh")?.addEventListener("click", () => {
    refreshTransfermarktNationalDuty();
  });

  $("#btnNdTmSelectNominated")?.addEventListener("click", () => {
    for (const input of $$("#ndTmList .nd-tm-pick")) {
      if (input.disabled) continue;
      const row = input.closest(".nationalduty-tm__row");
      input.checked = row?.classList.contains("is-nominated") ?? false;
    }
  });

  $("#btnNdTmSelectSeniors")?.addEventListener("click", () => {
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    const rows = nationalDutyTmRowsForTeam(teamId);
    const seniorKeys = new Set(rows.filter((r) => r.tm.group === "senior" && r.local && !r.alreadyOnDuty).map((r) => r.key));
    for (const input of $$("#ndTmList .nd-tm-pick")) {
      if (input.disabled) continue;
      input.checked = seniorKeys.has(input.value);
    }
  });

  $("#btnNdTmClear")?.addEventListener("click", () => {
    for (const input of $$("#ndTmList .nd-tm-pick")) {
      if (!input.disabled) input.checked = false;
    }
  });

  $("#btnNdTmApply")?.addEventListener("click", () => {
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    if (!teamId) return toast("Choose a club first");
    const picks = $$("#ndTmList .nd-tm-pick:checked:not(:disabled)");
    if (!picks.length) return toast("Tick one or more players first");
    const onDuty = new Set(readNationalDutyFromDom().map((e) => e.playerId));
    const toAdd = [];
    for (const input of picks) {
      const playerId = input.getAttribute("data-player-id")?.trim() || "";
      if (!playerId || onDuty.has(playerId)) continue;
      toAdd.push({
        playerId,
        country: input.getAttribute("data-country")?.trim() || "",
        note: input.getAttribute("data-note")?.trim() || "",
        until: "",
      });
      onDuty.add(playerId);
    }
    if (!toAdd.length) return toast("Selected players are already on the duty list");
    const n = appendNationalDutyRows(teamId, toAdd);
    refreshNationalDutyTmPanel();
    toast(`Added ${n} player${n === 1 ? "" : "s"} from Transfermarkt — Save to keep`);
  });
}

function bindNationalDuty() {
  document.querySelectorAll("[data-nd-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-nd-view") === "country" ? "country" : "club";
      if (next === nationalDutyView) return;
      nationalDutyView = next;
      renderPanel();
    });
  });

  $("#ndBoardLeague")?.addEventListener("change", () => {
    nationalDutyBoardLeague = $("#ndBoardLeague")?.value || "all";
    renderPanel();
  });

  $("#ndCountrySearch")?.addEventListener("input", (e) => {
    const q = String(e.target.value ?? "").trim().toLowerCase();
    document.querySelectorAll(".ndc-country").forEach((card) => {
      const hay = card.getAttribute("data-ndc-search") || "";
      const show = !q || hay.includes(q);
      card.classList.toggle("admin-hidden", !show);
    });
    document.querySelectorAll(".ndc-region").forEach((region) => {
      const any = [...region.querySelectorAll(".ndc-country")].some((c) => !c.classList.contains("admin-hidden"));
      region.classList.toggle("admin-hidden", !any);
    });
  });

  $("#ndTeam")?.addEventListener("change", () => {
    nationalDutyTeamFilter = $("#ndTeam")?.value ?? "";
    if (tmNationalDutyState && tmNationalDutyState.teamId !== nationalDutyTeamFilter) {
      tmNationalDutyState = null;
    }
    renderPanel();
  });

  bindNationalDutyWindow();
  bindNationalDutyBulk();
  bindNationalDutyTm();
  bindNationalDutyTableHandlers();

  $("#btnNdAdd")?.addEventListener("click", () => {
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    if (!teamId) return toast("Choose a club first");
    appendNationalDutyRows(teamId, [{}]);
  });

  $("#btnSaveNationalDuty")?.addEventListener("click", () => {
    saveNationalDutyWindowFromInputs({ toastMsg: false });
    const teamId = $("#ndTeam")?.value ?? nationalDutyTeamFilter;
    const team = state().teams.find((t) => t.id === teamId);
    if (!team) return alert("Select a club");
    const raw = readNationalDutyFromDom();
    const normalized = typeof NationalDuty !== "undefined" ? NationalDuty.normalizeNationalDuty(raw) : raw;
    const roster = squadDepthRoster(teamId);
    const entries =
      typeof NationalDuty !== "undefined"
        ? NationalDuty.sortEntriesByCountry(normalized, (entry) => roster.find((p) => p.id === entry.playerId)?.name ?? "")
        : normalized;
    const rosterIds = squadDepthRoster(teamId).map((p) => p.id);
    const check =
      typeof NationalDuty !== "undefined"
        ? NationalDuty.validateNationalDuty(entries, rosterIds)
        : { ok: true, errors: [] };
    if (!check.ok) {
      alert(check.errors.join("\n"));
      return;
    }
    FCDataStore.upsertTeam({ ...team, nationalDuty: entries });
    syncToAppArrays();
    toast(entries.length ? `National duty saved (${entries.length})` : "National duty cleared");
    renderPanel();
  });
}

function padLineupSlots11(lineup) {
  return Array.from({ length: LINEUP_SLOTS }, (_, i) => {
    const slot = lineup?.[i];
    return slot && String(slot.name ?? "").trim() ? { ...slot } : null;
  });
}

function lineupSlotsForSave(slots) {
  const out = (Array.isArray(slots) ? slots : []).map((s) =>
    s && String(s.name ?? "").trim() ? { ...s } : null,
  );
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
}

function playerLineupSlotFromRoster(player, tag) {
  return {
    tag: String(tag || player?.role || player?.pos || "").trim() || "CM",
    number: player?.number ?? "",
    name: stripCaptainSuffix(player?.name),
    flag: player?.flag ?? "",
    nationality: player?.nationality ?? "",
    captain: rosterPlayerIsCaptain(player),
  };
}

function matchLineupSlotIsCaptain(slot) {
  return Boolean(slot?.captain) || playerNameMarksCaptain(slot?.name);
}

function indexOfPlayerInLineupSlots(slots, teamId, player) {
  if (!player?.id) return -1;
  const list = Array.isArray(slots) ? slots : [];
  for (let i = 0; i < Math.max(list.length, LINEUP_SLOTS); i++) {
    const slot = list[i];
    if (!slot || !String(slot.name ?? "").trim()) continue;
    const hit = findRosterPlayerForLineupSlot(teamId, slot);
    if (hit?.id === player.id) return i;
  }
  return -1;
}

function listPlayerClubFixtures(leagueId, teamId, player) {
  if (!leagueId || !teamId) return [];
  const currentMw = Number(FCDataStore.getLeagueMeta(leagueId)?.matchweek) || 0;
  return state()
    .matches.filter((m) => m.leagueId === leagueId && (m.homeTeamId === teamId || m.awayTeamId === teamId))
    .map((m) => {
      const week = parseMwNumber(m.matchday);
      const home = m.homeTeamId === teamId;
      const side = home ? "home" : "away";
      const oppId = home ? m.awayTeamId : m.homeTeamId;
      const opp = state().teams.find((t) => t.id === oppId);
      const lineup = m.lineups?.[side] ?? [];
      const filled = namedLineupCount(lineup);
      const idx = indexOfPlayerInLineupSlots(lineup, teamId, player);
      const inTag = idx >= 0 ? String(lineup[idx]?.tag ?? "").trim() : "";
      let status = "no lineup yet";
      let xiState = "none";
      if (filled > 0 || (Array.isArray(m.lineups?.[side]) && m.lineups[side].length)) {
        if (idx >= 0) {
          status = `in XI as ${inTag || "—"}`;
          xiState = "in";
        } else {
          status = "not in XI";
          xiState = "out";
        }
      }
      return { match: m, week, home, side, opp, filled, idx, inTag, status, xiState, current: week > 0 && week === currentMw };
    })
    .sort((a, b) => (b.week || 0) - (a.week || 0) || String(b.match.id).localeCompare(String(a.match.id)));
}

function playerLineupTagChoices(formation) {
  const tags = getLineupFormationTags(formation);
  const seen = new Set();
  const out = [];
  for (const t of [...tags, ...PLAYER_ROLE_ORDER]) {
    const u = String(t ?? "").trim().toUpperCase();
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push(u);
  }
  return out;
}

const MATCH_POSITION_TAGS = ["GK", "CB", "RB", "LB", "RM", "LM", "DM", "CM", "AM", "RAM", "LAM", "RW", "LW", "CF"];

/** Fixture-list filter for the Players-tab match positions panel. Phase 9C default: Not recorded. */
let playerMatchPosFilter = "open";
/** Phase 9C: unsaved match-position edits in the current player workspace. */
let playerMatchPosDirty = false;
/**
 * Phase 9D cross-tab context (in-memory only; opening never writes records).
 * @type {{ type: string, matchId: string, teamId?: string, side?: string, leagueId?: string, matchweek?: number, playerId?: string, focusMatchId?: string } | null}
 */
let phase9dContext = null;
/** Unsaved edits on the club×fixture recording board (Phase 9D). */
let clubMatchPosDirty = false;

function p9d() {
  return typeof Phase9DIntegration !== "undefined" ? Phase9DIntegration : null;
}

function matchPosWorkspaceDirty() {
  return Boolean(playerMatchPosDirty || clubMatchPosDirty);
}

function confirmLeaveMatchPosWorkspace() {
  if (!matchPosWorkspaceDirty()) return true;
  return window.confirm("You have unsaved match-position edits. Leave without saving?");
}

function clearPhase9dContext() {
  phase9dContext = null;
  clubMatchPosDirty = false;
}

function setLeagueMatchweekContext(leagueId, matchweek) {
  const lid = String(leagueId || "").trim();
  const mw = Number(matchweek) || 0;
  if (!lid || mw <= 0) return;
  if (leagueFilter !== lid) leagueFilter = lid;
  const prev = FCDataStore.getLeagueMeta(lid) || {};
  if (Number(prev.matchweek) === mw) return;
  FCDataStore.setLeagueMeta(lid, {
    ...prev,
    matchweek: mw,
    matchweekTitle: prev.matchweekTitle || `Matchweek ${mw}`,
  });
}

function navigateMatchweekToPlayersPositions(matchId, side) {
  if (!confirmLeaveMatchPosWorkspace()) return;
  if (!confirmLeaveLeagueForm()) return;
  const match = state().matches.find((m) => m.id === matchId);
  if (!match) return toast("Fixture not found");
  const teamId = side === "away" ? match.awayTeamId : match.homeTeamId;
  const built =
    p9d()?.buildMatchweekToPlayersNav?.({ match, teamId, side }) ||
    null;
  if (!built?.ok) {
    return toast(built?.error || "Position recording unavailable for this fixture");
  }
  const g = p9d()?.workspaceOpenGuarantees?.() || {};
  if (g.createsRecords || g.autoSave) return toast("Blocked unsafe open");
  phase9dContext = { ...built.context };
  clubMatchPosDirty = false;
  leagueFormDirty = false;
  setLeagueMatchweekContext(built.context.leagueId, built.context.matchweek);
  playersViewMode = "squad";
  playerTeamFilter = built.context.teamId;
  playersPosFilter = "all";
  playersIgGapOnly = false;
  playerSearchQuery = "";
  clearTmSyncState();
  activeTab = "players";
  renderNav();
  renderPanel();
  requestAnimationFrame(() => {
    $("#clubMatchPosBoard")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

function clubMatchPosGroupKey(kind) {
  return kind === "played" || kind === "need-pos" ? "played" : "out";
}

function clubMatchPosKindSortRank(kind) {
  if (kind === "need-pos") return 0;
  if (kind === "played") return 1;
  if (kind === "dnp") return 2;
  if (kind === "unknown") return 3;
  return 4;
}

function clubMatchPosRowHtml(p, matchId, status, pos, kind) {
  const roleDefault = String(p.role ?? "").trim().toUpperCase();
  const name = stripCaptainSuffix(p.name);
  const num = formatJerseyNumber(p.number);
  const search = `${num} ${name} ${p.role || p.pos || ""}`.trim().toLowerCase();
  return `<div class="club-match-pos__row is-${kind}" data-club-pos-player="${esc(p.id)}" data-pos-kind="${kind}" data-club-pos-search="${esc(search)}">
    <div class="club-match-pos__player">
      <span class="club-match-pos__num">${esc(num)}</span>
      <span class="club-match-pos__name">${esc(name)}</span>
      <span class="admin-muted">${esc(p.role || p.pos || "")}</span>
      <em class="player-match-pos__kind" data-pos-kind-label>${esc(matchPositionKindLabel(kind))}</em>
      ${kind === "need-pos" ? `<span class="player-match-pos__incomplete">Needs position</span>` : ""}
    </div>
    <select class="mw-select club-match-pos__status" data-club-pos-status aria-label="Appearance ${esc(name)}">
      <option value=""${!status ? " selected" : ""}>Not recorded</option>
      <option value="played"${status === "played" ? " selected" : ""}>Played</option>
      <option value="dnp"${status === "dnp" ? " selected" : ""}>DNP</option>
      <option value="unknown"${status === "unknown" ? " selected" : ""}>Unknown</option>
    </select>
    <select class="mw-select club-match-pos__tag" data-club-pos-tag aria-label="Position ${esc(name)}"${status === "played" ? "" : " disabled"}>
      <option value="">Position</option>
      ${[...new Set([...MATCH_POSITION_TAGS, pos, roleDefault].filter(Boolean))]
        .map((tag) => `<option value="${esc(tag)}"${tag === pos ? " selected" : ""}>${esc(tag)}</option>`)
        .join("")}
    </select>
    <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-edit-player="${esc(p.id)}" title="Open full player workspace">Player</button>
  </div>`;
}

function clubMatchPosGroupHtml(key, title, entries) {
  const body = entries.length
    ? entries.map((e) => clubMatchPosRowHtml(e.p, e.matchId, e.status, e.pos, e.kind)).join("")
    : `<p class="admin-muted club-match-pos__empty mb-0">None in this group</p>`;
  return `<div class="club-match-pos__group" data-club-pos-group="${key}">
    <div class="club-match-pos__group-head">
      <span class="club-match-pos__group-title">${esc(title)}</span>
      <span class="club-match-pos__group-count" data-club-pos-group-count>${entries.length}</span>
    </div>
    ${body}
  </div>`;
}

function refreshClubMatchPosGroupMeta(list) {
  if (!list) return;
  const root = list.closest("#clubMatchPosBoard");
  const q = String(root?.querySelector("[data-club-pos-filter]")?.value || "").trim();
  list.querySelectorAll("[data-club-pos-group]").forEach((group) => {
    const rows = [...group.querySelectorAll("[data-club-pos-player]")];
    const total = rows.length;
    const visible = rows.filter((row) => !row.hidden).length;
    const countEl = group.querySelector("[data-club-pos-group-count]");
    if (countEl) countEl.textContent = q ? `${visible}/${total}` : String(total);
    group.hidden = Boolean(q) && total > 0 && visible === 0;
    const empty = group.querySelector(".club-match-pos__empty");
    if (total === 0 && !empty) {
      group.insertAdjacentHTML(
        "beforeend",
        `<p class="admin-muted club-match-pos__empty mb-0">None in this group</p>`,
      );
    } else if (total > 0 && empty) {
      empty.remove();
    }
  });
}

function applyClubMatchPosSearch(root = $("#clubMatchPosBoard")) {
  if (!root) return;
  const input = root.querySelector("[data-club-pos-filter]");
  const q = String(input?.value || "")
    .trim()
    .toLowerCase();
  const list = root.querySelector(".club-match-pos__list");
  if (!list) return;
  let shown = 0;
  list.querySelectorAll("[data-club-pos-player]").forEach((row) => {
    const hay = String(row.getAttribute("data-club-pos-search") || "").toLowerCase();
    const match = !q || hay.includes(q);
    row.hidden = !match;
    if (match) shown += 1;
  });
  refreshClubMatchPosGroupMeta(list);
  const clearBtn = root.querySelector("[data-club-pos-filter-clear]");
  if (clearBtn) clearBtn.hidden = !q;
  let empty = root.querySelector("[data-club-pos-search-empty]");
  if (q && shown === 0) {
    const msg = `No players match “${q}”`;
    if (!empty) {
      list.insertAdjacentHTML(
        "afterend",
        `<p class="admin-muted club-match-pos__search-empty mb-0" data-club-pos-search-empty>${esc(msg)}</p>`,
      );
    } else {
      empty.hidden = false;
      empty.textContent = msg;
    }
  } else if (empty) {
    empty.hidden = true;
  }
}

function moveClubMatchPosRowToGroup(row, kind) {
  const list = row.closest(".club-match-pos__list");
  if (!list) return;
  const key = clubMatchPosGroupKey(kind);
  const group = list.querySelector(`[data-club-pos-group="${key}"]`);
  if (!group) return;
  group.hidden = false;
  group.querySelector(".club-match-pos__empty")?.remove();
  const rank = clubMatchPosKindSortRank(kind);
  const siblings = [...group.querySelectorAll("[data-club-pos-player]")].filter((r) => r !== row);
  let placed = false;
  for (const sib of siblings) {
    if (clubMatchPosKindSortRank(sib.getAttribute("data-pos-kind") || "open") > rank) {
      sib.before(row);
      placed = true;
      break;
    }
  }
  if (!placed) group.appendChild(row);
  applyClubMatchPosSearch(list.closest("#clubMatchPosBoard"));
}

function clubMatchPosBoardHtml(teamId) {
  const ctx = phase9dContext;
  if (!ctx || ctx.type !== "record-positions") return "";
  if (!teamId || ctx.teamId !== teamId) return "";
  const match = state().matches.find((m) => m.id === ctx.matchId);
  if (!match) {
    return `<section class="mw-card mw-card--striped phase9d-club-board" id="clubMatchPosBoard">
      <p class="admin-muted mb-0">Selected fixture is no longer available.</p>
      <button type="button" class="mw-btn-ghost" id="btnClearPhase9dContext">Dismiss</button>
    </section>`;
  }
  const team = state().teams.find((t) => t.id === teamId);
  const teamNameById = Object.fromEntries(state().teams.map((t) => [t.id, t.name]));
  const summary =
    p9d()?.fixtureContextSummary?.(match, { teamId, teamNameById }) || {
      matchday: match.matchday || "",
      date: match.time || "",
      opponentName: "",
      scoreLabel: "—",
      side: ctx.side || "",
    };
  const roster = playersForTeam(teamId);
  const prog =
    p9d()?.clubMatchRecordingProgress?.({
      matchId: match.id,
      teamId,
      rosterPlayers: roster,
      records: playerPositionRecords(),
    }) || { ratioLabel: "—", recorded: 0, open: null, needPos: 0, eligibleAvailable: false };
  const enriched = roster
    .map((p) => {
      const rec = playerPositionRecordFor(p.id, match.id);
      const status = rec?.status || "";
      const pos = rec?.position || "";
      const kind = matchPositionRowKind(status, pos);
      return { p, matchId: match.id, status, pos, kind };
    })
    .sort((a, b) => {
      const rank = clubMatchPosKindSortRank(a.kind) - clubMatchPosKindSortRank(b.kind);
      return rank !== 0 ? rank : comparePlayerOrder(a.p, b.p);
    });
  const playedEntries = enriched.filter((e) => clubMatchPosGroupKey(e.kind) === "played");
  const outEntries = enriched.filter((e) => clubMatchPosGroupKey(e.kind) === "out");
  const rows = roster.length
    ? `${clubMatchPosGroupHtml("played", "Played", playedEntries)}${clubMatchPosGroupHtml("out", "Did not play / not recorded", outEntries)}`
    : `<p class="admin-muted mb-0">No roster players for ${esc(team?.name || "this club")}. Add players first — no records are invented.</p>`;

  const openLabel =
    prog.eligibleAvailable && prog.open != null ? `${prog.open} not recorded` : "denominator unavailable";
  return `<section class="mw-card mw-card--striped phase9d-club-board${clubMatchPosDirty ? " is-dirty" : ""}" id="clubMatchPosBoard" data-club-pos-match="${esc(match.id)}" data-club-pos-team="${esc(teamId)}">
    <div class="mw-card__stripe" aria-hidden="true"></div>
    <div class="mw-card-head mw-card-head--icon">
      <div class="mw-card-head__icon mw-card-head__icon--squad" aria-hidden="true"></div>
      <div>
        <h3>Record player positions · ${esc(team?.name || "Club")}</h3>
        <p>Fixture-first board for one match. Does <strong>not</strong> auto-mark Played/DNP or invent positions. Label below is <strong>recording progress</strong>, not participation.</p>
      </div>
      <div class="phase9d-club-board__actions-head">
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-open-mw-fixture="${esc(match.id)}">Return to Matchweek</button>
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" id="btnClearPhase9dContext">Dismiss</button>
      </div>
    </div>
    <div class="phase9d-fixture-context phase9d-fixture-context--board">
      <div class="phase9d-fixture-context__copy">
        <p class="phase9d-fixture-context__eyebrow">${esc(summary.side === "away" ? "Away" : "Home")} · ${esc(String(match.status || "").toUpperCase() || "FT")}</p>
        <p class="phase9d-fixture-context__title">${esc(summary.matchday || "Match")} · ${esc(summary.date || "—")} · ${esc(summary.side === "away" ? "@" : "vs")} ${esc(summary.opponentName || "—")} · ${esc(summary.scoreLabel)}</p>
      </div>
      <div class="phase9d-club-board__progress" title="Recording progress for current roster. Not lineup completeness.">
        <span><strong>${esc(prog.ratioLabel)}</strong> recorded</span>
        <span>${esc(openLabel)}</span>
        ${prog.needPos ? `<span class="is-incomplete">${prog.needPos} incomplete Played</span>` : ""}
      </div>
    </div>
    ${
      roster.length
        ? `<div class="club-match-pos__search">
        <input class="mw-input" type="search" data-club-pos-filter placeholder="Search name or #" autocomplete="off" aria-label="Search roster on this board" />
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm club-match-pos__search-clear" data-club-pos-filter-clear hidden aria-label="Clear search">Clear</button>
      </div>`
        : ""
    }
    <div class="club-match-pos__list">${rows}</div>
    <div class="player-match-pos__actions player-match-pos__actions--sticky">
      <span class="player-match-pos__unsaved" data-club-pos-unsaved ${clubMatchPosDirty ? "" : "hidden"}>Unsaved changes</span>
      <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSaveClubMatchPositions"${roster.length ? "" : " disabled"}>Save match positions</button>
    </div>
  </section>`;
}

function placeClubMatchPosRow(row) {
  const status = row.querySelector("[data-club-pos-status]")?.value || "";
  const posSel = row.querySelector("[data-club-pos-tag]");
  const pos = posSel?.value || "";
  if (posSel) posSel.disabled = status !== "played";
  const kind = matchPositionRowKind(status, pos);
  row.classList.remove("is-open", "is-need-pos", "is-played", "is-dnp", "is-unknown");
  row.classList.add(`is-${kind}`);
  row.setAttribute("data-pos-kind", kind);
  const label = row.querySelector("[data-pos-kind-label]");
  if (label) label.textContent = matchPositionKindLabel(kind);
  let incomplete = row.querySelector(".player-match-pos__incomplete");
  if (kind === "need-pos") {
    if (!incomplete) {
      row.querySelector(".club-match-pos__player")?.insertAdjacentHTML(
        "beforeend",
        `<span class="player-match-pos__incomplete">Needs position</span>`,
      );
    }
  } else if (incomplete) {
    incomplete.remove();
  }
  moveClubMatchPosRowToGroup(row, kind);
}

function markClubMatchPosDirty(on = true) {
  clubMatchPosDirty = Boolean(on);
  const root = $("#clubMatchPosBoard");
  root?.classList.toggle("is-dirty", clubMatchPosDirty);
  const badge = root?.querySelector("[data-club-pos-unsaved]");
  if (badge) badge.hidden = !clubMatchPosDirty;
  const saveBtn = $("#btnSaveClubMatchPositions");
  if (saveBtn) saveBtn.classList.toggle("is-unsaved", clubMatchPosDirty);
}

function saveClubMatchPositionsFromDom() {
  const root = $("#clubMatchPosBoard");
  const matchId = root?.getAttribute("data-club-pos-match") || phase9dContext?.matchId || "";
  const teamId = root?.getAttribute("data-club-pos-team") || phase9dContext?.teamId || "";
  const match = state().matches.find((m) => m.id === matchId);
  const team = state().teams.find((t) => t.id === teamId);
  if (!match || !team) return toast("Fixture or club missing");
  const writes = [];
  let removed = 0;
  let skippedPlayed = 0;
  root.querySelectorAll("[data-club-pos-player]").forEach((row) => {
    const playerId = row.getAttribute("data-club-pos-player");
    const status = row.querySelector("[data-club-pos-status]")?.value || "";
    const position = row.querySelector("[data-club-pos-tag]")?.value || "";
    if (!playerId) return;
    if (!status) {
      if (playerPositionRecordFor(playerId, matchId)) {
        FCDataStore.removePlayerMatchPosition(playerId, matchId);
        removed += 1;
      }
      return;
    }
    if (status === "played" && !position) {
      skippedPlayed += 1;
      return;
    }
    writes.push({
      playerId,
      matchId,
      season: team.leagueId || match.leagueId || "",
      teamId,
      position,
      status,
      notes: "",
      source: "manual",
    });
  });
  if (skippedPlayed && !writes.length && !removed) {
    toast(`${skippedPlayed} Played row${skippedPlayed === 1 ? "" : "s"} need a position — nothing saved`);
    root.querySelector(".club-match-pos__row.is-need-pos")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const saved = FCDataStore.upsertPlayerMatchPositions(writes);
  const bits = [`${saved} set`];
  if (removed) bits.push(`${removed} cleared`);
  if (skippedPlayed) bits.push(`${skippedPlayed} played skipped (need position)`);
  toast(`Match positions saved (${bits.join(", ")})`);
  clubMatchPosDirty = false;
  renderPanel();
}

function bindClubMatchPosBoard() {
  const root = $("#clubMatchPosBoard");
  if (!root) return;
  root.querySelectorAll("[data-club-pos-status], [data-club-pos-tag]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-club-pos-player]");
      if (row) placeClubMatchPosRow(row);
      markClubMatchPosDirty(true);
    });
  });
  const filterInput = root.querySelector("[data-club-pos-filter]");
  filterInput?.addEventListener("input", () => applyClubMatchPosSearch(root));
  filterInput?.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      filterInput.value = "";
      applyClubMatchPosSearch(root);
      filterInput.blur();
    }
  });
  root.querySelector("[data-club-pos-filter-clear]")?.addEventListener("click", () => {
    if (filterInput) filterInput.value = "";
    applyClubMatchPosSearch(root);
    filterInput?.focus();
  });
  $("#btnSaveClubMatchPositions")?.addEventListener("click", saveClubMatchPositionsFromDom);
  $("#btnClearPhase9dContext")?.addEventListener("click", () => {
    if (!confirmLeaveMatchPosWorkspace()) return;
    clearPhase9dContext();
    renderPanel();
  });
  root.querySelectorAll("[data-open-mw-fixture]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigatePlayersToMatchweekFixture(btn.getAttribute("data-open-mw-fixture") || "", {
        teamId: root.getAttribute("data-club-pos-team") || "",
      });
    });
  });
}

function navigatePlayersToMatchweekFixture(matchId, { playerId = "", teamId = "" } = {}) {
  if (!confirmLeaveMatchPosWorkspace()) return;
  const match = state().matches.find((m) => m.id === matchId);
  if (!match) return toast("Fixture not found");
  const built =
    p9d()?.buildPlayersToMatchweekNav?.({
      match,
      playerId: playerId || $("#playerEditId")?.value || "",
      teamId: teamId || playerTeamFilter || "",
    }) || null;
  if (!built?.ok) return toast(built?.error || "Cannot open Matchweek");
  if (matchPosWorkspaceDirty()) {
    playerMatchPosDirty = false;
    clubMatchPosDirty = false;
  }
  phase9dContext = { ...built.context };
  setLeagueMatchweekContext(built.context.leagueId, built.context.matchweek);
  matchEditId = built.context.matchId;
  mwFixturesView = "matches";
  activeTab = "league";
  renderNav();
  renderPanel();
  requestAnimationFrame(() => {
    document
      .querySelector(`[data-match-id="${CSS.escape(built.context.matchId)}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function playerPositionRecords() {
  return state()?.playerMatchPositions ?? [];
}

function playerPositionRecordFor(playerId, matchId) {
  return (
    playerPositionRecords().find((row) => row.playerId === playerId && row.matchId === matchId) || null
  );
}

function positionCountsForPlayer(playerId, teamId) {
  if (typeof FCDataStore.buildIndexedPositionCountsForPlayer === "function") {
    return FCDataStore.buildIndexedPositionCountsForPlayer(playerId, teamId);
  }
  if (typeof SquadDepth?.buildPositionCountsFromRecords === "function") {
    const built = SquadDepth.buildPositionCountsFromRecords(playerPositionRecords(), {
      teamId: teamId || undefined,
      rosterIds: playerId ? new Set([playerId]) : undefined,
      matches: state().matches ?? [],
    });
    return built[playerId] || {};
  }
  const counts = {};
  const seen = new Set();
  for (const row of playerPositionRecords()) {
    if (row.playerId !== playerId || row.status !== "played") continue;
    if (teamId) {
      if (!row.teamId || row.teamId !== teamId) continue;
    }
    const tag = String(row.position ?? "").trim().toUpperCase();
    if (!tag) continue;
    const key = `${row.playerId}__${row.matchId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

function matchPositionRowKind(status, pos) {
  if (status === "played" && String(pos || "").trim()) return "played";
  if (status === "played") return "need-pos";
  if (status === "dnp") return "dnp";
  if (status === "unknown") return "unknown";
  return "open";
}

function matchPositionRowIsSet(kind) {
  return kind === "played" || kind === "need-pos" || kind === "dnp" || kind === "unknown";
}

function matchPositionKindLabel(kind) {
  if (kind === "played") return "Played";
  if (kind === "need-pos") return "Played (needs pos)";
  if (kind === "dnp") return "DNP";
  if (kind === "unknown") return "Unknown";
  return "Not recorded";
}

function matchPositionProgress(fixtures, playerId) {
  let recorded = 0;
  let played = 0;
  let dnp = 0;
  let unknown = 0;
  let open = 0;
  const seen = new Set();
  for (const m of fixtures) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    const rec = playerPositionRecordFor(playerId, m.id);
    const kind = matchPositionRowKind(rec?.status || "", rec?.position || "");
    if (kind === "open") open += 1;
    else {
      recorded += 1;
      if (kind === "played") played += 1;
      else if (kind === "dnp") dnp += 1;
      else if (kind === "unknown") unknown += 1;
      else if (kind === "need-pos") played += 1;
    }
  }
  return { total: seen.size, recorded, played, dnp, unknown, open };
}

function playerMatchPositionFixtures(player) {
  const team = state().teams.find((t) => t.id === player.teamId);
  const leagueId = team?.leagueId || leagueFilter;
  const seen = new Set();
  const list = [];
  for (const m of state().matches ?? []) {
    if (!m?.id || seen.has(m.id)) continue;
    const onClub = m.leagueId === leagueId && (m.homeTeamId === player.teamId || m.awayTeamId === player.teamId);
    const hasRec = Boolean(playerPositionRecordFor(player.id, m.id));
    if (!onClub && !hasRec) continue;
    if (leagueId && m.leagueId && m.leagueId !== leagueId && !hasRec) continue;
    seen.add(m.id);
    list.push(m);
  }
  return list.sort((a, b) => {
    const ta = String(a.time || "");
    const tb = String(b.time || "");
    if (ta && tb && ta !== tb) return ta.localeCompare(tb);
    const wa = parseMwNumber(a.matchday) || 0;
    const wb = parseMwNumber(b.matchday) || 0;
    if (wa !== wb) return wa - wb;
    return String(a.id).localeCompare(String(b.id));
  });
}

function matchPositionFixtureRowHtml(player, match) {
  const rec = playerPositionRecordFor(player.id, match.id);
  const status = rec?.status || "";
  const pos = rec?.position || "";
  const home = match.homeTeamId === player.teamId;
  const oppId = home ? match.awayTeamId : match.homeTeamId;
  const opp = state().teams.find((t) => t.id === oppId);
  const week = parseMwNumber(match.matchday);
  const mwLabel = week > 0 ? `MW ${week}` : String(match.matchday || "Match");
  const kind = matchPositionRowKind(status, pos);
  const score =
    Array.isArray(match.score) && (match.score[0] != null || match.score[1] != null)
      ? `${Number(match.score[0]) || 0}–${Number(match.score[1]) || 0}`
      : "—";
  const when = String(match.time || "").trim() || "—";
  const venue = home ? "H" : "A";
  const venueLabel = home ? "Home" : "Away";
  const focusId = phase9dContext?.focusMatchId || phase9dContext?.matchId || "";
  const isFocus = focusId && focusId === match.id;
  return `<div class="player-match-pos__row is-${kind}${isFocus ? " is-focus-fixture" : ""}" data-pos-match="${esc(match.id)}" data-pos-team="${esc(home ? match.homeTeamId : match.awayTeamId)}" data-pos-week="${week || 0}" data-pos-kind="${kind}">
    <label class="player-match-pos__pick" title="Select this fixture">
      <input type="checkbox" data-pos-pick aria-label="Select ${esc(mwLabel)}" />
    </label>
    <div class="player-match-pos__fixture">
      <div class="player-match-pos__fixture-top">
        <span class="player-match-pos__mw">${esc(mwLabel)}</span>
        <span class="player-match-pos__venue" title="${venueLabel}">${venue}</span>
        <span class="player-match-pos__opp">${home ? "vs" : "@"} ${esc(opp?.name ?? "—")}</span>
        <span class="player-match-pos__score">${esc(score)}</span>
      </div>
      <div class="player-match-pos__fixture-meta">
        <span class="player-match-pos__date">${esc(when)}</span>
        <em class="player-match-pos__kind" data-pos-kind-label>${esc(matchPositionKindLabel(kind))}</em>
        ${pos && kind === "played" ? `<span class="player-match-pos__recorded-tag">${esc(pos)}</span>` : ""}
        ${kind === "need-pos" ? `<span class="player-match-pos__incomplete">Needs position</span>` : ""}
        ${isFocus ? `<span class="player-match-pos__focus-pill">Selected fixture</span>` : ""}
        <button type="button" class="player-match-pos__open-mw" data-open-mw-fixture="${esc(match.id)}" title="Open this fixture in Matchweek">Open Matchweek</button>
      </div>
    </div>
    <select class="mw-select player-match-pos__status" data-pos-status aria-label="Appearance ${esc(mwLabel)}">
      <option value=""${!status ? " selected" : ""}>Not recorded</option>
      <option value="played"${status === "played" ? " selected" : ""}>Played</option>
      <option value="dnp"${status === "dnp" ? " selected" : ""}>DNP</option>
      <option value="unknown"${status === "unknown" ? " selected" : ""}>Unknown</option>
    </select>
    <select class="mw-select player-match-pos__tag" data-pos-tag aria-label="Position ${esc(mwLabel)}"${status === "played" ? "" : " disabled"} required-when-played>
      <option value="">Position</option>
      ${[...new Set([...MATCH_POSITION_TAGS, pos].filter(Boolean))]
        .map((tag) => `<option value="${esc(tag)}"${tag === pos ? " selected" : ""}>${esc(tag)}</option>`)
        .join("")}
    </select>
  </div>`;
}

function filterMatchesPlayerPosKind(kind, filter) {
  if (!filter || filter === "all") return true;
  if (filter === "open") return kind === "open" || kind === "need-pos";
  return kind === filter;
}

function applyPlayerMatchPosFilter(root) {
  if (!root) return;
  const filter = root.querySelector("[data-pos-filter].is-active")?.getAttribute("data-pos-filter") || playerMatchPosFilter || "open";
  playerMatchPosFilter = filter;
  let visible = 0;
  root.querySelectorAll("[data-pos-match]").forEach((row) => {
    const kind = row.getAttribute("data-pos-kind") || matchPositionRowKind(
      row.querySelector("[data-pos-status]")?.value || "",
      row.querySelector("[data-pos-tag]")?.value || "",
    );
    const show = filterMatchesPlayerPosKind(kind, filter);
    row.hidden = !show;
    if (show) visible += 1;
  });
  const empty = root.querySelector("[data-pos-filter-empty]");
  if (empty) empty.hidden = visible > 0;
  syncMatchPositionBulk(root);
}

function p9c() {
  return typeof Phase9CPlayerProfile !== "undefined" ? Phase9CPlayerProfile : null;
}

function markPlayerMatchPosDirty(on = true) {
  playerMatchPosDirty = Boolean(on);
  const root = $("#playerMatchPositions");
  root?.classList.toggle("is-dirty", playerMatchPosDirty);
  const badge = root?.querySelector("[data-pos-unsaved]");
  if (badge) badge.hidden = !playerMatchPosDirty;
  const saveBtn = $("#btnSavePlayerPositions");
  if (saveBtn) saveBtn.classList.toggle("is-unsaved", playerMatchPosDirty);
}

function renderPlayerProfileSummary(player) {
  const el = $("#playerProfileSummary");
  if (!el) return;
  if (!player?.id) {
    el.hidden = true;
    el.classList.add("admin-hidden");
    el.innerHTML = "";
    return;
  }
  const team = state().teams.find((t) => t.id === player.teamId);
  const records = playerPositionRecords().filter((r) => r.playerId === player.id);
  const summary =
    p9c()?.buildPlayerProfileSummary?.({
      player,
      records,
      matches: state().matches ?? [],
      teams: state().teams ?? [],
      currentTeam: team,
    }) || null;
  if (!summary) {
    el.hidden = true;
    el.classList.add("admin-hidden");
    el.innerHTML = "";
    return;
  }
  const posTally = Object.entries(summary.positionCounts || {})
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag, n]) => `${tag} ${n}`)
    .join(" · ");
  const recentHtml = (summary.recent || [])
    .map((r) => {
      const score = Array.isArray(r.score) ? `${r.score[0] ?? 0}–${r.score[1] ?? 0}` : "—";
      return `<li><span class="player-profile-summary__recent-mw">${esc(r.matchday || "Match")}</span> <span class="player-profile-summary__recent-pos">${esc(r.position)}</span> <span class="admin-muted">${esc(score)}</span></li>`;
    })
    .join("");
  const histClubs = (summary.historicalClubs || [])
    .map((c) => esc(c.name))
    .join(" · ");
  const goalsLabel = summary.goalsAvailable ? String(summary.goals) : "—";
  const assistsLabel = summary.goalsAvailable ? String(summary.assists) : "—";
  const goalsTitle = summary.goalsAvailable
    ? "From match goal events matched by player name"
    : "No goal-event data in scope — not the same as zero";
  el.innerHTML = `
    <div class="player-profile-summary__main">
      <div class="player-profile-summary__identity">
        ${adminTeamCrestHtml(team)}
        <div>
          <p class="player-profile-summary__eyebrow">Player profile</p>
          <h4 class="player-profile-summary__name">
            <span class="player-profile-summary__num">${esc(formatJerseyNumber(summary.number))}</span>
            ${esc(stripCaptainSuffix(summary.name))}
            ${summary.captain ? `<span class="player-roster-cap" title="Club captain">C</span>` : ""}
            ${summary.flag ? `<span class="player-profile-summary__flag">${esc(summary.flag)}</span>` : ""}
          </h4>
          <p class="player-profile-summary__club">${esc(summary.clubName || "—")}${summary.nationality ? ` · ${esc(summary.nationality)}` : ""}</p>
          <p class="player-profile-summary__role">${esc(summary.pos || "—")} · ${esc(summary.role || "—")}</p>
        </div>
      </div>
      <div class="player-profile-summary__stats" aria-label="Player statistics">
        <span class="player-profile-summary__stat"><span class="player-profile-summary__stat-label">Apps</span><span class="player-profile-summary__stat-val" title="Valid played + position only">${esc(summary.appearancesLabel)}</span></span>
        <span class="player-profile-summary__stat" title="${esc(goalsTitle)}"><span class="player-profile-summary__stat-label">Goals</span><span class="player-profile-summary__stat-val">${esc(goalsLabel)}</span></span>
        <span class="player-profile-summary__stat" title="${esc(goalsTitle)}"><span class="player-profile-summary__stat-label">Assists</span><span class="player-profile-summary__stat-val">${esc(assistsLabel)}</span></span>
      </div>
    </div>
    ${posTally ? `<p class="player-profile-summary__tally"><span class="admin-muted">Positions</span> ${esc(posTally)}</p>` : `<p class="player-profile-summary__tally admin-muted">No valid played positions yet</p>`}
    ${histClubs ? `<p class="player-profile-summary__history"><span class="admin-muted">Also recorded at</span> ${histClubs}</p>` : ""}
    ${
      recentHtml
        ? `<div class="player-profile-summary__recent"><span class="admin-muted">Recent played</span><ul>${recentHtml}</ul></div>`
        : `<p class="player-profile-summary__recent admin-muted mb-0">No recent played activity</p>`
    }
  `;
  el.hidden = false;
  el.classList.remove("admin-hidden");
}

function renderPlayerMatchPositions() {
  const root = $("#playerMatchPositions");
  if (!root) return;
  const playerId = $("#playerEditId")?.value || "";
  const player = playerId ? state().players.find((p) => p.id === playerId) : null;
  if (!player) {
    root.hidden = true;
    root.classList.add("admin-hidden");
    root.innerHTML = "";
    renderPlayerProfileSummary(null);
    playerMatchPosDirty = false;
    return;
  }
  renderPlayerProfileSummary(player);
  const team = state().teams.find((t) => t.id === player.teamId);
  const fixtures = playerMatchPositionFixtures(player);
  const progress = matchPositionProgress(fixtures, player.id);
  const allRecords = playerPositionRecords().filter((r) => r.playerId === player.id);
  const counts =
    p9c()?.positionDistributionFromRecords?.(allRecords, player.id) ||
    positionCountsForPlayer(player.id, "");
  const tally = Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag, n]) => `${tag} ${n}`)
    .join(" · ");
  const roleDefault = String(player.role ?? "").trim().toUpperCase();
  const rowHtml = fixtures.map((m) => matchPositionFixtureRowHtml(player, m)).join("");
  const bulkPosOptions = [...new Set([...MATCH_POSITION_TAGS, roleDefault].filter(Boolean))]
    .map((tag) => `<option value="${esc(tag)}"${tag === roleDefault ? " selected" : ""}>${esc(tag)}</option>`)
    .join("");
  if (!playerMatchPosFilter) playerMatchPosFilter = "open";
  const filterBtns = [
    ["all", "All"],
    ["open", "Not recorded"],
    ["played", "Played"],
    ["dnp", "DNP"],
    ["unknown", "Unknown"],
  ]
    .map(([id, label]) => {
      const active = (playerMatchPosFilter || "open") === id ? " is-active" : "";
      return `<button type="button" class="fv-filter__btn${active}" data-pos-filter="${id}" aria-pressed="${(playerMatchPosFilter || "open") === id ? "true" : "false"}">${label}</button>`;
    })
    .join("");

  const body = fixtures.length
    ? `<div class="player-match-pos__progress" aria-live="polite">
        <div class="player-match-pos__progress-grid">
          <span><strong>${progress.total}</strong> fixtures</span>
          <span><strong>${progress.recorded}</strong> recorded</span>
          <span><strong>${progress.played}</strong> played</span>
          <span><strong>${progress.dnp}</strong> DNP</span>
          <span><strong>${progress.unknown}</strong> unknown</span>
          <span class="is-open-count"><strong>${progress.open}</strong> not recorded</span>
        </div>
        ${tally ? `<span class="player-match-pos__tally">Positions · ${esc(tally)}</span>` : `<span class="player-match-pos__tally admin-muted">No valid played positions yet</span>`}
      </div>
      <div class="player-match-pos__filters fv-filter" role="tablist" aria-label="Filter fixtures">${filterBtns}</div>
      <div class="player-match-pos__bulk" data-pos-bulk>
        <div class="player-match-pos__bulk-picks" role="group" aria-label="Select fixtures">
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnPosTickAll">Select all visible</button>
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnPosTickOpen">Select not recorded</button>
          <button type="button" class="mw-btn-ghost players-auto-btn" id="btnPosTickClear">Clear selection</button>
        </div>
        <select class="mw-select" id="posBulkStatus" aria-label="Bulk appearance">
          <option value="played" selected>Played</option>
          <option value="dnp">DNP</option>
          <option value="unknown">Unknown</option>
          <option value="__clear__">Clear record…</option>
        </select>
        <select class="mw-select" id="posBulkTag" aria-label="Bulk position">
          <option value="">Position</option>
          ${bulkPosOptions}
        </select>
        <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnApplyPosBulk" disabled>Apply to selected</button>
        <span class="player-match-pos__bulk-count admin-muted" data-pos-bulk-count>0 selected</span>
        <span class="player-match-pos__bulk-preview admin-muted" data-pos-bulk-preview>Select fixtures to apply</span>
      </div>
      <div class="player-match-pos__list" data-pos-list="main">${rowHtml}</div>
      <p class="admin-muted player-match-pos__filter-empty" data-pos-filter-empty hidden>No fixtures in this filter.</p>`
    : `<p class="admin-muted mb-0">No fixtures for ${esc(team?.name ?? "this club")} yet. Add matchweek results first. Nothing is assumed.</p>`;

  const focusMatchId = phase9dContext?.focusMatchId || phase9dContext?.matchId || "";
  const focusMatch = focusMatchId ? fixtures.find((m) => m.id === focusMatchId) || state().matches.find((m) => m.id === focusMatchId) : null;
  const focusCtx =
    focusMatch &&
    p9d()?.fixtureContextSummary?.(focusMatch, {
      teamId: player.teamId,
      teamNameById: Object.fromEntries(state().teams.map((t) => [t.id, t.name])),
    });
  const focusBanner = focusCtx
    ? `<div class="phase9d-fixture-context" data-phase9d-fixture="${esc(focusCtx.matchId)}">
        <div class="phase9d-fixture-context__copy">
          <p class="phase9d-fixture-context__eyebrow">Selected fixture</p>
          <p class="phase9d-fixture-context__title">${esc(focusCtx.matchday || "Match")} · ${esc(focusCtx.date || "—")} · ${esc(focusCtx.side === "away" ? "@" : "vs")} ${esc(focusCtx.opponentName || "—")} · ${esc(focusCtx.scoreLabel)}</p>
          <p class="admin-muted mb-0">Opening this workspace does not create records. Save explicitly.</p>
        </div>
        <button type="button" class="mw-btn-ghost mw-btn-ghost--sm" data-open-mw-fixture="${esc(focusCtx.matchId)}">Return to Matchweek</button>
      </div>`
    : "";

  root.innerHTML = `
    <div class="player-match-pos__head">
      <div>
        <h4 class="player-lineup__title">Match positions · ${esc(team?.name ?? "Club")}</h4>
        <p class="mw-field-note admin-muted mb-0">Fixture-first. Tick fixtures, apply a status/position, then <strong>Save match positions</strong>. Does not change profile role/pos. Manual records stay protected.</p>
      </div>
      <span class="player-match-pos__unsaved" data-pos-unsaved hidden>Unsaved changes</span>
    </div>
    ${focusBanner}
    ${body}
    <div class="player-match-pos__actions player-match-pos__actions--sticky">
      <button type="button" class="mw-btn-danger" id="btnResetOpenClubMatchPositions" title="Clear saved match positions for every player at this club, all gameweeks">Reset club positions</button>
      <button type="button" class="mw-btn-primary mw-btn-primary--sm" id="btnSavePlayerPositions"${fixtures.length ? "" : " disabled"}>Save match positions</button>
    </div>`;
  root.hidden = false;
  root.classList.remove("admin-hidden");
  playerMatchPosDirty = false;
  markPlayerMatchPosDirty(false);
  root.querySelectorAll("[data-pos-status], [data-pos-tag]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const row = sel.closest("[data-pos-match]");
      if (row) placeMatchPositionRow(row);
      markPlayerMatchPosDirty(true);
    });
  });
  bindMatchPositionBulk(root);
  applyPlayerMatchPosFilter(root);
  $("#btnSavePlayerPositions")?.addEventListener("click", savePlayerMatchPositionsFromDom);
  $("#btnResetOpenClubMatchPositions")?.addEventListener("click", () => resetClubMatchPositions(player.teamId));
  root.querySelectorAll("[data-open-mw-fixture]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigatePlayersToMatchweekFixture(btn.getAttribute("data-open-mw-fixture") || "", {
        playerId: player.id,
        teamId: player.teamId,
      });
    });
  });
  if (focusMatchId) {
    root.querySelector(`[data-pos-match="${CSS.escape(focusMatchId)}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function placeMatchPositionRow(row) {
  const status = row.querySelector("[data-pos-status]")?.value || "";
  const posSel = row.querySelector("[data-pos-tag]");
  const pos = posSel?.value || "";
  if (posSel) posSel.disabled = status !== "played";
  const kind = matchPositionRowKind(status, pos);
  row.classList.remove("is-open", "is-need-pos", "is-played", "is-dnp", "is-unknown");
  row.classList.add(`is-${kind}`);
  row.setAttribute("data-pos-kind", kind);
  const label = row.querySelector("[data-pos-kind-label]");
  if (label) label.textContent = matchPositionKindLabel(kind);
  const incomplete = row.querySelector(".player-match-pos__incomplete");
  if (incomplete) incomplete.hidden = kind !== "need-pos";
  else if (kind === "need-pos" && !row.querySelector(".player-match-pos__incomplete")) {
    row.querySelector(".player-match-pos__fixture-meta")?.insertAdjacentHTML(
      "beforeend",
      `<span class="player-match-pos__incomplete">Needs position</span>`,
    );
  }
  const root = row.closest(".player-match-pos");
  if (!root) return;
  refreshPlayerMatchPosProgress(root);
  applyPlayerMatchPosFilter(root);
}

function refreshPlayerMatchPosProgress(root) {
  const prog = root?.querySelector(".player-match-pos__progress");
  if (!prog) return;
  const rows = [...root.querySelectorAll("[data-pos-match]")];
  const kinds = rows.map((row) =>
    matchPositionRowKind(
      row.querySelector("[data-pos-status]")?.value || "",
      row.querySelector("[data-pos-tag]")?.value || "",
    ),
  );
  const progress =
    p9c()?.matchPositionProgressFromKinds?.(kinds) ||
    (() => {
      let recorded = 0;
      let played = 0;
      let dnp = 0;
      let unknown = 0;
      let open = 0;
      for (const kind of kinds) {
        if (kind === "open") open += 1;
        else {
          recorded += 1;
          if (kind === "played" || kind === "need-pos") played += 1;
          else if (kind === "dnp") dnp += 1;
          else if (kind === "unknown") unknown += 1;
        }
      }
      return { total: rows.length, recorded, played, dnp, unknown, open };
    })();
  prog.innerHTML = `<div class="player-match-pos__progress-grid">
      <span><strong>${progress.total}</strong> fixtures</span>
      <span><strong>${progress.recorded}</strong> recorded</span>
      <span><strong>${progress.played}</strong> played</span>
      <span><strong>${progress.dnp}</strong> DNP</span>
      <span><strong>${progress.unknown}</strong> unknown</span>
      <span class="is-open-count"><strong>${progress.open}</strong> not recorded</span>
    </div>`;
}

function selectedMatchPositionRows(root) {
  return [...(root?.querySelectorAll("[data-pos-match]") ?? [])].filter(
    (row) => !row.hidden && Boolean(row.querySelector("[data-pos-pick]:checked")),
  );
}

function setMatchPositionTicks(root, scope) {
  const visibleRows = [...root.querySelectorAll("[data-pos-match]")].filter((row) => !row.hidden);
  if (scope === "none") {
    root.querySelectorAll("[data-pos-pick]").forEach((el) => {
      el.checked = false;
    });
  } else if (scope === "open") {
    visibleRows.forEach((row) => {
      const kind = row.getAttribute("data-pos-kind") || "open";
      const pick = row.querySelector("[data-pos-pick]");
      if (pick) pick.checked = kind === "open" || kind === "need-pos";
    });
  } else {
    visibleRows.forEach((row) => {
      const pick = row.querySelector("[data-pos-pick]");
      if (pick) pick.checked = true;
    });
  }
  syncMatchPositionBulk(root);
}

function syncMatchPositionBulk(root) {
  if (!root) return;
  const visibleRows = [...root.querySelectorAll("[data-pos-match]")].filter((row) => !row.hidden);
  const openVisible = visibleRows.filter((row) => {
    const kind = row.getAttribute("data-pos-kind") || "open";
    return kind === "open" || kind === "need-pos";
  });
  const selected = selectedMatchPositionRows(root);
  const applyBtn = root.querySelector("#btnApplyPosBulk");
  const countEl = root.querySelector("[data-pos-bulk-count]");
  const tickAll = root.querySelector("#btnPosTickAll");
  const tickOpen = root.querySelector("#btnPosTickOpen");
  const tickClear = root.querySelector("#btnPosTickClear");
  const status = root.querySelector("#posBulkStatus")?.value || "played";
  const tagSel = root.querySelector("#posBulkTag");
  if (tagSel) tagSel.disabled = status !== "played";
  if (tickAll) tickAll.disabled = visibleRows.length === 0;
  if (tickOpen) tickOpen.disabled = openVisible.length === 0;
  if (tickClear) tickClear.disabled = selected.length === 0;
  if (countEl) countEl.textContent = `${selected.length} selected`;
  const previewEl = root.querySelector("[data-pos-bulk-preview]");
  const preview =
    p9c()?.bulkApplyPreview?.({
      selectedCount: selected.length,
      status,
      position: tagSel?.value || "",
    }) ||
    (selected.length ? `${selected.length} selected` : "Select fixtures to apply");
  if (previewEl) previewEl.textContent = preview;
  if (applyBtn) {
    applyBtn.disabled = selected.length === 0;
    applyBtn.title = preview;
  }
}

function applyMatchPositionBulk(root) {
  const rows = selectedMatchPositionRows(root);
  if (!rows.length) return toast("Tick at least one fixture");
  const status = root.querySelector("#posBulkStatus")?.value || "";
  const position = root.querySelector("#posBulkTag")?.value || "";
  if (status === "__clear__") {
    if (
      !confirm(
        `Clear the match-position record for ${rows.length} selected fixture${rows.length === 1 ? "" : "s"}?\n\nThis removes Played / DNP / Unknown for those weeks after you Save. Other fixtures are unchanged.`,
      )
    ) {
      return;
    }
    for (const row of rows) {
      const statusSel = row.querySelector("[data-pos-status]");
      const tagSel = row.querySelector("[data-pos-tag]");
      const pick = row.querySelector("[data-pos-pick]");
      if (statusSel) statusSel.value = "";
      if (tagSel) {
        tagSel.value = "";
        tagSel.disabled = true;
      }
      if (pick) pick.checked = false;
      placeMatchPositionRow(row);
    }
    markPlayerMatchPosDirty(true);
    toast(`Cleared ${rows.length} fixture${rows.length === 1 ? "" : "s"} — click Save match positions`);
    return;
  }
  if (!status) return toast("Choose an appearance");
  const playedCheck =
    p9c()?.validatePlayedRequiresPosition?.(status, position) ||
    (status === "played" && !position
      ? { ok: false, error: "Played requires a position" }
      : { ok: true });
  if (!playedCheck.ok) return toast(playedCheck.error || "Choose a position for Played fixtures");
  for (const row of rows) {
    const statusSel = row.querySelector("[data-pos-status]");
    const tagSel = row.querySelector("[data-pos-tag]");
    const pick = row.querySelector("[data-pos-pick]");
    if (statusSel) statusSel.value = status;
    if (tagSel) {
      tagSel.disabled = status !== "played";
      tagSel.value = status === "played" ? position : "";
    }
    if (pick) pick.checked = false;
    placeMatchPositionRow(row);
  }
  markPlayerMatchPosDirty(true);
  toast(`Set ${rows.length} fixture${rows.length === 1 ? "" : "s"} — click Save match positions`);
}

function bindMatchPositionBulk(root) {
  if (!root?.querySelector("[data-pos-bulk]")) return;
  const sync = () => syncMatchPositionBulk(root);
  root.querySelector("#btnPosTickAll")?.addEventListener("click", () => setMatchPositionTicks(root, "all"));
  root.querySelector("#btnPosTickOpen")?.addEventListener("click", () => setMatchPositionTicks(root, "open"));
  root.querySelector("#btnPosTickClear")?.addEventListener("click", () => setMatchPositionTicks(root, "none"));
  root.querySelectorAll("[data-pos-pick]").forEach((el) => el.addEventListener("change", sync));
  root.querySelector("#posBulkStatus")?.addEventListener("change", sync);
  root.querySelector("#btnApplyPosBulk")?.addEventListener("click", () => applyMatchPositionBulk(root));
  root.querySelectorAll("[data-pos-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      root.querySelectorAll("[data-pos-filter]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      applyPlayerMatchPosFilter(root);
    });
  });
  sync();
}

function resetClubMatchPositions(teamId) {
  const id = teamId || playerTeamFilter || $("#playerTeam")?.value || "";
  const team = state().teams.find((t) => t.id === id);
  if (!team) return toast("Choose a club first");
  const rosterIds = new Set(playersForTeam(team.id).map((p) => p.id));
  const n = (state().playerMatchPositions ?? []).filter(
    (row) => row.teamId === team.id || (!row.teamId && rosterIds.has(row.playerId)),
  ).length;
  if (!n) return toast(`${team.name} has no saved match positions`);
  if (
    !confirm(
      `Reset match positions for every ${team.name} player, all gameweeks (${n} record${n === 1 ? "" : "s"})?\n\nYou can key them in again. Profile positions are not changed.`,
    )
  ) {
    return;
  }
  const removed = FCDataStore.clearClubPlayerMatchPositions(team.id);
  toast(`Cleared ${removed} match position${removed === 1 ? "" : "s"} for ${team.name}`);
  renderPlayerMatchPositions();
}

function savePlayerMatchPositionsFromDom() {
  const playerId = $("#playerEditId")?.value || "";
  const player = state().players.find((p) => p.id === playerId);
  if (!player) return toast("Open a player first");
  const team = state().teams.find((t) => t.id === player.teamId);
  const writes = [];
  let removed = 0;
  let skippedPlayed = 0;
  document.querySelectorAll("#playerMatchPositions [data-pos-match]").forEach((row) => {
    const matchId = row.getAttribute("data-pos-match");
    const teamId = row.getAttribute("data-pos-team") || player.teamId;
    const status = row.querySelector("[data-pos-status]")?.value || "";
    const position = row.querySelector("[data-pos-tag]")?.value || "";
    if (!status) {
      if (playerPositionRecordFor(player.id, matchId)) {
        FCDataStore.removePlayerMatchPosition(player.id, matchId);
        removed += 1;
      }
      return;
    }
    if (status === "played" && !position) {
      skippedPlayed += 1;
      return;
    }
    writes.push({
      playerId: player.id,
      matchId,
      season: team?.leagueId || "",
      teamId,
      position,
      status,
      notes: "",
      source: "manual",
    });
  });
  if (skippedPlayed && !writes.length && !removed) {
    toast(`${skippedPlayed} Played row${skippedPlayed === 1 ? "" : "s"} need a position — nothing saved`);
    document
      .querySelector("#playerMatchPositions .player-match-pos__row.is-need-pos")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const saved = FCDataStore.upsertPlayerMatchPositions(writes);
  const bits = [`${saved} set`];
  if (removed) bits.push(`${removed} cleared`);
  if (skippedPlayed) bits.push(`${skippedPlayed} played skipped (need position)`);
  toast(`Match positions saved (${bits.join(", ")})`);
  playerMatchPosDirty = false;
  renderPlayerMatchPositions();
  renderPlayerProfileSummary(state().players.find((p) => p.id === playerId) || player);
}

function renderPlayerLineupSection() {
  const root = $("#playerLineupSection");
  if (!root) return;
  root.hidden = true;
  root.classList.add("admin-hidden");
  root.innerHTML = "";
}

function openPlayerLineupSection(player) {
  renderPlayerMatchPositions();
  if (!player?.id) {
    playerLineupSession = null;
    renderPlayerLineupSection();
    return;
  }
  const keep = playerLineupSession?.playerId === player.id ? playerLineupSession : null;
  playerLineupSession = {
    playerId: player.id,
    matchId: keep?.matchId || "",
    slots: keep?.slots || null,
    dirty: Boolean(keep?.dirty),
    formation: keep?.formation ?? "",
    formDirty: Boolean(keep?.formDirty),
  };
  const match = playerLineupSession.matchId
    ? state().matches.find((m) => m.id === playerLineupSession.matchId)
    : null;
  const side = match
    ? match.homeTeamId === player.teamId
      ? "home"
      : match.awayTeamId === player.teamId
        ? "away"
        : null
    : null;
  if (!side) {
    playerLineupSession.matchId = "";
    playerLineupSession.slots = null;
    playerLineupSession.dirty = false;
  } else if (!playerLineupSession.dirty || !playerLineupSession.slots) {
    playerLineupSession.slots = padLineupSlots11(match.lineups?.[side]);
    if (!playerLineupSession.formDirty) {
      const stored = String(side === "away" ? match.formation?.[1] : match.formation?.[0] ?? "").trim();
      playerLineupSession.formation = isFormationUnset(stored) ? "" : stored;
    }
  }
  renderPlayerLineupSection();
}

function selectPlayerLineupMatch(matchId) {
  const sess = playerLineupSession;
  const player = sess?.playerId ? state().players.find((p) => p.id === sess.playerId) : null;
  if (!sess || !player || !matchId) return;
  if (sess.matchId === matchId && sess.slots) {
    renderPlayerLineupSection();
    return;
  }
  const match = state().matches.find((m) => m.id === matchId);
  const side = match
    ? match.homeTeamId === player.teamId
      ? "home"
      : match.awayTeamId === player.teamId
        ? "away"
        : null
    : null;
  if (!match || !side) return toast("That fixture is not this player’s club");
  sess.matchId = matchId;
  sess.slots = padLineupSlots11(match.lineups?.[side]);
  sess.dirty = false;
  sess.formDirty = false;
  const stored = String(side === "away" ? match.formation?.[1] : match.formation?.[0] ?? "").trim();
  sess.formation = isFormationUnset(stored) ? "" : stored;
  renderPlayerLineupSection();
}

function placePlayerOnLineupSlot(index) {
  const sess = playerLineupSession;
  const player = sess?.playerId ? state().players.find((p) => p.id === sess.playerId) : null;
  const match = sess?.matchId ? state().matches.find((m) => m.id === sess.matchId) : null;
  if (!sess || !player || !match || !sess.slots) return;
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i >= LINEUP_SLOTS) return;
  const side = match.homeTeamId === player.teamId ? "home" : match.awayTeamId === player.teamId ? "away" : null;
  if (!side) return;
  const formation =
    String(sess.formation || (side === "away" ? match.formation?.[1] : match.formation?.[0]) || "").trim();
  const formTags = getLineupFormationTags(formation || (side === "away" ? "4-3-3" : "4-2-3-1"));
  const cur = sess.slots[i];
  const occupied = Boolean(cur && String(cur.name ?? "").trim());
  const existingIdx = indexOfPlayerInLineupSlots(sess.slots, player.teamId, player);
  if (occupied && existingIdx !== i) {
    return toast("That slot is filled — pick an empty one or swap in Matchweek");
  }
  if (existingIdx === i) return;
  if (existingIdx < 0 && namedLineupCount(sess.slots) >= LINEUP_SLOTS) {
    return toast("XI is full — swap in Matchweek");
  }
  const prev = existingIdx >= 0 ? sess.slots[existingIdx] : null;
  const tag =
    String(prev?.tag ?? "").trim() ||
    formTags[i] ||
    canonicalPlayingRole(player.role) ||
    player.role ||
    "CM";
  const next = { ...playerLineupSlotFromRoster(player, tag) };
  if (prev) {
    if (prev.minutes != null && prev.minutes !== "") next.minutes = prev.minutes;
    if (prev.yellow) next.yellow = true;
    if (prev.red) next.red = true;
    next.captain = matchLineupSlotIsCaptain(prev);
  }
  if (existingIdx >= 0) sess.slots[existingIdx] = null;
  sess.slots[i] = next;
  sess.dirty = true;
  renderPlayerLineupSection();
}

function updatePlayerLineupTag(tag) {
  const sess = playerLineupSession;
  const player = sess?.playerId ? state().players.find((p) => p.id === sess.playerId) : null;
  if (!sess || !player || !sess.slots) return;
  const idx = indexOfPlayerInLineupSlots(sess.slots, player.teamId, player);
  if (idx < 0) return;
  const next = String(tag ?? "").trim();
  sess.slots[idx] = { ...sess.slots[idx], tag: next || sess.slots[idx].tag || "CM" };
  sess.dirty = true;
}

function applyPlayerLineupCaptain(on) {
  const sess = playerLineupSession;
  const player = sess?.playerId ? state().players.find((p) => p.id === sess.playerId) : null;
  if (!sess || !player || !sess.slots) return;
  const idx = indexOfPlayerInLineupSlots(sess.slots, player.teamId, player);
  if (idx < 0) return;
  const want = !!on;
  sess.slots = sess.slots.map((slot, i) => {
    if (!slot || !String(slot.name ?? "").trim()) return slot;
    const next = { ...slot, name: stripCaptainSuffix(slot.name) };
    if (i === idx) next.captain = want;
    else if (want) next.captain = false;
    return next;
  });
  sess.dirty = true;
}

function applyPlayerLineupFormation(value) {
  const sess = playerLineupSession;
  if (!sess) return;
  sess.formation = String(value ?? "").trim();
  sess.formDirty = true;
  sess.dirty = true;
}

function readPlayerLineupFormationFromDom() {
  const preset = $("#playerLineupFormPreset");
  const custom = $("#playerLineupForm");
  if (!preset) return String(playerLineupSession?.formation ?? "").trim();
  if (preset.value === "__custom__") return String(custom?.value ?? "").trim();
  return String(preset.value ?? "").trim();
}

function syncPlayerLineupToMatch() {
  const sess = playerLineupSession;
  const player = sess?.playerId ? state().players.find((p) => p.id === sess.playerId) : null;
  const match = sess?.matchId ? state().matches.find((m) => m.id === sess.matchId) : null;
  if (!sess || !player || !match || !sess.slots) return toast("Pick a match first");
  const side = match.homeTeamId === player.teamId ? "home" : match.awayTeamId === player.teamId ? "away" : null;
  if (!side) return toast("That fixture is not this player’s club");
  const pendingForm = readPlayerLineupFormationFromDom();
  if (pendingForm) applyPlayerLineupFormation(pendingForm);
  const idx = indexOfPlayerInLineupSlots(sess.slots, player.teamId, player);
  const storedForm = String(side === "away" ? match.formation?.[1] : match.formation?.[0] ?? "").trim();
  const formToWrite = isFormationUnset(pendingForm) ? "" : pendingForm;
  const formChanged = Boolean(formToWrite) && formToWrite !== storedForm;
  if (idx < 0 && !formToWrite) {
    return toast("Pick an empty slot to add this player, or set a formation first");
  }
  const capBox = $("#playerLineupCap");
  if (capBox && idx >= 0) applyPlayerLineupCaptain(capBox.checked);
  const next = JSON.parse(JSON.stringify(match));
  if (idx >= 0) {
    next.lineups = { ...(next.lineups || {}) };
    next.lineups.home = Array.isArray(next.lineups.home) ? next.lineups.home : [];
    next.lineups.away = Array.isArray(next.lineups.away) ? next.lineups.away : [];
    next.lineups[side] = lineupSlotsForSave(sess.slots);
  }
  if (formToWrite) {
    const forms = [
      String(match.formation?.[0] ?? "").trim() || "—",
      String(match.formation?.[1] ?? "").trim() || "—",
    ];
    forms[side === "away" ? 1 : 0] = formToWrite;
    next.formation = forms;
  }
  FCDataStore.upsertMatch(next);
  syncToAppArrays();
  sess.slots = padLineupSlots11(next.lineups?.[side] ?? sess.slots);
  sess.formation = formToWrite || sess.formation || "";
  sess.formDirty = false;
  sess.dirty = false;
  renderPlayerLineupSection();
  const bits = [];
  if (idx >= 0) {
    const tag = String(sess.slots[idx]?.tag ?? "").trim() || "—";
    const cap = matchLineupSlotIsCaptain(sess.slots[idx]) ? " · C" : "";
    bits.push(`${stripCaptainSuffix(player.name)} ${tag}${cap}`);
  }
  if (formChanged || (formToWrite && isFormationUnset(storedForm))) bits.push(formToWrite);
  toast(bits.length ? `Lineup synced · ${bits.join(" · ")}` : "Lineup synced");
}

function bindPlayerLineupSection() {
  const root = $("#playerLineupSection");
  if (!root || root.dataset.bound === "1") return;
  root.dataset.bound = "1";
  root.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const fix = t.closest("[data-player-xi-match]");
    if (fix && root.contains(fix)) {
      selectPlayerLineupMatch(fix.getAttribute("data-player-xi-match") || "");
      return;
    }
    const slot = t.closest("[data-player-xi-slot]");
    if (slot && root.contains(slot)) {
      placePlayerOnLineupSlot(Number(slot.getAttribute("data-player-xi-slot")));
      return;
    }
    if (t.closest("#btnPlayerLineupSync")) syncPlayerLineupToMatch();
  });
  root.addEventListener("input", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.classList.contains("player-lineup-tag")) updatePlayerLineupTag(t.value);
    if (t.id === "playerLineupForm") applyPlayerLineupFormation(t.value);
  });
  root.addEventListener("change", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.classList.contains("player-lineup-tag")) {
      updatePlayerLineupTag(t.value);
      renderPlayerLineupSection();
      return;
    }
    if (t.classList.contains("player-lineup-cap") || t.id === "playerLineupCap") {
      applyPlayerLineupCaptain(t.checked);
      renderPlayerLineupSection();
      return;
    }
    if (t.id === "playerLineupFormPreset") {
      if (t.value === "__custom__") {
        $("#playerLineupForm")?.classList.remove("admin-hidden");
        $("#playerLineupForm")?.focus();
        applyPlayerLineupFormation($("#playerLineupForm")?.value || "");
        return;
      }
      applyPlayerLineupFormation(t.value);
      renderPlayerLineupSection();
      return;
    }
    if (t.id === "playerLineupForm") {
      applyPlayerLineupFormation(t.value);
      renderPlayerLineupSection();
    }
  });
}

function capturePlayerFormDraft() {
  return {
    editId: $("#playerEditId")?.value || "",
    number: $("#playerNumber")?.value || "",
    name: $("#playerName")?.value || "",
    pitch: $("#playerDisplayLastName")?.value || "",
    pitchAuto: $("#playerDisplayLastName")?.dataset.auto || "",
    captain: !!$("#playerCaptain")?.checked,
    pos: $("#playerPos")?.value || "",
    posTouched: $("#playerPos")?.dataset.touched || "",
    role: $("#playerRole")?.value || "",
    nat: $("#playerNat")?.value || "",
    flag: $("#playerFlag")?.value || "",
    flagAuto: $("#playerFlag")?.dataset.auto || "",
    ig: $("#playerInstagram")?.value || "",
    club: $("#playerClub")?.value || "",
  };
}

function playerFormIsDirty() {
  const d = capturePlayerFormDraft();
  if (d.editId) return true;
  return Boolean(
    d.number.trim() ||
      d.name.trim() ||
      d.pitch.trim() ||
      d.captain ||
      d.pos ||
      d.role.trim() ||
      d.nat.trim() ||
      d.flag.trim() ||
      d.ig.trim() ||
      d.club.trim(),
  );
}

function rememberPlayerFormIfDirty() {
  playerFormDraft = playerFormIsDirty() ? capturePlayerFormDraft() : null;
}

function restorePlayerFormDraft() {
  const d = playerFormDraft;
  if (!d) return;
  playerFormDraft = null;
  if (d.editId) {
    const still = state().players.some((p) => p.id === d.editId);
    if (still) {
      $("#playerEditId").value = d.editId;
      const title = $("#playerFormTitle");
      if (title) title.textContent = "Edit player";
    }
  }
  if ($("#playerNumber")) $("#playerNumber").value = d.number;
  if ($("#playerName")) $("#playerName").value = d.name;
  const pitch = $("#playerDisplayLastName");
  if (pitch) {
    pitch.value = d.pitch;
    pitch.dataset.auto = d.pitchAuto || (d.pitch ? "0" : "1");
  }
  if ($("#playerCaptain")) $("#playerCaptain").checked = d.captain;
  const pos = $("#playerPos");
  if (pos) {
    pos.value = d.pos;
    pos.dataset.touched = d.posTouched || (d.pos ? "1" : "");
  }
  if ($("#playerRole")) $("#playerRole").value = d.role;
  if ($("#playerNat")) $("#playerNat").value = d.nat;
  const flag = $("#playerFlag");
  if (flag) {
    flag.value = d.flag;
    flag.dataset.auto = d.flagAuto || (d.flag ? "0" : "1");
  }
  if ($("#playerInstagram")) $("#playerInstagram").value = d.ig;
  if ($("#playerClub")) $("#playerClub").value = d.club;
}

function squadCaptainName(teamId, exceptId) {
  const captain = playersForTeam(teamId).find((p) => rosterPlayerIsCaptain(p) && p.id !== exceptId);
  return captain ? stripCaptainSuffix(captain.name) : "";
}

function refreshPlayerFormFieldHints() {
  const teamId = $("#playerTeam")?.value || "";
  const editId = $("#playerEditId")?.value || "";
  const numberNote = $("#playerNumberNote");
  const numberInput = $("#playerNumber");
  if (numberNote && numberInput) {
    const parsed = parseOptionalJerseyNumber(numberInput.value);
    numberNote.classList.remove("mw-field-note--warn");
    numberInput.classList.remove("is-invalid");
    if (!parsed.ok) {
      numberNote.textContent = parsed.error;
      numberNote.classList.add("mw-field-note--warn");
      numberInput.classList.add("is-invalid");
    } else if (parsed.number == null) {
      numberNote.textContent = "Leave blank for now — you can set the shirt number later.";
    } else {
      const taken = playersForTeam(teamId).find(
        (p) => Number(p.number) === parsed.number && p.id !== editId,
      );
      if (taken) {
        numberNote.textContent = `#${parsed.number} is already ${stripCaptainSuffix(taken.name)}.`;
        numberNote.classList.add("mw-field-note--warn");
        numberInput.classList.add("is-invalid");
      } else {
        numberNote.textContent = `#${parsed.number} is free on this squad.`;
      }
    }
  }

  const pitchNote = $("#playerPitchNote");
  const pitchInput = $("#playerDisplayLastName");
  if (pitchNote && pitchInput) {
    const len = pitchInput.value.trim().length;
    const auto = pitchInput.dataset.auto === "1" && len > 0;
    pitchNote.textContent = auto
      ? `Filled from the last name · ${len}/20. Edit it if the pitch should show a shorter name.`
      : `Shown on pitch lineups. Blank = auto from last name. ${len}/20.`;
  }

  const captainNote = $("#playerCaptainNote");
  if (captainNote) {
    const checked = !!$("#playerCaptain")?.checked;
    const other = squadCaptainName(teamId, editId);
    captainNote.classList.toggle("mw-field-note--warn", checked && !!other);
    captainNote.textContent =
      checked && other
        ? `This replaces ${other} as club captain.`
        : "Only one captain per team. Others are cleared automatically.";
  }

  const roleInput = $("#playerRole");
  const roleNote = $("#playerRoleNote");
  const posNote = $("#playerPosNote");
  if (roleInput && roleNote) {
    const raw = roleInput.value.trim();
    const role = canonicalPlayingRole(raw);
    const mapped = posForPlayingRole(role);
    roleNote.classList.remove("mw-field-note--warn");
    if (!raw) {
      roleNote.textContent = "Specific spot — used for default squad sort order. ST saves as CF, CDM as DM, CAM as AM.";
    } else if (raw.toUpperCase().replace(/\s+/g, "") !== role) {
      roleNote.textContent = `${raw.toUpperCase()} saves as ${role}${mapped ? ` · ${mapped}` : ""}.`;
    } else if (mapped) {
      roleNote.textContent = `${role} sits in ${mapped}. Squad sort uses this role.`;
    } else {
      roleNote.textContent = "Custom role kept as typed. Pick a position group so the public filter still works.";
      roleNote.classList.add("mw-field-note--warn");
    }
  }
  if (posNote) {
    const pos = $("#playerPos")?.value || "";
    const labels = { GK: "Goalkeeper", DF: "Defence", MF: "Midfield", FW: "Attack" };
    posNote.textContent = pos
      ? `${labels[pos] || pos} — public squad filter uses this group.`
      : "Broad line: goalkeeper, defence, midfield, or attack.";
  }

  const igNote = $("#playerInstagramNote");
  const igInput = $("#playerInstagram");
  if (igNote && igInput) {
    const raw = igInput.value.trim();
    igNote.classList.remove("mw-field-note--warn");
    if (!raw) {
      igNote.textContent = "Shows an Instagram icon on the public player profile when set.";
    } else {
      const ig = typeof normalizeInstagramUrl === "function" ? normalizeInstagramUrl(raw) : "";
      if (!ig) {
        igNote.textContent = "Use @username or an instagram.com link.";
        igNote.classList.add("mw-field-note--warn");
      } else {
        const handle = ig.replace(/^https:\/\/www\.instagram\.com\/|\/$/g, "");
        igNote.textContent = `Saves as @${handle}.`;
      }
    }
  }
}

function applyPlayingRoleToPosition() {
  const roleInput = $("#playerRole");
  const pos = $("#playerPos");
  if (!roleInput || !pos) return;
  const canonical = canonicalPlayingRole(roleInput.value);
  if (canonical && canonical !== roleInput.value.trim()) roleInput.value = canonical;
  const mapped = posForPlayingRole(canonical);
  if (mapped && pos.dataset.touched !== "1") pos.value = mapped;
  refreshPlayerFormFieldHints();
}

function fillPitchLabelFromName({ force = false } = {}) {
  const nameInput = $("#playerName");
  const pitchInput = $("#playerDisplayLastName");
  if (!nameInput || !pitchInput) return;
  const max = typeof DISPLAY_LAST_NAME_MAX === "number" ? DISPLAY_LAST_NAME_MAX : 20;
  const derive =
    typeof deriveLastNameFromFullName === "function"
      ? deriveLastNameFromFullName
      : (name) => {
          const clean = typeof stripCaptainSuffix === "function" ? stripCaptainSuffix(name) : String(name ?? "");
          const parts = String(clean).split(/\s+/).filter(Boolean);
          return parts.length > 1 ? parts[parts.length - 1] : clean;
        };
  const suggested = String(derive(nameInput.value) ?? "").trim().slice(0, max);
  if (!suggested) {
    if (pitchInput.dataset.auto === "1") pitchInput.value = "";
    if (force) toast("Enter a player name first");
    return;
  }
  const empty = !pitchInput.value.trim();
  const wasAuto = pitchInput.dataset.auto === "1";
  if (force || empty || wasAuto) {
    pitchInput.value = suggested;
    pitchInput.dataset.auto = "1";
    if (force) {
      pitchInput.classList.remove("is-filled");
      void pitchInput.offsetWidth;
      pitchInput.classList.add("is-filled");
      pitchInput.focus();
      window.setTimeout(() => pitchInput.classList.remove("is-filled"), 900);
      toast(`Pitch label · ${suggested}`);
    }
  }
}

function setupPlayerFlagAuto() {
  const nat = $("#playerNat");
  const flag = $("#playerFlag");
  const hint = $("#playerFlagHint");
  const preview = $("#playerFlagPreview");
  if (!nat || !flag || typeof NationalityFlags === "undefined") return;

  NationalityFlags.learnFromPlayers(state().players);

  const updatePreview = () => {
    if (preview) preview.textContent = flag.value.trim() || "—";
  };

  const applyFlagFromNationality = (force) => {
    const n = nat.value.trim();
    const suggested = NationalityFlags.getFlag(n);
    const flagEmpty = !flag.value.trim();
    const wasAuto = flag.dataset.auto === "1";

    if (suggested && (force || flagEmpty || wasAuto)) {
      flag.value = suggested;
      flag.dataset.auto = "1";
    } else if (!suggested && wasAuto) {
      flag.value = "";
      flag.dataset.auto = "0";
    }

    updatePreview();

    if (!hint) return;
    if (!n) {
      hint.textContent = "Type nationality — flag fills automatically when known.";
      hint.classList.remove("player-flag-hint--warn");
    } else if (suggested && flag.dataset.auto === "1") {
      hint.textContent = `Auto-filled ${suggested} — change flag manually anytime.`;
      hint.classList.remove("player-flag-hint--warn");
    } else if (suggested) {
      hint.textContent = `Known: ${suggested} — click Fill or edit flag manually.`;
      hint.classList.remove("player-flag-hint--warn");
    } else {
      hint.textContent = "Not in database — enter flag emoji manually (e.g. 🇮🇹).";
      hint.classList.add("player-flag-hint--warn");
    }
  };

  nat.addEventListener("input", () => applyFlagFromNationality(false));
  nat.addEventListener("change", () => applyFlagFromNationality(true));
  flag.addEventListener("input", () => {
    if (flag.value.trim()) flag.dataset.auto = "0";
    updatePreview();
  });
  $("#btnFillFlag")?.addEventListener("click", () => applyFlagFromNationality(true));

  applyFlagFromNationality(false);
}

function bindPlayerRowDragSort() {
  const tbody = $("#playersSortTbody");
  if (!tbody) return;

  let draggedId = null;

  for (const row of tbody.querySelectorAll(".player-sort-row")) {
    row.addEventListener("dragstart", (e) => {
      draggedId = row.getAttribute("data-player-id");
      row.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", draggedId ?? "");
      }
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("is-dragging");
      draggedId = null;
      tbody.querySelectorAll(".player-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    });
  }

  tbody.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".player-sort-row");
    if (!target || !draggedId || target.getAttribute("data-player-id") === draggedId) return;

    const dragged = tbody.querySelector(`[data-player-id="${CSS.escape(draggedId)}"]`);
    if (!dragged) return;

    tbody.querySelectorAll(".player-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) tbody.insertBefore(dragged, target);
    else tbody.insertBefore(dragged, target.nextSibling);
  });

  tbody.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".player-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  const persistOrder = () => {
    const teamId = playerTeamFilter;
    if (!teamId) return;
    const ids = [...tbody.querySelectorAll(".player-sort-row")]
      .map((r) => r.getAttribute("data-player-id"))
      .filter(Boolean);
    FCDataStore.reorderTeamPlayers(teamId, ids);
    syncToAppArrays();
    toast("Player order saved");
    tbody.querySelectorAll(".player-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
  };

  tbody.addEventListener("drop", (e) => {
    e.preventDefault();
    persistOrder();
  });

  bindPlayerRowTouchSort(tbody, persistOrder);
}

/** Touch-based reordering for mobile (iOS Safari etc.), where HTML5 drag events don't fire. */
function bindPlayerRowTouchSort(tbody, persistOrder) {
  let dragRow = null;
  let moved = false;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".player-sort-row") : null;
  };

  for (const handle of tbody.querySelectorAll(".player-drag-handle")) {
    handle.addEventListener(
      "touchstart",
      (e) => {
        dragRow = handle.closest(".player-sort-row");
        moved = false;
        if (dragRow) dragRow.classList.add("is-dragging");
      },
      { passive: true },
    );
  }

  tbody.addEventListener(
    "touchmove",
    (e) => {
      if (!dragRow) return;
      e.preventDefault();
      moved = true;
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === dragRow) return;

      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) tbody.insertBefore(dragRow, target);
      else tbody.insertBefore(dragRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!dragRow) return;
    dragRow.classList.remove("is-dragging");
    if (moved) persistOrder();
    dragRow = null;
    moved = false;
  };

  tbody.addEventListener("touchend", endTouch);
  tbody.addEventListener("touchcancel", endTouch);
}

function bindPlayers() {
  if (playersViewMode === "squad") bindPlayerRowDragSort();
  bindClubMatchPosBoard();

  document.querySelectorAll("[data-players-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-players-view") === "squad" ? "squad" : "overview";
      if (next === playersViewMode) return;
      if (!confirmLeaveMatchPosWorkspace()) return;
      if (matchPosWorkspaceDirty()) {
        playerMatchPosDirty = false;
        clubMatchPosDirty = false;
      }
      rememberPlayerFormIfDirty();
      playersViewMode = next;
      if (playersViewMode === "squad" && !playerTeamFilter) {
        const teams = teamsForLeague(leagueFilter);
        playerTeamFilter = teams[0]?.id || "";
      }
      renderPanel();
    });
  });

  document.querySelectorAll("[data-players-pos-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-players-pos-filter") || "all";
      playersPosFilter = playersPosFilter === next && next !== "all" ? "all" : next;
      renderPanel();
    });
  });

  document.querySelectorAll("[data-players-ig-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playersIgGapOnly = !playersIgGapOnly;
      renderPanel();
    });
  });

  $("#playersOverviewClubFilter")?.addEventListener("change", (e) => {
    playersOverviewClubFilter = e.target.value || "";
    renderPanel();
  });

  $("#btnScrollAddPlayer")?.addEventListener("click", () => {
    $("#playerFormCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#playerName")?.focus();
  });

  document.querySelectorAll("[data-open-player-squad]").forEach((btn) => {
    btn.addEventListener("click", () => {
      rememberPlayerFormIfDirty();
      const teamId = btn.getAttribute("data-open-player-squad") || "";
      const focusId = btn.getAttribute("data-focus-player") || "";
      if (!teamId) return;
      playersViewMode = "squad";
      playerTeamFilter = teamId;
      playerSearchQuery = "";
      playersPosFilter = "all";
      playersIgGapOnly = false;
      clearTmSyncState();
      renderPanel();
      if (focusId) {
        const editBtn = document.querySelector(`[data-edit-player="${CSS.escape(focusId)}"]`);
        editBtn?.click();
      }
    });
  });

  $("#playerRosterSearch")?.addEventListener("input", (e) => {
    playerSearchQuery = e.target.value;
    applyPlayerRosterSearch();
  });

  $("#btnClearPlayerSearch")?.addEventListener("click", () => {
    playerSearchQuery = "";
    const input = $("#playerRosterSearch");
    if (input) input.value = "";
    applyPlayerRosterSearch();
    input?.focus();
  });

  applyPlayerRosterSearch();

  $("#btnAutoArrange")?.addEventListener("click", () => {
    const teamId = playerTeamFilter;
    if (!teamId) return;
    const ids = playersForTeam(teamId)
      .slice()
      .sort((a, b) => {
        const roleCmp = playerRoleRank(a) - playerRoleRank(b);
        if (roleCmp !== 0) return roleCmp;
        return Number(a.number) - Number(b.number) || String(a.name).localeCompare(b.name);
      })
      .map((p) => p.id);
    if (!ids.length) return;
    FCDataStore.reorderTeamPlayers(teamId, ids);
    syncToAppArrays();
    toast("Squad arranged by position");
    renderPanel();
  });

  $("#btnSortByNumber")?.addEventListener("click", () => {
    const teamId = playerTeamFilter;
    if (!teamId) return;
    const ids = playersForTeam(teamId)
      .slice()
      .sort((a, b) => {
        const numA = Number(a.number);
        const numB = Number(b.number);
        const hasA = Number.isFinite(numA);
        const hasB = Number.isFinite(numB);
        if (hasA && hasB && numA !== numB) return numA - numB;
        if (hasA !== hasB) return hasA ? -1 : 1;
        return String(a.name).localeCompare(b.name);
      })
      .map((p) => p.id);
    if (!ids.length) return;
    FCDataStore.reorderTeamPlayers(teamId, ids);
    syncToAppArrays();
    toast("Squad sorted by jersey number");
    renderPanel();
  });

  $("#btnFillPitchLabel")?.addEventListener("click", () => {
    fillPitchLabelFromName({ force: true });
    refreshPlayerFormFieldHints();
  });

  $("#playerName")?.addEventListener("input", () => {
    fillPitchLabelFromName({ force: false });
    refreshPlayerFormFieldHints();
  });

  $("#playerName")?.addEventListener("change", () => {
    const nameInput = $("#playerName");
    if (nameInput && playerNameMarksCaptain(nameInput.value)) {
      nameInput.value = stripCaptainSuffix(nameInput.value);
      if ($("#playerCaptain")) $("#playerCaptain").checked = true;
    }
    fillPitchLabelFromName({ force: false });
    refreshPlayerFormFieldHints();
  });

  $("#btnResetClubMatchPositions")?.addEventListener("click", () => resetClubMatchPositions(playerTeamFilter));
  $("#btnFillBlankPitchLabels")?.addEventListener("click", () => {
    const teamId = playerTeamFilter;
    if (!teamId) return toast("Choose a team first");
    const max =
      typeof DISPLAY_LAST_NAME_MAX === "number" ? DISPLAY_LAST_NAME_MAX : 20;
    const derive =
      typeof deriveLastNameFromFullName === "function"
        ? deriveLastNameFromFullName
        : (name) => {
            const clean = stripCaptainSuffix(name);
            const parts = clean.split(/\s+/).filter(Boolean);
            return parts.length > 1 ? parts[parts.length - 1] : clean;
          };
    const roster = playersForTeam(teamId);
    let filled = 0;
    for (const p of roster) {
      if (String(p.displayLastName ?? "").trim()) continue;
      const label = String(derive(p.name) ?? "").trim().slice(0, max);
      if (!label) continue;
      FCDataStore.upsertPlayer({ ...p, displayLastName: label });
      filled += 1;
    }
    if (!filled) {
      toast("Every player already has a pitch label (or no name to derive)");
      return;
    }
    syncToAppArrays();
    toast(`Filled ${filled} pitch label${filled === 1 ? "" : "s"}`);
    renderPanel();
  });

  $("#playerTeamFilter")?.addEventListener("change", (e) => {
    rememberPlayerFormIfDirty();
    playerTeamFilter = e.target.value;
    playerSearchQuery = "";
    clearTmSyncState();
    if (playerTransferPickId && !playersForTeam(playerTeamFilter).some((p) => p.id === playerTransferPickId)) {
      playerTransferPickId = "";
    }
    renderPanel();
  });

  $("#playerTeam")?.addEventListener("change", (e) => {
    rememberPlayerFormIfDirty();
    playerTeamFilter = e.target.value;
    playerTransferPickId = "";
    playerSearchQuery = "";
    clearTmSyncState();
    renderPanel();
  });

  const tmTeam = state().teams.find((t) => t.id === playerTeamFilter);
  bindTransfermarktSync(tmTeam);

  $("#playerTransferPick")?.addEventListener("change", (e) => {
    playerTransferPickId = e.target.value;
  });

  $("#btnExecuteTransfer")?.addEventListener("click", () => {
    const fromTeamId = playerTeamFilter;
    const playerId = $("#playerTransferPick")?.value;
    const toTeamId = $("#playerTransferDest")?.value;
    if (!fromTeamId) return toast("Choose a team first");
    if (!playerId) return alert("Choose a player to transfer.");
    if (!toTeamId) return alert("Choose a destination club.");
    const p = state().players.find((x) => x.id === playerId);
    if (!p) return alert("Player not found.");
    const fromName = state().teams.find((t) => t.id === fromTeamId)?.name ?? fromTeamId;
    const toName = state().teams.find((t) => t.id === toTeamId)?.name ?? toTeamId;
    const histN =
      typeof FCDataStore.countPlayerMatchPositionsFor === "function"
        ? FCDataStore.countPlayerMatchPositionsFor(playerId)
        : (state().playerMatchPositions ?? []).filter((row) => row.playerId === playerId).length;
    if (
      !confirm(
        `Transfer ${p.name} from ${fromName} to ${toName}?\n\n` +
          `• Current club becomes ${toName}\n` +
          `• Removed from ${fromName}'s roster and all squad depth charts\n` +
          `• Player ID stays the same\n` +
          `• ${histN} match-position record${histN === 1 ? "" : "s"} kept (club history not rewritten)`,
      )
    ) {
      return;
    }
    const r = FCDataStore.transferPlayer(playerId, toTeamId, { fromTeamId });
    if (!r.ok) return alert(r.error);
    syncToAppArrays();
    playerTransferPickId = "";
    playerTeamFilter = toTeamId;
    toast(
      `${p.name} → ${toName}` +
        (r.positionRecordsKept ? ` · ${r.positionRecordsKept} position record${r.positionRecordsKept === 1 ? "" : "s"} preserved` : ""),
    );
    renderPanel();
  });

  document.querySelectorAll("[data-transfer-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playerTransferPickId = btn.getAttribute("data-transfer-player");
      const pick = $("#playerTransferPick");
      if (pick) pick.value = playerTransferPickId;
      $("#playerTransferCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      $("#playerTransferDest")?.focus();
    });
  });

  const pitchEl = $("#playerDisplayLastName");
  if (pitchEl && pitchEl.dataset.pitchBound !== "1") {
    pitchEl.dataset.pitchBound = "1";
    pitchEl.addEventListener("input", () => {
      pitchEl.dataset.auto = "0";
      refreshPlayerFormFieldHints();
    });
  }

  restorePlayerFormDraft();
  bindPlayerLineupSection();
  const restoredEditId = $("#playerEditId")?.value;
  if (restoredEditId) {
    const restoredPlayer = state().players.find((x) => x.id === restoredEditId);
    if (restoredPlayer) openPlayerLineupSection(restoredPlayer);
    else {
      playerLineupSession = null;
      renderPlayerMatchPositions();
      renderPlayerLineupSection();
    }
  } else {
    playerLineupSession = null;
    renderPlayerMatchPositions();
    renderPlayerLineupSection();
  }
  setupPlayerFlagAuto();
  refreshPlayerFormFieldHints();

  $("#playerNumber")?.addEventListener("input", () => refreshPlayerFormFieldHints());
  $("#playerCaptain")?.addEventListener("change", () => refreshPlayerFormFieldHints());
  $("#playerInstagram")?.addEventListener("input", () => refreshPlayerFormFieldHints());
  $("#playerPos")?.addEventListener("change", () => {
    const pos = $("#playerPos");
    if (pos) pos.dataset.touched = pos.value ? "1" : "";
    refreshPlayerFormFieldHints();
  });
  $("#playerRole")?.addEventListener("change", () => applyPlayingRoleToPosition());
  $("#playerRole")?.addEventListener("blur", () => applyPlayingRoleToPosition());
  $("#playerRole")?.addEventListener("input", () => refreshPlayerFormFieldHints());

  $("#btnSavePlayer")?.addEventListener("click", () => {
    const teamId = $("#playerTeam").value;
    const parsedNum = parseOptionalJerseyNumber($("#playerNumber")?.value);
    if (!parsedNum.ok) return alert(parsedNum.error);
    const number = parsedNum.number;
    const name = stripCaptainSuffix($("#playerName").value.trim());
    if (!teamId || !name) return alert("Team and name required");
    const pos = String($("#playerPos")?.value || "").trim().toUpperCase();
    if (!["GK", "DF", "MF", "FW"].includes(pos)) return alert("Choose a position group: GK, DF, MF, or FW");
    const role = canonicalPlayingRole($("#playerRole")?.value);
    if (
      number != null &&
      playersForTeam(teamId).some((p) => Number(p.number) === number && p.id !== $("#playerEditId").value)
    ) {
      return alert(`Jersey #${number} is already used on this squad`);
    }
    const sameName = playersForTeam(teamId).find(
      (p) =>
        p.id !== $("#playerEditId").value &&
        stripCaptainSuffix(p.name).localeCompare(name, undefined, { sensitivity: "base" }) === 0,
    );
    if (sameName && !confirm(`${name} is already on this squad. Save another player with the same name?`)) return;
    const editId = $("#playerEditId").value;
    const id = editId || FCDataStore.makePlayerId(teamId, number, name);
    const existing = state().players.find((x) => x.id === id);
    let sortOrder = existing?.sortOrder;
    if (!editId) {
      const maxOrder = playersForTeam(teamId).reduce((m, p) => Math.max(m, p.sortOrder ?? -1), -1);
      sortOrder = maxOrder + 1;
    }
    const isCaptain = !!$("#playerCaptain")?.checked;
    const playerPayload = {
      id,
      teamId,
      name,
      displayLastName: $("#playerDisplayLastName")?.value?.trim().slice(0, 20) ?? "",
      pos,
      role,
      flag: $("#playerFlag").value.trim(),
      nationality: $("#playerNat").value.trim(),
      sortOrder,
      captain: isCaptain,
    };
    if (number != null) playerPayload.number = number;
    else playerPayload.number = null;
    if (teamId.startsWith("worldcup_")) {
      playerPayload.club = $("#playerClub")?.value.trim() || undefined;
    }
    const igRaw = $("#playerInstagram")?.value?.trim() ?? "";
    const ig = normalizeInstagramUrl(igRaw);
    if (igRaw && !ig) return alert("Invalid Instagram — use @username or a full instagram.com link.");
    playerPayload.instagram = ig;
    if (ig) playerPayload.instagramNone = false;
    FCDataStore.upsertPlayer(playerPayload);
    syncToAppArrays();
    playerFormDraft = null;
    playerLineupSession = null;
    toast("Player saved");
    renderPanel();
  });

  document.querySelectorAll("[data-edit-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = state().players.find((x) => x.id === btn.getAttribute("data-edit-player"));
      if (!p) return;
      const currentId = $("#playerEditId")?.value || "";
      if (matchPosWorkspaceDirty() && currentId !== p.id) {
        if (!confirm("You have unsaved match-position edits. Continue without saving?")) return;
        playerMatchPosDirty = false;
        clubMatchPosDirty = false;
      }
      if (p.teamId) playerTeamFilter = p.teamId;
      $("#playerEditId").value = p.id;
      $("#playerFormTitle").textContent = "Edit player";
      $("#playerTeam").value = p.teamId;
      $("#playerNumber").value = hasJerseyNumber(p.number) ? p.number : "";
      $("#playerName").value = stripCaptainSuffix(p.name);
      if ($("#playerDisplayLastName")) {
        $("#playerDisplayLastName").value = p.displayLastName ?? "";
        $("#playerDisplayLastName").dataset.auto = p.displayLastName ? "0" : "1";
      }
      if ($("#playerCaptain")) $("#playerCaptain").checked = rosterPlayerIsCaptain(p);
      $("#playerPos").value = ["GK", "DF", "MF", "FW"].includes(String(p.pos || "").toUpperCase())
        ? String(p.pos).toUpperCase()
        : "";
      $("#playerPos").dataset.touched = $("#playerPos").value ? "1" : "";
      $("#playerRole").value = p.role ?? "";
      $("#playerNat").value = p.nationality ?? "";
      if ($("#playerClub")) $("#playerClub").value = p.club ?? "";
      if ($("#playerInstagram")) $("#playerInstagram").value = p.instagram ?? "";
      const flagEl = $("#playerFlag");
      if (flagEl) {
        flagEl.value = p.flag ?? "";
        flagEl.dataset.auto = p.flag ? "0" : "1";
      }
      setupPlayerFlagAuto();
      refreshPlayerFormFieldHints();
      openPlayerLineupSection(p);
      $("#playerFormCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  document.querySelectorAll("[data-del-player]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-player");
      const player = state().players.find((x) => x.id === id);
      if (!id || !player) return;
      const snapshot = JSON.parse(JSON.stringify(player));
      const label = stripCaptainSuffix(snapshot.name) || "Player";
      const histN =
        typeof FCDataStore.countPlayerMatchPositionsFor === "function"
          ? FCDataStore.countPlayerMatchPositionsFor(id)
          : (state().playerMatchPositions ?? []).filter((row) => row.playerId === id).length;
      if (
        !confirm(
          `Remove ${label} from the active roster?\n\n` +
            `They leave the club squad and squad depth charts.\n` +
            (histN
              ? `${histN} historical match-position record${histN === 1 ? "" : "s"} will be kept (not deleted).\n`
              : "") +
            `Match lineups are not deleted.`,
        )
      ) {
        return;
      }
      FCDataStore.removePlayer(id);
      if (playerTransferPickId === id) playerTransferPickId = "";
      syncToAppArrays();
      renderPanel();
      toast(`${label} removed${histN ? ` · ${histN} history record${histN === 1 ? "" : "s"} kept` : ""}`, {
        actionLabel: "Undo",
        ms: 7000,
        onAction: () => {
          FCDataStore.upsertPlayer(snapshot);
          syncToAppArrays();
          toast(`${label} restored`);
          renderPanel();
        },
      });
    });
  });
}

function bindMatches() {
  if (activeTab !== "matches") return;

  $("#btnMatchesBackWeeks")?.addEventListener("click", () => {
    matchesBrowseWeek = null;
    renderPanel();
  });

  document.querySelectorAll("[data-matches-week]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const week = Number(btn.getAttribute("data-matches-week"));
      if (!Number.isInteger(week) || week < 1) return;
      matchesBrowseWeek = week;
      renderPanel();
    });
  });

  document.querySelectorAll("[data-delete-mw]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const week = Number(btn.getAttribute("data-delete-mw"));
      if (!Number.isInteger(week) || week < 1) return;
      const list = matchesForBrowseWeek(leagueFilter, week).filter((m) => m.matchday === `MW ${week}`);
      const n = list.length;
      if (!n) {
        toast(`Matchweek ${week} has no fixtures to delete`);
        return;
      }
      if (
        !confirm(
          `Delete entire Matchweek ${week}?\n\nThis removes ${n} fixture${n === 1 ? "" : "s"} (scores, goals, and lineups) for ${leagues().find((l) => l.id === leagueFilter)?.name ?? leagueFilter}.\n\nThis cannot be undone.`,
        )
      ) {
        return;
      }
      const result = deleteEntireMatchweek(leagueFilter, week);
      if (!result.ok) return toast("Could not delete matchweek");
      toast(
        result.removed
          ? `Deleted Matchweek ${week} · ${result.removed} fixture${result.removed === 1 ? "" : "s"} removed`
          : `Matchweek ${week} had nothing to delete`,
      );
      matchesBrowseWeek = null;
      renderPanel();
    });
  });

  document.querySelectorAll("[data-open-mw-week]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const week = Number(btn.getAttribute("data-open-mw-week"));
      openMatchesInMatchweek(week > 0 ? week : matchesBrowseWeek || 1);
    });
  });

  document.querySelectorAll("[data-open-mw-match]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const matchId = btn.getAttribute("data-open-mw-match");
      const m = state().matches.find((x) => x.id === matchId);
      if (!m) return;
      const week =
        typeof parseMatchweekNumber === "function"
          ? parseMatchweekNumber(m.matchday)
          : Number(String(m.matchday ?? "").match(/MW\s*(\d+)/i)?.[1]);
      openMatchesInMatchweek(week > 0 ? week : matchesBrowseWeek || 1, matchId);
    });
  });
}

function readWorldCupGroupsFromDom() {
  const groupIds =
    typeof WORLD_CUP_GROUP_IDS !== "undefined"
      ? WORLD_CUP_GROUP_IDS
      : "ABCDEFGHIJKL".split("");
  const groupSize = typeof WORLD_CUP_GROUP_SIZE !== "undefined" ? WORLD_CUP_GROUP_SIZE : 4;
  const seen = new Set();

  return groupIds.map((gid) => {
    const tbody = $(`#wcGroup${gid} tbody`);
    const rows = [];
    if (!tbody) {
      return { id: gid, rows: Array.from({ length: groupSize }, (_, i) => [i + 1, "", 0]) };
    }
    tbody.querySelectorAll("tr").forEach((tr, i) => {
      if (i >= groupSize) return;
      const club = tr.querySelector(".st-club")?.value.trim() ?? "";
      if (club) {
        if (seen.has(club)) return;
        seen.add(club);
      }
      rows.push([
        Number(tr.querySelector(".st-rk")?.value) || i + 1,
        club,
        Number(tr.querySelector(".st-pts")?.value) || 0,
      ]);
    });
    while (rows.length < groupSize) rows.push([rows.length + 1, "", 0]);
    return { id: gid, rows: rows.slice(0, groupSize) };
  });
}

function renumberStandingsRows() {
  const list = $("#standingsList");
  if (!list) return;
  [...list.querySelectorAll(".st-row")].forEach((row, index) => {
    const rk = index + 1;
    const input = row.querySelector(".st-rk");
    if (input) input.value = String(rk);
    row.setAttribute("data-i", String(index));
    row.classList.remove("st-card--gold", "st-card--silver", "st-card--bronze");
    const tier = standingsRankTierClass(rk);
    if (tier) row.classList.add(tier);
  });
}

function bindStandingsRowDragSort() {
  const list = $("#standingsList");
  if (!list || list.dataset.stDragBound === "1") return;
  list.dataset.stDragBound = "1";

  let draggedKey = null;
  let touchRow = null;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".st-sort-row") : null;
  };

  list.addEventListener("dragstart", (e) => {
    const handle = e.target.closest(".player-drag-handle");
    if (!handle || !list.contains(handle)) return;
    const row = handle.closest(".st-sort-row");
    if (!row) return;
    draggedKey = row.getAttribute("data-st-row-key");
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedKey ?? "");
    }
  });

  list.addEventListener("dragend", () => {
    list.querySelector(".st-sort-row.is-dragging")?.classList.remove("is-dragging");
    draggedKey = null;
    list.querySelectorAll(".st-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    renumberStandingsRows();
  });

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".st-sort-row");
    if (!target || !draggedKey || target.getAttribute("data-st-row-key") === draggedKey) return;

    const dragged = list.querySelector(`[data-st-row-key="${CSS.escape(draggedKey)}"]`);
    if (!dragged) return;

    list.querySelectorAll(".st-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(dragged, target);
    else list.insertBefore(dragged, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".st-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    list.querySelectorAll(".st-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    renumberStandingsRows();
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      const handle = e.target.closest(".player-drag-handle");
      if (!handle || !list.contains(handle)) return;
      touchRow = handle.closest(".st-sort-row");
      touchRow?.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchRow) return;
      e.preventDefault();
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === touchRow) return;
      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) list.insertBefore(touchRow, target);
      else list.insertBefore(touchRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchRow) return;
    touchRow.classList.remove("is-dragging");
    touchRow = null;
    list.querySelectorAll(".st-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    renumberStandingsRows();
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function bindStandings() {
  if (leagueFilter === "worldcup") {
    $("#btnSaveStandings")?.addEventListener("click", () => {
      FCDataStore.setStandings(leagueFilter, { groups: readWorldCupGroupsFromDom(), rows: [] });
      syncToAppArrays();
      toast("World Cup group standings saved");
    });
    return;
  }

  $("#btnAddStandRow")?.addEventListener("click", () => {
    const list = $("#standingsList");
    if (!list) return;
    const teams = teamsForLeague(leagueFilter);
    const i = list.querySelectorAll(".st-row").length;
    list.querySelector(".standings-empty-list")?.remove();
    const key = `st-row-${Date.now()}`;
    list.insertAdjacentHTML("beforeend", standingsRowHtml(i + 1, "", 0, i, teams).replace(
      /data-st-row-key="[^"]*"/,
      `data-st-row-key="${key}"`,
    ));
    bindStandDel();
    bindStandingsClubChange();
    bindStandingsRankChange();
    renumberStandingsRows();
  });

  function readStandings() {
    const list = $("#standingsList");
    if (!list) return [];
    renumberStandingsRows();
    return Array.from(list.querySelectorAll(".st-row")).map((row, index) => [
      index + 1,
      row.querySelector(".st-club")?.value.trim() ?? "",
      Number(row.querySelector(".st-pts")?.value) || 0,
    ]);
  }

  $("#btnSaveStandings")?.addEventListener("click", () => {
    FCDataStore.setStandings(leagueFilter, readStandings());
    syncToAppArrays();
    toast("Standings saved");
  });

  $("#btnTmStandingsFetch")?.addEventListener("click", () => refreshTransfermarktStandings());

  bindStandDel();
  bindStandingsClubChange();
  bindStandingsRankChange();
  bindStandingsRowDragSort();
}

function bindStandingsRankChange() {
  document.querySelectorAll(".st-rk").forEach((input) => {
    if (input.dataset.stRkBound === "1") return;
    input.dataset.stRkBound = "1";
    input.addEventListener("change", () => {
      const row = input.closest(".st-row");
      if (!row) return;
      row.classList.remove("st-card--gold", "st-card--silver", "st-card--bronze");
      const tier = standingsRankTierClass(input.value);
      if (tier) row.classList.add(tier);
    });
  });
}

function bindStandingsClubChange() {
  document.querySelectorAll(".st-club").forEach((sel) => {
    if (sel.dataset.stClubBound === "1") return;
    sel.dataset.stClubBound = "1";
    sel.addEventListener("change", () => {
      const row = sel.closest(".st-row");
      const crestEl = row?.querySelector("[data-st-crest]");
      if (!crestEl) return;
      const teams = teamsForLeague(leagueFilter);
      const team = standingsTeamForClub(sel.value, teams);
      crestEl.innerHTML = adminTeamCrestHtml(team);
      const rk = Number(row.querySelector(".st-rk")?.value) || 0;
      row.classList.remove("st-card--gold", "st-card--silver", "st-card--bronze");
      const tier = standingsRankTierClass(rk);
      if (tier) row.classList.add(tier);
    });
  });
}

function bindStandDel() {
  document.querySelectorAll(".st-del").forEach((btn) => {
    if (btn.dataset.stDelBound === "1") return;
    btn.dataset.stDelBound = "1";
    btn.addEventListener("click", () => {
      btn.closest(".st-row")?.remove();
      const list = $("#standingsList");
      if (list && !list.querySelector(".st-row")) {
        list.innerHTML = standingsEmptyListHtml();
      } else {
        renumberStandingsRows();
      }
    });
  });
}

function refreshScorerPlayerCell(row, clubName) {
  const cell = row?.querySelector(".sc-player-cell");
  if (!cell) return;
  const teamId = teamIdForClubName(leagueFilter, clubName);
  cell.innerHTML = `<label class="sc-field-label">Player</label>${scorersPlayerSelectHtml(teamId, "")}`;
  const crestEl = row?.querySelector("[data-sc-crest]");
  if (crestEl) {
    const teams = teamsForLeague(leagueFilter);
    crestEl.innerHTML = adminTeamCrestHtml(standingsTeamForClub(clubName, teams));
  }
}

function updateScorerGoalsMeter(input) {
  const row = input?.closest(".sc-row");
  if (!row) return;
  const meter = row.querySelector(".sc-goals-meter__fill");
  if (!meter) return;
  const max = Math.max(
    Number(input.dataset.scMax) || 0,
    ...[...document.querySelectorAll("#scorersList .sc-goals")].map((el) => Number(el.value) || 0),
  );
  const goals = Number(input.value) || 0;
  const pct = max > 0 ? Math.round((goals / max) * 100) : 0;
  meter.style.width = `${pct}%`;
  document.querySelectorAll("#scorersList .sc-goals").forEach((el) => {
    el.dataset.scMax = String(max);
    const m = el.closest(".sc-row")?.querySelector(".sc-goals-meter__fill");
    if (m && el !== input) {
      const g = Number(el.value) || 0;
      m.style.width = max > 0 ? `${Math.round((g / max) * 100)}%` : "0%";
    }
  });
}

function bindMatchLogTallyDrag() {
  const list = $("#matchLogTallyList");
  if (!list) return;

  let draggedId = null;

  for (const row of list.querySelectorAll(".matchlog-tally-row.player-sort-row")) {
    row.addEventListener("dragstart", (e) => {
      draggedId = row.getAttribute("data-tally-key");
      row.classList.add("is-dragging");
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", draggedId ?? "");
      }
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("is-dragging");
      draggedId = null;
      list.querySelectorAll(".matchlog-tally-row").forEach((r) => r.classList.remove("is-drag-over"));
    });
  }

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".matchlog-tally-row.player-sort-row");
    if (!target || !draggedId || target.getAttribute("data-tally-key") === draggedId) return;

    const dragged = list.querySelector(`[data-tally-key="${CSS.escape(draggedId)}"]`);
    if (!dragged) return;

    list.querySelectorAll(".matchlog-tally-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(dragged, target);
    else list.insertBefore(dragged, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".matchlog-tally-row");
    if (row) row.classList.remove("is-drag-over");
  });

  const persistOrder = () => {
    const teamId = matchLogTeamFilter;
    if (!teamId) return;
    const ids = [...list.querySelectorAll(".matchlog-tally-row.player-sort-row")]
      .map((r) => r.getAttribute("data-tally-key"))
      .filter(Boolean);
    if (!ids.length) return;
    savePositionTallyOrder(leagueFilter, teamId, ids);
    toast("Position count order saved");
    list.querySelectorAll(".matchlog-tally-row").forEach((r) => r.classList.remove("is-drag-over"));
  };

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    persistOrder();
  });

  bindPlayerRowTouchSort(list, persistOrder);
}

function bindMatchLogTallyCounts() {
  const block = $(".matchlog-tally-block");
  if (!block) return;
  block.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !t.classList.contains("ml-tally-count")) return;
    const row = t.closest(".matchlog-tally-row");
    const key = row?.getAttribute("data-tally-key");
    const teamId = matchLogTeamFilter;
    if (!key || !teamId) return;
    savePositionTallyCounted(leagueFilter, teamId, key, t.checked);
    toast(t.checked ? "Included in position counts" : "Removed from position counts");
    renderPanel();
  });
}

function bindMatchLogTallyDetails() {
  const block = $(".matchlog-tally-block");
  if (!block || block.dataset.tallyDetailBound) return;
  block.dataset.tallyDetailBound = "1";
  block.addEventListener("click", (e) => {
    const btn = e.target.closest(".matchlog-tally-open");
    if (!btn || !block.contains(btn)) return;
    e.preventDefault();
    const row = btn.closest(".matchlog-tally-row");
    const detail = row?.querySelector(".matchlog-tally-detail");
    if (!detail) return;
    const open = detail.hasAttribute("hidden");
    block.querySelectorAll(".matchlog-tally-detail").forEach((el) => el.setAttribute("hidden", ""));
    block.querySelectorAll(".matchlog-tally-open").forEach((el) => {
      el.setAttribute("aria-expanded", "false");
      el.closest(".matchlog-tally-row")?.classList.remove("is-open");
    });
    if (open) {
      detail.removeAttribute("hidden");
      btn.setAttribute("aria-expanded", "true");
      row.classList.add("is-open");
    }
  });
}

function bindMatchLog() {
  if (activeTab !== "matchlog") return;

  $("#matchLogTeam")?.addEventListener("change", () => {
    matchLogTeamFilter = $("#matchLogTeam")?.value ?? "";
    renderPanel();
  });

  $("#matchLogWeek")?.addEventListener("change", () => {
    matchLogWeek = Number($("#matchLogWeek")?.value) || 1;
    renderPanel();
  });

  bindMatchLogTallyDrag();
  bindMatchLogTallyCounts();
  bindMatchLogTallyDetails();

  const body = $("#matchLogBody");
  const setMatchLogRowXi = (row, on) => {
    const box = row?.querySelector(".ml-inxi");
    if (!box) return;
    box.checked = on;
    row.querySelectorAll(".ml-pos, .ml-mins, .ml-yc, .ml-rc").forEach((el) => {
      el.disabled = !on;
    });
    if (!on) {
      const pos = row.querySelector(".ml-pos");
      if (pos) pos.value = "";
    }
  };

  body?.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement) || !t.classList.contains("ml-inxi")) return;
    const row = t.closest(".matchlog-row");
    if (!row) return;
    setMatchLogRowXi(row, t.checked);
  });

  $("#btnMatchLogClearXi")?.addEventListener("click", () => {
    body?.querySelectorAll(".matchlog-row").forEach((row) => setMatchLogRowXi(row, false));
    toast("Cleared XI ticks");
  });

  $("#btnMatchLogFillPos")?.addEventListener("click", () => {
    let filled = 0;
    for (const row of body?.querySelectorAll(".matchlog-row") ?? []) {
      if (!row.querySelector(".ml-inxi")?.checked) continue;
      const pos = row.querySelector(".ml-pos");
      if (!pos || pos.value.trim()) continue;
      const p = state().players.find((x) => x.id === row.getAttribute("data-player-id"));
      const tag = String(p?.role || p?.pos || "").trim().toUpperCase();
      if (!tag) continue;
      pos.value = tag;
      filled += 1;
    }
    toast(filled ? `Filled ${filled} empty Pos` : "No empty Pos on checked XI");
  });

  $("#btnSaveMatchLog")?.addEventListener("click", () => {
    const teamId = matchLogTeamFilter;
    const week = matchLogWeek;
    const match = findTeamMatchForWeek(leagueFilter, teamId, week);
    const side = matchLogSideForTeam(match, teamId);
    if (!match || !side) {
      alert("No fixture to save for this team and matchweek.");
      return;
    }

    const prevLineup = cloneLineupSlots(match.lineups?.[side] ?? []);
    const next = [];
    const seen = new Set();

    // Keep previous XI order for still-checked players
    for (const slot of prevLineup) {
      const p = findRosterPlayerForLineupSlot(teamId, slot);
      if (!p?.id) continue;
      const row = body?.querySelector(`.matchlog-row[data-player-id="${CSS.escape(p.id)}"]`);
      if (!row?.querySelector(".ml-inxi")?.checked) continue;
      const tag = row.querySelector(".ml-pos")?.value.trim() || slot.tag || p.role || p.pos || "";
      const minsRaw = row.querySelector(".ml-mins")?.value;
      const minutesNum = Number(minsRaw);
      const entry = {
        tag,
        number: p.number,
        name: stripCaptainSuffix(p.name),
        flag: p.flag ?? "",
        nationality: p.nationality ?? "",
        captain: !!slot.captain || playerNameMarksCaptain(p.name),
      };
      if (minsRaw !== "" && minsRaw != null && Number.isFinite(minutesNum)) {
        entry.minutes = Math.max(0, Math.min(120, Math.trunc(minutesNum)));
      }
      if (row.querySelector(".ml-yc")?.checked) entry.yellow = true;
      if (row.querySelector(".ml-rc")?.checked) entry.red = true;
      next.push(entry);
      seen.add(p.id);
    }

    // Newly checked players (not in previous XI)
    for (const row of body?.querySelectorAll(".matchlog-row") ?? []) {
      const pid = row.getAttribute("data-player-id");
      if (!pid || seen.has(pid)) continue;
      if (!row.querySelector(".ml-inxi")?.checked) continue;
      const p = state().players.find((x) => x.id === pid);
      if (!p) continue;
      const tag = row.querySelector(".ml-pos")?.value.trim() || p.role || p.pos || "";
      const minsRaw = row.querySelector(".ml-mins")?.value;
      const minutesNum = Number(minsRaw);
      const entry = {
        tag,
        number: p.number,
        name: stripCaptainSuffix(p.name),
        flag: p.flag ?? "",
        nationality: p.nationality ?? "",
        captain: playerNameMarksCaptain(p.name),
      };
      if (minsRaw !== "" && minsRaw != null && Number.isFinite(minutesNum)) {
        entry.minutes = Math.max(0, Math.min(120, Math.trunc(minutesNum)));
      }
      if (row.querySelector(".ml-yc")?.checked) entry.yellow = true;
      if (row.querySelector(".ml-rc")?.checked) entry.red = true;
      next.push(entry);
      seen.add(pid);
    }

    const lineups = {
      home: match.lineups?.home ?? [],
      away: match.lineups?.away ?? [],
      [side]: next,
    };
    const saved = { ...match, lineups };
    FCDataStore.upsertMatch(saved);
    const posN = seedMatchPositionsFromSavedLineups(saved);
    syncToAppArrays();
    const posBit =
      posN > 0
        ? ` · ${posN} position${posN === 1 ? "" : "s"} seeded`
        : posN < 0
          ? ` · ${-posN} stale lineup position${-posN === 1 ? "" : "s"} cleared`
          : "";
    toast(`Match log saved · MW ${week}${posBit}`);
    renderPanel();
  });
}

function bindScorers() {
  const list = $("#scorersList");

  $("#btnAddScorerRow")?.addEventListener("click", () => {
    if (!list) return;
    const teams = teamsForLeague(leagueFilter);
    const i = list.querySelectorAll(".sc-row").length;
    const maxGoals = Math.max(
      0,
      ...[...list.querySelectorAll(".sc-goals")].map((el) => Number(el.value) || 0),
    );
    list.querySelector(".scorers-empty-list")?.remove();
    list.insertAdjacentHTML("beforeend", renderScorerRowHtml("", "", 0, i, teams, maxGoals));
    bindScorerDel();
  });

  list?.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement) || !t.classList.contains("sc-club")) return;
    refreshScorerPlayerCell(t.closest(".sc-row"), t.value);
  });

  list?.addEventListener("input", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement) || !t.classList.contains("sc-goals")) return;
    updateScorerGoalsMeter(t);
  });

  $("#btnTmScorersFetch")?.addEventListener("click", () => refreshTransfermarktScorers());

  $("#btnSyncScorersFromMatches")?.addEventListener("click", () => {
    if (typeof topScorerRowsFromMatches !== "function") {
      alert("Live scorer aggregation is not available. Refresh the page.");
      return;
    }
    const live = topScorerRowsFromMatches(leagueFilter, 50);
    const rows = live.map((r) => [r.name, r.club, r.value]);
    FCDataStore.setTopScorers(leagueFilter, rows);
    syncToAppArrays();
    toast(`Synced ${rows.length} scorer${rows.length === 1 ? "" : "s"} from matches`);
    renderPanel();
  });

  $("#btnSaveScorers")?.addEventListener("click", () => {
    const rows = Array.from(list?.querySelectorAll(".sc-row") ?? []).map((row) => [
      row.querySelector(".sc-name")?.value.trim() ?? "",
      row.querySelector(".sc-club")?.value.trim() ?? "",
      Number(row.querySelector(".sc-goals")?.value) || 0,
    ]);
    FCDataStore.setTopScorers(leagueFilter, rows);
    syncToAppArrays();
    toast("Top scorers saved");
  });

  bindScorerDel();
}

function bindScorerDel() {
  document.querySelectorAll(".sc-del").forEach((btn) => {
    if (btn.dataset.scDelBound === "1") return;
    btn.dataset.scDelBound = "1";
    btn.addEventListener("click", () => {
      btn.closest(".sc-row")?.remove();
      const list = $("#scorersList");
      if (list && !list.querySelector(".sc-row")) {
        list.innerHTML = scorersEmptyListHtml();
      }
    });
  });
}

function bindTransferRosterActions() {
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    const list = $(`#${section.tableId}`);
    const mode = section.key;
    const isIncoming = transferDirectionIncoming(mode);

    list?.querySelectorAll(".transfers-card").forEach((row) => syncTransferRosterBtn(row, transferTeamFilter, mode));

    if (!list || list.dataset.trRosterBound === "1") continue;
    list.dataset.trRosterBound = "1";
    list.addEventListener("input", (e) => {
      if (!(e.target instanceof HTMLElement)) return;
      const row = e.target.closest(".transfers-card");
      if (!row) return;
      if (e.target.classList.contains("tr-player")) {
        closeTransferSquadForm(row);
        syncTransferRosterBtn(row, transferTeamFilter, mode);
      }
      if (
        e.target.classList.contains("tr-player") ||
        e.target.classList.contains("tr-from") ||
        e.target.classList.contains("tr-to") ||
        e.target.classList.contains("tr-fee") ||
        e.target.classList.contains("tr-date")
      ) {
        syncTransferCardSummary(row);
      }
      if (e.target.classList.contains("tr-fee")) {
        const val = e.target.value.trim().toLowerCase();
        e.target.closest(".tr-fee-field")?.querySelectorAll(".tr-fee-preset").forEach((btn) => {
          const preset = String(btn.getAttribute("data-fee") ?? "").toLowerCase();
          btn.classList.toggle("is-active", Boolean(preset) && preset === val);
        });
      }
    });
    // Date pickers often commit on change rather than input in some browsers
    list.addEventListener("change", (e) => {
      if (!(e.target instanceof HTMLElement)) return;
      if (!e.target.classList.contains("tr-date") && !e.target.classList.contains("tr-fee")) return;
      const row = e.target.closest(".transfers-card");
      if (!row) return;
      syncTransferCardSummary(row);
    });
    list.addEventListener("click", (e) => {
      const foldBtn = e.target instanceof Element ? e.target.closest(".transfers-card__fold") : null;
      if (foldBtn) {
        const card = foldBtn.closest(".transfers-card");
        if (!card) return;
        const nextFolded = !card.classList.contains("is-folded");
        setTransferCardFolded(card, nextFolded);
        if (!nextFolded) queueMicrotask(() => transferCardQuery(card, ".tr-player")?.focus?.());
        return;
      }

      const confirmBtn = e.target instanceof Element ? e.target.closest(".tr-squad-confirm") : null;
      if (confirmBtn) {
        const row = confirmBtn.closest(".transfers-card");
        const name = transferCardInputValue(row, ".tr-player");
        const ok = addTransferPlayerToSquad(transferTeamFilter, name, readTransferSquadDetails(row));
        if (ok) {
          closeTransferSquadForm(row);
          syncTransferRosterBtn(row, transferTeamFilter, mode);
          syncTransferCardSummary(row);
        }
        return;
      }

      const cancelBtn = e.target instanceof Element ? e.target.closest(".tr-squad-cancel") : null;
      if (cancelBtn) {
        closeTransferSquadForm(cancelBtn.closest(".transfers-card"));
        return;
      }

      const feePreset = e.target instanceof Element ? e.target.closest(".tr-fee-preset") : null;
      if (feePreset) {
        const card = feePreset.closest(".transfers-card");
        const feeInput = feePreset.closest(".tr-fee-field")?.querySelector(".tr-fee");
        if (feeInput) {
          feeInput.value = feePreset.getAttribute("data-fee") ?? "";
          feePreset.closest(".tr-fee-field")?.querySelectorAll(".tr-fee-preset").forEach((btn) => {
            btn.classList.toggle("is-active", btn === feePreset);
          });
          syncTransferCardSummary(card);
        }
        return;
      }

      const selector = isIncoming ? ".tr-add-squad" : ".tr-remove-squad";
      const btn = e.target instanceof Element ? e.target.closest(selector) : null;
      if (!btn || btn.disabled) return;
      const row = btn.closest(".transfers-card");
      const name = transferCardInputValue(row, ".tr-player");
      if (isIncoming) {
        openTransferSquadForm(row, transferTeamFilter);
      } else {
        removeTransferPlayerFromSquad(transferTeamFilter, name);
        syncTransferRosterBtn(row, transferTeamFilter, mode);
      }
    });
  }
}

function bindTransferRowDragSort(listSelector) {
  const list = $(listSelector);
  if (!list || list.dataset.trDragBound === "1") return;
  list.dataset.trDragBound = "1";

  let draggedRow = null;
  let touchRow = null;

  const rowFromPoint = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.closest(".tr-sort-row") : null;
  };

  const finishDrag = () => {
    if (draggedRow) draggedRow.classList.remove("is-dragging");
    draggedRow = null;
    list.querySelectorAll(".tr-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    stashTransferEditsFromDom();
  };

  list.addEventListener("dragstart", (e) => {
    const handle = e.target.closest(".player-drag-handle");
    if (!handle) return;
    const row = handle.closest(".tr-sort-row");
    if (!row) return;
    draggedRow = row;
    row.classList.add("is-dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", row.getAttribute("data-tr-sort-key") ?? "");
    }
  });

  list.addEventListener("dragend", finishDrag);

  list.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
    const target = e.target.closest(".tr-sort-row");
    if (!target || !draggedRow || target === draggedRow) return;

    list.querySelectorAll(".tr-sort-row").forEach((r) => r.classList.remove("is-drag-over"));
    target.classList.add("is-drag-over");

    const rect = target.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    if (before) list.insertBefore(draggedRow, target);
    else list.insertBefore(draggedRow, target.nextSibling);
  });

  list.addEventListener("dragleave", (e) => {
    const row = e.target.closest(".tr-sort-row");
    if (row) row.classList.remove("is-drag-over");
  });

  list.addEventListener("drop", (e) => {
    e.preventDefault();
    finishDrag();
  });

  list.addEventListener(
    "touchstart",
    (e) => {
      const handle = e.target.closest(".player-drag-handle");
      if (!handle || !list.contains(handle)) return;
      touchRow = handle.closest(".tr-sort-row");
      touchRow?.classList.add("is-dragging");
    },
    { passive: true },
  );

  list.addEventListener(
    "touchmove",
    (e) => {
      if (!touchRow) return;
      e.preventDefault();
      const touch = e.touches[0];
      const target = rowFromPoint(touch.clientX, touch.clientY);
      if (!target || target === touchRow) return;

      const rect = target.getBoundingClientRect();
      const before = touch.clientY < rect.top + rect.height / 2;
      if (before) list.insertBefore(touchRow, target);
      else list.insertBefore(touchRow, target.nextSibling);
    },
    { passive: false },
  );

  const endTouch = () => {
    if (!touchRow) return;
    touchRow.classList.remove("is-dragging");
    touchRow = null;
    stashTransferEditsFromDom();
  };

  list.addEventListener("touchend", endTouch);
  list.addEventListener("touchcancel", endTouch);
}

function bindTransferDel() {
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    const list = $(`#${section.tableId}`);
    if (!list || list.dataset.trDelBound === "1") continue;
    list.dataset.trDelBound = "1";
    list.addEventListener("click", (e) => {
      const btn = e.target instanceof Element ? e.target.closest(".tr-del") : null;
      if (!btn) return;
      const card = btn.closest(".transfers-card");
      card?.remove();
      if (list && !list.querySelector(".transfers-card")) {
        list.innerHTML = `<div class="transfers-empty-row" role="status"><span class="transfers-empty-msg">No ${esc(section.title.toLowerCase())} yet — use <strong>${esc(section.btnLabel)}</strong> below.</span></div>`;
      }
    });
  }
}

function readTransfersTable(tableId, dir, clubName) {
  const list = $(tableId);
  if (!list) return [];
  const isIncoming = transferDirectionIncoming(dir);
  const showFee = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === dir)?.showFee !== false;
  return Array.from(list.querySelectorAll(".transfers-card"))
    .map((tr, i) => {
      // Prefer the visible panel (manual vs DB); ignore unfinished DB-picker cards with no player name
      const player = transferCardInputValue(tr, ".tr-player");
      if (!player) return null;
      const otherClub = transferCardInputValue(tr, isIncoming ? ".tr-from" : ".tr-to");
      const fee = showFee ? transferCardInputValue(tr, ".tr-fee") : "";
      const dateRaw = transferCardInputValue(tr, ".tr-date");
      const date = transferDateFromInputValue(dateRaw) || dateRaw || undefined;
      const id =
        tr.getAttribute("data-id")?.trim() ||
        `${leagueFilter}_${dir}_${FCDataStore.slugify(player || "row")}_${i}`;
      const playerId = tr.getAttribute("data-player-id")?.trim() || undefined;
      const eventId = tr.getAttribute("data-event-id")?.trim() || undefined;
      const row = {
        id,
        player,
        club: clubName,
        otherClub,
        fee: fee || undefined,
        date,
      };
      if (playerId) row.playerId = playerId;
      if (eventId) row.eventId = eventId;
      return row;
    })
    .filter((t) => t && t.player && t.club);
}

function currentTransferEditorLists() {
  return (
    readTransfersDraftFromDom()?.lists ??
    transferListsForEditor(leagueFilter, transferTeamFilter)
  );
}

function recalculateTmTransferDiff(lists) {
  if (!tmTransferSyncState || typeof TransfermarktSync === "undefined") return;
  const tmLists = filterTmListsToWindow(
    tmTransferSyncState.tmLists,
    transferEditorWindow,
    tmTransferSyncState.season,
  );
  tmTransferSyncState.window = transferEditorWindow;
  tmTransferSyncState.diff = TransfermarktSync.compareTransferLists(lists, tmLists);
  restoreTmTransferSkipsIntoState();
}

function cloneTransferEditorLists(lists) {
  const next = {};
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    next[section.key] = [...(lists?.[section.key] ?? [])];
  }
  return next;
}

function mergeTmFieldsOntoLocal(local, tm, category) {
  const next = { ...local };
  const otherClub = String(tm?.otherClub ?? "").trim();
  if (otherClub) next.otherClub = otherClub;
  if (category !== "loanReturn" && category !== "loanRecall") {
    const fee = String(tm?.fee ?? "").trim();
    if (fee) next.fee = fee;
    else if (tm?.fee === "" || tm?.fee == null) {
      /* keep local fee when TM has none */
    }
  } else {
    delete next.fee;
  }
  const date = String(tm?.date ?? "").trim();
  if (date) next.date = tmTransferIsoToStoredDate(date) || date;
  return next;
}

function findLocalTransferIndex(list, local) {
  if (!list?.length || !local) return -1;
  const localId = String(local.id ?? "").trim();
  if (localId) {
    const byId = list.findIndex((row) => String(row?.id ?? "").trim() === localId);
    if (byId >= 0) return byId;
  }
  return list.findIndex((row) => transferPlayersMatch(row?.player, local.player));
}

function removeLocalTransferRow(list, local) {
  const idx = findLocalTransferIndex(list, local);
  if (idx < 0) return list;
  return list.filter((_, i) => i !== idx);
}

function tmTransferIsoToStoredDate(iso) {
  const s = String(iso ?? "").trim();
  if (!s) return undefined;
  return transferDateFromInputValue(s) || s;
}

function applyTmTransferAddRow(next, category, row) {
  const teamName = state().teams.find((t) => t.id === transferTeamFilter)?.name ?? "";
  next[category].push({
    id: `${leagueFilter}_${transferTeamFilter}_${category}_${FCDataStore.slugify(row.player)}_${tmTransferSeason}_${next[category].length}`,
    player: row.player,
    club: teamName,
    otherClub: row.otherClub || "",
    fee: row.fee || undefined,
    date: tmTransferIsoToStoredDate(row.date),
    ...(transferEditorWindow === "winter" ? { window: "winter" } : {}),
  });
  stashTmTransferSquadPrefill(row);
}

function commitTransferEditorLists(next, toastMsg) {
  const full = replaceTransferWindowSlice(
    fullTransferListsForTeam(leagueFilter, transferTeamFilter),
    next,
    transferEditorWindow,
  );
  transferEditsByTeam.set(transferTeamKey(leagueFilter, transferTeamFilter), full);
  recalculateTmTransferDiff(next);
  if (toastMsg) toast(toastMsg);
  renderPanel();
}

async function refreshTransfermarktTransfers() {
  const team = state().teams.find((t) => t.id === transferTeamFilter);
  if (!team) return toast("Choose a club first");
  if (typeof TransfermarktSync === "undefined" || typeof TransfermarktTeams === "undefined") {
    return toast("Transfermarkt sync module failed to load");
  }
  const clubId = TransfermarktTeams.clubIdForTeam(team);
  if (!clubId) return toast("Paste and save a Transfermarkt club link first");
  if (!tmSyncLocalProxyReady()) {
    return toast("Run serve.bat locally — Transfermarkt comparison needs the local server proxy");
  }
  const season = Number($("#tmTransferSeason")?.value ?? tmTransferSeason);
  if (!Number.isInteger(season) || season < 1900 || season > 2100) {
    return toast("Enter a valid season start year, for example 2026");
  }
  tmTransferSeason = season;
  stashTransferEditsFromDom();
  const btn = $("#btnTmTransferRefresh");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Comparing…";
  }
  try {
    const localLists = transferListsForEditor(leagueFilter, team.id);
    const result = await TransfermarktSync.fetchAndCompareTransfers(
      localLists,
      clubId,
      season,
      team.name,
    );
    tmTransferSyncState = {
      tmLists: result.tmLists,
      diff: result.diff,
      clubId,
      season,
      teamId: team.id,
      window: transferEditorWindow,
      ignoredAdd: new Set(),
      ignoredRemove: new Set(),
      ignoredUpdate: new Set(),
      ignoredMove: new Set(),
    };
    recalculateTmTransferDiff(localLists);
    const addCount = tmTransferDiffEntries("toAdd").length;
    const removeCount = tmTransferDiffEntries("toRemove").length;
    const updateCount = tmTransferDiffEntries("toUpdate").length;
    const moveCount = tmTransferDiffEntries("toReclassify").length;
    const skipped = tmTransferRemarkEntries().length;
    toast(
      addCount || removeCount || updateCount || moveCount || skipped
        ? `Transfermarkt: ${addCount} to add · ${updateCount} to sync · ${moveCount} to move · ${removeCount} to remove${skipped ? ` · ${skipped} checked aside` : ""}`
        : "Transfer lists match Transfermarkt",
    );
    renderPanel();
  } catch (err) {
    console.error(err);
    const msg = String(err?.message ?? err);
    if (looksLikeHtmlToast(msg)) {
      toast("Transfermarkt comparison only works with serve.bat on your computer");
    } else {
      toast(msg.slice(0, 180));
    }
  } finally {
    if (btn) {
      btn.disabled = !tmSyncLocalProxyReady() || !tmSyncAvailableForTeam(team);
      btn.textContent = "Compare with Transfermarkt";
    }
  }
}

function applyTmTransferSuggestion(kind, suggestionKey) {
  if (!tmTransferSyncState || !transferTeamFilter) return false;
  const sourceKind =
    kind === "add"
      ? "toAdd"
      : kind === "remove"
        ? "toRemove"
        : kind === "update"
          ? "toUpdate"
          : "toReclassify";
  const entry = tmTransferDiffEntries(sourceKind).find((item) => item.key === suggestionKey);
  if (!entry) return false;
  const next = cloneTransferEditorLists(currentTransferEditorLists());
  let msg = "";

  if (kind === "add") {
    applyTmTransferAddRow(next, entry.category, entry.row);
    msg = `${entry.row.player} added to ${transferCategoryLabel(entry.category)}`;
  } else if (kind === "remove") {
    next[entry.category] = removeLocalTransferRow(next[entry.category], entry.row);
    msg = `${entry.row.player} removed from ${transferCategoryLabel(entry.category)}`;
  } else if (kind === "update") {
    const idx = findLocalTransferIndex(next[entry.category], entry.local);
    if (idx < 0) return false;
    next[entry.category][idx] = mergeTmFieldsOntoLocal(
      next[entry.category][idx],
      entry.tm,
      entry.category,
    );
    msg = `Synced details for ${entry.local.player}`;
  } else {
    const from = entry.fromCategory;
    const to = entry.toCategory;
    next[from] = removeLocalTransferRow(next[from], entry.local);
    const moved = mergeTmFieldsOntoLocal(
      {
        id:
          entry.local?.id ||
          `${leagueFilter}_${transferTeamFilter}_${to}_${FCDataStore.slugify(entry.local.player)}_${tmTransferSeason}`,
        player: entry.local.player,
        club: entry.local.club || state().teams.find((t) => t.id === transferTeamFilter)?.name || "",
        otherClub: entry.local.otherClub || "",
        fee: entry.local.fee,
        date: entry.local.date,
      },
      entry.tm,
      to,
    );
    next[to].push(moved);
    stashTmTransferSquadPrefill({ ...entry.tm, player: entry.local.player });
    msg = `${entry.local.player} moved to ${transferCategoryLabel(to)}`;
  }

  commitTransferEditorLists(next, msg);
  return true;
}

function applyAllTmTransferAdds() {
  const entries = tmTransferVisibleEntries("toAdd");
  if (!entries.length) return;
  const next = cloneTransferEditorLists(currentTransferEditorLists());
  for (const entry of entries) applyTmTransferAddRow(next, entry.category, entry.row);
  commitTransferEditorLists(next, `Added ${entries.length} transfer${entries.length === 1 ? "" : "s"}`);
}

function applyAllTmTransferRemoves() {
  const entries = tmTransferVisibleEntries("toRemove");
  if (!entries.length) return;
  if (
    !confirm(
      `Remove ${entries.length} transfer${entries.length === 1 ? "" : "s"} that are only in Squad Central?`,
    )
  ) {
    return;
  }
  const next = cloneTransferEditorLists(currentTransferEditorLists());
  for (const entry of entries) {
    next[entry.category] = removeLocalTransferRow(next[entry.category], entry.row);
  }
  commitTransferEditorLists(
    next,
    `Removed ${entries.length} transfer${entries.length === 1 ? "" : "s"}`,
  );
}

function applyAllTmTransferSyncs() {
  const entries = tmTransferVisibleEntries("toUpdate");
  if (!entries.length) return;
  const next = cloneTransferEditorLists(currentTransferEditorLists());
  let count = 0;
  for (const entry of entries) {
    const idx = findLocalTransferIndex(next[entry.category], entry.local);
    if (idx < 0) continue;
    next[entry.category][idx] = mergeTmFieldsOntoLocal(
      next[entry.category][idx],
      entry.tm,
      entry.category,
    );
    count += 1;
  }
  commitTransferEditorLists(next, `Synced details for ${count} transfer${count === 1 ? "" : "s"}`);
}

function applyAllTmTransferMoves() {
  const entries = tmTransferVisibleEntries("toReclassify");
  if (!entries.length) return;
  const next = cloneTransferEditorLists(currentTransferEditorLists());
  let count = 0;
  for (const entry of entries) {
    const from = entry.fromCategory;
    const to = entry.toCategory;
    next[from] = removeLocalTransferRow(next[from], entry.local);
    const moved = mergeTmFieldsOntoLocal(
      {
        id:
          entry.local?.id ||
          `${leagueFilter}_${transferTeamFilter}_${to}_${FCDataStore.slugify(entry.local.player)}_${tmTransferSeason}`,
        player: entry.local.player,
        club: entry.local.club || state().teams.find((t) => t.id === transferTeamFilter)?.name || "",
        otherClub: entry.local.otherClub || "",
        fee: entry.local.fee,
        date: entry.local.date,
      },
      entry.tm,
      to,
    );
    next[to].push(moved);
    stashTmTransferSquadPrefill({ ...entry.tm, player: entry.local.player });
    count += 1;
  }
  commitTransferEditorLists(next, `Moved ${count} transfer${count === 1 ? "" : "s"}`);
}

function ignoreTmTransferSuggestion(kind, suggestionKey) {
  if (!tmTransferSyncState || !suggestionKey) return;
  const diffKind =
    kind === "add" ? "toAdd" : kind === "remove" ? "toRemove" : kind === "update" ? "toUpdate" : "toReclassify";
  tmTransferKindIgnoredSet(diffKind).add(suggestionKey);
  persistTmTransferSkipsFromState();
  toast("Checked — skip for now");
  renderPanel();
}

function undoTmTransferRemark(kind, suggestionKey) {
  if (!tmTransferSyncState || !suggestionKey) return;
  const diffKind =
    kind === "add" ? "toAdd" : kind === "remove" ? "toRemove" : kind === "update" ? "toUpdate" : "toReclassify";
  tmTransferKindIgnoredSet(diffKind).delete(suggestionKey);
  persistTmTransferSkipsFromState();
  toast("Back on the suggestion list");
  renderPanel();
}

function bindTmTransferSync() {
  const team = state().teams.find((t) => t.id === transferTeamFilter);
  $("#btnSaveTmTransferUrl")?.addEventListener("click", () => {
    const result = saveTeamTransfermarktLink(team, $("#teamTmTransferUrl")?.value);
    toast(result.message);
    if (result.ok) {
      tmTransferSyncState = null;
      tmTransferSearchQuery = "";
      tmTransferResultView = "fetch";
      renderPanel();
    }
  });
  $("#teamTmTransferUrl")?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    $("#btnSaveTmTransferUrl")?.click();
  });
  $("#tmTransferSeason")?.addEventListener("change", (e) => {
    const season = Number(e.target.value);
    if (Number.isInteger(season)) tmTransferSeason = season;
  });
  $("#btnTmTransferRefresh")?.addEventListener("click", refreshTransfermarktTransfers);
  $("#btnTmTransferAddAll")?.addEventListener("click", applyAllTmTransferAdds);
  $("#btnTmTransferRemoveAll")?.addEventListener("click", applyAllTmTransferRemoves);
  $("#btnTmTransferSyncAll")?.addEventListener("click", applyAllTmTransferSyncs);
  $("#btnTmTransferMoveAll")?.addEventListener("click", applyAllTmTransferMoves);
  $("#tmTransferSearch")?.addEventListener("input", (e) => {
    tmTransferSearchQuery = e.target.value;
    applyTmTransferSearch();
  });
  $("#btnClearTmTransferSearch")?.addEventListener("click", () => {
    tmTransferSearchQuery = "";
    const input = $("#tmTransferSearch");
    if (input) input.value = "";
    applyTmTransferSearch();
    input?.focus();
  });
  applyTmTransferSearch();
  $("#transfersTmSync")?.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const catBtn = target?.closest("[data-tm-transfer-cat]");
    if (catBtn) {
      const nextCat = catBtn.getAttribute("data-tm-transfer-cat") || "all";
      if (nextCat === tmTransferCategoryFilter) return;
      tmTransferCategoryFilter = nextCat;
      tmTransferSearchQuery = "";
      renderPanel();
      return;
    }
    const viewBtn = target?.closest("[data-tm-transfer-view]");
    if (viewBtn) {
      const next = viewBtn.getAttribute("data-tm-transfer-view") === "skip" ? "skip" : "fetch";
      if (next === tmTransferResultView) return;
      tmTransferResultView = next;
      tmTransferSearchQuery = "";
      renderPanel();
      return;
    }
    const add = target?.closest("[data-tm-transfer-add]");
    if (add) return applyTmTransferSuggestion("add", add.getAttribute("data-tm-transfer-add"));
    const remove = target?.closest("[data-tm-transfer-remove]");
    if (remove) {
      return applyTmTransferSuggestion("remove", remove.getAttribute("data-tm-transfer-remove"));
    }
    const sync = target?.closest("[data-tm-transfer-sync]");
    if (sync) return applyTmTransferSuggestion("update", sync.getAttribute("data-tm-transfer-sync"));
    const move = target?.closest("[data-tm-transfer-move]");
    if (move) return applyTmTransferSuggestion("move", move.getAttribute("data-tm-transfer-move"));
    const ignoreAdd = target?.closest("[data-tm-transfer-ignore-add]");
    if (ignoreAdd) {
      return ignoreTmTransferSuggestion(
        "add",
        ignoreAdd.getAttribute("data-tm-transfer-ignore-add"),
      );
    }
    const ignoreRemove = target?.closest("[data-tm-transfer-ignore-remove]");
    if (ignoreRemove) {
      return ignoreTmTransferSuggestion(
        "remove",
        ignoreRemove.getAttribute("data-tm-transfer-ignore-remove"),
      );
    }
    const ignoreUpdate = target?.closest("[data-tm-transfer-ignore-update]");
    if (ignoreUpdate) {
      return ignoreTmTransferSuggestion(
        "update",
        ignoreUpdate.getAttribute("data-tm-transfer-ignore-update"),
      );
    }
    const ignoreMove = target?.closest("[data-tm-transfer-ignore-move]");
    if (ignoreMove) {
      return ignoreTmTransferSuggestion(
        "move",
        ignoreMove.getAttribute("data-tm-transfer-ignore-move"),
      );
    }
    const undo = target?.closest("[data-tm-transfer-undo]");
    if (undo) {
      return undoTmTransferRemark(
        undo.getAttribute("data-tm-transfer-undo-kind"),
        undo.getAttribute("data-tm-transfer-undo"),
      );
    }
  });
}

function alignTmTransferDiffToEditorWindow() {
  if (!tmTransferSyncState || !transferTeamFilter) return;
  recalculateTmTransferDiff(transferListsForEditor(leagueFilter, transferTeamFilter));
}

function bindTransfers() {
  document.querySelectorAll("[data-transfer-window]").forEach((btn) => {
    if (btn.dataset.trWindowBound === "1") return;
    btn.dataset.trWindowBound = "1";
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-transfer-window") === "winter" ? "winter" : "summer";
      if (next === transferEditorWindow) return;
      stashTransferEditsFromDom();
      transferEditorWindow = next;
      tmTransferSearchQuery = "";
      alignTmTransferDiffToEditorWindow();
      renderPanel();
    });
  });

  const teamSel = $("#transferTeamFilter");
  if (teamSel && teamSel.dataset.trBound !== "1") {
    teamSel.dataset.trBound = "1";
    teamSel.addEventListener("change", (e) => {
      stashTransferEditsFromDom();
      const nextTeamId = e.target.value;
      clearTransferEditsForTeam(leagueFilter, nextTeamId);
      transferTeamFilter = nextTeamId;
      tmTransferSyncState = null;
      tmTransferSearchQuery = "";
      tmTransferResultView = "fetch";
      renderPanel();
    });
  }

  document.querySelectorAll("[data-sort-transfers]").forEach((btn) => {
    if (btn.dataset.trDateSortBound === "1") return;
    btn.dataset.trDateSortBound = "1";
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-sort-transfers");
      const section = ADMIN_TRANSFER_SECTIONS.find((s) => s.key === key);
      if (!section || !transferTeamFilter) return toast("Choose a club first");
      const n = sortTransferSectionByDate(section.tableId);
      if (!n) return toast(`No ${section.title.toLowerCase()} to sort`);
      if (!saveTransfersFromDom({ silent: true })) return;
      toast(`${section.title} sorted newest first and saved`);
      renderPanel();
    });
  });

  for (const section of ADMIN_TRANSFER_SECTIONS) {
    const btn = $(`#${section.btnId}`);
    if (btn && btn.dataset.trAddBound !== "1") {
      btn.dataset.trAddBound = "1";
      btn.addEventListener("click", () => {
        const list = $(`#${section.tableId}`);
        if (!list || !transferTeamFilter) return toast("Choose a club first");
        list.querySelector(".transfers-empty-row")?.remove();
        const i = list.querySelectorAll(".transfers-card").length;
        list.insertAdjacentHTML(
          "beforeend",
          transferTableRowHtml(section.key, transferTeamFilter, {}, i, { folded: false }),
        );
        const card = list.querySelector(".transfers-card:last-of-type");
        syncTransferRosterBtn(card, transferTeamFilter, section.key);
        syncTransferCardSummary(card);
        if (card?.classList.contains("transfers-card--db")) {
          setTransferCardSourceMode(card, "db");
        }
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        queueMicrotask(() => {
          if (card?.classList.contains("transfers-card--db")) {
            card.querySelector(".tr-db-league")?.focus?.();
          } else {
            card?.querySelector(".tr-player")?.focus?.();
          }
        });
      });
    }
  }

  const saveBtn = $("#btnSaveTransfers");
  if (saveBtn && saveBtn.dataset.trSaveBound !== "1") {
    saveBtn.dataset.trSaveBound = "1";
    saveBtn.addEventListener("click", () => {
      if (!transferTeamFilter) return toast("Choose a club first");
      saveTransfersFromDom();
    });
  }

  const restoreBtn = $("#btnRestoreTransfers");
  if (restoreBtn && restoreBtn.dataset.trRestoreBound !== "1") {
    restoreBtn.dataset.trRestoreBound = "1";
    restoreBtn.addEventListener("click", () => {
      if (!confirm(`Restore ${leagueName(leagueFilter)} transfers from data.json? This replaces saved transfer lists for every club in this league.`)) {
        return;
      }
      restoreLeagueTransfersFromSite(leagueFilter);
    });
  }

  bindTransferTableHandlers();
  bindTmTransferSync();
}

function bindTransferDbPickers() {
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    if (!transferSupportsDbPick(section.key)) continue;
    const list = $(`#${section.tableId}`);
    if (!list || list.dataset.trDbBound === "1") continue;
    list.dataset.trDbBound = "1";

    list.addEventListener("change", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const card = target.closest(".transfers-card");
      if (!card || !list.contains(card)) return;

      if (target.classList.contains("tr-src-mode")) {
        setTransferCardSourceMode(card, target.value === "db" ? "db" : "manual");
        if (target.value === "manual") {
          queueMicrotask(() => card.querySelector(".tr-manual-panel .tr-player")?.focus?.());
        }
        return;
      }
      if (target.classList.contains("tr-db-league")) {
        refreshTransferDbTeamSelect(card);
        refreshTransferDbDestTeamSelect(card);
        return;
      }
      if (target.classList.contains("tr-db-team")) {
        refreshTransferDbPlayerSelect(card);
        refreshTransferDbDestTeamSelect(card);
        return;
      }
      if (target.classList.contains("tr-db-dest-league")) {
        refreshTransferDbDestTeamSelect(card);
      }
    });

    list.addEventListener("click", (e) => {
      const applyBtn = e.target instanceof Element ? e.target.closest(".tr-db-apply") : null;
      if (!applyBtn) return;
      const card = applyBtn.closest(".transfers-card");
      if (!card || !list.contains(card)) return;
      applyDbLinkedTransferFromCard(card);
    });
  }
}

function bindTransferTableHandlers() {
  for (const section of ADMIN_TRANSFER_SECTIONS) {
    bindTransferRowDragSort(`#${section.tableId}`);
  }
  bindTransferDel();
  bindTransferRosterActions();
  bindTransferDbPickers();
}

const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 30_000;
const LOGIN_FAILS_KEY = "fc_admin_login_fails";
const LOGIN_LOCK_KEY = "fc_admin_login_lock";

let loginLockTimer = null;

function readLoginFails() {
  try {
    return Math.max(0, Number(sessionStorage.getItem(LOGIN_FAILS_KEY)) || 0);
  } catch {
    return 0;
  }
}

function writeLoginFails(n) {
  try {
    sessionStorage.setItem(LOGIN_FAILS_KEY, String(n));
  } catch {
    /* ignore */
  }
}

function readLoginLockUntil() {
  try {
    return Number(sessionStorage.getItem(LOGIN_LOCK_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeLoginLockUntil(ts) {
  try {
    if (ts) sessionStorage.setItem(LOGIN_LOCK_KEY, String(ts));
    else sessionStorage.removeItem(LOGIN_LOCK_KEY);
  } catch {
    /* ignore */
  }
}

function remainingLoginLockMs() {
  return Math.max(0, readLoginLockUntil() - Date.now());
}

function clearLoginThrottle() {
  writeLoginFails(0);
  writeLoginLockUntil(0);
  if (loginLockTimer) {
    clearInterval(loginLockTimer);
    loginLockTimer = null;
  }
}

function loginLockMessage(ms) {
  const s = Math.max(1, Math.ceil(ms / 1000));
  return `Too many attempts. Try again in ${s}s.`;
}

function setLoginError(msg, { shake = true } = {}) {
  const el = $("#loginError");
  const card = $("#loginCard");
  const wrap = $("#loginPinWrap");
  const input = $("#pinInput");
  if (!el) return;
  if (msg) {
    el.textContent = msg;
    el.classList.remove("admin-hidden");
    wrap?.classList.add("is-invalid");
    input?.setAttribute("aria-invalid", "true");
    if (shake) {
      card?.classList.remove("login-shake");
      void card?.offsetWidth;
      card?.classList.add("login-shake");
      setTimeout(() => card?.classList.remove("login-shake"), 500);
    }
  } else {
    el.textContent = "";
    el.classList.add("admin-hidden");
    wrap?.classList.remove("is-invalid");
    input?.removeAttribute("aria-invalid");
  }
}

function syncLoginLockoutUi() {
  const btn = $("#loginBtn");
  const ms = remainingLoginLockMs();
  if (ms <= 0) {
    btn?.removeAttribute("disabled");
    if (loginLockTimer) {
      clearInterval(loginLockTimer);
      loginLockTimer = null;
    }
    return false;
  }
  btn?.setAttribute("disabled", "true");
  setLoginError(loginLockMessage(ms), { shake: false });
  if (!loginLockTimer) {
    loginLockTimer = setInterval(() => {
      const left = remainingLoginLockMs();
      if (left <= 0) {
        clearInterval(loginLockTimer);
        loginLockTimer = null;
        clearLoginThrottle();
        btn?.removeAttribute("disabled");
        setLoginError("");
        return;
      }
      setLoginError(loginLockMessage(left), { shake: false });
    }, 250);
  }
  return true;
}

function tryLogin() {
  if (syncLoginLockoutUi()) return;
  setLoginError("");
  if (typeof FCDataStore === "undefined") {
    setLoginError("Data store failed to load. Refresh the page.");
    return;
  }
  if (!FCDataStore.getState()) {
    setLoginError("Squad data is still loading. Wait a few seconds.");
    return;
  }
  const pin = ($("#pinInput")?.value ?? "").trim();
  const btn = $("#loginBtn");
  if (!pin) {
    setLoginError("Enter your PIN.");
    $("#pinInput")?.focus();
    return;
  }
  btn?.classList.add("is-loading");
  const label = btn?.querySelector(".login-submit-text");
  if (label) label.textContent = "Signing in…";

  window.setTimeout(() => {
    if (FCDataStore.login(pin)) {
      clearLoginThrottle();
      showLogin(false);
      renderNav();
      renderPanel();
      toast("Signed in");
    } else {
      const fails = readLoginFails() + 1;
      writeLoginFails(fails);
      if (fails >= LOGIN_MAX_ATTEMPTS) {
        writeLoginLockUntil(Date.now() + LOGIN_LOCKOUT_MS);
        syncLoginLockoutUi();
      } else {
        const left = LOGIN_MAX_ATTEMPTS - fails;
        setLoginError(`Incorrect PIN. ${left} attempt${left === 1 ? "" : "s"} remaining.`);
        $("#pinInput")?.focus();
      }
    }
    btn?.classList.remove("is-loading");
    if (label) label.textContent = "Sign in";
  }, 280);
}

function initAuth() {
  const loginBtn = $("#loginBtn");
  const pinInput = $("#pinInput");
  if (!loginBtn) {
    console.error("Admin: #loginBtn not found");
    return;
  }
  loginBtn.addEventListener("click", tryLogin);
  pinInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      tryLogin();
    }
  });
  pinInput?.addEventListener("input", () => {
    if (remainingLoginLockMs() > 0) return;
    setLoginError("");
  });

  $("#pinToggle")?.addEventListener("click", () => {
    if (!pinInput) return;
    const show = pinInput.type === "password";
    pinInput.type = show ? "text" : "password";
    const toggle = $("#pinToggle");
    toggle?.querySelector(".ico-show")?.classList.toggle("admin-hidden", show);
    toggle?.querySelector(".ico-hide")?.classList.toggle("admin-hidden", !show);
    toggle?.setAttribute("aria-label", show ? "Hide PIN" : "Show PIN");
  });

  syncLoginLockoutUi();

  if ($("#loginView") && !$("#loginView").classList.contains("admin-hidden")) {
    window.setTimeout(() => pinInput?.focus(), 400);
  }
  $("#logoutBtn")?.addEventListener("click", () => {
    if (!confirmLeaveLeagueForm()) return;
    leagueFormDirty = false;
    FCDataStore.logout();
    showLogin(true);
    toast("Logged out");
  });
}

function bindAdminUrlInputTitles() {
  if (document.documentElement.dataset.adminUrlTitleBound === "1") return;
  document.documentElement.dataset.adminUrlTitleBound = "1";
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement)) return;
    if (!el.classList.contains("admin-url-input") && !el.classList.contains("players-tm-url")) return;
    el.title = el.value.trim() || el.getAttribute("placeholder") || "Paste a Transfermarkt club URL";
  });
}

function finishBoot() {
  setSeedLoading(false);
  try {
    // Drop lineup seeds left after optional XI was empty/cleared, then seed from current XIs.
    if (typeof FCDataStore.clearOrphanLineupMatchPositions === "function") {
      FCDataStore.clearOrphanLineupMatchPositions();
    }
    if (typeof FCDataStore.seedPlayerMatchPositionsFromLineups === "function") {
      FCDataStore.seedPlayerMatchPositionsFromLineups();
    }
  } catch (err) {
    console.warn("Match position seed skipped", err);
  }
  initAuth();
  bindAdminNavScroll();
  bindAdminUrlInputTitles();
  window.addEventListener("beforeunload", (e) => {
    if (!leagueFormDirty && !matchPosWorkspaceDirty()) return;
    e.preventDefault();
    e.returnValue = "";
  });
  if (FCDataStore.isAuthed()) {
    showLogin(false);
    renderNav();
    renderPanel();
  } else {
    showLogin(true);
  }
}

function boot(attempt = 0) {
  if (typeof FCDataStore === "undefined") {
    setSeedLoading(true);
    if (attempt < 40) setTimeout(() => boot(attempt + 1), 250);
    else alert("Could not load data-store.js — run serve.bat and open the URL it shows.");
    return;
  }

  if (window.__FC_SEED_READY__ && FCDataStore.getState()) {
    finishBoot();
    return;
  }

  setSeedLoading(true);
  if (attempt === 0) {
    document.addEventListener("fc-data-ready", () => finishBoot(), { once: true });
  }
  if (attempt < 240) setTimeout(() => boot(attempt + 1), 250);
  else {
    setSeedLoading(false);
    alert("app.js did not finish loading. Press F12 → Console, copy any red errors, and refresh.");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
})();
