/** Phase 8.3B provenance audit (browser). Generated from scripts/lib/phase83b-provenance-audit.mjs */
(function (root) {
  const P82 = root.Phase82Reconciliation;
  const P83A = root.Phase83aMatchRecovery;
  if (!P82) throw new Error("Phase82Reconciliation must load before Phase83bProvenanceAudit");
  if (!P83A) throw new Error("Phase83aMatchRecovery must load before Phase83bProvenanceAudit");
  const {
    cloneJson,
    indexById,
    teamName,
    playerName,
    positionRecordKey,
    validateMatch,
    countGoalEvents,
    findPotentialDuplicates,
    buildDatasetReconciliationPreview,
  } = P82;
  const { simpleChecksum, datasetFingerprint } = P83A;

/**
 * Phase 8.3B — read-only local provenance & conflict audit.
 * Pure functions; never mutates input datasets.
 */
const MATERIAL = ["playerId", "matchId", "season", "teamId", "position", "status", "notes", "source"];
const VALID_POSITIONS = new Set([
  "GK", "CB", "LB", "RB", "LWB", "RWB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "CF", "ST", "SS",
  "LAM", "RAM", "CDM", "CAM",
]);
const VALID_STATUSES = new Set(["played", "dnp", "unknown"]);

const REPORTED_LIVE = {
  localRevision: 1794331919747,
  publishedRevision: 1794056751686,
  localMatches: 302,
  publishedMatches: 292,
  localPositions: 7040,
  publishedPositions: 6531,
  localOnlyMatches: 10,
  localOnlyPositions: 509,
  sourceConflicts: 271,
  positionConflicts: 17,
};

function lineupEvidence(match, playerId) {
  if (!match?.lineups) return { found: false };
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

function matchInList(matches, id) {
  return (matches || []).some((m) => String(m.id) === String(id));
}

function scanArtifactPresence(matchId, artifactIndex) {
  const hits = [];
  for (const art of artifactIndex || []) {
    if (art.matchIds?.has?.(String(matchId)) || art.matchIdSet?.has?.(String(matchId))) {
      hits.push({ name: art.name, kind: art.kind });
    } else if (Array.isArray(art.matchIds) && art.matchIds.includes(String(matchId))) {
      hits.push({ name: art.name, kind: art.kind });
    }
  }
  return hits;
}

function classifyLocalOnlyMatch(row, ctx) {
  const issues = validateMatch(row.match, ctx.localTeams);
  let classification = "confirmed_valid_historical_match";
  if (issues.length) classification = "invalid_or_incomplete";
  else if (ctx.duplicatePubIds.has(String(row.match.id))) classification = "possible_duplicate";
  else if (ctx.inPhase82Local) classification = "likely_newer_local_record"; // present in older local slim? then not newer
  else if (ctx.inPublishedHistory) classification = "possible_restored_record";
  else if (!row.artifactHits.length && !ctx.inGitSample) classification = "uncertain_origin";
  else classification = "likely_newer_local_record";

  // Refine: if not in published and valid → likely newer local (or restored then published lagged)
  if (!issues.length && !ctx.inPublished && !ctx.duplicatePubIds.has(String(row.match.id))) {
    if (ctx.inPhase82Local) classification = "confirmed_valid_historical_match"; // was already local in 8.2
    else classification = "likely_newer_local_record";
  }
  if (!issues.length && ctx.inPublishedHistory && !ctx.inPublished) {
    classification = "possible_restored_record";
  }

  return classification;
}

function classifyLocalOnlyPosition(row) {
  const issues = row.issues || [];
  if (issues.includes("missing_player")) return "missing_player_or_match_reference";
  if (issues.includes("missing_match")) return "match_dependent_or_missing_match";
  if (issues.includes("missing_team") || issues.includes("team_not_in_fixture")) {
    return issues.includes("team_not_in_fixture")
      ? "historical_team_ambiguity"
      : "missing_player_or_match_reference";
  }
  if (issues.includes("duplicate_player_match")) return "duplicate_or_conflicting_record";
  if (row.source === "manual" && !issues.length) return "valid_historical_manual_record";
  if (row.source === "lineup" && !issues.length) {
    return row.matchIsLocalOnly ? "valid_newer_local_record" : "valid_historical_lineup_record";
  }
  if (!issues.length) return "valid_newer_local_record";
  return "manual_investigation_required";
}

function classifySourceConflict(localRow, pubRow) {
  const businessSame = MATERIAL.filter((f) => f !== "source").every(
    (f) => String(localRow?.[f] ?? "") === String(pubRow?.[f] ?? ""),
  );
  const localSrc = String(localRow?.source || "");
  const pubSrc = String(pubRow?.source || "");
  if (businessSame && localSrc !== pubSrc) {
    if (localSrc === "lineup" && pubSrc === "manual") return "local_lineup_vs_published_manual";
    if (localSrc === "manual" && pubSrc === "lineup") return "local_manual_vs_published_lineup";
    return "source_only_difference_identical_business";
  }
  if (localSrc !== pubSrc) {
    if (localSrc === "lineup" && pubSrc === "manual") return "local_lineup_vs_published_manual_plus_business";
    if (localSrc === "manual" && pubSrc === "lineup") return "local_manual_vs_published_lineup_plus_business";
    return "other_source_difference_with_business";
  }
  return "additional_business_field_difference";
}

function classifyPositionConflict(localRow, pubRow, evidence) {
  const localEv = evidence?.local?.found;
  const pubEv = evidence?.published?.found;
  if (localEv && !pubEv && evidence.local.position === localRow.position) return "clear_evidence_supports_local";
  if (pubEv && !localEv && evidence.published.position === pubRow.position) return "clear_evidence_supports_published";
  if (localEv && pubEv) {
    if (evidence.local.position === localRow.position && evidence.published.position === pubRow.position) {
      return "both_potentially_valid";
    }
  }
  if (!localEv && !pubEv) return "insufficient_evidence";
  return "manual_review_required";
}

function buildProvenanceAudit(localState, publishedState, opts = {}) {
  const local = localState || {};
  const published = publishedState || {};
  const capturedAt = opts.capturedAt || new Date().toISOString();
  const artifactIndex = opts.artifactIndex || [];
  const phase82LocalMatchIds = new Set(opts.phase82LocalMatchIds || []);
  const gitMatchIds = new Set(opts.gitMatchIds || []);

  const recon = buildDatasetReconciliationPreview(local, published, { capturedAt });
  const localTeams = indexById(local.teams);
  const pubTeams = indexById(published.teams);
  const localPlayers = indexById(local.players);
  const pubPlayers = indexById(published.players);
  const localMatches = indexById(local.matches);
  const pubMatches = indexById(published.matches);

  const localMatchIds = new Set([...localMatches.keys()]);
  const pubMatchIds = new Set([...pubMatches.keys()]);
  const localOnlyMatchIds = [...localMatchIds].filter((id) => !pubMatchIds.has(id));
  const sharedMatchIds = [...localMatchIds].filter((id) => pubMatchIds.has(id));

  const dupPairs = findPotentialDuplicates(local.matches || [], published.matches || []);
  const duplicatePubIds = new Set(dupPairs.map((p) => String(p.publishedId)));
  const duplicateLocalIds = new Set(dupPairs.map((p) => String(p.localId)));

  const posByMatch = new Map();
  for (const row of local.playerMatchPositions || []) {
    const mid = String(row.matchId || "");
    posByMatch.set(mid, (posByMatch.get(mid) || 0) + 1);
  }

  // Part A
  const localOnlyMatches = localOnlyMatchIds.map((id) => {
    const match = localMatches.get(id);
    const artifactHits = scanArtifactPresence(id, artifactIndex);
    const goals = countGoalEvents(match);
    const ctx = {
      localTeams,
      duplicatePubIds,
      inPublished: false,
      inPublishedHistory: gitMatchIds.has(id),
      inPhase82Local: phase82LocalMatchIds.has(id),
      inGitSample: gitMatchIds.has(id),
    };
    const base = {
      id,
      leagueId: match?.leagueId || "",
      matchday: match?.matchday || "",
      time: match?.time || "",
      homeTeamId: match?.homeTeamId || "",
      homeTeamName: teamName(localTeams, match?.homeTeamId),
      awayTeamId: match?.awayTeamId || "",
      awayTeamName: teamName(localTeams, match?.awayTeamId),
      score: match?.score ?? null,
      status: match?.status || "",
      goalscorers: goals.goals,
      assists: goals.assists,
      linkedPositionCount: posByMatch.get(id) || 0,
      validTeamRefs: validateMatch(match, localTeams).length === 0,
      issues: validateMatch(match, localTeams),
      artifactHits,
      inPhase82LocalSnapshot: phase82LocalMatchIds.has(id),
      inGitHistorySample: gitMatchIds.has(id),
      match,
    };
    base.classification = classifyLocalOnlyMatch(base, ctx);
    base.originEvidence = [
      phase82LocalMatchIds.has(id) ? "Present in Phase 8.2 local slim snapshot" : "Absent from Phase 8.2 local slim snapshot",
      gitMatchIds.has(id) ? "Match ID seen in git history sample" : "Match ID not found in limited git history sample",
      artifactHits.length ? `Found in artifacts: ${artifactHits.map((a) => a.name).join(", ")}` : "Not found in scanned backup artifacts",
      "Not present in current published data.json",
    ];
    delete base.match;
    return base;
  });

  // Maps for positions
  const localPosMap = new Map();
  const pubPosMap = new Map();
  for (const row of local.playerMatchPositions || []) {
    const k = positionRecordKey(row);
    if (k) localPosMap.set(k, row);
  }
  for (const row of published.playerMatchPositions || []) {
    const k = positionRecordKey(row);
    if (k) pubPosMap.set(k, row);
  }

  const seenPlayerMatch = new Map();
  for (const row of local.playerMatchPositions || []) {
    const key = `${row.playerId}__${row.matchId}`;
    seenPlayerMatch.set(key, (seenPlayerMatch.get(key) || 0) + 1);
  }

  // Part B
  const localOnlyPositions = [];
  for (const [id, row] of localPosMap) {
    if (pubPosMap.has(id)) continue;
    const matchId = String(row.matchId || "");
    const match = localMatches.get(matchId);
    const issues = [];
    const playerId = String(row.playerId || "");
    const teamId = String(row.teamId || "");
    if (!playerId || !localPlayers.has(playerId)) issues.push("missing_player");
    if (!matchId || !localMatches.has(matchId)) issues.push("missing_match");
    if (!teamId || !localTeams.has(teamId)) issues.push("missing_team");
    if (match && teamId && teamId !== match.homeTeamId && teamId !== match.awayTeamId) {
      issues.push("team_not_in_fixture");
    }
    const pos = String(row.position || "").trim();
    const status = String(row.status || "").trim();
    if (pos && !VALID_POSITIONS.has(pos)) issues.push("invalid_position");
    if (status && !VALID_STATUSES.has(status)) issues.push("invalid_status");
    if (seenPlayerMatch.get(`${playerId}__${matchId}`) > 1) issues.push("duplicate_player_match");

    const rec = {
      id,
      playerId,
      playerName: playerName(localPlayers, playerId),
      matchId,
      matchExists: Boolean(match),
      matchday: match?.matchday || "",
      fixture: match
        ? `${teamName(localTeams, match.homeTeamId)} vs ${teamName(localTeams, match.awayTeamId)}`
        : "",
      teamId,
      teamName: teamName(localTeams, teamId),
      matchInvolvesTeam: match ? teamId === match.homeTeamId || teamId === match.awayTeamId : false,
      status: row.status || "",
      position: row.position || "",
      source: row.source || "",
      updatedAt: row.updatedAt || "",
      notes: row.notes || "",
      matchIsLocalOnly: localOnlyMatchIds.includes(matchId),
      matchIsShared: sharedMatchIds.includes(matchId),
      lineupEvidence: lineupEvidence(match, playerId),
      artifactHits: scanArtifactPresence(id, artifactIndex),
      inPhase82LocalPositions: Boolean(opts.phase82LocalPositionIds?.has?.(id)),
      issues,
    };
    rec.classification = classifyLocalOnlyPosition(rec);
    localOnlyPositions.push(rec);
  }

  // Part C + D
  const sourceConflicts = [];
  const positionConflicts = [];
  for (const [id, localRow] of localPosMap) {
    if (!pubPosMap.has(id)) continue;
    const pubRow = pubPosMap.get(id);
    const changed = MATERIAL.filter(
      (f) => String(localRow?.[f] ?? "") !== String(pubRow?.[f] ?? ""),
    );
    if (!changed.length) continue;
    const match =
      localMatches.get(String(localRow.matchId)) || pubMatches.get(String(localRow.matchId));
    const evidence = {
      local: lineupEvidence(localMatches.get(String(localRow.matchId)), localRow.playerId),
      published: lineupEvidence(pubMatches.get(String(localRow.matchId)), localRow.playerId),
    };
    const base = {
      id,
      playerId: localRow.playerId,
      playerName:
        playerName(localPlayers, localRow.playerId) || playerName(pubPlayers, localRow.playerId),
      matchId: localRow.matchId,
      matchday: match?.matchday || "",
      fixture: match
        ? `${teamName(localTeams, match.homeTeamId) || teamName(pubTeams, match.homeTeamId)} vs ${
            teamName(localTeams, match.awayTeamId) || teamName(pubTeams, match.awayTeamId)
          }`
        : String(localRow.matchId),
      local: {
        source: localRow.source,
        status: localRow.status,
        position: localRow.position,
        teamId: localRow.teamId,
        notes: localRow.notes || "",
        updatedAt: localRow.updatedAt || "",
      },
      published: {
        source: pubRow.source,
        status: pubRow.status,
        position: pubRow.position,
        teamId: pubRow.teamId,
        notes: pubRow.notes || "",
        updatedAt: pubRow.updatedAt || "",
      },
      changed,
      lineupEvidence: evidence,
      phase1Recommendation: null,
    };

    if (changed.includes("source")) {
      base.sourceConflictClass = classifySourceConflict(localRow, pubRow);
      if (
        base.sourceConflictClass === "local_lineup_vs_published_manual" ||
        base.sourceConflictClass === "local_lineup_vs_published_manual_plus_business"
      ) {
        base.phase1Recommendation = "Prefer published manual over local lineup (Phase 1) — do not auto-apply";
      } else if (
        base.sourceConflictClass === "local_manual_vs_published_lineup" ||
        base.sourceConflictClass === "local_manual_vs_published_lineup_plus_business"
      ) {
        base.phase1Recommendation = "Prefer local manual over published lineup (Phase 1) — do not auto-apply";
      } else {
        base.phase1Recommendation = "Manual review — Phase 1 source priority may apply";
      }
      sourceConflicts.push(base);
    }
    if (changed.includes("position")) {
      base.positionConflictClass = classifyPositionConflict(localRow, pubRow, evidence);
      positionConflicts.push({ ...base });
    }
  }

  // Part E provenance
  const fingerprint = datasetFingerprint(local);
  const publishedFp = {
    revision: published.dataRevision ?? null,
    matchCount: (published.matches || []).length,
    positionCount: (published.playerMatchPositions || []).length,
    checksum: simpleChecksum(
      JSON.stringify({
        rev: published.dataRevision,
        matchIds: (published.matches || []).map((m) => m.id).sort(),
      }),
    ),
  };

  const matchesReportedLive =
    Number(local.dataRevision) === REPORTED_LIVE.localRevision &&
    (local.matches || []).length === REPORTED_LIVE.localMatches &&
    (local.playerMatchPositions || []).length === REPORTED_LIVE.localPositions;

  const provenance = {
    previousLocalRevisionReference: 1793895698578,
    currentLocalRevision: local.dataRevision ?? null,
    publishedRevision: published.dataRevision ?? null,
    revisionDeltaMs:
      local.dataRevision && 1793895698578 ? Number(local.dataRevision) - 1793895698578 : null,
    confirmed: [],
    likely: [],
    uncertain: [],
    artifactsScanned: (artifactIndex || []).map((a) => ({ name: a.name, kind: a.kind })),
    matchesReportedLiveBaseline: matchesReportedLive,
    agentAccessibleVsReported: {
      note: "Compare this audit snapshot to the user-reported live Admin baseline (302/7040).",
      reported: REPORTED_LIVE,
      audited: {
        localRevision: local.dataRevision ?? null,
        localMatches: (local.matches || []).length,
        localPositions: (local.playerMatchPositions || []).length,
        localOnlyMatches: localOnlyMatches.length,
        localOnlyPositions: localOnlyPositions.length,
        sourceConflicts: sourceConflicts.length,
        positionConflicts: positionConflicts.length,
      },
    },
  };

  provenance.confirmed.push(
    "Published data.json revision/checksum captured read-only for this audit run.",
  );
  provenance.confirmed.push(
    `Local fingerprint: rev=${fingerprint.revision}, matches=${fingerprint.matchCount}, positions=${fingerprint.positionCount}, matchIdChecksum=${fingerprint.matchIdChecksum}`,
  );
  if ((local.matches || []).length > (published.matches || []).length) {
    provenance.confirmed.push(
      `Local match count (${(local.matches || []).length}) exceeds published (${(published.matches || []).length}); local-only matches=${localOnlyMatches.length}.`,
    );
  }
  if (!opts.phase83aRecoveryLogFound) {
    provenance.confirmed.push(
      "No Phase 8.3A recovery audit log found in scanned folders/localStorage keys — cannot confirm 8.3A Apply caused the local increase.",
    );
  } else {
    provenance.confirmed.push("Phase 8.3A recovery log artifact was found and scanned.");
  }
  provenance.likely.push(
    "dataRevision advances on normal Admin saves (touchRevision/Date.now) and on exportJson download — revision alone does not prove import/restore.",
  );
  provenance.uncertain.push(
    "Without a recovery log or dated backup containing the exact pre/post match ID lists, origin of each local-only match remains classification-based, not proven.",
  );

  // Part F integrity
  const integrity = {
    missingPlayers: 0,
    missingMatches: 0,
    missingTeams: 0,
    invalidHistoricalTeam: 0,
    mismatchedTeamVsFixture: 0,
    duplicatePlayerMatch: 0,
    invalidStatuses: 0,
    invalidPositionTags: 0,
    playedWithoutPosition: 0,
    orphanPlayerIds: 0,
    positionsOnLocalOnlyMatches: 0,
    positionsOnSharedMatches: 0,
    issueSamples: [],
  };
  for (const row of local.playerMatchPositions || []) {
    const pid = String(row.playerId || "");
    const mid = String(row.matchId || "");
    const tid = String(row.teamId || "");
    const match = localMatches.get(mid);
    if (!pid || !localPlayers.has(pid)) {
      integrity.missingPlayers += 1;
      if (pid && !localPlayers.has(pid)) integrity.orphanPlayerIds += 1;
    }
    if (!mid || !localMatches.has(mid)) integrity.missingMatches += 1;
    if (!tid || !localTeams.has(tid)) integrity.invalidHistoricalTeam += 1;
    if (match && tid && tid !== match.homeTeamId && tid !== match.awayTeamId) {
      integrity.mismatchedTeamVsFixture += 1;
    }
    if (seenPlayerMatch.get(`${pid}__${mid}`) > 1) integrity.duplicatePlayerMatch += 1;
    const st = String(row.status || "").trim();
    const pos = String(row.position || "").trim();
    if (st && !VALID_STATUSES.has(st)) integrity.invalidStatuses += 1;
    if (pos && !VALID_POSITIONS.has(pos)) integrity.invalidPositionTags += 1;
    if (st === "played" && !pos) integrity.playedWithoutPosition += 1;
    if (localOnlyMatchIds.includes(mid)) integrity.positionsOnLocalOnlyMatches += 1;
    if (sharedMatchIds.includes(mid)) integrity.positionsOnSharedMatches += 1;
  }
  // duplicate count is per-row; adjust to unique pairs
  integrity.duplicatePlayerMatchPairs = [...seenPlayerMatch.entries()].filter(([, n]) => n > 1).length;

  const tally = (rows, key) => {
    const t = {};
    for (const r of rows) {
      const k = r[key] || "unknown";
      t[k] = (t[k] || 0) + 1;
    }
    return t;
  };

  const recommendations = [];
  recommendations.push({
    action: "Do not publish local over data.json until local-only matches/positions are reviewed",
    evidence: `Local-only matches=${localOnlyMatches.length}, local-only positions=${localOnlyPositions.length}`,
    confidence: "confirmed",
  });
  recommendations.push({
    action: "Preserve all local-only matches pending review (no delete)",
    evidence: "Phase 8.3A/B safety: local-only valid historical candidates must not be discarded",
    confidence: "confirmed",
  });
  recommendations.push({
    action: "For source conflicts of type local lineup vs published manual, prefer published manual when resolving later",
    evidence: "Phase 1 manual-over-lineup rule (recommendation only)",
    confidence: "confirmed_rule",
  });
  recommendations.push({
    action: "Position conflicts require fixture/lineup evidence case-by-case; do not use primary role/squad depth",
    evidence: `positionConflicts=${positionConflicts.length}`,
    confidence: "confirmed_rule",
  });
  if (!matchesReportedLive) {
    recommendations.push({
      action: "Re-run this audit in the Admin browser session that shows 302 matches / 7040 positions, or export that snapshot into backups/phase83b-provenance-audit/",
      evidence: "Audited snapshot counts differ from the reported live baseline",
      confidence: "confirmed",
    });
  }

  return {
    phase: "8.3B",
    capturedAt,
    readOnly: true,
    snapshots: {
      local: {
        source: opts.localSourceName || "fc_data_v1",
        revision: local.dataRevision ?? null,
        players: (local.players || []).length,
        matches: (local.matches || []).length,
        teams: (local.teams || []).length,
        positions: (local.playerMatchPositions || []).length,
        fingerprint,
        checksum: simpleChecksum(
          JSON.stringify({
            rev: local.dataRevision,
            matchIds: (local.matches || []).map((m) => m.id).sort(),
            posIds: [...localPosMap.keys()].sort(),
          }),
        ),
      },
      published: {
        source: "data.json",
        revision: published.dataRevision ?? null,
        players: (published.players || []).length,
        matches: (published.matches || []).length,
        teams: (published.teams || []).length,
        positions: (published.playerMatchPositions || []).length,
        checksum: publishedFp.checksum,
      },
      firebase: { status: "NOT_VERIFIED" },
    },
    reconciliationSummary: {
      sharedMatches: sharedMatchIds.length,
      localOnlyMatches: localOnlyMatches.length,
      publishedOnlyMatches: [...pubMatchIds].filter((id) => !localMatchIds.has(id)).length,
      sharedPositions: [...localPosMap.keys()].filter((id) => pubPosMap.has(id)).length,
      localOnlyPositions: localOnlyPositions.length,
      publishedOnlyPositions: [...pubPosMap.keys()].filter((id) => !localPosMap.has(id)).length,
      sourceConflicts: sourceConflicts.length,
      positionConflicts: positionConflicts.length,
      potentialDuplicates: dupPairs.length,
    },
    localOnlyMatches,
    localOnlyMatchClassificationTally: tally(localOnlyMatches, "classification"),
    localOnlyPositions,
    localOnlyPositionClassificationTally: tally(localOnlyPositions, "classification"),
    sourceConflicts,
    sourceConflictClassificationTally: tally(sourceConflicts, "sourceConflictClass"),
    positionConflicts,
    positionConflictClassificationTally: tally(positionConflicts, "positionConflictClass"),
    provenance,
    integrity,
    recommendations,
    reconPreviewRef: {
      sharedIdenticalBusiness: recon.positions.sharedIdenticalBusiness,
      updatedAtOnly: recon.positions.updatedAtOnlyCount,
    },
  };
}

function summarizeProvenanceAudit(audit) {
  return {
    phase: audit.phase,
    capturedAt: audit.capturedAt,
    snapshots: audit.snapshots,
    reconciliationSummary: audit.reconciliationSummary,
    localOnlyMatchClassificationTally: audit.localOnlyMatchClassificationTally,
    localOnlyPositionClassificationTally: audit.localOnlyPositionClassificationTally,
    sourceConflictClassificationTally: audit.sourceConflictClassificationTally,
    positionConflictClassificationTally: audit.positionConflictClassificationTally,
    provenance: {
      confirmed: audit.provenance.confirmed,
      likely: audit.provenance.likely,
      uncertain: audit.provenance.uncertain,
      matchesReportedLiveBaseline: audit.provenance.matchesReportedLiveBaseline,
      agentAccessibleVsReported: audit.provenance.agentAccessibleVsReported,
    },
    integrity: audit.integrity,
    recommendations: audit.recommendations,
  };
}

{ REPORTED_LIVE, cloneJson };


  root.Phase83bProvenanceAudit = {
    REPORTED_LIVE,
    scanArtifactPresence,
    classifyLocalOnlyMatch,
    classifyLocalOnlyPosition,
    classifySourceConflict,
    classifyPositionConflict,
    buildProvenanceAudit,
    summarizeProvenanceAudit,
    cloneJson,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
