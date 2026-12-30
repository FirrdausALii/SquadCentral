/** Phase 8.2 read-only reconciliation (browser). Generated from scripts/lib/phase82-reconciliation.mjs */
(function (root) {
/**
 * Phase 8.2 — read-only match catalog + position recovery preview.
 * Pure functions; never mutates input datasets.
 */

const MATERIAL_POS_FIELDS = [
  "playerId",
  "matchId",
  "season",
  "teamId",
  "position",
  "status",
  "notes",
  "source",
];

const VALID_POSITIONS = new Set([
  "GK",
  "CB",
  "LB",
  "RB",
  "LWB",
  "RWB",
  "DM",
  "CM",
  "AM",
  "LM",
  "RM",
  "LW",
  "RW",
  "CF",
  "ST",
  "SS",
]);

const VALID_STATUSES = new Set(["played", "dnp", "unknown"]);

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

function teamName(teamsById, id) {
  const t = teamsById.get(String(id || ""));
  return t?.name || "";
}

function playerName(playersById, id) {
  const p = playersById.get(String(id || ""));
  return p?.name || "";
}

function indexById(list) {
  const map = new Map();
  for (const row of list || []) {
    if (row?.id != null) map.set(String(row.id), row);
  }
  return map;
}

function positionRecordKey(row) {
  if (!row) return "";
  if (row.id) return String(row.id);
  const playerId = String(row.playerId ?? "").trim();
  const matchId = String(row.matchId ?? "").trim();
  return playerId && matchId ? `${playerId}__${matchId}` : "";
}

function matchIdentityKey(match) {
  if (!match) return "";
  const league = String(match.leagueId || "").trim();
  const home = String(match.homeTeamId || "").trim();
  const away = String(match.awayTeamId || "").trim();
  const day = String(match.matchday || "").trim().toLowerCase();
  const time = String(match.time || "").trim().toLowerCase();
  return `${league}|${home}|${away}|${day}|${time}`;
}

function matchSoftIdentityKey(match) {
  if (!match) return "";
  const league = String(match.leagueId || "").trim();
  const home = String(match.homeTeamId || "").trim();
  const away = String(match.awayTeamId || "").trim();
  const day = String(match.matchday || "").trim().toLowerCase();
  return `${league}|${home}|${away}|${day}`;
}

function scoreTuple(score) {
  if (!Array.isArray(score) || score.length < 2) return null;
  return [Number(score[0]), Number(score[1])];
}

function scoresEqual(a, b) {
  const sa = scoreTuple(a);
  const sb = scoreTuple(b);
  if (!sa && !sb) return true;
  if (!sa || !sb) return false;
  return sa[0] === sb[0] && sa[1] === sb[1];
}

function countGoalEvents(match) {
  const events = Array.isArray(match?.goalEvents) ? match.goalEvents : [];
  let goals = 0;
  let assists = 0;
  for (const ev of events) {
    if (ev?.scorer) goals += 1;
    if (ev?.assist) assists += 1;
  }
  const scorers = Array.isArray(match?.scorers) ? match.scorers.length : 0;
  return { goals: goals || scorers, assists, goalEvents: events.length, scorersList: scorers };
}

function validateMatch(match, teamsById) {
  const issues = [];
  if (!match?.id) issues.push("missing_id");
  const home = String(match?.homeTeamId || "").trim();
  const away = String(match?.awayTeamId || "").trim();
  if (!home) issues.push("missing_home");
  if (!away) issues.push("missing_away");
  if (home && !teamsById.has(home)) issues.push("missing_home_team_ref");
  if (away && !teamsById.has(away)) issues.push("missing_away_team_ref");
  if (home && away && home === away) issues.push("home_equals_away");
  return issues;
}

function classifyMatchRow(match, teamsById, positionCount, opts = {}) {
  const issues = validateMatch(match, teamsById);
  let classification = "valid_historical_match";
  if (issues.includes("missing_home_team_ref") || issues.includes("missing_away_team_ref")) {
    classification = "missing_team_reference";
  } else if (issues.length) {
    classification = "invalid_or_incomplete";
  } else if (opts.duplicateSuspect) {
    classification = "potential_duplicate";
  } else if (opts.manual) {
    classification = "manual_investigation_required";
  }
  const goals = countGoalEvents(match);
  return {
    id: match.id,
    leagueId: match.leagueId || "",
    matchday: match.matchday || "",
    time: match.time || "",
    homeTeamId: match.homeTeamId || "",
    homeTeamName: teamName(teamsById, match.homeTeamId),
    awayTeamId: match.awayTeamId || "",
    awayTeamName: teamName(teamsById, match.awayTeamId),
    score: match.score ?? null,
    status: match.status || "",
    positionCount,
    goalscorers: goals.goals,
    assists: goals.assists,
    validTeamRefs: !issues.some((i) => i.includes("team_ref") || i === "missing_home" || i === "missing_away"),
    issues,
    classification,
    identityKey: matchIdentityKey(match),
    softIdentityKey: matchSoftIdentityKey(match),
  };
}

function findPotentialDuplicates(localMatches, publishedMatches) {
  const pairs = [];
  const pubBySoft = new Map();
  for (const m of publishedMatches || []) {
    const soft = matchSoftIdentityKey(m);
    if (!soft) continue;
    if (!pubBySoft.has(soft)) pubBySoft.set(soft, []);
    pubBySoft.get(soft).push(m);
  }
  for (const local of localMatches || []) {
    const soft = matchSoftIdentityKey(local);
    if (!soft) continue;
    const cands = pubBySoft.get(soft) || [];
    for (const pub of cands) {
      if (String(local.id) === String(pub.id)) continue;
      const sameExact = matchIdentityKey(local) === matchIdentityKey(pub);
      const scoreSame = scoresEqual(local.score, pub.score);
      let confidence = "low";
      if (sameExact && scoreSame) confidence = "high";
      else if (sameExact || (scoreSame && String(local.time || "") === String(pub.time || ""))) confidence = "medium";
      pairs.push({
        localId: local.id,
        publishedId: pub.id,
        softIdentityKey: soft,
        sameExactIdentity: sameExact,
        scoreSame,
        localTime: local.time || "",
        publishedTime: pub.time || "",
        localScore: local.score ?? null,
        publishedScore: pub.score ?? null,
        confidence,
        note: sameExact
          ? "Same league/home/away/matchday/time with different IDs"
          : "Same league/home/away/matchday with different IDs — possible reschedule or alternate ID",
      });
    }
  }
  // Also published-only vs local-only crossed via swapped home/away
  const localBySwap = new Map();
  for (const m of localMatches || []) {
    const league = String(m.leagueId || "").trim();
    const home = String(m.homeTeamId || "").trim();
    const away = String(m.awayTeamId || "").trim();
    const day = String(m.matchday || "").trim().toLowerCase();
    if (!league || !home || !away) continue;
    localBySwap.set(`${league}|${away}|${home}|${day}`, m);
  }
  for (const pub of publishedMatches || []) {
    const league = String(pub.leagueId || "").trim();
    const home = String(pub.homeTeamId || "").trim();
    const away = String(pub.awayTeamId || "").trim();
    const day = String(pub.matchday || "").trim().toLowerCase();
    const key = `${league}|${home}|${away}|${day}`;
    const local = localBySwap.get(key);
    if (!local) continue;
    if (String(local.id) === String(pub.id)) continue;
    if (pairs.some((p) => p.localId === local.id && p.publishedId === pub.id)) continue;
    pairs.push({
      localId: local.id,
      publishedId: pub.id,
      softIdentityKey: key,
      sameExactIdentity: false,
      scoreSame: scoresEqual(local.score, pub.score),
      localTime: local.time || "",
      publishedTime: pub.time || "",
      localScore: local.score ?? null,
      publishedScore: pub.score ?? null,
      confidence: "medium",
      note: "Home/away appear swapped for same matchday — manual investigation required",
    });
  }
  return pairs;
}

function compareSharedMatches(localMatches, publishedMatches, teamsByIdLocal, teamsByIdPub) {
  const localMap = indexById(localMatches);
  const pubMap = indexById(publishedMatches);
  const sharedIds = [...localMap.keys()].filter((id) => pubMap.has(id));
  const conflicts = [];
  const identical = [];
  const materialFields = [
    "matchday",
    "time",
    "homeTeamId",
    "awayTeamId",
    "status",
    "leagueId",
  ];
  for (const id of sharedIds) {
    const local = localMap.get(id);
    const pub = pubMap.get(id);
    const changed = [];
    for (const f of materialFields) {
      if (String(local?.[f] ?? "") !== String(pub?.[f] ?? "")) changed.push(f);
    }
    if (!scoresEqual(local?.score, pub?.score)) changed.push("score");
    const localGoals = countGoalEvents(local);
    const pubGoals = countGoalEvents(pub);
    if (localGoals.goalEvents !== pubGoals.goalEvents) changed.push("goalEvents_count");
    if (localGoals.scorersList !== pubGoals.scorersList) changed.push("scorers_count");
    const row = {
      id,
      changed,
      material: changed.filter((f) => f !== "goalEvents_count" && f !== "scorers_count"),
      local: {
        matchday: local.matchday,
        time: local.time,
        homeTeamId: local.homeTeamId,
        homeTeamName: teamName(teamsByIdLocal, local.homeTeamId),
        awayTeamId: local.awayTeamId,
        awayTeamName: teamName(teamsByIdLocal, local.awayTeamId),
        score: local.score ?? null,
        status: local.status,
        goalEvents: localGoals.goalEvents,
        scorers: localGoals.scorersList,
      },
      published: {
        matchday: pub.matchday,
        time: pub.time,
        homeTeamId: pub.homeTeamId,
        homeTeamName: teamName(teamsByIdPub, pub.homeTeamId),
        awayTeamId: pub.awayTeamId,
        awayTeamName: teamName(teamsByIdPub, pub.awayTeamId),
        score: pub.score ?? null,
        status: pub.status,
        goalEvents: pubGoals.goalEvents,
        scorers: pubGoals.scorersList,
      },
    };
    if (!changed.length) identical.push(id);
    else conflicts.push(row);
  }
  return { sharedCount: sharedIds.length, identicalCount: identical.length, conflicts };
}

function validatePosition(row, dataset, teamsById, playersById, matchesById) {
  const issues = [];
  const playerId = String(row?.playerId || "").trim();
  const matchId = String(row?.matchId || "").trim();
  const teamId = String(row?.teamId || "").trim();
  const position = String(row?.position || "").trim();
  const status = String(row?.status || "").trim();
  const source = String(row?.source || "").trim();
  if (!playerId || !playersById.has(playerId)) issues.push("missing_player");
  if (!matchId || !matchesById.has(matchId)) issues.push("missing_match");
  if (!teamId || !teamsById.has(teamId)) issues.push("missing_team");
  const match = matchesById.get(matchId);
  if (match && teamId && teamId !== match.homeTeamId && teamId !== match.awayTeamId) {
    issues.push("team_not_in_fixture");
  }
  if (position && !VALID_POSITIONS.has(position)) issues.push("invalid_position");
  if (status && !VALID_STATUSES.has(status)) issues.push("invalid_status");
  if (source && source !== "lineup" && source !== "manual" && source !== "fetched") issues.push("unusual_source");
  return issues;
}

function classifyPublishedOnlyPosition(row, ctx) {
  const issues = validatePosition(
    row,
    "published",
    ctx.teamsByIdPub,
    ctx.playersByIdPub,
    ctx.matchesByIdPub,
  );
  const matchId = String(row.matchId || "");
  const matchIsPublishedOnly = ctx.publishedOnlyMatchIds.has(matchId);
  const matchIsShared = ctx.sharedMatchIds.has(matchId);
  let classification = "eligible_historical_candidate";
  if (issues.includes("missing_player") || issues.includes("missing_team")) {
    classification = "depends_on_player_team_investigation";
  } else if (matchIsPublishedOnly || issues.includes("missing_match")) {
    classification = "depends_on_match_restoration";
  } else if (issues.length) {
    classification = "manual_investigation_required";
  } else if (matchIsShared) {
    classification = "eligible_historical_candidate";
  }
  return {
    id: positionRecordKey(row),
    playerId: row.playerId,
    playerName: playerName(ctx.playersByIdPub, row.playerId),
    matchId,
    teamId: row.teamId,
    position: row.position,
    status: row.status,
    source: row.source || "",
    updatedAt: row.updatedAt || "",
    matchIsPublishedOnly,
    matchIsShared,
    issues,
    classification,
  };
}

function classifyLocalOnlyPosition(row, ctx) {
  const issues = validatePosition(
    row,
    "local",
    ctx.teamsByIdLocal,
    ctx.playersByIdLocal,
    ctx.matchesByIdLocal,
  );
  const matchId = String(row.matchId || "");
  const matchIsLocalOnly = ctx.localOnlyMatchIds.has(matchId);
  let classification = "eligible_local_preserve";
  if (issues.includes("missing_player") || issues.includes("missing_team")) {
    classification = "depends_on_player_team_investigation";
  } else if (matchIsLocalOnly) {
    classification = "local_only_match_linked";
  } else if (issues.length) {
    classification = "manual_investigation_required";
  }
  return {
    id: positionRecordKey(row),
    playerId: row.playerId,
    playerName: playerName(ctx.playersByIdLocal, row.playerId),
    matchId,
    teamId: row.teamId,
    position: row.position,
    status: row.status,
    source: row.source || "",
    updatedAt: row.updatedAt || "",
    matchIsLocalOnly,
    issues,
    classification,
  };
}

function lineupEvidence(match, playerId) {
  if (!match?.lineups) return null;
  const home = match.lineups.home || [];
  const away = match.lineups.away || [];
  const hit =
    home.find((x) => x?.playerId === playerId || x?.id === playerId) ||
    away.find((x) => x?.playerId === playerId || x?.id === playerId);
  if (!hit) return { found: false };
  return {
    found: true,
    side: home.includes(hit) ? "home" : "away",
    position: hit.position || hit.pos || hit.role || null,
  };
}

function buildDatasetReconciliationPreview(localState, publishedState, opts = {}) {
  const local = localState || {};
  const published = publishedState || {};
  const capturedAt = opts.capturedAt || new Date().toISOString();

  const teamsByIdLocal = indexById(local.teams);
  const teamsByIdPub = indexById(published.teams);
  const playersByIdLocal = indexById(local.players);
  const playersByIdPub = indexById(published.players);
  const matchesByIdLocal = indexById(local.matches);
  const matchesByIdPub = indexById(published.matches);

  const localMatchIds = new Set([...matchesByIdLocal.keys()]);
  const pubMatchIds = new Set([...matchesByIdPub.keys()]);
  const sharedMatchIds = new Set([...localMatchIds].filter((id) => pubMatchIds.has(id)));
  const localOnlyMatchIds = new Set([...localMatchIds].filter((id) => !pubMatchIds.has(id)));
  const publishedOnlyMatchIds = new Set([...pubMatchIds].filter((id) => !localMatchIds.has(id)));

  const localPos = local.playerMatchPositions || [];
  const pubPos = published.playerMatchPositions || [];
  const localPosMap = new Map();
  const pubPosMap = new Map();
  for (const row of localPos) {
    const k = positionRecordKey(row);
    if (k) localPosMap.set(k, row);
  }
  for (const row of pubPos) {
    const k = positionRecordKey(row);
    if (k) pubPosMap.set(k, row);
  }

  const posCountByMatchLocal = new Map();
  const posCountByMatchPub = new Map();
  for (const row of localPos) {
    const mid = String(row.matchId || "");
    posCountByMatchLocal.set(mid, (posCountByMatchLocal.get(mid) || 0) + 1);
  }
  for (const row of pubPos) {
    const mid = String(row.matchId || "");
    posCountByMatchPub.set(mid, (posCountByMatchPub.get(mid) || 0) + 1);
  }

  const duplicatePairs = findPotentialDuplicates(local.matches || [], published.matches || []);
  const dupLocalIds = new Set(duplicatePairs.map((p) => p.localId));
  const dupPubIds = new Set(duplicatePairs.map((p) => p.publishedId));

  const publishedOnlyMatches = [...publishedOnlyMatchIds].map((id) => {
    const m = matchesByIdPub.get(id);
    return classifyMatchRow(m, teamsByIdPub, posCountByMatchPub.get(id) || 0, {
      duplicateSuspect: dupPubIds.has(id),
    });
  });

  const localOnlyMatches = [...localOnlyMatchIds].map((id) => {
    const m = matchesByIdLocal.get(id);
    return classifyMatchRow(m, teamsByIdLocal, posCountByMatchLocal.get(id) || 0, {
      duplicateSuspect: dupLocalIds.has(id),
    });
  });

  const sharedMatchCompare = compareSharedMatches(
    local.matches || [],
    published.matches || [],
    teamsByIdLocal,
    teamsByIdPub,
  );

  const ctx = {
    teamsByIdLocal,
    teamsByIdPub,
    playersByIdLocal,
    playersByIdPub,
    matchesByIdLocal,
    matchesByIdPub,
    sharedMatchIds,
    localOnlyMatchIds,
    publishedOnlyMatchIds,
  };

  const publishedOnlyPositions = [];
  const localOnlyPositions = [];
  const sourceConflicts = [];
  const positionConflicts = [];
  const updatedAtOnly = [];
  let sharedIdenticalBusiness = 0;

  for (const [id, row] of pubPosMap) {
    if (!localPosMap.has(id)) publishedOnlyPositions.push(classifyPublishedOnlyPosition(row, ctx));
  }
  for (const [id, row] of localPosMap) {
    if (!pubPosMap.has(id)) localOnlyPositions.push(classifyLocalOnlyPosition(row, ctx));
  }

  for (const [id, localRow] of localPosMap) {
    if (!pubPosMap.has(id)) continue;
    const pubRow = pubPosMap.get(id);
    const changed = [];
    for (const f of MATERIAL_POS_FIELDS) {
      if (String(localRow?.[f] ?? "") !== String(pubRow?.[f] ?? "")) changed.push(f);
    }
    const updatedAtDiff = String(localRow?.updatedAt ?? "") !== String(pubRow?.updatedAt ?? "");
    if (!changed.length) {
      sharedIdenticalBusiness += 1;
      if (updatedAtDiff) updatedAtOnly.push(id);
      continue;
    }
    const match = matchesByIdLocal.get(String(localRow.matchId)) || matchesByIdPub.get(String(localRow.matchId));
    const base = {
      id,
      playerId: localRow.playerId,
      playerName:
        playerName(playersByIdLocal, localRow.playerId) ||
        playerName(playersByIdPub, localRow.playerId),
      matchId: localRow.matchId,
      fixture: match
        ? `${teamName(teamsByIdLocal, match.homeTeamId) || teamName(teamsByIdPub, match.homeTeamId) || match.homeTeamId} vs ${teamName(teamsByIdLocal, match.awayTeamId) || teamName(teamsByIdPub, match.awayTeamId) || match.awayTeamId}`
        : String(localRow.matchId),
      matchday: match?.matchday || "",
      local: {
        position: localRow.position,
        status: localRow.status,
        teamId: localRow.teamId,
        source: localRow.source,
        notes: localRow.notes || "",
        updatedAt: localRow.updatedAt || "",
      },
      published: {
        position: pubRow.position,
        status: pubRow.status,
        teamId: pubRow.teamId,
        source: pubRow.source,
        notes: pubRow.notes || "",
        updatedAt: pubRow.updatedAt || "",
      },
      changed,
      lineupEvidenceLocal: lineupEvidence(matchesByIdLocal.get(String(localRow.matchId)), localRow.playerId),
      lineupEvidencePublished: lineupEvidence(matchesByIdPub.get(String(localRow.matchId)), localRow.playerId),
      recommendation: null,
    };

    if (
      changed.length === 1 &&
      changed[0] === "source" &&
      localRow.source === "lineup" &&
      pubRow.source === "manual"
    ) {
      base.recommendation =
        "Phase 1 rule: prefer published manual over local lineup — review before apply; do not auto-apply in Phase 8.2";
      sourceConflicts.push(base);
    } else if (changed.includes("source") && localRow.source === "lineup" && pubRow.source === "manual") {
      base.recommendation =
        "Source conflict (lineup vs manual) plus other field diffs — manual investigation; Phase 1 prefers manual for source";
      sourceConflicts.push(base);
      if (changed.includes("position")) positionConflicts.push(base);
    } else if (changed.includes("position")) {
      base.recommendation =
        "Position values differ — review fixture/lineup evidence only; do not use primary role or squad depth";
      positionConflicts.push(base);
    } else {
      base.recommendation = "Shared ID material field differences — manual investigation required";
      // keep in positionConflicts bucket only if position differs; else attach to sourceConflicts if source else manual list
      if (changed.includes("source")) sourceConflicts.push(base);
      else positionConflicts.push(base);
    }
  }

  // Deduplicate positionConflicts that were also pushed as sourceConflicts with position change
  const posConflictIds = new Set();
  const positionConflictsUnique = [];
  for (const row of positionConflicts) {
    if (posConflictIds.has(row.id)) continue;
    posConflictIds.add(row.id);
    positionConflictsUnique.push(row);
  }

  const pubOnlyClassTally = {};
  for (const row of publishedOnlyPositions) {
    pubOnlyClassTally[row.classification] = (pubOnlyClassTally[row.classification] || 0) + 1;
  }
  const localOnlyClassTally = {};
  for (const row of localOnlyPositions) {
    localOnlyClassTally[row.classification] = (localOnlyClassTally[row.classification] || 0) + 1;
  }

  const matchClassTallyPub = {};
  for (const row of publishedOnlyMatches) {
    matchClassTallyPub[row.classification] = (matchClassTallyPub[row.classification] || 0) + 1;
  }
  const matchClassTallyLocal = {};
  for (const row of localOnlyMatches) {
    matchClassTallyLocal[row.classification] = (matchClassTallyLocal[row.classification] || 0) + 1;
  }

  const recoveryPlan = {
    generatedAt: capturedAt,
    readOnly: true,
    steps: [
      {
        step: 1,
        title: "Match Catalog",
        actions: [
          {
            action: "Review published-only matches",
            count: publishedOnlyMatches.length,
            candidates: publishedOnlyMatches.filter((m) => m.classification === "valid_historical_match").length,
            manual: publishedOnlyMatches.filter((m) => m.classification !== "valid_historical_match").length,
            duplicates: publishedOnlyMatches.filter((m) => m.classification === "potential_duplicate").length,
          },
          {
            action: "Review local-only matches",
            count: localOnlyMatches.length,
            candidates: localOnlyMatches.filter((m) => m.classification === "valid_historical_match").length,
            preserve: localOnlyMatches.length,
          },
          {
            action: "Review shared match field conflicts",
            count: sharedMatchCompare.conflicts.length,
          },
          {
            action: "Review potential duplicate pairs",
            count: duplicatePairs.length,
          },
        ],
      },
      {
        step: 2,
        title: "Position Records",
        actions: [
          {
            action: "Published-only eligible on shared matches",
            count: publishedOnlyPositions.filter(
              (r) => r.classification === "eligible_historical_candidate" && r.matchIsShared,
            ).length,
          },
          {
            action: "Published-only depends on match restoration",
            count: publishedOnlyPositions.filter((r) => r.classification === "depends_on_match_restoration")
              .length,
          },
          {
            action: "Local-only preserve pending review",
            count: localOnlyPositions.length,
          },
        ],
      },
      {
        step: 3,
        title: "Shared Record Conflicts",
        actions: [
          {
            action: "Source conflicts (local lineup vs published manual)",
            count: sourceConflicts.length,
            recommendation: "Prefer published manual per Phase 1 after review",
          },
          {
            action: "Position conflicts",
            count: positionConflictsUnique.length,
            recommendation: "Individual review with lineup evidence only",
          },
        ],
      },
      {
        step: 4,
        title: "Final Dataset Strategy",
        recommendation:
          "Neither dataset alone. Preserve local-only valid rows; restore verified published-only historical matches+positions after catalog review; resolve B4 with manual>lineup for source and case-by-case positions; keep stable player IDs and historical teamIds; no auto-merge.",
      },
    ],
    decisionGate: {
      applyChanges: false,
      firebaseVerified: false,
      awaitApproval: true,
    },
  };

  return {
    phase: "8.2",
    capturedAt,
    readOnly: true,
    snapshots: {
      local: {
        source: "fc_data_v1",
        revision: local.dataRevision ?? null,
        players: (local.players || []).length,
        matches: (local.matches || []).length,
        teams: (local.teams || []).length,
        positions: localPos.length,
      },
      published: {
        source: "data.json",
        revision: published.dataRevision ?? null,
        players: (published.players || []).length,
        matches: (published.matches || []).length,
        teams: (published.teams || []).length,
        positions: pubPos.length,
      },
      firebase: { status: "NOT_VERIFIED" },
    },
    matchCatalog: {
      shared: sharedMatchIds.size,
      localOnly: localOnlyMatches,
      publishedOnly: publishedOnlyMatches,
      sharedConflicts: sharedMatchCompare.conflicts,
      sharedIdentical: sharedMatchCompare.identicalCount,
      potentialDuplicates: duplicatePairs,
      classificationTally: {
        publishedOnly: matchClassTallyPub,
        localOnly: matchClassTallyLocal,
      },
      identityNotes: {
        matchIdFormat: "CONFIRMED pattern league_mwN_homeabbr_awayabbr (stable string IDs, not hash of live score)",
        idStability: "IDs appear hand/stable; changing matchweek or home/away would produce a different ID string",
        duplicateRisk: "Different IDs can represent same fixture if regenerated with new slug — detect via soft identity",
      },
    },
    positions: {
      shared: [...localPosMap.keys()].filter((id) => pubPosMap.has(id)).length,
      sharedIdenticalBusiness,
      updatedAtOnlyCount: updatedAtOnly.length,
      publishedOnly: publishedOnlyPositions,
      localOnly: localOnlyPositions,
      sourceConflicts,
      positionConflicts: positionConflictsUnique,
      classificationTally: {
        publishedOnly: pubOnlyClassTally,
        localOnly: localOnlyClassTally,
      },
      publishedOnlyOnSharedMatches: publishedOnlyPositions.filter((r) => r.matchIsShared).length,
      publishedOnlyOnPublishedOnlyMatches: publishedOnlyPositions.filter((r) => r.matchIsPublishedOnly)
        .length,
    },
    recoveryPlan,
  };
}

function summarizeReconciliation(preview) {
  return {
    phase: preview.phase,
    capturedAt: preview.capturedAt,
    snapshots: preview.snapshots,
    matches: {
      shared: preview.matchCatalog.shared,
      localOnly: preview.matchCatalog.localOnly.length,
      publishedOnly: preview.matchCatalog.publishedOnly.length,
      sharedConflicts: preview.matchCatalog.sharedConflicts.length,
      potentialDuplicates: preview.matchCatalog.potentialDuplicates.length,
      publishedOnlyValid: preview.matchCatalog.publishedOnly.filter(
        (m) => m.classification === "valid_historical_match",
      ).length,
      localOnlyValid: preview.matchCatalog.localOnly.filter(
        (m) => m.classification === "valid_historical_match",
      ).length,
      classificationTally: preview.matchCatalog.classificationTally,
    },
    positions: {
      shared: preview.positions.shared,
      sharedIdenticalBusiness: preview.positions.sharedIdenticalBusiness,
      updatedAtOnly: preview.positions.updatedAtOnlyCount,
      publishedOnly: preview.positions.publishedOnly.length,
      localOnly: preview.positions.localOnly.length,
      sourceConflicts: preview.positions.sourceConflicts.length,
      positionConflicts: preview.positions.positionConflicts.length,
      publishedOnlyOnSharedMatches: preview.positions.publishedOnlyOnSharedMatches,
      publishedOnlyOnPublishedOnlyMatches: preview.positions.publishedOnlyOnPublishedOnlyMatches,
      classificationTally: preview.positions.classificationTally,
    },
    recoveryPlan: preview.recoveryPlan,
  };
}

  const api = {
    cloneJson,
    teamName,
    playerName,
    indexById,
    positionRecordKey,
    matchIdentityKey,
    matchSoftIdentityKey,
    scoreTuple,
    scoresEqual,
    countGoalEvents,
    validateMatch,
    classifyMatchRow,
    findPotentialDuplicates,
    compareSharedMatches,
    validatePosition,
    classifyPublishedOnlyPosition,
    classifyLocalOnlyPosition,
    buildDatasetReconciliationPreview,
    summarizeReconciliation,
  };
  root.Phase82Reconciliation = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
