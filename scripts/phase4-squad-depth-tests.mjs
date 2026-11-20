/**
 * Phase 4 — Squad Depth position-history integration tests.
 * Run: node scripts/phase4-squad-depth-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const sandbox = { console, setTimeout, clearTimeout, AbortController };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "squad-depth.js"), "utf8"), sandbox);
const SD = sandbox.SquadDepth;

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

assert(typeof SD?.fillDepthFromPositionHistory === "function", "API fillDepthFromPositionHistory");
assert(typeof SD?.proposeDepthFromPositionHistory === "function", "API proposeDepthFromPositionHistory");
assert(typeof SD?.buildPositionCountsFromRecords === "function", "API buildPositionCountsFromRecords");

const roster = [
  { id: "pA", name: "Player A", number: 2, role: "CB", pos: "DF", teamId: "t1" },
  { id: "pB", name: "Player B", number: 4, role: "DM", pos: "MF", teamId: "t1" },
  { id: "pC", name: "Player C", number: 8, role: "AM", pos: "MF", teamId: "t1" },
  { id: "pD", name: "Player D", number: 11, role: "RW", pos: "FW", teamId: "t1" },
  { id: "pGk", name: "Keeper", number: 1, role: "GK", pos: "GK", teamId: "t1" },
  { id: "pOf", name: "Outfield Only", number: 7, role: "CM", pos: "MF", teamId: "t1" },
  { id: "pFb", name: "Fallback FB", number: 3, role: "RB", pos: "DF", teamId: "t1" },
  { id: "pTie1", name: "Tie Alpha", number: 14, role: "CM", pos: "MF", teamId: "t1" },
  { id: "pTie2", name: "Tie Beta", number: 15, role: "CM", pos: "MF", teamId: "t1" },
];

const counts = {
  pA: { RB: 12, CB: 3 },
  pB: { CB: 10, DM: 4 },
  pC: { CM: 8, DM: 6 },
  pD: { LW: 7, RW: 3 },
  pGk: { GK: 20 },
  pOf: { CM: 5 },
};

function slotPlayer(depth, tag, pass = 0) {
  const slot = depth.slots.find((s) => s.tag === tag && s.players[pass]);
  if (slot) return slot.players[pass];
  const any = depth.slots.find((s) => s.tag === tag);
  return any?.players?.[pass] || "";
}

function playerPrimarySlot(depth, playerId) {
  for (let i = 0; i < depth.goalkeepers.length; i++) {
    if (depth.goalkeepers[i] === playerId) return { kind: "gk", tag: "GK", index: i };
  }
  for (let i = 0; i < depth.slots.length; i++) {
    for (let pass = 0; pass < 2; pass++) {
      if (depth.slots[i].players[pass] === playerId) {
        return { kind: "slot", tag: depth.slots[i].tag, index: i, pass };
      }
    }
  }
  return null;
}

// A — RB 12 / CB 3 → RB
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, counts);
  const where = playerPrimarySlot(filled, "pA");
  assert(where?.tag === "RB", "A Player A ranks primarily as RB");
}

// B — CB 10 / DM 4 → CB
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, counts);
  const where = playerPrimarySlot(filled, "pB");
  assert(where?.tag === "CB", "B Player B ranks primarily as CB");
}

// C/D/E/F — counts builder filters
{
  const records = [
    { playerId: "pX", matchId: "m1", teamId: "t1", status: "played", position: "RB" },
    { playerId: "pX", matchId: "m2", teamId: "t1", status: "dnp", position: "RB" },
    { playerId: "pX", matchId: "m3", teamId: "t1", status: "unknown", position: "RB" },
    { playerId: "pX", matchId: "m4", teamId: "t1", status: "played", position: "" },
    { playerId: "pX", matchId: "m5", teamId: "t1", status: "played", position: "XYZ" },
    { playerId: "pX", matchId: "m6", teamId: "t1", status: "played", position: "RB" },
    { playerId: "pX", matchId: "m6", teamId: "t1", status: "played", position: "RB" },
    { playerId: "pY", matchId: "m7", teamId: "t2", status: "played", position: "CB" },
  ];
  const built = SD.buildPositionCountsFromRecords(records, {
    teamId: "t1",
    rosterIds: new Set(["pX"]),
  });
  assert(built.pX?.RB === 2, "C/D/E/F DNP unknown empty invalid dup excluded; RB=2");
  assert(!built.pY, "F other-club excluded");
}

// G — no history → Player Info fallback
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, {
    pFb: {},
  });
  const where = playerPrimarySlot(filled, "pFb");
  assert(where?.tag === "RB", "G profile fallback RB when no history");
}

// H — only DNP/Unknown → treated as no history → fallback
{
  const built = SD.buildPositionCountsFromRecords(
    [
      { playerId: "pFb", matchId: "m1", teamId: "t1", status: "dnp", position: "" },
      { playerId: "pFb", matchId: "m2", teamId: "t1", status: "unknown", position: "RB" },
    ],
    { teamId: "t1", rosterIds: new Set(["pFb"]) },
  );
  assert(!built.pFb || SD.playedTotalFromCounts(built.pFb) === 0, "H DNP/Unknown yield no counts");
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, built);
  const where = playerPrimarySlot(filled, "pFb");
  assert(where?.tag === "RB", "H fallback to Player Info RB");
}

// I — GK not on outfield
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, {
    pGk: { GK: 15 },
  });
  const where = playerPrimarySlot(filled, "pGk");
  assert(where?.kind === "gk", "I goalkeeper stays in GK slots");
  assert(
    !filled.slots.some((s) => s.players.includes("pGk")),
    "I goalkeeper not on outfield slot",
  );
}

// J — outfield not in GK
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, {
    pOf: { CM: 9 },
  });
  assert(!filled.goalkeepers.includes("pOf"), "J outfield not assigned to GK");
}

// K — no duplicate across primary slots
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, counts);
  const ids = [];
  for (const id of filled.goalkeepers) if (id) ids.push(id);
  for (const s of filled.slots) for (const id of s.players) if (id) ids.push(id);
  assert(new Set(ids).size === ids.length, "K no duplicated players on chart");
}

// L — tied frequencies deterministic (roster order / id)
{
  const tied = { pTie1: { CM: 5 }, pTie2: { CM: 5 } };
  const a = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, tied);
  const b = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, tied);
  assert(
    JSON.stringify(a.slots) === JSON.stringify(b.slots) &&
      JSON.stringify(a.goalkeepers) === JSON.stringify(b.goalkeepers),
    "L tied frequencies deterministic",
  );
  const firstCm = a.slots.find((s) => s.tag === "CM" && s.players[0])?.players[0];
  assert(firstCm === "pTie1", "L earlier roster order wins tie");
}

// M — preview does not mutate input depth object identity beyond return
{
  const current = SD.emptySquadDepth("4-2-3-1");
  current.slots[3].players[0] = "manual-keep";
  const snapshot = JSON.stringify(current);
  const proposal = SD.proposeDepthFromPositionHistory(current, roster, counts, { mode: "all" });
  assert(proposal?.depth && proposal.assignments, "M proposal shape");
  assert(JSON.stringify(current) === snapshot, "M preview does not mutate source depth");
}

// N — manual unchanged unless replace
{
  const current = SD.emptySquadDepth("4-2-3-1");
  current.slots.find((s) => s.tag === "RB").players[0] = "manualRB";
  const emptyMode = SD.fillDepthFromPositionHistory(current, roster, counts, { mode: "empty" });
  assert(
    emptyMode.slots.find((s) => s.tag === "RB").players[0] === "manualRB",
    "N fill-empty keeps manual RB",
  );
  const allMode = SD.fillDepthFromPositionHistory(current, roster, counts, { mode: "all" });
  assert(
    allMode.slots.find((s) => s.tag === "RB").players[0] !== "manualRB",
    "N replace-all overwrites manual when requested",
  );
}

// O — selected slots only
{
  const current = SD.emptySquadDepth("4-2-3-1");
  const rbIdx = current.slots.findIndex((s) => s.tag === "RB");
  const lbIdx = current.slots.findIndex((s) => s.tag === "LB");
  current.slots[rbIdx].players[0] = "manualRB";
  current.slots[lbIdx].players[0] = "manualLB";
  const next = SD.fillDepthFromPositionHistory(current, roster, { pA: { RB: 12 } }, {
    mode: "selected",
    selectedKeys: [`slot:${rbIdx}`],
  });
  assert(next.slots[lbIdx].players[0] === "manualLB", "O unrelated manual LB kept");
  assert(next.slots[rbIdx].players[0] !== "manualRB", "O selected RB rebuilt");
}

// P — stale IDs detected / excluded
{
  const current = SD.emptySquadDepth("4-2-3-1");
  current.slots[0].players[0] = "gone-player";
  current.goalkeepers[0] = "gone-gk";
  const stale = SD.findStaleSquadDepthIds(current, roster);
  assert(stale.includes("gone-player") && stale.includes("gone-gk"), "P stale ids detected");
  const proposal = SD.proposeDepthFromPositionHistory(current, roster, counts, { mode: "all" });
  assert(proposal.staleIds.includes("gone-player"), "P stale listed in proposal");
  assert(!SD.depthPlayerIds(proposal.depth).has("gone-player"), "P stale excluded from suggestions");
}

// Q — historical position records untouched by depth fill (counts input only)
{
  const records = [
    { playerId: "pA", matchId: "m1", teamId: "t1", status: "played", position: "RB", source: "manual" },
  ];
  const before = JSON.stringify(records);
  SD.buildPositionCountsFromRecords(records, { teamId: "t1" });
  SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, counts);
  assert(JSON.stringify(records) === before, "Q position records intact");
}

// R — public-compatible storage shape
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-2-3-1"), roster, counts);
  const normalized = SD.normalizeSquadDepth(filled, "4-2-3-1");
  assert(
    normalized.formation === "4-2-3-1" &&
      normalized.goalkeepers.length === 3 &&
      normalized.slots.length === 10 &&
      normalized.slots.every((s) => Array.isArray(s.players) && s.players.length === 2),
    "R squadDepth shape compatible for public/PNG",
  );
}

// Extra: Player C → CM, Player D → LW
{
  const filled = SD.fillDepthFromPositionHistory(SD.emptySquadDepth("4-3-3"), roster, counts);
  assert(playerPrimarySlot(filled, "pC")?.tag === "CM", "extra Player C → CM");
  assert(playerPrimarySlot(filled, "pD")?.tag === "LW", "extra Player D → LW");
}

console.log(`\nPhase 4 unit: ${passed} passed, ${failed} failed`);

function runSuite(label, file) {
  const r = spawnSync(process.execPath, [path.join(root, file)], {
    cwd: root,
    encoding: "utf8",
  });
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

console.log(`\nTOTAL failures=${failed}`);
process.exit(failed ? 1 : 0);
