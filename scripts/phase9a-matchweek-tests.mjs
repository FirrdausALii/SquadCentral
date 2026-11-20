/**
 * Phase 9A — Matchweek dashboard / attention helpers.
 * Run: node scripts/phase9a-matchweek-tests.mjs
 */
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import {
  fixtureStatusBucket,
  fixtureScorePair,
  namedGoalEvents,
  creditedScoreFromGoalEvents,
  fixtureAttentionReasons,
  fixtureNeedsAttention,
  matchweekDashboardStats,
  matchPassesTeamSearch,
  matchPassesStatusFilter,
  groupFixturesByDate,
  expandMatchdayChangeTags,
} from "./lib/phase9a-matchweek-helpers.mjs";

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

// Status buckets
{
  assert(fixtureStatusBucket({ status: "FT" }) === "FT", "bucket FT");
  assert(fixtureStatusBucket({ status: "AET" }) === "FT", "bucket AET → FT");
  assert(fixtureStatusBucket({ status: "NS" }) === "NS", "bucket NS");
  assert(fixtureStatusBucket({ status: "LIVE" }) === "LIVE", "bucket LIVE");
  assert(fixtureStatusBucket({ status: "HT" }) === "LIVE", "bucket HT → LIVE");
  assert(fixtureStatusBucket({ status: "POSTP" }) === "POSTP", "bucket POSTP");
  assert(fixtureStatusBucket({ status: "postponed" }) === "POSTP", "bucket postponed");
}

// Score pair validity
{
  assert(fixtureScorePair({ score: [2, 1] }).valid === true, "score valid");
  assert(fixtureScorePair({ score: [2, 1] }).total === 3, "score total");
  assert(fixtureScorePair({}).valid === false, "score missing invalid");
  assert(fixtureScorePair({ score: ["x", 1] }).valid === false, "score non-numeric invalid");
}

// Credited goals / OG
{
  const events = [
    { minute: 10, side: "home", scorer: "A" },
    { minute: 20, side: "away", scorer: "B", type: "og" },
  ];
  assert(creditedScoreFromGoalEvents(events)[0] === 2, "OG away credits home");
  assert(creditedScoreFromGoalEvents(events)[1] === 0, "OG away not away goal");
  assert(namedGoalEvents({ goalEvents: [...events, { scorer: "  " }] }).length === 2, "blank scorer ignored");
}

// Needs attention — incomplete scorers (assists NOT required)
{
  const ftIncomplete = {
    status: "FT",
    score: [2, 0],
    goalEvents: [{ minute: 10, side: "home", scorer: "OnlyOne" }],
  };
  assert(fixtureNeedsAttention(ftIncomplete), "FT 2-0 with 1 scorer → attention");
  assert(fixtureAttentionReasons(ftIncomplete).includes("incomplete_scorers"), "reason incomplete_scorers");

  const ftWithAssistsOptional = {
    status: "FT",
    score: [1, 0],
    goalEvents: [{ minute: 10, side: "home", scorer: "A", assist: null }],
  };
  assert(!fixtureNeedsAttention(ftWithAssistsOptional), "goal without assist is valid");

  const goalless = { status: "FT", score: [0, 0], goalEvents: [] };
  assert(!fixtureNeedsAttention(goalless), "0-0 without events is fine");

  const upcoming = { status: "NS", score: [0, 0], goalEvents: [] };
  assert(!fixtureNeedsAttention(upcoming), "NS not attention");

  const mismatch = {
    status: "FT",
    score: [1, 0],
    goalEvents: [
      { minute: 10, side: "home", scorer: "A" },
      { minute: 20, side: "away", scorer: "B" },
    ],
  };
  assert(fixtureAttentionReasons(mismatch).includes("score_event_mismatch"), "score≠events");

  const missingScore = { status: "FT", goalEvents: [] };
  assert(fixtureAttentionReasons(missingScore).includes("missing_score"), "FT missing score");
}

// Dashboard stats + completion %
{
  const matches = [
    { status: "FT", score: [1, 0], goalEvents: [{ side: "home", scorer: "A" }], lineups: { home: [{}], away: [] } },
    { status: "FT", score: [2, 0], goalEvents: [{ side: "home", scorer: "A" }] },
    { status: "NS", score: [0, 0], goalEvents: [] },
    { status: "LIVE", score: [0, 0], goalEvents: [] },
    { status: "POSTP", score: [0, 0], goalEvents: [] },
  ];
  const stats = matchweekDashboardStats(matches);
  assert(stats.fixtures === 5, "stats fixtures");
  assert(stats.completed === 2, "stats completed");
  assert(stats.upcoming === 1, "stats upcoming");
  assert(stats.live === 1, "stats live");
  assert(stats.postponed === 1, "stats postponed");
  assert(stats.needsAttention === 1, "stats attention (incomplete scorers)");
  assert(stats.ready === 1, "stats ready");
  assert(stats.completionPct === 20, "completionPct = ready/total = 1/5 → 20");
  assert(stats.withLineups === 1, "stats lineups");
  assert(matchweekDashboardStats([]).completionPct === null, "empty completion null");
}

// Filters + grouping
{
  const names = { a: "Arsenal", b: "Chelsea" };
  const m = { homeTeamId: "a", awayTeamId: "b", status: "FT", score: [1, 0], goalEvents: [{ side: "home", scorer: "X" }], time: "Sat 1 Nov", stadium: "Emirates" };
  assert(matchPassesTeamSearch(m, "arse", names), "search home");
  assert(matchPassesTeamSearch(m, "chel", names), "search away");
  assert(!matchPassesTeamSearch(m, "liverpool", names), "search miss");
  assert(matchPassesStatusFilter(m, "ft"), "status ft");
  assert(!matchPassesStatusFilter(m, "ns"), "status ns miss");
  assert(!matchPassesStatusFilter({ status: "NS", score: [0, 0] }, "attention"), "NS not attention filter");

  const groups = groupFixturesByDate([
    { id: "1", time: "Sat" },
    { id: "2", time: "Sun" },
    { id: "3", time: "Sat" },
    { id: "4", time: "" },
  ]);
  assert(groups.length === 3, "date groups");
  assert(groups[0].matches.length === 2, "Sat group size");
  assert(groups[2].dateLabel === "Date TBD", "empty time → Date TBD");
}

// Fetch review change expansion
{
  const local = {
    goalEvents: [{ minute: 10, side: "home", scorer: "A", assist: "B" }],
  };
  const tmScorersOnly = {
    goals: [{ minute: 10, side: "home", scorer: "A", assist: "C" }],
  };
  const tags = expandMatchdayChangeTags(["goals", "score"], local, tmScorersOnly);
  assert(tags.includes("assists"), "expand assists when assist differs");
  assert(tags.includes("score"), "keep score tag");
  assert(!tags.includes("goals") || tags.includes("assists"), "goals refined");

  const same = expandMatchdayChangeTags(["goals"], local, {
    goals: [{ minute: 10, side: "home", scorer: "A", assist: "B" }],
  });
  assert(same.includes("goals"), "identical goals keep goals tag");
}

console.log(`\nPhase 9A helpers: ${passed} passed, ${failed} failed`);

if (failed) process.exit(1);

// Also confirm browser mirror loads
{
  const r = spawnSync(process.execPath, ["-e", "require('./phase9a-matchweek.js'); const P=global.Phase9AMatchweek; if(!P||P.fixtureStatusBucket({status:'FT'})!=='FT') process.exit(2);"], {
    cwd: root,
    encoding: "utf8",
  });
  assert(r.status === 0, "browser phase9a-matchweek.js loads");
}

console.log(`Phase 9A total: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
