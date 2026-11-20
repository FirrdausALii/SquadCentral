/**
 * Phase 9B — Players overview / filter helpers.
 * Run: node scripts/phase9b-players-tests.mjs
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import {
  isValidRosterPlayer,
  uniqueValidLeaguePlayers,
  playerMissingInstagram,
  playersOverviewStats,
  filterLeaguePlayers,
  sortPlayersForOverview,
  squadPositionBreakdown,
} from "./lib/phase9b-players-helpers.mjs";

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
  { id: "epl_a", name: "Arsenal", leagueId: "epl" },
  { id: "epl_b", name: "Chelsea", leagueId: "epl" },
];

const players = [
  { id: "p1", name: "Raya", teamId: "epl_a", pos: "GK", role: "GK", number: 1, sortOrder: 0 },
  { id: "p2", name: "Saliba", teamId: "epl_a", pos: "DF", role: "CB", number: 2, sortOrder: 1, instagram: "https://instagram.com/saliba" },
  { id: "p3", name: "Palmer", teamId: "epl_b", pos: "MF", role: "AM", number: 20, sortOrder: 0 },
  { id: "p3-dup", name: "Palmer Dup", teamId: "epl_b", pos: "MF", role: "AM", number: 21, sortOrder: 1 },
  { id: "p3", name: "Palmer Ghost", teamId: "epl_b", pos: "FW", role: "CF", number: 99, sortOrder: 9 },
  { id: "bad", name: "No Team", teamId: "", pos: "FW" },
  { id: "orphan", name: "Orphan", teamId: "gone", pos: "FW" },
  { id: "p4", name: "Jackson", teamId: "epl_b", pos: "FW", role: "CF", number: 15, sortOrder: 2, instagramNone: true },
];

{
  assert(isValidRosterPlayer(players[0], new Set(["epl_a", "epl_b"])), "valid player");
  assert(!isValidRosterPlayer(players[5], new Set(["epl_a"])), "blank team invalid");
  assert(!isValidRosterPlayer(players[6], new Set(["epl_a", "epl_b"])), "orphan team invalid");
}

{
  const unique = uniqueValidLeaguePlayers(players, teams);
  assert(unique.length === 5, "unique valid count (dedupe p3, drop bad/orphan)");
  assert(unique.filter((p) => p.id === "p3").length === 1, "duplicate id once");
  assert(unique.find((p) => p.id === "p3").pos === "MF", "first p3 wins");
}

{
  assert(playerMissingInstagram({ instagram: "" }), "missing ig");
  assert(!playerMissingInstagram({ instagram: "https://instagram.com/x" }), "has ig");
  assert(!playerMissingInstagram({ instagramNone: true }), "instagramNone not gap");
}

{
  const stats = playersOverviewStats(players, teams);
  assert(stats.total === 5, "stats total");
  assert(stats.clubs === 2, "stats clubs");
  assert(stats.pos.GK === 1 && stats.pos.DF === 1 && stats.pos.MF === 2 && stats.pos.FW === 1, "stats pos");
  assert(stats.igMissing === 3, "stats ig missing (raya, palmer, p3-dup; jackson none)");
}

{
  const byClub = filterLeaguePlayers(players, { teams, clubId: "epl_a" });
  assert(byClub.length === 2 && byClub.every((p) => p.teamId === "epl_a"), "filter club");
  const byPos = filterLeaguePlayers(players, { teams, posGroup: "FW" });
  assert(byPos.length === 1 && byPos[0].id === "p4", "filter FW");
  const byIg = filterLeaguePlayers(players, { teams, igGapOnly: true });
  assert(byIg.every((p) => playerMissingInstagram(p)), "filter ig gap");
  assert(byIg.length === 3, "ig gap count");
  const byName = filterLeaguePlayers(players, {
    teams,
    query: "saliba",
    teamNameById: { epl_a: "Arsenal", epl_b: "Chelsea" },
  });
  assert(byName.length === 1 && byName[0].id === "p2", "filter name");
  const byClubName = filterLeaguePlayers(players, {
    teams,
    query: "chel",
    teamNameById: { epl_a: "Arsenal", epl_b: "Chelsea" },
  });
  assert(byClubName.length >= 2 && byClubName.every((p) => p.teamId === "epl_b"), "search by club name");
}

{
  const sorted = sortPlayersForOverview(
    uniqueValidLeaguePlayers(players, teams),
    { epl_a: "Arsenal", epl_b: "Chelsea" },
  );
  assert(sorted[0].teamId === "epl_a", "overview sort club first");
  assert(squadPositionBreakdown(sorted).MF === 2, "breakdown MF");
}

{
  const r = spawnSync(
    process.execPath,
    [
      "-e",
      "require('./phase9b-players.js'); const P=global.Phase9BPlayers; if(!P||P.playersOverviewStats([{id:'a',teamId:'t',pos:'GK'}],[{id:'t'}]).total!==1) process.exit(2);",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert(r.status === 0, "browser phase9b-players.js loads");
}

console.log(`\nPhase 9B: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
