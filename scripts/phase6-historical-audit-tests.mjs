/**
 * Phase 6 — Historical data audit & safe repair tests.
 * Run: node scripts/phase6-historical-audit-tests.mjs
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
  setItem: (k, v) => store.set(k, String(v)),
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
const FC = sandbox.FCDataStore;
if (!FC) throw new Error("FCDataStore missing");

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
  dataRevision: 1,
  leagues: [{ id: "epl", name: "Premier League" }],
  teams: [
    { id: "chelsea", name: "Chelsea", leagueId: "epl" },
    { id: "arsenal", name: "Arsenal", leagueId: "epl" },
  ],
  players: [
    { id: "pLive", name: "Player Live", teamId: "arsenal", number: 8, pos: "MF", role: "CM" },
    { id: "pKeep", name: "Keep Manual", teamId: "chelsea", number: 4, pos: "DF", role: "CB" },
  ],
  matches: [
    {
      id: "m1",
      leagueId: "epl",
      matchday: "MW 1",
      time: "2025-08-10",
      status: "FT",
      homeTeamId: "chelsea",
      awayTeamId: "arsenal",
      score: [1, 0],
      lineups: {
        home: [{ number: 8, name: "Player Live", tag: "CM" }],
        away: [],
      },
    },
    {
      id: "m2",
      leagueId: "epl",
      matchday: "MW 2",
      status: "FT",
      homeTeamId: "arsenal",
      awayTeamId: "chelsea",
      score: [2, 1],
      lineups: { home: [], away: [] },
    },
    {
      id: "m3",
      leagueId: "epl",
      matchday: "MW 3",
      status: "FT",
      homeTeamId: "chelsea",
      awayTeamId: "arsenal",
      score: [0, 0],
      lineups: { home: [], away: [] },
    },
    {
      id: "m4",
      leagueId: "epl",
      matchday: "MW 4",
      status: "FT",
      homeTeamId: "arsenal",
      awayTeamId: "chelsea",
      score: [1, 1],
      lineups: { home: [], away: [] },
    },
  ],
  playerMatchPositions: [
    {
      id: "pKeep__m3",
      playerId: "pKeep",
      matchId: "m3",
      season: "epl",
      teamId: "chelsea",
      position: "CB",
      status: "played",
      source: "manual",
      notes: "",
      updatedAt: "2025-01-01T00:00:00.000Z",
    },
    {
      id: "orphan__m1",
      playerId: "chelsea_8_Player_Live",
      matchId: "m1",
      season: "epl",
      teamId: "chelsea",
      position: "CM",
      status: "played",
      source: "manual",
      notes: "",
      updatedAt: "2025-01-01T00:00:00.000Z",
    },
    {
      id: "pLive__missing",
      playerId: "pLive",
      matchId: "missing-match-x",
      season: "epl",
      teamId: "arsenal",
      position: "CM",
      status: "played",
      source: "manual",
    },
    {
      id: "pLive__blank",
      playerId: "pLive",
      matchId: "m2",
      season: "epl",
      teamId: "",
      position: "DM",
      status: "played",
      source: "manual",
    },
    {
      id: "pKeep__mismatch",
      playerId: "pKeep",
      matchId: "m2",
      season: "epl",
      teamId: "spurs",
      position: "CB",
      status: "played",
      source: "manual",
    },
    {
      id: "pKeep__m3-dup",
      playerId: "pKeep",
      matchId: "m3",
      season: "epl",
      teamId: "chelsea",
      position: "CB",
      status: "played",
      source: "lineup",
    },
    {
      id: "bad-pos",
      playerId: "pLive",
      matchId: "m3",
      season: "epl",
      teamId: "chelsea",
      position: "XYZ",
      status: "played",
      source: "manual",
    },
    {
      id: "alias-pos",
      playerId: "pLive",
      matchId: "m4",
      season: "epl",
      teamId: "arsenal",
      position: "ST",
      status: "played",
      source: "manual",
    },
  ],
  leagueMeta: { epl: { matchweek: 4, dateRange: "—" } },
};

await FC.bootstrapSeed(seed, {}, { preferLocal: true });

// Force known records (bootstrap merge can vary)
FC.getState().playerMatchPositions = seed.playerMatchPositions.map((r) => ({ ...r }));
FC.save();

const audit = FC.auditPlayerMatchPositions();
assert(audit.issues.some((i) => i.type === "missing_player" || i.type === "orphan_player_ref"), "missing/orphan player detected");
assert(audit.issues.some((i) => i.type === "missing_match"), "missing match detected");
assert(audit.issues.some((i) => i.type === "ambiguous_club"), "blank teamId flagged");
assert(audit.issues.some((i) => i.type === "mismatched_club_fixture" || i.type === "invalid_team"), "mismatched/invalid club flagged");
assert(audit.issues.some((i) => i.type === "duplicate_player_match"), "duplicate detected");
assert(audit.issues.some((i) => i.type === "invalid_position"), "invalid position detected");

assert(
  FC.getState().playerMatchPositions.some((r) => r.id === "pKeep__m3" && r.position === "CB" && r.source === "manual"),
  "valid historical records retained in dataset",
);
const keepPrimaryFlaggedForBad =
  audit.issues.filter((i) => i.recordId === "pKeep__m3" && i.type !== "duplicate_player_match").length === 0;
assert(keepPrimaryFlaggedForBad, "valid pKeep__m3 not flagged incorrectly (non-duplicate)");

const before = JSON.parse(JSON.stringify(FC.getState().playerMatchPositions));
const pack = FC.buildPlayerMatchPositionRepairProposals();
assert(Array.isArray(pack.proposals) && pack.proposals.length > 0, "proposals generated");

const orphanAuto = pack.proposals.find((p) => p.action === "rebind_player");
assert(orphanAuto, "orphan has a proposed rebind when unique candidate exists");
assert(
  JSON.stringify(FC.getState().playerMatchPositions) === JSON.stringify(before),
  "proposals do not mutate records before confirmation",
);

const orphanManualOnly = pack.proposals.filter((p) => p.action === "rebind_player");
// Ensure we did not silently apply
assert(
  FC.getState().playerMatchPositions.some((r) => r.playerId === "chelsea_8_Player_Live"),
  "pre-Phase-5 orphan not automatically reassigned",
);

const blocked = FC.applyPlayerMatchPositionRepairs([orphanAuto], { requireBackup: true, backupAck: false });
assert(!blocked.ok, "apply blocked without backup ack");
assert(JSON.stringify(FC.getState().playerMatchPositions) === JSON.stringify(before), "blocked apply leaves data unchanged");

const alias = pack.proposals.find((p) => p.action === "canonicalize_position" && p.proposed?.position === "CF");
assert(alias, "ST→CF canonicalize proposal exists");

const selected = [orphanAuto, alias].filter(Boolean);
const unselectedId = "pKeep__m3";
const backupJson = FC.exportPlayerMatchPositionsBackup(selected.map((p) => p.original));
const backupObj = JSON.parse(backupJson);
assert(backupObj.kind === "playerMatchPositions-repair-backup" && backupObj.records.length === selected.length, "backup contains originals");

const result = FC.applyPlayerMatchPositionRepairs(selected, { requireBackup: true, backupAck: true });
assert(result.ok && result.applied.length >= 1, "selected repairs applied after confirmation");
assert(result.backup?.records?.length === selected.length, "apply returns backup of affected originals");

assert(!FC.getState().playerMatchPositions.some((r) => r.playerId === "chelsea_8_Player_Live"), "selected orphan rebound");
assert(
  FC.getState().playerMatchPositions.some((r) => r.playerId === "pLive" && r.matchId === "m1" && r.position === "CM"),
  "orphan rebound to live player",
);
assert(
  FC.getState().playerMatchPositions.some((r) => r.matchId === "m4" && r.position === "CF" && r.playerId === "pLive"),
  "selected alias position repaired",
);
assert(
  FC.getState().playerMatchPositions.some((r) => r.id === unselectedId && r.position === "CB" && r.source === "manual"),
  "unselected manual record unchanged",
);
assert(
  FC.getState().playerMatchPositions.some((r) => r.position === "XYZ"),
  "unselected invalid XYZ not force-changed",
);

// Manual protection: attempt lineup overwrite of manual via apply should skip when inappropriate
const manualRow = FC.getState().playerMatchPositions.find((r) => r.id === "pKeep__m3");
const hostile = {
  id: "hostile",
  action: "set_team_id",
  recordId: "pKeep__m3",
  requiresManual: false,
  original: { ...manualRow },
  proposed: { ...manualRow, source: "lineup", teamId: "arsenal" },
};
const beforeHostile = JSON.stringify(FC.getState().playerMatchPositions.find((r) => r.id === "pKeep__m3"));
const hostileResult = FC.applyPlayerMatchPositionRepairs([hostile], { backupAck: true });
const afterHostile = JSON.stringify(FC.getState().playerMatchPositions.find((r) => r.id === "pKeep__m3"));
assert(hostileResult.ok, "hostile apply call returns");
assert(
  afterHostile === beforeHostile || FC.getState().playerMatchPositions.find((r) => r.id === "pKeep__m3").source === "manual",
  "manual source remains protected",
);

console.log(`\nPhase 6 unit: ${passed} passed, ${failed} failed`);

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

console.log(`\nTOTAL failures=${failed}`);
process.exit(failed ? 1 : 0);
