/** Phase 8.3A match catalog recovery (browser). Generated from scripts/lib/phase83a-match-recovery.mjs */
(function (root) {
  const P82 = root.Phase82Reconciliation;
  if (!P82) throw new Error("Phase82Reconciliation must load before Phase83aMatchRecovery");
  const {
    cloneJson,
    indexById,
    teamName,
    validateMatch,
    findPotentialDuplicates,
    countGoalEvents,
    matchSoftIdentityKey,
  } = P82;

/**
 * Phase 8.3A — controlled match catalog recovery (matches only).
 * Pure helpers; apply path only mutates when caller explicitly requests it.
 */

/** Phase 8.2 baseline for drift warnings (not used as silent authority). */
const PHASE82_MATCH_BASELINE = {
  localRevision: 1793895698578,
  publishedRevision: 1794056751686,
  localMatches: 261,
  publishedMatches: 292,
  sharedMatches: 257,
  publishedOnly: 35,
  localOnly: 4,
  sharedFormattingDiffs: 21,
  potentialDuplicates: 0,
};

function simpleChecksum(text) {
  const s = String(text ?? "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (`00000000${(h >>> 0).toString(16)}`).slice(-8) + `:${s.length}`;
}

function datasetFingerprint(localState) {
  const matches = localState?.matches || [];
  const ids = matches.map((m) => String(m?.id || "")).filter(Boolean).sort();
  return {
    revision: localState?.dataRevision ?? null,
    matchCount: matches.length,
    playerCount: (localState?.players || []).length,
    teamCount: (localState?.teams || []).length,
    positionCount: (localState?.playerMatchPositions || []).length,
    matchIdChecksum: simpleChecksum(ids.join("|")),
  };
}

function compareToPhase82Baseline(localState, publishedState) {
  const localMatches = (localState?.matches || []).length;
  const publishedMatches = (publishedState?.matches || []).length;
  const localIds = new Set((localState?.matches || []).map((m) => String(m.id)));
  const pubIds = new Set((publishedState?.matches || []).map((m) => String(m.id)));
  let publishedOnly = 0;
  let localOnly = 0;
  for (const id of pubIds) if (!localIds.has(id)) publishedOnly += 1;
  for (const id of localIds) if (!pubIds.has(id)) localOnly += 1;
  const drift = [];
  if ((localState?.dataRevision ?? null) !== PHASE82_MATCH_BASELINE.localRevision) {
    drift.push(`local revision ${localState?.dataRevision} ≠ baseline ${PHASE82_MATCH_BASELINE.localRevision}`);
  }
  if ((publishedState?.dataRevision ?? null) !== PHASE82_MATCH_BASELINE.publishedRevision) {
    drift.push(`published revision ${publishedState?.dataRevision} ≠ baseline ${PHASE82_MATCH_BASELINE.publishedRevision}`);
  }
  if (localMatches !== PHASE82_MATCH_BASELINE.localMatches) {
    drift.push(`local matches ${localMatches} ≠ baseline ${PHASE82_MATCH_BASELINE.localMatches}`);
  }
  if (publishedMatches !== PHASE82_MATCH_BASELINE.publishedMatches) {
    drift.push(`published matches ${publishedMatches} ≠ baseline ${PHASE82_MATCH_BASELINE.publishedMatches}`);
  }
  if (publishedOnly !== PHASE82_MATCH_BASELINE.publishedOnly) {
    drift.push(`published-only ${publishedOnly} ≠ baseline ${PHASE82_MATCH_BASELINE.publishedOnly}`);
  }
  if (localOnly !== PHASE82_MATCH_BASELINE.localOnly) {
    drift.push(`local-only ${localOnly} ≠ baseline ${PHASE82_MATCH_BASELINE.localOnly}`);
  }
  return {
    matchesBaseline: drift.length === 0,
    drift,
    current: {
      localRevision: localState?.dataRevision ?? null,
      publishedRevision: publishedState?.dataRevision ?? null,
      localMatches,
      publishedMatches,
      publishedOnly,
      localOnly,
      shared: [...localIds].filter((id) => pubIds.has(id)).length,
    },
    baseline: { ...PHASE82_MATCH_BASELINE },
  };
}

function positionCountByMatch(positions) {
  const map = new Map();
  for (const row of positions || []) {
    const mid = String(row?.matchId || "");
    if (!mid) continue;
    map.set(mid, (map.get(mid) || 0) + 1);
  }
  return map;
}

/**
 * Build match recovery candidates. Teams are validated against LOCAL teams
 * (recovery target). Match body comes from published.
 */
function buildMatchRecoveryPreview(localState, publishedState, opts = {}) {
  const local = localState || {};
  const published = publishedState || {};
  const capturedAt = opts.capturedAt || new Date().toISOString();
  const localTeams = indexById(local.teams);
  const pubTeams = indexById(published.teams);
  const localMatchIds = new Set((local.matches || []).map((m) => String(m.id)));
  const pubMatches = published.matches || [];
  const posCounts = positionCountByMatch(published.playerMatchPositions);
  const duplicatePairs = findPotentialDuplicates(local.matches || [], pubMatches);
  const dupPubIds = new Set(duplicatePairs.map((p) => String(p.publishedId)));

  const candidates = [];
  for (const match of pubMatches) {
    const id = String(match?.id || "");
    if (!id) continue;
    if (localMatchIds.has(id)) continue; // already local — not a recovery candidate

    const issues = validateMatch(match, localTeams);
    // Also note if team missing only in published catalog (informational)
    const pubIssues = validateMatch(match, pubTeams);
    const reasons = [];
    let eligibility = "eligible";

    if (issues.includes("missing_home_team_ref") || issues.includes("missing_away_team_ref")) {
      eligibility = "blocked";
      reasons.push("Team reference missing in local teams catalog");
    } else if (issues.length) {
      eligibility = "blocked";
      reasons.push(`Match validation failed: ${issues.join(", ")}`);
    }

    if (dupPubIds.has(id)) {
      eligibility = "manual_review";
      reasons.push("Potential duplicate of an existing local match (different ID)");
    }

    if (!match.id || String(match.id) !== id) {
      eligibility = "blocked";
      reasons.push("Match ID would change");
    }

    const goals = countGoalEvents(match);
    candidates.push({
      id,
      leagueId: match.leagueId || "",
      matchday: match.matchday || "",
      time: match.time || "",
      homeTeamId: match.homeTeamId || "",
      homeTeamName: teamName(localTeams, match.homeTeamId) || teamName(pubTeams, match.homeTeamId),
      awayTeamId: match.awayTeamId || "",
      awayTeamName: teamName(localTeams, match.awayTeamId) || teamName(pubTeams, match.awayTeamId),
      score: match.score ?? null,
      status: match.status || "",
      publishedPositionCount: posCounts.get(id) || 0,
      issues,
      publishedCatalogIssues: pubIssues,
      reasons,
      eligibility,
      softIdentityKey: matchSoftIdentityKey(match),
      // Note for UI: positions are NOT restored in 8.3A
      positionsRestoredInThisPhase: false,
    });
  }

  const eligible = candidates.filter((c) => c.eligibility === "eligible");
  const blocked = candidates.filter((c) => c.eligibility === "blocked");
  const manual = candidates.filter((c) => c.eligibility === "manual_review");
  const baseline = compareToPhase82Baseline(local, published);
  const fingerprint = datasetFingerprint(local);

  return {
    phase: "8.3A",
    capturedAt,
    readOnlyPreview: true,
    scope: "matches_only",
    snapshots: {
      local: {
        revision: local.dataRevision ?? null,
        matches: (local.matches || []).length,
        players: (local.players || []).length,
        teams: (local.teams || []).length,
        positions: (local.playerMatchPositions || []).length,
        fingerprint,
      },
      published: {
        revision: published.dataRevision ?? null,
        matches: (published.matches || []).length,
        players: (published.players || []).length,
        teams: (published.teams || []).length,
        positions: (published.playerMatchPositions || []).length,
        checksum: simpleChecksum(JSON.stringify({
          rev: published.dataRevision,
          matchIds: (published.matches || []).map((m) => m.id).sort(),
        })),
      },
      firebase: { status: "NOT_VERIFIED", usedAsSource: false },
    },
    baselineComparison: baseline,
    requiresFreshReview: !baseline.matchesBaseline,
    candidates,
    tallies: {
      candidates: candidates.length,
      eligible: eligible.length,
      blocked: blocked.length,
      manualReview: manual.length,
      existingLocalMatchesUnchanged: (local.matches || []).length,
      localOnlyPreserved: baseline.current.localOnly,
    },
    potentialDuplicates: duplicatePairs,
    notes: [
      "Phase 8.3A restores match catalog rows only — playerMatchPositions are never added or changed.",
      "Local-only matches are preserved and never overwritten.",
      "Shared formatting-only match field diffs are not modified in this phase.",
      "Firebase is not used as a recovery source.",
    ],
  };
}

function selectAllEligibleMatchIds(preview) {
  return (preview?.candidates || [])
    .filter((c) => c.eligibility === "eligible")
    .map((c) => c.id);
}

function filterSelectableMatchIds(preview, requestedIds) {
  const byId = new Map((preview?.candidates || []).map((c) => [c.id, c]));
  const selected = [];
  const rejected = [];
  for (const id of requestedIds || []) {
    const row = byId.get(String(id));
    if (!row) {
      rejected.push({ id: String(id), reason: "Not in current recovery candidate list" });
      continue;
    }
    if (row.eligibility !== "eligible") {
      rejected.push({ id: row.id, reason: `Not selectable (${row.eligibility}): ${(row.reasons || []).join("; ")}` });
      continue;
    }
    selected.push(row.id);
  }
  return { selected, rejected };
}

/**
 * Apply selected published matches into a cloned local state (or dry-run).
 * Never touches playerMatchPositions / players / teams arrays except leaving them as-is.
 */
function applyMatchCatalogRecovery(localState, publishedState, opts = {}) {
  const {
    selectedIds = [],
    previewFingerprint = null,
    backupAck = false,
    confirmed = false,
    dryRun = false,
  } = opts;

  const local = cloneJson(localState || {});
  const published = publishedState || {};
  const operationId = opts.operationId || `match-recovery-${Date.now()}`;
  const at = opts.at || new Date().toISOString();

  if (!backupAck) {
    return { ok: false, error: "backup_acknowledgement_required", operationId, at };
  }
  if (!confirmed) {
    return { ok: false, error: "final_confirmation_required", operationId, at };
  }

  const currentFp = datasetFingerprint(local);
  if (previewFingerprint) {
    const stale =
      previewFingerprint.revision !== currentFp.revision ||
      previewFingerprint.matchCount !== currentFp.matchCount ||
      previewFingerprint.matchIdChecksum !== currentFp.matchIdChecksum ||
      previewFingerprint.positionCount !== currentFp.positionCount ||
      previewFingerprint.playerCount !== currentFp.playerCount ||
      previewFingerprint.teamCount !== currentFp.teamCount;
    if (stale) {
      return {
        ok: false,
        error: "stale_snapshot",
        message: "Local dataset changed since preview — reload Match Recovery and review again.",
        operationId,
        at,
        previewFingerprint,
        currentFingerprint: currentFp,
      };
    }
  }

  const preview = buildMatchRecoveryPreview(local, published, { capturedAt: at });
  const { selected, rejected } = filterSelectableMatchIds(preview, selectedIds);
  if (!selected.length) {
    return {
      ok: false,
      error: "no_eligible_selection",
      message: "No eligible match IDs selected.",
      rejected,
      operationId,
      at,
    };
  }

  const pubById = indexById(published.matches || []);
  const localById = indexById(local.matches || []);
  const localTeams = indexById(local.teams || []);
  const restored = [];
  const skipped = [...rejected];
  const before = {
    matches: (local.matches || []).length,
    players: (local.players || []).length,
    teams: (local.teams || []).length,
    positions: (local.playerMatchPositions || []).length,
    matchIds: (local.matches || []).map((m) => m.id),
  };

  // Preserve exact references for integrity checks
  const playersRefBefore = JSON.stringify(local.players || []);
  const teamsRefBefore = JSON.stringify(local.teams || []);
  const positionsRefBefore = JSON.stringify(local.playerMatchPositions || []);
  const originalMatchJsonById = new Map((local.matches || []).map((m) => [String(m.id), JSON.stringify(m)]));

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      operationId,
      at,
      selected,
      wouldRestore: selected,
      skipped,
      before,
      previewSummary: {
        matchesAfter: before.matches + selected.length,
        existingUnchanged: before.matches,
      },
    };
  }

  for (const id of selected) {
    if (localById.has(id)) {
      skipped.push({ id, reason: "Already exists locally (will not overwrite)" });
      continue;
    }
    const src = pubById.get(id);
    if (!src) {
      skipped.push({ id, reason: "Missing from published data.json at apply time" });
      continue;
    }
    const issues = validateMatch(src, localTeams);
    if (issues.length) {
      skipped.push({ id, reason: `Revalidation failed: ${issues.join(", ")}` });
      continue;
    }
    const copy = cloneJson(src);
    if (String(copy.id) !== String(id)) {
      skipped.push({ id, reason: "Published match ID mismatch — refusing to change ID" });
      continue;
    }
    local.matches.push(copy);
    localById.set(id, copy);
    restored.push(id);
  }

  // Integrity: players/teams/positions untouched
  if (JSON.stringify(local.players || []) !== playersRefBefore) {
    return { ok: false, error: "integrity_players_mutated", operationId, at };
  }
  if (JSON.stringify(local.teams || []) !== teamsRefBefore) {
    return { ok: false, error: "integrity_teams_mutated", operationId, at };
  }
  if (JSON.stringify(local.playerMatchPositions || []) !== positionsRefBefore) {
    return { ok: false, error: "integrity_positions_mutated", operationId, at };
  }
  for (const [id, json] of originalMatchJsonById) {
    const now = local.matches.find((m) => String(m.id) === id);
    if (!now || JSON.stringify(now) !== json) {
      return { ok: false, error: "integrity_existing_match_overwritten", matchId: id, operationId, at };
    }
  }

  // Detect duplicate IDs
  const idCounts = new Map();
  for (const m of local.matches) {
    const id = String(m.id);
    idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }
  const dupIds = [...idCounts.entries()].filter(([, n]) => n > 1).map(([id]) => id);
  if (dupIds.length) {
    return { ok: false, error: "duplicate_match_ids", duplicateIds: dupIds, operationId, at };
  }

  if (skipped.some((s) => selected.includes(s.id))) {
    // selected that ended skipped are already in skipped; ok to continue partial? Spec: "Do not silently skip".
    // Partial success is allowed if some restored, but must report skipped clearly.
  }

  if (!restored.length) {
    return {
      ok: false,
      error: "nothing_restored",
      skipped,
      operationId,
      at,
      before,
    };
  }

  return {
    ok: true,
    operationId,
    at,
    nextState: local,
    restored,
    skipped,
    before,
    after: {
      matches: local.matches.length,
      players: (local.players || []).length,
      teams: (local.teams || []).length,
      positions: (local.playerMatchPositions || []).length,
    },
  };
}

function verifyMatchCatalogRecovery(beforeLocal, afterLocal, restoredIds, publishedState) {
  const beforeIds = new Set((beforeLocal?.matches || []).map((m) => String(m.id)));
  const afterIds = new Set((afterLocal?.matches || []).map((m) => String(m.id)));
  const afterById = indexById(afterLocal?.matches || []);
  const teams = indexById(afterLocal?.teams || []);
  const pubById = indexById(publishedState?.matches || []);
  const checks = [];

  let allRestoredPresent = true;
  for (const id of restoredIds || []) {
    if (!afterIds.has(id)) {
      allRestoredPresent = false;
      checks.push({ check: "restored_present", id, ok: false });
    } else {
      checks.push({ check: "restored_present", id, ok: true });
    }
  }

  let noOverwrite = true;
  for (const id of beforeIds) {
    const before = (beforeLocal.matches || []).find((m) => String(m.id) === id);
    const after = afterById.get(id);
    if (!after || JSON.stringify(before) !== JSON.stringify(after)) {
      noOverwrite = false;
      checks.push({ check: "existing_unchanged", id, ok: false });
    }
  }

  const idCounts = new Map();
  for (const m of afterLocal?.matches || []) {
    const id = String(m.id);
    idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }
  const noDuplicateIds = [...idCounts.values()].every((n) => n === 1);

  let teamsValid = true;
  for (const id of restoredIds || []) {
    const m = afterById.get(id);
    const issues = validateMatch(m, teams);
    if (issues.length) {
      teamsValid = false;
      checks.push({ check: "team_refs", id, ok: false, issues });
    }
  }

  const playersUnchanged =
    JSON.stringify(beforeLocal?.players || []) === JSON.stringify(afterLocal?.players || []);
  const teamsUnchanged =
    JSON.stringify(beforeLocal?.teams || []) === JSON.stringify(afterLocal?.teams || []);
  const positionsUnchanged =
    JSON.stringify(beforeLocal?.playerMatchPositions || []) ===
    JSON.stringify(afterLocal?.playerMatchPositions || []);

  // Restored content matches published source (same ID)
  let matchesPublishedSource = true;
  for (const id of restoredIds || []) {
    const localM = afterById.get(id);
    const pubM = pubById.get(id);
    if (!pubM || JSON.stringify(localM) !== JSON.stringify(pubM)) {
      // Allow only if both exist; deep equality expected for clone restore
      matchesPublishedSource = false;
      checks.push({ check: "matches_published_source", id, ok: false });
    }
  }

  const pubIds = new Set((publishedState?.matches || []).map((m) => String(m.id)));
  const publishedOnlyRemaining = [...pubIds].filter((id) => !afterIds.has(id)).length;
  const localOnly = [...afterIds].filter((id) => !pubIds.has(id)).length;

  return {
    ok:
      allRestoredPresent &&
      noOverwrite &&
      noDuplicateIds &&
      teamsValid &&
      playersUnchanged &&
      teamsUnchanged &&
      positionsUnchanged &&
      matchesPublishedSource,
    checks,
    summary: {
      beforeMatches: (beforeLocal?.matches || []).length,
      afterMatches: (afterLocal?.matches || []).length,
      restoredCount: (restoredIds || []).length,
      publishedMatches: (publishedState?.matches || []).length,
      publishedOnlyRemaining,
      localOnly,
      playersUnchanged,
      teamsUnchanged,
      positionsUnchanged,
      noOverwrite,
      noDuplicateIds,
    },
  };
}

function buildMatchRecoveryLog(parts) {
  return {
    phase: "8.3A",
    operationId: parts.operationId,
    at: parts.at,
    source: {
      dataset: "data.json",
      revision: parts.publishedRevision ?? null,
      checksum: parts.publishedChecksum ?? null,
      firebaseUsed: false,
    },
    localBefore: {
      revision: parts.localRevisionBefore ?? null,
      checksum: parts.localChecksumBefore ?? null,
      matches: parts.before?.matches ?? null,
      players: parts.before?.players ?? null,
      teams: parts.before?.teams ?? null,
      positions: parts.before?.positions ?? null,
    },
    localAfter: parts.after || null,
    selectedMatchIds: parts.selected || [],
    restoredMatchIds: parts.restored || [],
    skipped: parts.skipped || [],
    backup: {
      filename: parts.backupFilename || null,
      checksum: parts.backupChecksum || null,
      revisionPreserved: parts.backupRevisionPreserved ?? true,
    },
    verification: parts.verification || null,
    notes: parts.notes || [
      "Match catalog recovery only; playerMatchPositions unchanged.",
      "Published data.json and Firebase were not written.",
    ],
  };
}


  root.Phase83aMatchRecovery = {
    PHASE82_MATCH_BASELINE,
    simpleChecksum,
    datasetFingerprint,
    compareToPhase82Baseline,
    buildMatchRecoveryPreview,
    selectAllEligibleMatchIds,
    filterSelectableMatchIds,
    applyMatchCatalogRecovery,
    verifyMatchCatalogRecovery,
    buildMatchRecoveryLog,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
