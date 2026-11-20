/**
 * Phase 9C — Player profile / match-position helpers.
 * Run: node scripts/phase9c-player-profile-tests.mjs
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import {
  isValidPlayedPositionRow,
  countPlayedAppearances,
  positionDistributionFromRecords,
  recentPlayedActivity,
  historicalClubsFromRecords,
  countGoalsAssistsForPlayer,
  matchPositionProgressFromKinds,
  validatePlayedRequiresPosition,
  bulkApplyPreview,
  buildPlayerProfileSummary,
} from "./lib/phase9c-player-profile-helpers.mjs";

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

const playerId = "p1";
const records = [
  { playerId, matchId: "m1", status: "played", position: "RB", teamId: "t_old" },
  { playerId, matchId: "m1", status: "played", position: "RB", teamId: "t_old" },
  { playerId, matchId: "m2", status: "played", position: "CB", teamId: "t_cur" },
  { playerId, matchId: "m3", status: "dnp", position: "", teamId: "t_cur" },
  { playerId, matchId: "m4", status: "unknown", position: "", teamId: "t_cur" },
  { playerId, matchId: "m5", status: "played", position: "", teamId: "t_cur" },
  { playerId: "other", matchId: "m6", status: "played", position: "CM", teamId: "t_cur" },
];

{
  assert(isValidPlayedPositionRow(records[0], playerId), "valid played");
  assert(!isValidPlayedPositionRow(records[2], "x"), "wrong player");
  assert(!isValidPlayedPositionRow(records[3], playerId), "dnp not appearance");
  assert(!isValidPlayedPositionRow(records[5], playerId), "played without pos invalid");
}

{
  assert(countPlayedAppearances(records, playerId) === 2, "apps dedupe + valid only");
  assert(countPlayedAppearances([], playerId) === null, "no apps → null not 0");
  const dist = positionDistributionFromRecords(records, playerId);
  assert(dist.RB === 1 && dist.CB === 1 && !dist.CM, "position dist");
}

{
  const matches = [
    { id: "m2", matchday: "MW 2", time: "Sun", score: [1, 0], homeTeamId: "t_cur", awayTeamId: "t_x" },
    { id: "m1", matchday: "MW 1", time: "Sat", score: [0, 0], homeTeamId: "t_old", awayTeamId: "t_y" },
  ];
  const recent = recentPlayedActivity(records, matches, playerId, {
    limit: 5,
    teamNameById: { t_cur: "Current", t_old: "Old" },
  });
  assert(recent.length === 2, "recent count");
  assert(recent[0].matchId === "m2", "recent newest first by time");
  const hist = historicalClubsFromRecords(records, playerId, {
    currentTeamId: "t_cur",
    teamNameById: { t_old: "Old FC", t_cur: "Current" },
  });
  assert(hist.length === 1 && hist[0].name === "Old FC", "historical club from records");
}

{
  const matches = [
    {
      id: "g1",
      homeTeamId: "t_cur",
      awayTeamId: "t_x",
      goalEvents: [
        { scorer: "Alpha Player", assist: "Beta", side: "home" },
        { scorer: "Other", assist: "Alpha Player", side: "away" },
        { scorer: "Alpha Player", assist: null, type: "og", side: "home" },
      ],
    },
  ];
  const ga = countGoalsAssistsForPlayer("Alpha Player", matches, {
    playerTeamIds: new Set(["t_cur"]),
  });
  assert(ga.available === true, "goals available");
  assert(ga.goals === 1, "goals ignore OG / count name");
  assert(ga.assists === 1, "assists count");
  const none = countGoalsAssistsForPlayer("Alpha Player", [{ id: "x", homeTeamId: "t_cur", goalEvents: [] }], {
    playerTeamIds: new Set(["t_cur"]),
  });
  assert(none.available === false && none.goals === null, "no events → unavailable not zero");
}

{
  const prog = matchPositionProgressFromKinds(["open", "played", "need-pos", "dnp", "unknown", "open"]);
  assert(prog.total === 6 && prog.open === 2 && prog.played === 2 && prog.needPos === 1, "progress kinds");
  assert(prog.notRecorded === 2, "not recorded alias");
}

{
  assert(validatePlayedRequiresPosition("played", "").ok === false, "played needs pos");
  assert(validatePlayedRequiresPosition("played", "RB").ok === true, "played with pos");
  assert(validatePlayedRequiresPosition("dnp", "").ok === true, "dnp no pos");
  assert(bulkApplyPreview({ selectedCount: 0, status: "played", position: "CB" }).includes("Select"), "bulk empty");
  assert(bulkApplyPreview({ selectedCount: 3, status: "played", position: "CB" }).includes("CB"), "bulk preview");
  assert(bulkApplyPreview({ selectedCount: 2, status: "__clear__" }).includes("Clear"), "bulk clear preview");
}

{
  const summary = buildPlayerProfileSummary({
    player: { id: playerId, name: "Alpha Player", teamId: "t_cur", pos: "DF", role: "RB", number: 2, captain: true },
    records,
    matches: [
      {
        id: "m2",
        matchday: "MW 2",
        time: "Sun",
        score: [2, 1],
        homeTeamId: "t_cur",
        awayTeamId: "t_x",
        goalEvents: [{ scorer: "Alpha Player", assist: null, side: "home" }],
      },
    ],
    teams: [
      { id: "t_cur", name: "Current" },
      { id: "t_old", name: "Old FC" },
    ],
    currentTeam: { id: "t_cur", name: "Current" },
  });
  assert(summary.appearances === 2, "summary apps");
  assert(summary.goalsAvailable && summary.goals === 1, "summary goals");
  assert(summary.historicalClubs[0]?.name === "Old FC", "summary hist clubs");
  assert(summary.captain === true, "summary captain");
}

{
  const r = spawnSync(
    process.execPath,
    [
      "-e",
      "require('./phase9c-player-profile.js'); const P=global.Phase9CPlayerProfile; if(!P||P.countPlayedAppearances([{playerId:'a',matchId:'m',status:'played',position:'CB'}],'a')!==1) process.exit(2);",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert(r.status === 0, "browser phase9c-player-profile.js loads");
}

console.log(`\nPhase 9C: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
