/**
 * Phase 8.3B — Provenance & conflict audit tests (read-only).
 * Run: node scripts/phase83b-provenance-audit-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import {
  buildProvenanceAudit,
  classifySourceConflict,
  classifyPositionConflict,
  REPORTED_LIVE,
} from "./lib/phase83b-provenance-audit.mjs";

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
  { id: "epl_a", name: "A", leagueId: "epl" },
  { id: "epl_b", name: "B", leagueId: "epl" },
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
      id: "shared_m",
      leagueId: "epl",
      matchday: "MW 1",
      time: "Sat",
      status: "FT",
      homeTeamId: "epl_a",
      awayTeamId: "epl_b",
      score: [1, 0],
      goalEvents: [],
      scorers: [],
      lineups: { home: [], away: [] },
    },
    {
      id: "local_only_m",
      leagueId: "epl",
      matchday: "MW 10",
      time: "Sun",
      status: "FT",
      homeTeamId: "epl_a",
      awayTeamId: "epl_b",
      score: [2, 2],
      goalEvents: [],
      scorers: [],
      lineups: { home: [], away: [] },
    },
  ],
  playerMatchPositions: [
    {
      id: "p1__shared_m",
      playerId: "p1",
      matchId: "shared_m",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      source: "lineup",
      notes: "",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "p1__local_only_m",
      playerId: "p1",
      matchId: "local_only_m",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      source: "lineup",
      notes: "",
      updatedAt: "2026-11-10T00:00:00.000Z",
    },
    {
      id: "p2__shared_m_manual_only",
      playerId: "p2",
      matchId: "shared_m",
      season: "epl",
      teamId: "epl_b",
      position: "CM",
      status: "played",
      source: "manual",
      notes: "",
      updatedAt: "2026-11-08T00:00:00.000Z",
    },
    {
      id: "p1__pos_conflict",
      playerId: "p1",
      matchId: "shared_m",
      season: "epl",
      teamId: "epl_a",
      position: "AM",
      status: "played",
      source: "lineup",
      notes: "",
      updatedAt: "2026-11-06T00:00:00.000Z",
    },
  ],
};

const published = {
  dataRevision: 200,
  teams,
  players,
  matches: [local.matches[0]],
  playerMatchPositions: [
    {
      id: "p1__shared_m",
      playerId: "p1",
      matchId: "shared_m",
      season: "epl",
      teamId: "epl_a",
      position: "CB",
      status: "played",
      source: "manual",
      notes: "",
      updatedAt: "2026-11-07T00:00:00.000Z",
    },
    {
      id: "p1__pos_conflict",
      playerId: "p1",
      matchId: "shared_m",
      season: "epl",
      teamId: "epl_a",
      position: "CM",
      status: "played",
      source: "lineup",
      notes: "",
      updatedAt: "2026-11-05T00:00:00.000Z",
    },
  ],
};

const beforeLocal = JSON.stringify(local);
const beforePub = JSON.stringify(published);

const audit = buildProvenanceAudit(local, published, {
  capturedAt: "2026-11-12T00:00:00.000Z",
  phase82LocalMatchIds: ["shared_m"],
  phase82LocalPositionIds: new Set(["p1__shared_m"]),
  gitMatchIds: ["shared_m"],
  phase83aRecoveryLogFound: false,
});

assert(audit.readOnly === true, "Fresh snapshot detection / readOnly audit");
assert(audit.localOnlyMatches.some((m) => m.id === "local_only_m"), "Local-only match identification");
assert(audit.localOnlyPositions.some((r) => r.id === "p1__local_only_m"), "Local-only position identification");
assert(audit.localOnlyMatches[0].validTeamRefs === true, "Match reference validation");
assert(
  audit.localOnlyPositions.every((r) => r.playerId && (r.playerName || r.issues.includes("missing_player"))),
  "Player reference validation",
);
assert(
  audit.localOnlyPositions.find((r) => r.id === "p1__local_only_m")?.matchInvolvesTeam === true,
  "Historical team / match-team consistency",
);

const srcClass = classifySourceConflict(
  { source: "lineup", position: "CB", status: "played", teamId: "epl_a", notes: "" },
  { source: "manual", position: "CB", status: "played", teamId: "epl_a", notes: "" },
);
assert(srcClass === "local_lineup_vs_published_manual", "Source conflict classification");
assert(
  audit.sourceConflicts.some((c) => c.id === "p1__shared_m"),
  "Manual-over-lineup conflict detected in audit",
);
assert(
  audit.sourceConflicts.find((c) => c.id === "p1__shared_m")?.phase1Recommendation?.includes("manual"),
  "Manual-over-lineup recommendation",
);

assert(audit.positionConflicts.some((c) => c.id === "p1__pos_conflict"), "Position conflict classification present");
assert(
  classifyPositionConflict(
    { position: "AM" },
    { position: "CM" },
    { local: { found: false }, published: { found: false } },
  ) === "insufficient_evidence",
  "Position conflict insufficient evidence",
);

assert(audit.provenance.confirmed.length >= 1, "Provenance evidence classification");
assert(
  audit.provenance.confirmed.some((x) => /No Phase 8\.3A recovery audit log/i.test(x)),
  "Revision history investigation notes missing recovery log",
);

assert(JSON.stringify(local) === beforeLocal, "No mutation of original local snapshot");
assert(JSON.stringify(published) === beforePub, "No published data writes/mutations");

const artDir = path.join(root, "backups/phase83b-provenance-audit");
const required = [
  "PHASE83B-REPORT.md",
  "local-only-matches.json",
  "local-only-positions.json",
  "source-conflicts.json",
  "position-conflicts.json",
  "provenance-investigation.json",
  "integrity-audit.json",
  "snapshot-local.meta.json",
  "snapshot-data-json.meta.json",
];
assert(
  required.every((f) => fs.existsSync(path.join(artDir, f))),
  "Export artifact completeness",
);

if (fs.existsSync(path.join(artDir, "phase83b-summary.json"))) {
  const live = JSON.parse(fs.readFileSync(path.join(artDir, "phase83b-summary.json"), "utf8"));
  assert(live.reconciliationSummary.localOnlyMatches === 10, "Live audit local-only matches = 10");
  assert(live.reconciliationSummary.localOnlyPositions === 509, "Live audit local-only positions = 509");
  assert(live.reconciliationSummary.sourceConflicts === 271, "Live audit source conflicts = 271");
  assert(live.reconciliationSummary.positionConflicts === 17, "Live audit position conflicts = 17");
  assert(live.snapshots.local.revision === REPORTED_LIVE.localRevision, "Live audit matches reported revision");
  assert(live.integrity.invalidPositionTags === 0, "Live integrity: LAM/RAM accepted");
  assert(live.provenance.matchesReportedLiveBaseline === true, "Live baseline matched");
}

// data-store smoke (no firebase)
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const sandbox = {
  console,
  localStorage: ls,
  sessionStorage: ls,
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
    throw new Error("fetch blocked");
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase82-reconciliation.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase83a-match-recovery.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase83b-provenance-audit.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data-store.js"), "utf8"), sandbox);
const FC = sandbox.FCDataStore;
assert(typeof FC.buildProvenanceAuditAgainstDataJson === "function", "FC exposes provenance audit API");
FC.init({
  ...local,
  leagues: [{ id: "epl", name: "Premier League" }],
  miniStandings: [],
  topScorers: [],
  transfers: [],
  leagueMeta: { epl: { matchweek: 1, dateRange: "—" } },
});
const before = ls.getItem("fc_data_v1");
const a2 = sandbox.Phase83bProvenanceAudit.buildProvenanceAudit(FC.getState(), published);
assert(a2.localOnlyMatches.length === 1, "Store provenance finds local-only match");
assert(ls.getItem("fc_data_v1") === before, "Provenance does not mutate localStorage");
assert(typeof FC.exportJson === "function", "No schema removal of exportJson");

console.log("\n--- Regression suites ---");
const suites = [
  "phase1-position-tests.mjs",
  "phase2-matchweek-tests.mjs",
  "phase3-player-position-ui-tests.mjs",
  "phase4-squad-depth-tests.mjs",
  "phase5-transfer-history-tests.mjs",
  "phase6-historical-audit-tests.mjs",
  "phase8-system-health-tests.mjs",
  "phase82-reconciliation-tests.mjs",
  "phase83a-match-recovery-tests.mjs",
];
for (const file of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], { cwd: root, encoding: "utf8" });
  assert(r.status === 0, `Regression ${file} exit 0`);
  if (r.status !== 0) {
    console.error(r.stdout);
    console.error(r.stderr);
  }
}

console.log(`\nPhase 8.3B tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
