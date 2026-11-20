/**
 * Phase 8.2 — Match catalog + position recovery preview tests (read-only).
 * Run: node scripts/phase82-reconciliation-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import {
  buildDatasetReconciliationPreview,
  findPotentialDuplicates,
  matchIdentityKey,
  compareSharedMatches,
  indexById,
} from "./lib/phase82-reconciliation.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

let passed = 0;
let failed = 0;
function assert(cond, name) {
  if (cond) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${name}`);
  }
}

const teams = [
  { id: "epl_a", name: "Club A", leagueId: "epl" },
  { id: "epl_b", name: "Club B", leagueId: "epl" },
  { id: "epl_c", name: "Club C", leagueId: "epl" },
];
const players = [
  { id: "p1", name: "Alpha", teamId: "epl_a" },
  { id: "p2", name: "Beta", teamId: "epl_b" },
];

const local = {
  dataRevision: 100,
  teams,
  players,
  matches: [
    {
      id: "epl_mw1_a_b",
      leagueId: "epl",
      matchday: "MW 1",
      time: "Saturday 1 Aug",
      status: "FT",
      homeTeamId: "epl_a",
      awayTeamId: "epl_b",
      score: [1, 0],
      goalEvents: [{ scorer: "Alpha", assist: "X", side: "home" }],
      scorers: [],
      lineups: { home: [], away: [] },
    },
    {
      id: "epl_mw2_local_only",
      leagueId: "epl",
      matchday: "MW 2",
      time: "Sunday 2 Aug",
      status: "FT",
      homeTeamId: "epl_a",
      awayTeamId: "epl_c",
      score: [0, 0],
      goalEvents: [],
      scorers: [],
      lineups: { home: [], away: [] },
    },
  ],
  playerMatchPositions: [
    {
      id: "p1__epl_mw1_a_b",
      playerId: "p1",
      matchId: "epl_mw1_a_b",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      notes: "",
      source: "lineup",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "p1__epl_mw2_local_only",
      playerId: "p1",
      matchId: "epl_mw2_local_only",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      notes: "",
      source: "lineup",
      updatedAt: "2026-11-02T00:00:00.000Z",
    },
  ],
};

const published = {
  dataRevision: 200,
  teams,
  players,
  matches: [
    {
      id: "epl_mw1_a_b",
      leagueId: "epl",
      matchday: "MW 1",
      time: "Saturday 1 August",
      status: "FT",
      homeTeamId: "epl_a",
      awayTeamId: "epl_b",
      score: [1, 0],
      goalEvents: [{ scorer: "Alpha", assist: "X", side: "home" }],
      scorers: [],
      lineups: { home: [], away: [] },
    },
    {
      id: "epl_mw3_pub_only",
      leagueId: "epl",
      matchday: "MW 3",
      time: "Monday 3 Aug",
      status: "FT",
      homeTeamId: "epl_b",
      awayTeamId: "epl_c",
      score: [2, 2],
      goalEvents: [],
      scorers: [],
      lineups: { home: [], away: [] },
    },
  ],
  playerMatchPositions: [
    {
      id: "p1__epl_mw1_a_b",
      playerId: "p1",
      matchId: "epl_mw1_a_b",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      notes: "",
      source: "manual",
      updatedAt: "2026-11-07T00:00:00.000Z",
    },
    {
      id: "p2__epl_mw1_a_b",
      playerId: "p2",
      matchId: "epl_mw1_a_b",
      season: "epl",
      teamId: "epl_b",
      position: "CM",
      status: "played",
      notes: "",
      source: "manual",
      updatedAt: "2026-11-07T00:00:00.000Z",
    },
    {
      id: "p2__epl_mw3_pub_only",
      playerId: "p2",
      matchId: "epl_mw3_pub_only",
      season: "epl",
      teamId: "epl_b",
      position: "CM",
      status: "played",
      notes: "",
      source: "lineup",
      updatedAt: "2026-11-07T00:00:00.000Z",
    },
    {
      id: "p1__pos_conflict",
      playerId: "p1",
      matchId: "epl_mw1_a_b",
      season: "epl",
      teamId: "epl_a",
      position: "DM",
      status: "played",
      notes: "",
      source: "lineup",
      updatedAt: "2026-11-05T00:00:00.000Z",
    },
  ],
};

// Add local counterpart for position conflict id
local.playerMatchPositions.push({
  id: "p1__pos_conflict",
  playerId: "p1",
  matchId: "epl_mw1_a_b",
  season: "epl",
  teamId: "epl_a",
  position: "AM",
  status: "played",
  notes: "",
  source: "lineup",
  updatedAt: "2026-11-06T00:00:00.000Z",
});

const localBefore = JSON.stringify(local);
const publishedBefore = JSON.stringify(published);

const preview = buildDatasetReconciliationPreview(local, published, {
  capturedAt: "2026-11-11T00:00:00.000Z",
});

assert(preview.readOnly === true, "Preview marked readOnly");
assert(preview.matchCatalog.shared === 1, "Match ID reconciliation shared=1");
assert(preview.matchCatalog.publishedOnly.length === 1, "Published-only match detection");
assert(preview.matchCatalog.publishedOnly[0].id === "epl_mw3_pub_only", "Published-only match id");
assert(preview.matchCatalog.localOnly.length === 1, "Local-only match detection");
assert(preview.matchCatalog.localOnly[0].id === "epl_mw2_local_only", "Local-only match id");
assert(
  preview.matchCatalog.publishedOnly[0].classification === "valid_historical_match",
  "Published-only match valid refs",
);
assert(
  preview.matchCatalog.localOnly[0].classification === "valid_historical_match",
  "Local-only match valid refs",
);

const sharedCmp = compareSharedMatches(local.matches, published.matches, indexById(teams), indexById(teams));
assert(sharedCmp.conflicts.length === 1, "Shared match value comparison finds time diff");
assert(sharedCmp.conflicts[0].changed.includes("time"), "Shared conflict field is time");

assert(matchIdentityKey(local.matches[0]).includes("epl_a"), "Match identity key uses team ids");

const dupLocal = [
  ...local.matches,
  {
    id: "epl_mw1_a_b_ALT",
    leagueId: "epl",
    matchday: "MW 1",
    time: "Saturday 1 Aug",
    status: "FT",
    homeTeamId: "epl_a",
    awayTeamId: "epl_b",
    score: [1, 0],
  },
];
const dups = findPotentialDuplicates(dupLocal, published.matches);
assert(dups.length >= 1, "Potential duplicate detection");
assert(dups.some((d) => d.localId === "epl_mw1_a_b_ALT"), "Duplicate points at alternate local id");

assert(preview.positions.publishedOnly.length === 2, "Published-only position classification count");
assert(
  preview.positions.publishedOnly.some((r) => r.classification === "eligible_historical_candidate"),
  "Published-only on shared match eligible",
);
assert(
  preview.positions.publishedOnly.some((r) => r.classification === "depends_on_match_restoration"),
  "Published-only depends on match restoration",
);
assert(preview.positions.localOnly.length === 1, "Local-only position count");
assert(
  preview.positions.localOnly[0].classification === "local_only_match_linked",
  "Local-only linked to local-only match",
);
assert(preview.positions.sourceConflicts.length === 1, "Manual-over-lineup conflict detection");
assert(
  preview.positions.sourceConflicts[0].local.source === "lineup" &&
    preview.positions.sourceConflicts[0].published.source === "manual",
  "Source conflict direction lineup vs manual",
);
assert(preview.positions.positionConflicts.length === 1, "Position conflict detection");
assert(
  preview.positions.positionConflicts[0].local.position === "AM" &&
    preview.positions.positionConflicts[0].published.position === "DM",
  "Position conflict values",
);

assert(JSON.stringify(local) === localBefore, "No original local dataset mutation");
assert(JSON.stringify(published) === publishedBefore, "No original published dataset mutation");

assert(preview.recoveryPlan.readOnly === true, "Recovery plan readOnly");
assert(preview.recoveryPlan.decisionGate.applyChanges === false, "Recovery plan does not apply");
assert(Array.isArray(preview.recoveryPlan.steps) && preview.recoveryPlan.steps.length === 4, "Recovery plan has 4 steps");

// Export report completeness against live Phase 8.2 artifacts when present
const artDir = path.join(root, "backups", "phase82-reconciliation");
const requiredArts = [
  "PHASE82-REPORT.md",
  "match-reconciliation.json",
  "position-reconciliation.json",
  "conflict-details.json",
  "recovery-plan.json",
  "snapshot-local.meta.json",
  "snapshot-data-json.meta.json",
];
const artsPresent = requiredArts.every((f) => fs.existsSync(path.join(artDir, f)));
assert(artsPresent, "Export report completeness (phase82 artifacts exist)");

if (artsPresent) {
  const matchRec = JSON.parse(fs.readFileSync(path.join(artDir, "match-reconciliation.json"), "utf8"));
  const posRec = JSON.parse(fs.readFileSync(path.join(artDir, "position-reconciliation.json"), "utf8"));
  assert(matchRec.publishedOnly?.length === 35, "Live artifact published-only matches = 35");
  assert(matchRec.localOnly?.length === 4, "Live artifact local-only matches = 4");
  assert(posRec.publishedOnly?.length === 1807, "Live artifact published-only positions = 1807");
  assert(posRec.localOnly?.length === 34, "Live artifact local-only positions = 34");
  const conflicts = JSON.parse(fs.readFileSync(path.join(artDir, "conflict-details.json"), "utf8"));
  assert(conflicts.sourceConflicts?.length === 153, "Live source conflicts = 153");
  assert(conflicts.positionConflicts?.length === 25, "Live position conflicts = 25");
}

// data-store integration (vm) — no Firebase writes / no publish
const store = new Map();
const localStorageMock = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const sandbox = {
  console,
  localStorage: localStorageMock,
  sessionStorage: localStorageMock,
  AbortController,
  setTimeout,
  clearTimeout,
  location: { protocol: "file:" },
  document: { body: { dataset: { page: "admin" } }, dispatchEvent() {} },
  CustomEvent: class CustomEvent {
    constructor(type) {
      this.type = type;
    }
  },
  fetch: async () => {
    throw new Error("fetch should not be required for in-memory preview");
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase82-reconciliation.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data-store.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "squad-depth.js"), "utf8"), sandbox);
const FC = sandbox.FCDataStore;
assert(typeof FC.buildDatasetReconciliationPreview === "function", "FCDataStore exposes buildDatasetReconciliationPreview");
const seed = {
  dataRevision: 1,
  leagues: [{ id: "epl", name: "Premier League" }],
  teams,
  players,
  matches: local.matches.map((m) => ({ ...m })),
  playerMatchPositions: local.playerMatchPositions.map((r) => ({ ...r })),
  miniStandings: [],
  topScorers: [],
  transfers: [],
  leagueMeta: { epl: { matchweek: 1, dateRange: "—" } },
};
FC.init(seed);
const beforeStore = localStorageMock.getItem("fc_data_v1");
const preview2 = FC.buildDatasetReconciliationPreview(FC.getState(), published);
assert(preview2.positions.sourceConflicts.length >= 1, "Store preview detects source conflicts");
assert(localStorageMock.getItem("fc_data_v1") === beforeStore, "Preview does not mutate localStorage");
assert(typeof FC.exportJson === "function", "exportJson still available (not called)");

console.log("\n--- Phase 1–8 regression compatibility ---");
const suites = [
  "phase1-position-tests.mjs",
  "phase2-matchweek-tests.mjs",
  "phase3-player-position-ui-tests.mjs",
  "phase4-squad-depth-tests.mjs",
  "phase5-transfer-history-tests.mjs",
  "phase6-historical-audit-tests.mjs",
  "phase8-system-health-tests.mjs",
];
for (const file of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], {
    cwd: root,
    encoding: "utf8",
  });
  const ok = r.status === 0;
  assert(ok, `Regression ${file} exit 0`);
  if (!ok) {
    console.error(r.stdout);
    console.error(r.stderr);
  }
}

console.log(`\nPhase 8.2 tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
