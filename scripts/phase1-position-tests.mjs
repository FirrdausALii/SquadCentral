/**
 * Phase 1 targeted tests — playerMatchPositions protection + public appearance gates.
 * Run: node scripts/phase1-position-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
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

const seed = {
  dataRevision: 1,
  leagues: [{ id: "epl", name: "Premier League" }],
  teams: [{ id: "t1", name: "Club", leagueId: "epl" }],
  players: [{ id: "p1", name: "Player A", teamId: "t1", number: 2, pos: "DF", role: "RB" }],
  matches: [
    {
      id: "m1",
      leagueId: "epl",
      matchday: "MW 1",
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [1, 0],
      lineups: { home: [], away: [] },
    },
    {
      id: "m2",
      leagueId: "epl",
      matchday: "MW 2",
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [0, 0],
      lineups: { home: [], away: [] },
    },
    {
      id: "m3",
      leagueId: "epl",
      matchday: "MW 3",
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [2, 1],
      lineups: { home: [], away: [] },
    },
    {
      id: "m4",
      leagueId: "epl",
      matchday: "MW 4",
      status: "FT",
      homeTeamId: "t1",
      awayTeamId: "t2",
      score: [1, 1],
      lineups: { home: [], away: [] },
    },
  ],
  playerMatchPositions: [],
  leagueMeta: { epl: { matchweek: 4, dateRange: "—" } },
};

await FC.bootstrapSeed(seed, {}, { preferLocal: true });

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

function row(playerId, matchId) {
  return (FC.getState().playerMatchPositions || []).find(
    (r) => r.playerId === playerId && r.matchId === matchId,
  );
}

function clearPositions() {
  FC.getState().playerMatchPositions = [];
  FC.save();
}

// --- A: manual protected from lineup ---
clearPositions();
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RB",
    status: "played",
    notes: "keep-me",
    source: "manual",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
]);
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    notes: "",
    source: "lineup",
    updatedAt: "2026-06-01T00:00:00.000Z",
  },
]);
{
  const r = row("p1", "m1");
  assert(r?.position === "RB" && r?.source === "manual" && r?.notes === "keep-me", "A manual RB survives lineup RM seed");
}

// --- B: lineup can update lineup ---
clearPositions();
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RB",
    status: "played",
    source: "lineup",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
]);
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    source: "lineup",
    updatedAt: "2026-06-01T00:00:00.000Z",
  },
]);
assert(row("p1", "m1")?.position === "RM" && row("p1", "m1")?.source === "lineup", "B lineup RB updates to lineup RM");

// --- C: manual replaces lineup ---
clearPositions();
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RB",
    status: "played",
    source: "lineup",
  },
]);
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    source: "manual",
  },
]);
assert(row("p1", "m1")?.position === "RM" && row("p1", "m1")?.source === "manual", "C manual RM replaces lineup RB");

// --- D: merge manual beats published lineup ---
{
  const merged = FC.mergePlayerMatchPositions(
    [
      {
        id: "p1__m1",
        playerId: "p1",
        matchId: "m1",
        position: "RM",
        status: "played",
        source: "lineup",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    [
      {
        id: "p1__m1",
        playerId: "p1",
        matchId: "m1",
        position: "RB",
        status: "played",
        notes: "local-manual",
        source: "manual",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
  );
  const hit = merged.find((r) => r.id === "p1__m1");
  assert(hit?.position === "RB" && hit?.source === "manual", "D merge: local manual RB beats published lineup RM");
}

// --- Public helpers (mirror app.js Phase 1 semantics) ---
function isPlayedMatchPositionRow(r, playerId) {
  if (!r || r.playerId !== playerId) return false;
  if (r.status !== "played") return false;
  return Boolean(String(r.position ?? "").trim());
}
function hasAny(rows, id) {
  return rows.some((r) => r.playerId === id);
}
function hasPlayed(rows, id) {
  return rows.some((r) => isPlayedMatchPositionRow(r, id));
}
function recordedApps(rows, id) {
  if (!hasPlayed(rows, id)) return null;
  const seen = new Set();
  let n = 0;
  for (const r of rows) {
    if (!isPlayedMatchPositionRow(r, id)) continue;
    if (seen.has(r.matchId)) continue;
    seen.add(r.matchId);
    n += 1;
  }
  return n;
}
function positionCounts(rows, id) {
  const counts = {};
  const seen = new Set();
  for (const r of rows) {
    if (!isPlayedMatchPositionRow(r, id)) continue;
    if (seen.has(r.matchId)) continue;
    seen.add(r.matchId);
    const tag = String(r.position).trim().toUpperCase();
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

// --- E: DNP only ---
{
  const rows = [{ playerId: "p1", matchId: "m1", status: "dnp", position: "", source: "manual" }];
  assert(hasAny(rows, "p1") === true, "E hasAny true for DNP-only");
  assert(hasPlayed(rows, "p1") === false, "E hasPlayed false for DNP-only");
  assert(recordedApps(rows, "p1") === null, "E recordedApps null → lineup fallback path");
}

// --- F: unknown only ---
{
  const rows = [{ playerId: "p1", matchId: "m1", status: "unknown", position: "", source: "manual" }];
  assert(hasPlayed(rows, "p1") === false, "F hasPlayed false for unknown-only");
  assert(recordedApps(rows, "p1") === null, "F recordedApps null → fallback path");
}

// --- G: played counts ---
{
  const rows = [
    { playerId: "p1", matchId: "m1", status: "played", position: "RB" },
    { playerId: "p1", matchId: "m2", status: "played", position: "RB" },
    { playerId: "p1", matchId: "m3", status: "played", position: "RWB" },
    { playerId: "p1", matchId: "m4", status: "played", position: "CM" },
  ];
  assert(recordedApps(rows, "p1") === 4, "G four played appearances");
  const c = positionCounts(rows, "p1");
  assert(c.RB === 2 && c.RWB === 1 && c.CM === 1, "G position counts RB2 RWB1 CM1");
}

// --- H: mixed ---
{
  const rows = [
    { playerId: "p1", matchId: "m1", status: "played", position: "RB" },
    { playerId: "p1", matchId: "m2", status: "played", position: "CB" },
    { playerId: "p1", matchId: "m3", status: "dnp", position: "" },
    { playerId: "p1", matchId: "m4", status: "unknown", position: "" },
  ];
  assert(recordedApps(rows, "p1") === 2, "H two appearances from mixed set");
}

// --- I: duplicate match ids ---
{
  const rows = [
    { playerId: "p1", matchId: "m1", status: "played", position: "RB" },
    { playerId: "p1", matchId: "m1", status: "played", position: "RM" },
  ];
  assert(recordedApps(rows, "p1") === 1, "I duplicate fixture counts once");
}

// --- J: historical retained after skipped lineup overwrite ---
clearPositions();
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
  {
    playerId: "p1",
    matchId: "m2",
    season: "epl",
    teamId: "t1",
    position: "CB",
    status: "played",
    source: "lineup",
  },
]);
const before = FC.getState().playerMatchPositions.length;
FC.upsertPlayerMatchPositions([
  {
    playerId: "p1",
    matchId: "m1",
    season: "epl",
    teamId: "t1",
    position: "RM",
    status: "played",
    source: "lineup",
  },
]);
assert(
  FC.getState().playerMatchPositions.length === before &&
    row("p1", "m1")?.source === "manual" &&
    row("p1", "m2")?.position === "CB",
  "J historical manual+lineup retained; lineup seed skipped manual",
);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
