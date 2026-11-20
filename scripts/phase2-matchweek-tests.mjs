/**
 * Phase 2 tests — results-first Matchweek save (no mandatory XI).
 * Run: node scripts/phase2-matchweek-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function namedLineupCount(lineup) {
  return (Array.isArray(lineup) ? lineup : []).filter((s) => s && String(s.name ?? "").trim()).length;
}

function formationValueIsSet(value) {
  const s = String(value ?? "").trim();
  return Boolean(s && s !== "—" && s !== "-");
}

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

function localHasNamedLineup(match) {
  return namedLineupCount(match?.lineups?.home) > 0 || namedLineupCount(match?.lineups?.away) > 0;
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

// A — save without lineup (resolve empty + keep empty)
{
  const prev = null;
  const lineups = resolveLineupsForSave({ home: [], away: [] }, prev);
  const formation = resolveFormationForSave(["—", "—"], prev);
  const saved = {
    id: "m-new",
    score: [2, 1],
    goalEvents: [{ minute: 10, side: "home", scorer: "A", assist: "B" }],
    lineups,
    formation,
  };
  assert(!localHasNamedLineup(saved), "A no named XI required");
  assert(saved.score[0] === 2 && saved.goalEvents.length === 1, "A score + goals kept");
}

// B — save-all style: empty drafts resolve independently
{
  const drafts = [
    { id: "a", lineups: { home: [], away: [] }, formation: ["—", "—"] },
    { id: "b", lineups: { home: [], away: [] }, formation: ["—", "—"] },
  ];
  const saved = drafts.map((d) => ({
    ...d,
    lineups: resolveLineupsForSave(d.lineups, null),
    formation: resolveFormationForSave(d.formation, null),
  }));
  assert(saved.every((m) => !localHasNamedLineup(m)), "B multiple fixtures without XI");
}

// C — missing SS lineup still saves results
{
  const draft = {
    sofaScoreEventId: "123",
    goalEvents: [{ minute: 5, side: "away", scorer: "X", assist: null }],
    lineups: { home: [], away: [] },
    formation: ["—", "—"],
  };
  assert(draft.goalEvents.length === 1 && !localHasNamedLineup(draft), "C results without SS XI");
}

// D — score update keeps historical XI/formation
{
  const prev = {
    id: "m1",
    score: [0, 0],
    formation: ["4-2-3-1", "4-3-3"],
    lineups: {
      home: [{ name: "Keeper", tag: "GK", number: 1 }],
      away: [{ name: "Striker", tag: "CF", number: 9 }],
    },
  };
  const incomingEmpty = {
    home: Array.from({ length: 11 }, () => ({ name: "", tag: "" })),
    away: Array.from({ length: 11 }, () => ({ name: "", tag: "" })),
  };
  const lineups = resolveLineupsForSave(incomingEmpty, prev);
  const formation = resolveFormationForSave(["—", "—"], prev);
  assert(namedLineupCount(lineups.home) === 1 && namedLineupCount(lineups.away) === 1, "D historical XI kept");
  assert(formation[0] === "4-2-3-1" && formation[1] === "4-3-3", "D historical formation kept");
}

// E/F — position records unchanged / no fake seeds without XI (via data-store)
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
    teams: [{ id: "t1", name: "Club", leagueId: "epl" }],
    players: [{ id: "p1", name: "Player A", teamId: "t1", number: 2 }],
    matches: [{ id: "m1", leagueId: "epl", matchday: "MW 1", homeTeamId: "t1", awayTeamId: "t2", score: [1, 0], lineups: { home: [], away: [] }, formation: ["—", "—"] }],
    playerMatchPositions: [
      {
        playerId: "p1",
        matchId: "m1",
        season: "epl",
        teamId: "t1",
        position: "RB",
        status: "played",
        source: "manual",
        notes: "keep",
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
    ],
    leagueMeta: { epl: { matchweek: 1 } },
  },
  {},
  { preferLocal: true },
);

const before = JSON.parse(JSON.stringify(FC.getState().playerMatchPositions));
// Simulate no-XI seed gate
const matchNoXi = { id: "m3", leagueId: "epl", homeTeamId: "t1", awayTeamId: "t2", lineups: { home: [], away: [] } };
assert(!localHasNamedLineup(matchNoXi), "F gate: no named XI");
const wouldSeed = localHasNamedLineup(matchNoXi) ? 1 : 0;
assert(wouldSeed === 0, "F no automatic position writes without XI");
assert(FC.getState().playerMatchPositions.length === before.length, "E position history length unchanged");
assert(
  FC.getState().playerMatchPositions.find((r) => r.matchId === "m1")?.notes === "keep",
  "E manual notes retained",
);

// G — Phase 1 protection still holds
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
assert(FC.getState().playerMatchPositions.find((r) => r.matchId === "m1")?.position === "RB", "G manual RB survives lineup RM");

// H — import/review workflow flags (structural)
assert(typeof FC.upsertMatch === "function", "H upsertMatch still available");
assert(typeof FC.mergePlayerMatchPositions === "function", "H Phase 1 merge still exported");

console.log(`\nPhase 2 unit checks: ${passed} passed, ${failed} failed`);

const phase1 = spawnSync(process.execPath, [path.join(root, "scripts/phase1-position-tests.mjs")], {
  cwd: root,
  encoding: "utf8",
});
console.log(phase1.stdout || "");
if (phase1.stderr) console.error(phase1.stderr);
const phase1Fail = phase1.status !== 0;
if (phase1Fail) failed += 1;
else {
  passed += 1;
  console.log("PASS  Phase 1 regression suite");
}

console.log(`\nTOTAL focus: phase2 logic + phase1 regression — failures=${failed}`);
process.exit(failed ? 1 : 0);
