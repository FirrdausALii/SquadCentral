/**
 * Phase 9D — Matchweek ↔ Players integration helpers.
 * Run: node scripts/phase9d-integration-tests.mjs
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import {
  isFixtureCompletedForPositions,
  buildMatchweekToPlayersNav,
  buildPlayersToMatchweekNav,
  clubMatchRecordingProgress,
  dedupeRecordsByPlayerMatch,
  fixtureContextSummary,
  dirtyNavigationDecision,
  workspaceOpenGuarantees,
  recordKindFromStatusPosition,
} from "./lib/phase9d-integration-helpers.mjs";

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

const matchFt = {
  id: "m1",
  leagueId: "epl",
  matchday: "MW 10",
  time: "Sat 15:00",
  status: "FT",
  homeTeamId: "home",
  awayTeamId: "away",
  score: [2, 1],
};
const matchNs = { ...matchFt, id: "m2", status: "NS" };

{
  assert(isFixtureCompletedForPositions(matchFt), "FT completed");
  assert(isFixtureCompletedForPositions({ status: "AET" }), "AET completed");
  assert(isFixtureCompletedForPositions({ status: "PEN" }), "PEN completed");
  assert(isFixtureCompletedForPositions({ status: "AWD" }), "AWD completed");
  assert(!isFixtureCompletedForPositions(matchNs), "NS not completed");
}

{
  const home = buildMatchweekToPlayersNav({ match: matchFt, teamId: "home", side: "home" });
  assert(home.ok && home.context.teamId === "home" && home.context.side === "home", "MW→Players home");
  assert(home.context.matchId === "m1" && home.context.leagueId === "epl", "MW→Players match+league");
  assert(home.writesOnOpen === false && home.autoAssign === false, "MW→Players no writes/auto");
  const away = buildMatchweekToPlayersNav({ match: matchFt, teamId: "away", side: "away" });
  assert(away.ok && away.context.side === "away", "MW→Players away");
  const badSide = buildMatchweekToPlayersNav({ match: matchFt, teamId: "away", side: "home" });
  assert(!badSide.ok, "MW→Players rejects mismatched side");
  const early = buildMatchweekToPlayersNav({ match: matchNs, teamId: "home", side: "home" });
  assert(!early.ok && early.completed === false, "MW→Players blocks incomplete fixture");
}

{
  const nav = buildPlayersToMatchweekNav({ match: matchFt, playerId: "p1", teamId: "home" });
  assert(nav.ok && nav.context.matchId === "m1", "Players→MW matchId");
  assert(nav.context.leagueId === "epl" && nav.context.matchweek === 10, "Players→MW league+mw");
  assert(nav.context.playerId === "p1" && nav.context.teamId === "home", "Players→MW player+club");
  assert(nav.writesOnOpen === false, "Players→MW no writes");
}

{
  const roster = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
  const records = [
    { playerId: "p1", matchId: "m1", status: "played", position: "CB", teamId: "home" },
    { playerId: "p1", matchId: "m1", status: "played", position: "CB", teamId: "home" },
    { playerId: "p2", matchId: "m1", status: "dnp", position: "", teamId: "home" },
    { playerId: "p3", matchId: "m1", status: "played", position: "", teamId: "home" },
    { playerId: "pX", matchId: "m1", status: "unknown", position: "", teamId: "other" },
  ];
  const prog = clubMatchRecordingProgress({
    matchId: "m1",
    teamId: "home",
    rosterPlayers: roster,
    records,
  });
  assert(prog.eligibleAvailable && prog.eligible === 3, "progress eligible=roster");
  assert(prog.recorded === 3 && prog.open === 0, "progress all roster touched");
  assert(prog.played === 2 && prog.needPos === 1 && prog.dnp === 1, "progress kinds");
  assert(prog.notParticipation === true, "progress not participation");
  assert(prog.ratioLabel === "3/3", "progress ratio");

  const hist = clubMatchRecordingProgress({
    matchId: "m1",
    teamId: "home",
    rosterPlayers: roster,
    records: [
      ...records,
      { playerId: "p1", matchId: "m1", status: "played", position: "RB", teamId: "old_club" },
    ],
  });
  // teamId home row wins first for p1; old_club row skipped by club filter when deduped after filter
  assert(hist.recorded === 3, "historical other-team rows not counted for this club");

  const noRoster = clubMatchRecordingProgress({
    matchId: "m1",
    teamId: "home",
    rosterPlayers: [],
    records,
  });
  assert(noRoster.eligibleAvailable === false && noRoster.eligible === null, "no invented denominator");
  assert(noRoster.ratioLabel.includes("recorded") || noRoster.ratioLabel === "—", "unavailable denominator label");
}

{
  const dup = dedupeRecordsByPlayerMatch([
    { playerId: "a", matchId: "m", status: "played", position: "GK" },
    { playerId: "a", matchId: "m", status: "dnp", position: "" },
  ]);
  assert(dup.length === 1 && dup[0].status === "played", "dedupe player+match first wins");
}

{
  const ctx = fixtureContextSummary(matchFt, {
    teamId: "home",
    teamNameById: { home: "Home FC", away: "Away FC" },
  });
  assert(ctx.side === "home" && ctx.opponentName === "Away FC", "fixture context side/opp");
  assert(ctx.scoreLabel === "2–1" && ctx.completed, "fixture context score");
}

{
  assert(dirtyNavigationDecision({ dirty: false }).allow === true, "clean leave ok");
  assert(dirtyNavigationDecision({ dirty: true, confirmResult: false }).allow === false, "dirty cancel");
  assert(dirtyNavigationDecision({ dirty: true, confirmResult: true }).allow === true, "dirty confirm");
}

{
  const g = workspaceOpenGuarantees();
  assert(!g.createsRecords && !g.autoAssignPlayed && !g.autoSave, "open guarantees no writes");
  assert(recordKindFromStatusPosition("unknown", "") === "unknown", "unknown is recorded kind");
  assert(recordKindFromStatusPosition("", "") === "open", "empty is not recorded");
}

{
  const r = spawnSync(
    process.execPath,
    [
      "-e",
      "require('./phase9d-integration.js'); const P=global.Phase9DIntegration; if(!P||!P.isFixtureCompletedForPositions({status:'FT'})) process.exit(2);",
    ],
    { cwd: root, encoding: "utf8" },
  );
  assert(r.status === 0, "browser phase9d-integration.js loads");
}

console.log(`\nPhase 9D: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
