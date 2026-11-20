/**
 * Phase 9A Matchweek helpers (browser).
 * Keep in sync with scripts/lib/phase9a-matchweek-helpers.mjs
 */
(function (global) {
  const FINISHED_STATUSES = new Set(["FT", "AET", "PEN", "AWD"]);
  const LIVE_STATUSES = new Set(["LIVE", "HT"]);
  const POSTPONED_STATUSES = new Set(["POSTP", "POSTPONED", "PP"]);

  function normalizeFixtureStatusRaw(status) {
    return String(status ?? "NS").trim().toUpperCase() || "NS";
  }

  function fixtureStatusBucket(match) {
    const raw = normalizeFixtureStatusRaw(match?.status);
    if (POSTPONED_STATUSES.has(raw)) return "POSTP";
    if (LIVE_STATUSES.has(raw)) return "LIVE";
    if (FINISHED_STATUSES.has(raw)) return "FT";
    if (raw === "NS" || raw === "SCHEDULED" || raw === "TIMED") return "NS";
    return "OTHER";
  }

  function fixtureScorePair(match) {
    const hs = match?.score?.[0];
    const as = match?.score?.[1];
    const home = Number(hs);
    const away = Number(as);
    const valid =
      Array.isArray(match?.score) &&
      match.score.length >= 2 &&
      Number.isFinite(home) &&
      Number.isFinite(away) &&
      home >= 0 &&
      away >= 0;
    return {
      valid,
      home: valid ? home : 0,
      away: valid ? away : 0,
      total: valid ? home + away : 0,
    };
  }

  function namedGoalEvents(match) {
    return (match?.goalEvents ?? []).filter((ev) => String(ev?.scorer ?? "").trim());
  }

  function creditedScoreFromGoalEvents(events) {
    const list = Array.isArray(events) ? events : [];
    let hs = 0;
    let as = 0;
    let ogHome = 0;
    let ogAway = 0;
    for (const g of list) {
      const side = g?.side === "away" ? "away" : "home";
      const type = String(g?.type ?? "").toLowerCase();
      if (type === "og") {
        if (side === "home") ogHome += 1;
        else ogAway += 1;
      } else if (side === "home") hs += 1;
      else as += 1;
    }
    return [hs + ogAway, as + ogHome];
  }

  function fixtureAttentionReasons(match) {
    const reasons = [];
    const bucket = fixtureStatusBucket(match);
    const score = fixtureScorePair(match);
    const events = namedGoalEvents(match);
    const finished = bucket === "FT";
    const live = bucket === "LIVE";

    if (finished && !score.valid) {
      reasons.push("missing_score");
    }

    if (events.length) {
      const [ch, ca] = creditedScoreFromGoalEvents(events);
      if (score.valid && (ch !== score.home || ca !== score.away)) {
        reasons.push("score_event_mismatch");
      }
    }

    if ((finished || live || score.total > 0) && score.valid && score.total > 0) {
      if (events.length < score.total) {
        reasons.push("incomplete_scorers");
      }
    }

    return reasons;
  }

  function fixtureNeedsAttention(match) {
    return fixtureAttentionReasons(match).length > 0;
  }

  function matchweekDashboardStats(matches) {
    const list = Array.isArray(matches) ? matches : [];
    let completed = 0;
    let upcoming = 0;
    let live = 0;
    let postponed = 0;
    let needsAttention = 0;
    let goals = 0;
    let withLineups = 0;
    let ready = 0;

    for (const m of list) {
      const bucket = fixtureStatusBucket(m);
      const attention = fixtureNeedsAttention(m);
      if (attention) needsAttention += 1;
      if (bucket === "FT") {
        completed += 1;
        if (!attention) ready += 1;
      } else if (bucket === "NS") upcoming += 1;
      else if (bucket === "LIVE") live += 1;
      else if (bucket === "POSTP") postponed += 1;

      goals += namedGoalEvents(m).length;
      const xi =
        (Array.isArray(m?.lineups?.home) ? m.lineups.home.length : 0) +
        (Array.isArray(m?.lineups?.away) ? m.lineups.away.length : 0);
      if (xi > 0) withLineups += 1;
    }

    const total = list.length;
    const completionPct = total === 0 ? null : Math.round((100 * ready) / total);

    return {
      fixtures: total,
      completed,
      upcoming,
      live,
      postponed,
      needsAttention,
      goals,
      withLineups,
      ready,
      completionPct,
    };
  }

  function matchPassesTeamSearch(match, query, teamNameById) {
    const q = String(query ?? "")
      .trim()
      .toLowerCase();
    if (!q) return true;
    const map = teamNameById || {};
    const home = map[match?.homeTeamId] || match?.homeTeamName || match?.homeName || "";
    const away = map[match?.awayTeamId] || match?.awayTeamName || match?.awayName || "";
    return (
      String(home).toLowerCase().includes(q) ||
      String(away).toLowerCase().includes(q) ||
      String(match?.stadium ?? "")
        .toLowerCase()
        .includes(q)
    );
  }

  function matchPassesStatusFilter(match, filter) {
    const f = String(filter ?? "all").trim().toLowerCase() || "all";
    if (f === "all") return true;
    if (f === "attention") return fixtureNeedsAttention(match);
    const bucket = fixtureStatusBucket(match);
    if (f === "ft" || f === "completed") return bucket === "FT";
    if (f === "ns" || f === "upcoming") return bucket === "NS";
    if (f === "live") return bucket === "LIVE";
    if (f === "postp" || f === "postponed") return bucket === "POSTP";
    return bucket === f.toUpperCase();
  }

  function groupFixturesByDate(matches) {
    const groups = [];
    const index = new Map();
    for (const m of matches ?? []) {
      const key = String(m?.time ?? "").trim() || "Date TBD";
      if (!index.has(key)) {
        index.set(key, groups.length);
        groups.push({ dateLabel: key, matches: [] });
      }
      groups[index.get(key)].matches.push(m);
    }
    return groups;
  }

  function expandMatchdayChangeTags(changes, local, tm) {
    const base = [...new Set((changes ?? []).filter(Boolean))];
    if (!base.includes("goals") || !local || !tm) return base;

    const localEvents = namedGoalEvents(local);
    const tmGoals = Array.isArray(tm.goals) ? tm.goals : Array.isArray(tm.goalEvents) ? tm.goalEvents : [];
    const tmEvents = tmGoals.filter((g) => String(g?.scorer ?? g?.playerName ?? "").trim());

    const scorerKey = (g) =>
      [
        Number(g?.minute) || 0,
        g?.side === "away" ? "a" : "h",
        String(g?.scorer ?? g?.playerName ?? "")
          .trim()
          .toLowerCase(),
        String(g?.type ?? "").toLowerCase(),
      ].join("|");
    const assistKey = (g) =>
      String(g?.assist ?? g?.assistName ?? "")
        .trim()
        .toLowerCase();

    const localScorers = new Set(localEvents.map(scorerKey));
    const tmScorers = new Set(tmEvents.map(scorerKey));
    let scorersDiffer = localScorers.size !== tmScorers.size;
    if (!scorersDiffer) {
      for (const k of tmScorers) {
        if (!localScorers.has(k)) {
          scorersDiffer = true;
          break;
        }
      }
    }

    const localAssists = localEvents.map(assistKey).join("||");
    const tmAssists = tmEvents.map(assistKey).join("||");
    const assistsDiffer = localAssists !== tmAssists;

    const out = base.filter((c) => c !== "goals");
    if (scorersDiffer) out.push("goalscorers");
    if (assistsDiffer) out.push("assists");
    if (!scorersDiffer && !assistsDiffer) out.push("goals");
    return [...new Set(out)];
  }

  function fixtureDateSortKey(match) {
    return String(match?.time ?? "").trim() || "\uffff";
  }

  global.Phase9AMatchweek = {
    FINISHED_STATUSES,
    LIVE_STATUSES,
    POSTPONED_STATUSES,
    normalizeFixtureStatusRaw,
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
    fixtureDateSortKey,
  };
})(typeof window !== "undefined" ? window : globalThis);
