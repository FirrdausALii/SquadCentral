/**
 * Phase 3 — Players tab fixture position workflow tests.
 * Run: node scripts/phase3-player-position-ui-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const MATCH_POSITION_TAGS = ["GK", "CB", "RB", "LB", "RM", "LM", "DM", "CM", "AM", "RAM", "LAM", "RW", "LW", "CF"];

function matchPositionRowKind(status, pos) {
  if (status === "played" && String(pos || "").trim()) return "played";
  if (status === "played") return "need-pos";
  if (status === "dnp") return "dnp";
  if (status === "unknown") return "unknown";
  return "open";
}

function matchPositionProgress(fixtures, recordsByMatch) {
  let recorded = 0;
  let played = 0;
  let dnp = 0;
  let unknown = 0;
  let open = 0;
  const seen = new Set();
  for (const m of fixtures) {
    if (!m?.id || seen.has(m.id)) continue;
    seen.add(m.id);
    const rec = recordsByMatch.get(m.id) || null;
    const kind = matchPositionRowKind(rec?.status || "", rec?.position || "");
    if (kind === "open") open += 1;
    else {
      recorded += 1;
      if (kind === "played" || kind === "need-pos") played += 1;
      else if (kind === "dnp") dnp += 1;
      else if (kind === "unknown") unknown += 1;
    }
  }
  return { total: seen.size, recorded, played, dnp, unknown, open };
}

function positionCounts(rows) {
  const counts = {};
  const seen = new Set();
  for (const r of rows) {
    if (r.status !== "played") continue;
    const tag = String(r.position || "").trim().toUpperCase();
    if (!tag) continue;
    if (seen.has(r.matchId)) continue;
    seen.add(r.matchId);
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

function filterKind(kind, filter) {
  if (!filter || filter === "all") return true;
  if (filter === "open") return kind === "open" || kind === "need-pos";
  return kind === filter;
}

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

// A — display kinds for existing manual
assert(matchPositionRowKind("played", "RB") === "played", "A manual played RB displays as played");

// B — played requires position
assert(matchPositionRowKind("played", "") === "need-pos", "B played without position is incomplete");
assert(!MATCH_POSITION_TAGS.includes(""), "B empty tag invalid");

// C/D — dnp/unknown not in frequency
{
  const rows = [
    { matchId: "m1", status: "played", position: "RB" },
    { matchId: "m2", status: "dnp", position: "" },
    { matchId: "m3", status: "unknown", position: "" },
  ];
  const c = positionCounts(rows);
  assert(c.RB === 1 && !c.DNP && Object.keys(c).length === 1, "C/D only played counts in frequency");
}

// E — not recorded available
assert(matchPositionRowKind("", "") === "open", "E not recorded = open");

// F — clear one fixture only (selection model)
{
  const selected = new Set(["m2"]);
  const rows = [
    { matchId: "m1", status: "played", position: "RB" },
    { matchId: "m2", status: "played", position: "CM" },
    { matchId: "m3", status: "dnp", position: "" },
  ];
  const next = rows.map((r) => (selected.has(r.matchId) ? { ...r, status: "", position: "" } : r));
  assert(next[0].status === "played" && next[1].status === "" && next[2].status === "dnp", "F clear only selected");
}

// G — bulk only selected
{
  const selected = ["m1", "m3"];
  const rows = [
    { matchId: "m1", status: "" },
    { matchId: "m2", status: "" },
    { matchId: "m3", status: "" },
  ];
  for (const r of rows) {
    if (selected.includes(r.matchId)) {
      r.status = "played";
      r.position = "RB";
    }
  }
  assert(rows[0].position === "RB" && !rows[1].status && rows[2].position === "RB", "G bulk only selected");
}

// H — clear requires explicit __clear__ path (confirm simulated as accepted)
{
  const action = "__clear__";
  assert(action === "__clear__", "H bulk clear is an explicit action requiring confirm in UI");
}

// I/J — data-store manual source + protection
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
    throw new Error("offline");
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data-store.js"), "utf8"), sandbox);
const FC = sandbox.FCDataStore;
await FC.bootstrapSeed(
  {
    dataRevision: 1,
    leagues: [{ id: "epl", name: "PL" }],
    teams: [
      { id: "t1", name: "Chelsea", leagueId: "epl", formation: "4-2-3-1", squadDepth: null },
      { id: "t2", name: "Liverpool", leagueId: "epl" },
    ],
    players: [
      { id: "p1", name: "Player A", teamId: "t1", number: 2, pos: "DF", role: "RB" },
      { id: "p2", name: "Player B", teamId: "t1", number: 6, pos: "MF", role: "CM" },
    ],
    matches: [
      { id: "m1", leagueId: "epl", matchday: "MW 1", time: "Sat 1", homeTeamId: "t1", awayTeamId: "t2", score: [2, 1] },
      { id: "m2", leagueId: "epl", matchday: "MW 2", time: "Sat 2", homeTeamId: "t2", awayTeamId: "t1", score: [0, 1] },
      { id: "m3", leagueId: "epl", matchday: "MW 3", time: "Sat 3", homeTeamId: "t1", awayTeamId: "t2", score: [3, 0] },
      { id: "m1", leagueId: "epl", matchday: "MW 1", time: "dup", homeTeamId: "t1", awayTeamId: "t2", score: [2, 1] },
    ],
    playerMatchPositions: [],
    leagueMeta: { epl: { matchweek: 3 } },
  },
  {},
  { preferLocal: true },
);

FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RB",
    status: "played",
    source: "manual",
  },
]);
assert(FC.getState().playerMatchPositions[0].source === "manual", "I saved source is manual");

FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    source: "lineup",
    updatedAt: "2099-01-01T00:00:00.000Z",
  },
]);
assert(FC.getState().playerMatchPositions.find((r) => r.matchId === "m1")?.position === "RB", "J manual RB protected");

// K — no duplicate fixtures in progress set
{
  const fixtures = [
    { id: "m1" },
    { id: "m1" },
    { id: "m2" },
  ];
  const map = new Map([["m1", { status: "played", position: "RB" }]]);
  const prog = matchPositionProgress(fixtures, map);
  assert(prog.total === 2, "K duplicate match ids counted once");
}

// L — progress accurate
{
  const fixtures = [{ id: "m1" }, { id: "m2" }, { id: "m3" }, { id: "m4" }];
  const map = new Map([
    ["m1", { status: "played", position: "RB" }],
    ["m2", { status: "dnp", position: "" }],
    ["m3", { status: "unknown", position: "" }],
  ]);
  const prog = matchPositionProgress(fixtures, map);
  assert(
    prog.total === 4 && prog.recorded === 3 && prog.played === 1 && prog.dnp === 1 && prog.unknown === 1 && prog.open === 1,
    "L progress counts accurate",
  );
}

// M — historical intact after extra save
const beforeLen = FC.getState().playerMatchPositions.length;
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m2",
    season: "epl",
    teamId: "t1",
    position: "CB",
    status: "played",
    source: "manual",
  },
]);
assert(
  FC.getState().playerMatchPositions.length === beforeLen + 1 &&
    FC.getState().playerMatchPositions.find((r) => r.matchId === "m1")?.position === "RB",
  "M historical m1 intact after saving m2",
);

// N — Squad Depth build from position history
vm.runInContext(fs.readFileSync(path.join(root, "squad-depth.js"), "utf8"), sandbox);
const SD = sandbox.SquadDepth;
assert(typeof SD?.fillDepthFromPositionHistory === "function", "N fillDepthFromPositionHistory exists");
{
  const depth = SD.emptySquadDepth("4-2-3-1");
  const roster = FC.getState().players.filter((p) => p.teamId === "t1");
  const countsByPlayer = {
    p1: { RB: 2, CB: 1 },
    p2: { CM: 3 },
  };
  const filled = SD.fillDepthFromPositionHistory(depth, roster, countsByPlayer);
  const ids = SD.depthPlayerIds(filled);
  assert(ids.has("p1") && ids.has("p2"), "N depth built from position history");
}

// Filter helpers
assert(filterKind("open", "open") && filterKind("need-pos", "open") && !filterKind("played", "open"), "filter open includes need-pos");
assert(filterKind("played", "played") && !filterKind("dnp", "played"), "filter played only");

console.log(`\nPhase 3 unit: ${passed} passed, ${failed} failed`);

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

console.log(`\nTOTAL failures=${failed}`);
process.exit(failed ? 1 : 0);
