/**
 * Phase 5 — Transfer & historical club integrity tests.
 * Run: node scripts/phase5-transfer-history-tests.mjs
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
  dataRevision: 1,
  leagues: [{ id: "epl", name: "Premier League" }],
  teams: [
    {
      id: "chelsea",
      name: "Chelsea",
      leagueId: "epl",
      squadDepth: {
        formation: "4-2-3-1",
        goalkeepers: ["", "", ""],
        slots: Array.from({ length: 10 }, (_, i) => ({
          tag: ["LB", "CB", "CB", "RB", "CM", "CM", "LW", "AM", "RW", "CF"][i],
          players: i === 3 ? ["pA", ""] : ["", ""],
        })),
      },
    },
    {
      id: "arsenal",
      name: "Arsenal",
      leagueId: "epl",
      squadDepth: {
        formation: "4-2-3-1",
        goalkeepers: ["", "", ""],
        slots: Array.from({ length: 10 }, () => ({ tag: "CM", players: ["", ""] })),
      },
    },
  ],
  players: [
    { id: "pA", name: "Player A", teamId: "chelsea", number: 2, pos: "DF", role: "RB" },
    { id: "pStay", name: "Stay Put", teamId: "chelsea", number: 5, pos: "DF", role: "CB" },
  ],
  matches: [
    {
      id: "mChe1",
      leagueId: "epl",
      matchday: "MW 1",
      status: "FT",
      homeTeamId: "chelsea",
      awayTeamId: "arsenal",
      score: [1, 0],
      lineups: {
        home: [{ number: 2, name: "Player A", tag: "RB" }],
        away: [],
      },
      formation: ["4-2-3-1", "4-3-3"],
    },
    {
      id: "mChe2",
      leagueId: "epl",
      matchday: "MW 2",
      status: "FT",
      homeTeamId: "arsenal",
      awayTeamId: "chelsea",
      score: [0, 1],
      lineups: { home: [], away: [{ number: 2, name: "Player A", tag: "RB" }] },
      formation: ["4-3-3", "4-2-3-1"],
    },
    {
      id: "mArs1",
      leagueId: "epl",
      matchday: "MW 10",
      status: "FT",
      homeTeamId: "arsenal",
      awayTeamId: "chelsea",
      score: [2, 0],
      lineups: { home: [], away: [] },
      formation: ["4-2-3-1", "4-3-3"],
    },
  ],
  playerMatchPositions: [],
};

FC.init(seed);

function addPlayed(playerId, matchId, teamId, position, extras = {}) {
  FC.upsertPlayerMatchPositions([
    {
      playerId,
      matchId,
      season: "epl",
      teamId,
      position,
      status: "played",
      source: "manual",
      ...extras,
    },
  ]);
}

// Seed Chelsea RB history (15) + later Arsenal DM (8) — use compact counts for tests
for (let i = 0; i < 15; i++) {
  const mid = `mc${i}`;
  FC.upsertMatch({
    id: mid,
    leagueId: "epl",
    matchday: `MW ${i + 1}`,
    status: "FT",
    homeTeamId: "chelsea",
    awayTeamId: "arsenal",
    score: [1, 0],
    lineups: { home: [], away: [] },
  });
  addPlayed("pA", mid, "chelsea", "RB");
}
for (let i = 0; i < 8; i++) {
  const mid = `ma${i}`;
  FC.upsertMatch({
    id: mid,
    leagueId: "epl",
    matchday: `MW ${20 + i}`,
    status: "FT",
    homeTeamId: "arsenal",
    awayTeamId: "chelsea",
    score: [1, 0],
    lineups: { home: [], away: [] },
  });
  addPlayed("pA", mid, "arsenal", "DM");
}

const beforeTransfer = JSON.parse(
  JSON.stringify(FC.getState().playerMatchPositions.filter((r) => r.playerId === "pA")),
);

const transfer = FC.transferPlayer("pA", "arsenal", { fromTeamId: "chelsea" });
assert(transfer.ok, "A transfer ok");
assert(transfer.player.teamId === "arsenal", "A current club is Arsenal");
assert(
  !FC.getState().players.some((p) => p.id === "pA" && p.teamId === "chelsea"),
  "B removed from previous club roster",
);
assert(
  FC.getState().players.some((p) => p.id === "pA" && p.teamId === "arsenal"),
  "C on new club roster",
);
assert(transfer.player.id === "pA" && transfer.previousPlayerId === "pA", "D player ID unchanged");

const afterTransfer = FC.getState().playerMatchPositions.filter((r) => r.playerId === "pA");
assert(afterTransfer.length === beforeTransfer.length, "E position record count unchanged");
assert(
  afterTransfer.every((r) => {
    const prev = beforeTransfer.find((x) => x.matchId === r.matchId);
    return prev && prev.teamId === r.teamId && prev.position === r.position;
  }),
  "E/F previous-club records not rewritten",
);
assert(
  afterTransfer.filter((r) => r.teamId === "chelsea").every((r) => r.position === "RB"),
  "F Chelsea rows still RB",
);

const cheCounts = SD.buildPositionCountsFromRecords(FC.getState().playerMatchPositions, {
  teamId: "chelsea",
  matches: FC.getState().matches,
});
const arsCounts = SD.buildPositionCountsFromRecords(FC.getState().playerMatchPositions, {
  teamId: "arsenal",
  matches: FC.getState().matches,
});
assert(cheCounts.pA?.RB === 15 && !cheCounts.pA?.DM, "H Chelsea depth counts only Chelsea RB");
assert(arsCounts.pA?.DM === 8 && !arsCounts.pA?.RB, "G Arsenal depth counts only Arsenal DM");

// Only current roster for Arsenal proposals
const arsRoster = FC.getState().players.filter((p) => p.teamId === "arsenal");
const arsDepth = SD.fillDepthFromPositionHistory(
  SD.emptySquadDepth("4-2-3-1"),
  arsRoster,
  arsCounts,
);
assert(SD.depthPlayerIds(arsDepth).has("pA"), "G Arsenal can propose transferred player from Arsenal counts");

const cheRoster = FC.getState().players.filter((p) => p.teamId === "chelsea");
assert(!cheRoster.some((p) => p.id === "pA"), "H transferred player not on Chelsea roster for new builds");

// I/J DNP Unknown invalid
FC.upsertPlayerMatchPositions([
  { playerId: "pA", matchId: "mdnp", season: "epl", teamId: "arsenal", position: "", status: "dnp", source: "manual" },
  {
    playerId: "pA",
    matchId: "munk",
    season: "epl",
    teamId: "arsenal",
    position: "CM",
    status: "unknown",
    source: "manual",
  },
]);
FC.upsertMatch({
  id: "mdnp",
  leagueId: "epl",
  matchday: "MW 40",
  status: "FT",
  homeTeamId: "arsenal",
  awayTeamId: "chelsea",
  score: [0, 0],
  lineups: { home: [], away: [] },
});
FC.upsertMatch({
  id: "munk",
  leagueId: "epl",
  matchday: "MW 41",
  status: "FT",
  homeTeamId: "arsenal",
  awayTeamId: "chelsea",
  score: [0, 0],
  lineups: { home: [], away: [] },
});
const ars2 = SD.buildPositionCountsFromRecords(
  [
    ...FC.getState().playerMatchPositions,
    {
      playerId: "pA",
      matchId: "mbad",
      teamId: "arsenal",
      status: "played",
      position: "XYZ",
    },
  ],
  { teamId: "arsenal", matches: FC.getState().matches },
);
assert(ars2.pA?.DM === 8 && !ars2.pA?.XYZ, "I/J DNP Unknown invalid excluded");

// K/L/M audit
const audit = FC.auditPlayerMatchPositions({
  records: [
    { playerId: "", matchId: "m1", teamId: "chelsea", status: "played", position: "RB" },
    { playerId: "ghost", matchId: "m1", teamId: "chelsea", status: "played", position: "RB" },
    { playerId: "pA", matchId: "missing-match", teamId: "chelsea", status: "played", position: "RB" },
    // mc0 is Chelsea vs Arsenal — Spurs is neither side
    { playerId: "pA", matchId: "mc0", teamId: "spurs", status: "played", position: "DM" },
    { playerId: "pA", matchId: "mc0", teamId: "chelsea", status: "played", position: "RB" },
    { playerId: "pA", matchId: "mc0", teamId: "chelsea", status: "played", position: "RB" },
  ],
  players: FC.getState().players,
  matches: FC.getState().matches,
  teams: [...FC.getState().teams, { id: "spurs", name: "Spurs", leagueId: "epl" }],
});
assert(audit.summary.missing_player_id >= 1, "K missing player id detected");
assert(audit.summary.missing_player >= 1, "K missing player ref detected");
assert(audit.summary.missing_match >= 1, "L missing match detected");
assert(audit.summary.mismatched_club_fixture >= 1, "M mismatched club-fixture detected");
assert(audit.summary.duplicate_player_match >= 1, "N duplicate player-match detected");

// N frequency not inflated
const dupCounts = SD.buildPositionCountsFromRecords(
  [
    { playerId: "pA", matchId: "mc0", teamId: "chelsea", status: "played", position: "RB" },
    { playerId: "pA", matchId: "mc0", teamId: "chelsea", status: "played", position: "RB" },
  ],
  { teamId: "chelsea" },
);
assert(dupCounts.pA?.RB === 1, "N duplicates do not inflate frequency");

// O stale squad depth — transfer strips source chart
const chelsea = FC.getState().teams.find((t) => t.id === "chelsea");
assert(
  !chelsea.squadDepth.slots.some((s) => s.players.includes("pA")),
  "O transferred player stripped from Chelsea squad depth",
);
const staleProbe = SD.findStaleSquadDepthIds(
  { formation: "4-2-3-1", goalkeepers: ["gone"], slots: [{ tag: "RB", players: ["gone2", ""] }] },
  arsRoster,
);
assert(staleProbe.includes("gone") && staleProbe.includes("gone2"), "O stale detection works");

// P historical lineups intact
const mChe1 = FC.getState().matches.find((m) => m.id === "mChe1");
assert(mChe1?.lineups?.home?.[0]?.name === "Player A", "P historical lineup intact");

// Q deletion keeps history
const histBefore = FC.getState().playerMatchPositions.length;
const del = FC.removePlayer("pStay");
assert(del.ok && del.positionRecordsKept === 0, "Q removePlayer returns meta");
assert(FC.getState().playerMatchPositions.length === histBefore, "Q deletion does not destroy positions");
assert(!FC.getState().players.some((p) => p.id === "pStay"), "Q player removed from roster");

const histPa = FC.countPlayerMatchPositionsFor("pA");
const delA = FC.removePlayer("pA");
assert(delA.positionRecordsKept === histPa && histPa > 0, "Q historical records kept for deleted player");
assert(
  FC.getState().playerMatchPositions.filter((r) => r.playerId === "pA").length === histPa,
  "Q pA position rows still present",
);

// R/S public compatibility markers
assert(typeof FC.auditPlayerMatchPositions === "function", "R audit API available (profile/history tooling)");
assert(
  fs.readFileSync(path.join(root, "app.js"), "utf8").includes("playerPositionHistoryByClub"),
  "R public Player Profile club history helper present",
);
const depthShape = SD.normalizeSquadDepth(arsDepth, "4-2-3-1");
assert(
  depthShape.goalkeepers.length === 3 && depthShape.slots.length === 10,
  "S squadDepth shape compatible for public/PNG",
);

// Blank teamId must not count toward club
const blank = SD.buildPositionCountsFromRecords(
  [{ playerId: "pA", matchId: "mc0", teamId: "", status: "played", position: "RB" }],
  { teamId: "chelsea" },
);
assert(!blank.pA, "blank teamId excluded from club-scoped counts");

console.log(`\nPhase 5 unit: ${passed} passed, ${failed} failed`);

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

console.log(`\nTOTAL failures=${failed}`);
process.exit(failed ? 1 : 0);
