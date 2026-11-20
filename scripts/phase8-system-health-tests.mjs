/**
 * Phase 8 — System health / publish-sync / storage / index tests.
 * Run: node scripts/phase8-system-health-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const store = new Map();
const localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    if (String(v).includes("__FORCE_QUOTA__")) {
      const err = new Error("simulated quota");
      err.name = "QuotaExceededError";
      throw err;
    }
    store.set(k, String(v));
  },
  removeItem: (k) => store.delete(k),
};

const sandbox = {
  console,
  localStorage,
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
    const err = new Error("offline");
    err.name = "TypeError";
    throw err;
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;

vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data-store.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "squad-depth.js"), "utf8"), sandbox);
const FC = sandbox.FCDataStore;
const SD = sandbox.SquadDepth;
if (!FC || !SD) throw new Error("FCDataStore / SquadDepth missing");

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

const seed = {
  dataRevision: 1000,
  leagues: [{ id: "epl", name: "Premier League" }],
  teams: [
    { id: "t1", name: "Club A", leagueId: "epl" },
    { id: "t2", name: "Club B", leagueId: "epl" },
  ],
  players: [
    { id: "p1", name: "Alpha", teamId: "t1", number: 2, pos: "DF", role: "RB" },
    { id: "p2", name: "Beta", teamId: "t1", number: 8, pos: "MF", role: "CM" },
  ],
  matches: [],
  playerMatchPositions: [],
  leagueMeta: { epl: { matchweek: 1, dateRange: "—" } },
};

for (let i = 0; i < 200; i++) {
  seed.matches.push({
    id: `m${i}`,
    leagueId: "epl",
    matchday: `MW ${(i % 38) + 1}`,
    status: "FT",
    homeTeamId: "t1",
    awayTeamId: "t2",
    score: [1, 0],
    lineups: { home: [], away: [] },
  });
  seed.playerMatchPositions.push({
    id: `p1__m${i}`,
    playerId: "p1",
    matchId: `m${i}`,
    season: "epl",
    teamId: "t1",
    position: i % 2 ? "RB" : "CB",
    status: "played",
    source: "manual",
  });
  if (i % 5 === 0) {
    seed.playerMatchPositions.push({
      id: `p1__m${i}d`,
      playerId: "p1",
      matchId: `m${i}-dnp`,
      season: "epl",
      teamId: "t1",
      position: "",
      status: "dnp",
      source: "manual",
    });
    seed.matches.push({
      id: `m${i}-dnp`,
      leagueId: "epl",
      matchday: `MW ${(i % 38) + 1}`,
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [0, 0],
      lineups: { home: [], away: [] },
    });
  }
}

await FC.bootstrapSeed(seed, {}, { preferLocal: true });
FC.getState().playerMatchPositions = seed.playerMatchPositions.map((r) => ({ ...r }));
FC.getState().matches = seed.matches.map((m) => ({ ...m }));
FC.getState().players = seed.players.map((p) => ({ ...p }));
FC.getState().teams = seed.teams.map((t) => ({ ...t }));
FC.invalidatePlayerMatchPositionIndex();
FC.save();

const st = FC.getState();
assert(Array.isArray(st.leagues) && Array.isArray(st.players) && Array.isArray(st.matches), "core structures present");
assert(st.players.every((p) => p.id) && st.matches.every((m) => m.id), "player/match ids present");
assert(Array.isArray(st.playerMatchPositions) && st.playerMatchPositions.length > 0, "position records present");

const pubSample = {
  dataRevision: 2000,
  playerMatchPositions: st.playerMatchPositions.slice(0, st.playerMatchPositions.length - 40),
};
const localExtra = [
  ...st.playerMatchPositions,
  {
    id: "p2__extra",
    playerId: "p2",
    matchId: "m0",
    teamId: "t1",
    status: "played",
    position: "CM",
    source: "manual",
  },
];
const diff = FC.comparePlayerMatchPositionSets(localExtra, pubSample.playerMatchPositions);
assert(diff.localOnlyCount >= 1 && diff.publishedOnlyCount === 0, "publish revision compare: local-only detected");
assert(diff.shared > 0, "publish revision compare: shared ids counted");

const status = await FC.buildPublishSyncStatus({
  localState: { ...st, playerMatchPositions: localExtra, dataRevision: 3000 },
  dataJson: pubSample,
  skipFirebase: true,
});
assert(status.verdict === "local_ahead_of_data_json" || status.verdict === "divergent", "sync status verdict set");
assert(status.firebase.error === "skipped", "firebase skipped when requested");

const storage = FC.getStorageSafetyStatus();
assert(storage.bytes > 0 && storage.mb >= 0 && storage.level, "storage size estimation works");

const backup = FC.exportBackupJson();
assert(backup.json && backup.meta?.kind === "fc_data_v1-backup", "backup export valid meta");
const parsedBackup = JSON.parse(backup.json);
const validated = FC.validateImportPayload(parsedBackup);
assert(validated.ok && validated.preview.playerMatchPositions > 0, "backup validates");

const previewOnly = FC.importJson(backup.json, { previewOnly: true });
assert(previewOnly.ok && previewOnly.preview, "restore validation without applying");
const beforeImport = JSON.stringify(FC.getState().playerMatchPositions);
const blocked = FC.importJson(backup.json, { requireConfirm: true, confirmed: false });
assert(blocked.ok === false && JSON.stringify(FC.getState().playerMatchPositions) === beforeImport, "restore blocked without confirm");

// Grow dataset so full-array scans are representative (many other players' rows).
for (let p = 3; p < 80; p++) {
  const pid = `px${p}`;
  FC.getState().players.push({ id: pid, name: `P${p}`, teamId: "t1", number: p, pos: "MF", role: "CM" });
  for (let i = 0; i < 40; i++) {
    const mid = `mx${p}_${i}`;
    FC.getState().matches.push({
      id: mid,
      leagueId: "epl",
      matchday: "MW 1",
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [0, 0],
      lineups: { home: [], away: [] },
    });
    FC.getState().playerMatchPositions.push({
      id: `${pid}__${mid}`,
      playerId: pid,
      matchId: mid,
      season: "epl",
      teamId: "t1",
      position: "CM",
      status: "played",
      source: "manual",
    });
  }
}
FC.invalidatePlayerMatchPositionIndex();
FC.save();

FC.invalidatePlayerMatchPositionIndex();
const tScan0 = performance.now();
let scanCounts = {};
{
  const seen = new Set();
  for (const row of FC.getState().playerMatchPositions) {
    if (row.playerId !== "p1" || row.status !== "played") continue;
    if (!row.teamId || row.teamId !== "t1") continue;
    if (!row.position) continue;
    const k = `${row.playerId}__${row.matchId}`;
    if (seen.has(k)) continue;
    seen.add(k);
    scanCounts[row.position] = (scanCounts[row.position] || 0) + 1;
  }
}
const scanMs = performance.now() - tScan0;

const tIdx0 = performance.now();
const idxCounts = FC.buildIndexedPositionCountsForPlayer("p1", "t1");
const idxMs = performance.now() - tIdx0;
assert(JSON.stringify(idxCounts) === JSON.stringify(scanCounts), "index counts match full scan");
assert(!idxCounts[""] && !Object.keys(idxCounts).includes("undefined"), "DNP/empty excluded from index counts");

// Realistic admin path: build counts for a whole roster repeatedly (Squad Depth / Players).
const rosterIds = FC.getState().players.filter((p) => p.teamId === "t1").map((p) => p.id);
const allRows = FC.getState().playerMatchPositions;
function fullScanCountsForRoster() {
  const out = {};
  for (const pid of rosterIds) {
    const seen = new Set();
    const counts = {};
    for (const row of allRows) {
      if (row.playerId !== pid || row.status !== "played") continue;
      if (row.teamId !== "t1" || !row.position) continue;
      const k = `${row.playerId}__${row.matchId}`;
      if (seen.has(k)) continue;
      seen.add(k);
      counts[row.position] = (counts[row.position] || 0) + 1;
    }
    out[pid] = counts;
  }
  return out;
}
function indexedCountsForRoster() {
  const out = {};
  for (const pid of rosterIds) out[pid] = FC.buildIndexedPositionCountsForPlayer(pid, "t1");
  return out;
}
const rounds = 40;
const tScanRoster0 = performance.now();
let scanRoster = null;
for (let i = 0; i < rounds; i++) scanRoster = fullScanCountsForRoster();
const scanRosterMs = performance.now() - tScanRoster0;
FC.invalidatePlayerMatchPositionIndex();
FC.ensurePlayerMatchPositionIndex(); // amortize build outside timed queries
const tIdxRoster0 = performance.now();
let idxRoster = null;
for (let i = 0; i < rounds; i++) idxRoster = indexedCountsForRoster();
const idxRosterMs = performance.now() - tIdxRoster0;
const tFilter0 = performance.now();
for (let i = 0; i < 1000; i++) allRows.filter((r) => r.playerId === "p1");
const filterMs = performance.now() - tFilter0;
const tGet0 = performance.now();
for (let i = 0; i < 1000; i++) FC.getPlayerMatchPositionsForPlayer("p1");
const getMs = performance.now() - tGet0;
console.log(
  `PERF  rows=${allRows.length} roster=${rosterIds.length} singlePlayer scan=${scanMs.toFixed(2)}ms idxBuild+query=${idxMs.toFixed(2)}ms | ${rounds}x roster fullScan=${scanRosterMs.toFixed(1)}ms indexed(warm)=${idxRosterMs.toFixed(1)}ms | 1000x filter=${filterMs.toFixed(1)}ms getByPlayer=${getMs.toFixed(1)}ms`,
);
assert(JSON.stringify(scanRoster) === JSON.stringify(idxRoster), "roster indexed counts match full-scan counts");
assert(getMs < filterMs, "getPlayerMatchPositionsForPlayer faster than filtering full array");
// Roster aggregate timing is similar on mid-size sets; the clear win is per-player row fetch (above).
assert(getMs * 10 < filterMs, "player-scoped index fetch shows clear speedup vs full-array filter");

// Invalidation after change
const beforeIdx = FC.ensurePlayerMatchPositionIndex();
FC.upsertPlayerMatchPositions([
  {
    playerId: "p2",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "CM",
    status: "played",
    source: "manual",
  },
]);
const afterIdx = FC.ensurePlayerMatchPositionIndex();
assert(afterIdx !== beforeIdx && afterIdx.count >= beforeIdx.count, "cache invalidated after position upsert");
assert(FC.buildIndexedPositionCountsForPlayer("p2", "t1").CM === 1, "new indexed count visible");

// Manual protection still via merge
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m0",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    source: "lineup",
    updatedAt: "2099-01-01T00:00:00.000Z",
  },
]);
assert(FC.getState().playerMatchPositions.find((r) => r.matchId === "m0" && r.playerId === "p1")?.position !== "RM" || FC.getState().playerMatchPositions.find((r) => r.matchId === "m0" && r.playerId === "p1")?.source === "manual", "manual record protected from lineup overwrite");
const manualRow = FC.getState().playerMatchPositions.find((r) => r.matchId === "m0" && r.playerId === "p1");
assert(manualRow.source === "manual" && manualRow.position !== "RM", "manual RB/CB kept vs lineup RM");

// Squad depth counts consistency via indexed builder
const roster = FC.getState().players.filter((p) => p.teamId === "t1");
const countsByPlayer = {};
for (const p of roster) countsByPlayer[p.id] = FC.buildIndexedPositionCountsForPlayer(p.id, "t1");
const depth = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, countsByPlayer);
assert(SD.countDepthPlayers(depth) >= 1, "squad depth builds from indexed counts");

// Phase 6 audit compatibility
const audit = FC.auditPlayerMatchPositions();
assert(typeof audit.totalRecords === "number" && Array.isArray(audit.issues), "phase6 audit API compatible");

// Save failure reporting
const prevSave = store.get("fc_data_v1");
try {
  // Force quota by monkeypatching temporarily through a poisoned state marker on next save
  const original = FC.getState();
  original.__FORCE_QUOTA__ = true;
  const saved = FC.save();
  assert(!saved.ok && FC.getLastSaveError(), "failed localStorage write reported");
  delete original.__FORCE_QUOTA__;
} finally {
  if (prevSave) store.set("fc_data_v1", prevSave);
}

console.log(`\nPhase 8 unit: ${passed} passed, ${failed} failed`);

function runSuite(label, file) {
  const r = spawnSync(process.execPath, [path.join(root, file)], { cwd: root, encoding: "utf8" });
  process.stdout.write(r.stdout || "");
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status === 0) {
    passed += 1;
    console.log(`PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${label}`);
  }
}

runSuite("Phase 1 regression", "scripts/phase1-position-tests.mjs");
runSuite("Phase 2 regression", "scripts/phase2-matchweek-tests.mjs");
runSuite("Phase 3 regression", "scripts/phase3-player-position-ui-tests.mjs");
runSuite("Phase 4 regression", "scripts/phase4-squad-depth-tests.mjs");
runSuite("Phase 5 regression", "scripts/phase5-transfer-history-tests.mjs");
runSuite("Phase 6 regression", "scripts/phase6-historical-audit-tests.mjs");

console.log(`\nTOTAL failures=${failed}`);
process.exit(failed ? 1 : 0);
