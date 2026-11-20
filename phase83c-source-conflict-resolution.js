/** Phase 8.3C source conflict resolution (browser). Generated from scripts/lib. */
(function (root) {
  const P82 = root.Phase82Reconciliation;
  const P83A = root.Phase83aMatchRecovery;
  const P83B = root.Phase83bProvenanceAudit;
  if (!P82 || !P83A || !P83B) throw new Error("Phase82/83a/83b must load before Phase83cSourceConflictResolution");
  const { cloneJson, indexById, teamName, playerName, positionRecordKey } = P82;
  const { simpleChecksum, datasetFingerprint } = P83A;
  const { REPORTED_LIVE } = P83B;

/**
 * Phase 8.3C — controlled source-only conflict resolution (lineup → manual).
 * Pure helpers; live apply only when caller explicitly confirms.
 */
const BUSINESS_FIELDS = ["playerId", "matchId", "season", "teamId", "position", "status", "notes"];

const PHASE83B_SOURCE_BASELINE = {
  ...REPORTED_LIVE,
  sourceOnlyLineupVsManual: 263,
  sourcePlusBusiness: 8,
};

function businessFieldsEqual(a, b) {
  return BUSINESS_FIELDS.every((f) => String(a?.[f] ?? "") === String(b?.[f] ?? ""));
}

function isSourceOnlyLineupVsManual(localRow, pubRow) {
  if (!localRow || !pubRow) return false;
  if (String(localRow.source || "") !== "lineup") return false;
  if (String(pubRow.source || "") !== "manual") return false;
  return businessFieldsEqual(localRow, pubRow);
}

function exclusionReason(localRow, pubRow, ctx) {
  if (!pubRow) return "published_missing";
  if (!localRow) return "local_missing";
  const localSrc = String(localRow.source || "");
  const pubSrc = String(pubRow.source || "");
  if (ctx.localOnlyPositionIds?.has(positionRecordKey(localRow))) {
    return "local_only_position_excluded";
  }
  if (ctx.mw10MatchIds?.has(String(localRow.matchId || ""))) {
    return "local_only_mw10_match_position_excluded";
  }
  if (localSrc === "manual" && !pubRow) return "manual_only_local_excluded";
  if (String(localRow.position ?? "") !== String(pubRow.position ?? "")) {
    return "position_conflict_excluded";
  }
  // broader position conflicts handled by caller when position differs already
  if (!businessFieldsEqual(localRow, pubRow)) {
    if (localSrc === "lineup" && pubSrc === "manual") return "source_plus_business_excluded";
    return "business_field_difference_excluded";
  }
  if (localSrc === "lineup" && pubSrc === "manual") return null; // eligible
  if (localSrc !== pubSrc) return "other_source_difference_excluded";
  return "not_a_source_conflict";
}

/**
 * Build preview of eligible source-only lineup→manual resolutions.
 */
function buildSourceConflictResolutionPreview(localState, publishedState, opts = {}) {
  const local = localState || {};
  const published = publishedState || {};
  const capturedAt = opts.capturedAt || new Date().toISOString();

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

  const localMatchIds = new Set((local.matches || []).map((m) => String(m.id)));
  const pubMatchIds = new Set((published.matches || []).map((m) => String(m.id)));
  const localOnlyMatchIds = new Set([...localMatchIds].filter((id) => !pubMatchIds.has(id)));
  const mw10MatchIds = new Set(
    [...localOnlyMatchIds].filter((id) => /_mw10_/i.test(id) || /mw\s*10/i.test(id)),
  );
  // Also mark all local-only matches as protected
  const protectedMatchIds = localOnlyMatchIds;

  const localOnlyPositionIds = new Set();
  for (const [id, row] of localPosMap) {
    if (!pubPosMap.has(id)) localOnlyPositionIds.add(id);
  }

  const localPlayers = indexById(local.players);
  const localTeams = indexById(local.teams);
  const localMatches = indexById(local.matches);

  const eligible = [];
  const excluded = [];
  const excludedTally = {};

  // Evaluate all shared IDs with source differences or known conflict patterns
  for (const [id, localRow] of localPosMap) {
    const pubRow = pubPosMap.get(id);
    if (!pubRow) continue;

    const changedBusiness = BUSINESS_FIELDS.filter(
      (f) => String(localRow?.[f] ?? "") !== String(pubRow?.[f] ?? ""),
    );
    const sourceDiff = String(localRow.source || "") !== String(pubRow.source || "");
    const positionDiff = String(localRow.position ?? "") !== String(pubRow.position ?? "");

    if (!sourceDiff && !positionDiff) continue;

    // Position conflicts always excluded from this phase (may also differ on source)
    if (positionDiff) {
      const reason =
        sourceDiff &&
        String(localRow.source) === "lineup" &&
        String(pubRow.source) === "manual"
          ? "position_and_source_conflict_excluded"
          : "position_conflict_excluded";
      excludedTally[reason] = (excludedTally[reason] || 0) + 1;
      excludedTally.position_conflict_excluded_total =
        (excludedTally.position_conflict_excluded_total || 0) + 1;
      excluded.push({
        id,
        reason,
        localSource: localRow.source,
        publishedSource: pubRow.source,
        changedBusiness: BUSINESS_FIELDS.filter(
          (f) => String(localRow?.[f] ?? "") !== String(pubRow?.[f] ?? ""),
        ),
      });
      continue;
    }

    if (!sourceDiff) continue;

    let reason = null;
    if (localOnlyPositionIds.has(id)) reason = "local_only_position_excluded";
    else if (protectedMatchIds.has(String(localRow.matchId || ""))) {
      reason = "local_only_mw10_match_position_excluded";
    } else if (!businessFieldsEqual(localRow, pubRow)) {
      reason =
        String(localRow.source) === "lineup" && String(pubRow.source) === "manual"
          ? "source_plus_business_excluded"
          : "business_field_difference_excluded";
    } else if (!(String(localRow.source) === "lineup" && String(pubRow.source) === "manual")) {
      reason = "other_source_difference_excluded";
    }

    // Reference checks for eligible candidates
    if (!reason) {
      const playerOk = localPlayers.has(String(localRow.playerId || ""));
      const matchOk = localMatches.has(String(localRow.matchId || ""));
      const teamOk = localTeams.has(String(localRow.teamId || ""));
      if (!playerOk || !matchOk || !teamOk) {
        reason = "missing_reference_excluded";
      }
    }

    if (reason) {
      excludedTally[reason] = (excludedTally[reason] || 0) + 1;
      excluded.push({
        id,
        reason,
        localSource: localRow.source,
        publishedSource: pubRow.source,
        changedBusiness,
      });
      continue;
    }

    const match = localMatches.get(String(localRow.matchId));
    eligible.push({
      id,
      playerId: localRow.playerId,
      playerName: playerName(localPlayers, localRow.playerId),
      matchId: localRow.matchId,
      matchday: match?.matchday || "",
      fixture: match
        ? `${teamName(localTeams, match.homeTeamId)} vs ${teamName(localTeams, match.awayTeamId)}`
        : String(localRow.matchId),
      teamId: localRow.teamId,
      teamName: teamName(localTeams, localRow.teamId),
      localSource: "lineup",
      publishedSource: "manual",
      proposedSource: "manual",
      businessFields: Object.fromEntries(BUSINESS_FIELDS.map((f) => [f, localRow[f] ?? ""])),
      fieldComparison: {
        onlySourceDiffers: true,
        local: { source: "lineup", ...Object.fromEntries(BUSINESS_FIELDS.map((f) => [f, localRow[f] ?? ""])) },
        published: {
          source: "manual",
          ...Object.fromEntries(BUSINESS_FIELDS.map((f) => [f, pubRow[f] ?? ""])),
        },
      },
      proposedMutation: { source: { from: "lineup", to: "manual" } },
      phase1Recommendation: "Prefer published manual over local lineup",
    });
  }

  const fingerprint = datasetFingerprint(local);
  const previewFingerprint = simpleChecksum(
    JSON.stringify({
      eligibleIds: eligible.map((e) => e.id).sort(),
      excludedTally,
      localFp: fingerprint,
      publishedRev: published.dataRevision ?? null,
    }),
  );

  const baselineDrift = [];
  if ((local.matches || []).length !== PHASE83B_SOURCE_BASELINE.localMatches) {
    baselineDrift.push(
      `local matches ${(local.matches || []).length} ≠ baseline ${PHASE83B_SOURCE_BASELINE.localMatches}`,
    );
  }
  if ((local.playerMatchPositions || []).length !== PHASE83B_SOURCE_BASELINE.localPositions) {
    baselineDrift.push(
      `local positions ${(local.playerMatchPositions || []).length} ≠ baseline ${PHASE83B_SOURCE_BASELINE.localPositions}`,
    );
  }
  if ((published.playerMatchPositions || []).length !== PHASE83B_SOURCE_BASELINE.publishedPositions) {
    baselineDrift.push(
      `published positions ${(published.playerMatchPositions || []).length} ≠ baseline ${PHASE83B_SOURCE_BASELINE.publishedPositions}`,
    );
  }
  if (Number(local.dataRevision) !== PHASE83B_SOURCE_BASELINE.localRevision) {
    baselineDrift.push(
      `local revision ${local.dataRevision} ≠ baseline ${PHASE83B_SOURCE_BASELINE.localRevision}`,
    );
  }

  return {
    phase: "8.3C",
    capturedAt,
    readOnlyPreview: true,
    scope: "source_field_only_lineup_to_manual",
    mutationContract: {
      allowedFields: ["source"],
      from: "lineup",
      to: "manual",
      forbiddenFields: [
        ...BUSINESS_FIELDS,
        "updatedAt",
        "id",
        "playerId",
        "matchId",
        "teamId",
        "timestamps",
      ],
    },
    snapshots: {
      local: {
        source: opts.localSourceName || "fc_data_v1",
        revision: local.dataRevision ?? null,
        players: (local.players || []).length,
        matches: (local.matches || []).length,
        teams: (local.teams || []).length,
        positions: (local.playerMatchPositions || []).length,
        fingerprint,
      },
      published: {
        source: "data.json",
        revision: published.dataRevision ?? null,
        positions: (published.playerMatchPositions || []).length,
        matches: (published.matches || []).length,
      },
      firebase: { status: "NOT_VERIFIED", usedAsSource: false },
    },
    baselineComparison: {
      expectedEligibleHint: PHASE83B_SOURCE_BASELINE.sourceOnlyLineupVsManual,
      matchesPhase83bBaseline: baselineDrift.length === 0,
      drift: baselineDrift,
      reference: PHASE83B_SOURCE_BASELINE,
    },
    requiresFreshReview: baselineDrift.length > 0,
    eligible,
    excluded,
    tallies: {
      eligible: eligible.length,
      excluded: excluded.length,
      excludedByReason: excludedTally,
      positionConflictsExcluded: excludedTally.position_conflict_excluded_total || 0,
      sourcePlusBusinessExcluded:
        (excludedTally.position_and_source_conflict_excluded || 0) +
        (excludedTally.source_plus_business_excluded || 0),
      localOnlyPositionsPreserved: localOnlyPositionIds.size,
      localOnlyMatchesPreserved: localOnlyMatchIds.size,
    },
    previewFingerprint,
    notes: [
      "Proposed action changes ONLY source: lineup → manual.",
      "Does not modify updatedAt or any business field.",
      "Does not resolve the 8 business-field source conflicts or 17 position conflicts.",
      "Does not modify 509 local-only positions or 10 local-only matches.",
      "Live apply requires backup ack + confirmation; not executed during Phase 8.3C implementation.",
    ],
  };
}

function selectAllEligibleSourceConflictIds(preview) {
  return (preview?.eligible || []).map((e) => e.id);
}

function filterSelectableSourceConflictIds(preview, requestedIds) {
  const byId = new Map((preview?.eligible || []).map((e) => [e.id, e]));
  const selected = [];
  const rejected = [];
  for (const id of requestedIds || []) {
    if (!byId.has(String(id))) {
      rejected.push({ id: String(id), reason: "Not in eligible source-only conflict list" });
      continue;
    }
    selected.push(String(id));
  }
  return { selected, rejected };
}

/**
 * Apply source-only mutations on a cloned state (or dry-run).
 */
function applySourceConflictResolutions(localState, publishedState, opts = {}) {
  const {
    selectedIds = [],
    backupAck = false,
    confirmed = false,
    previewFingerprint = null,
    datasetFingerprintAtPreview = null,
    dryRun = false,
    operationId = `source-resolve-${Date.now()}`,
    at = new Date().toISOString(),
  } = opts;

  if (!backupAck) return { ok: false, error: "backup_acknowledgement_required", operationId, at };
  if (!confirmed) return { ok: false, error: "final_confirmation_required", operationId, at };

  const local = cloneJson(localState || {});
  const currentFp = datasetFingerprint(local);
  if (datasetFingerprintAtPreview) {
    const stale =
      datasetFingerprintAtPreview.revision !== currentFp.revision ||
      datasetFingerprintAtPreview.matchCount !== currentFp.matchCount ||
      datasetFingerprintAtPreview.positionCount !== currentFp.positionCount ||
      datasetFingerprintAtPreview.matchIdChecksum !== currentFp.matchIdChecksum ||
      datasetFingerprintAtPreview.playerCount !== currentFp.playerCount ||
      datasetFingerprintAtPreview.teamCount !== currentFp.teamCount;
    if (stale) {
      return {
        ok: false,
        error: "stale_snapshot",
        message: "Local dataset changed since preview — reload Source Conflict Resolution.",
        operationId,
        at,
        previewFingerprint,
        currentFingerprint: currentFp,
      };
    }
  }

  const freshPreview = buildSourceConflictResolutionPreview(local, publishedState, { capturedAt: at });
  if (previewFingerprint && freshPreview.previewFingerprint !== previewFingerprint) {
    return {
      ok: false,
      error: "stale_preview",
      message: "Eligible set changed since preview — reload and re-confirm.",
      operationId,
      at,
      expectedFingerprint: previewFingerprint,
      currentFingerprint: freshPreview.previewFingerprint,
    };
  }

  const { selected, rejected } = filterSelectableSourceConflictIds(freshPreview, selectedIds);
  if (!selected.length) {
    return { ok: false, error: "no_eligible_selection", rejected, operationId, at };
  }

  const beforePositions = cloneJson(local.playerMatchPositions || []);
  const beforeMatches = cloneJson(local.matches || []);
  const beforePlayers = cloneJson(local.players || []);
  const beforeTeams = cloneJson(local.teams || []);
  const byId = new Map();
  for (const row of local.playerMatchPositions || []) {
    const k = positionRecordKey(row);
    if (k) byId.set(k, row);
  }
  const pubById = new Map();
  for (const row of publishedState?.playerMatchPositions || []) {
    const k = positionRecordKey(row);
    if (k) pubById.set(k, row);
  }

  const updated = [];
  const skipped = [...rejected];

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      operationId,
      at,
      selected,
      wouldUpdate: selected,
      skipped,
      beforeCount: beforePositions.length,
    };
  }

  for (const id of selected) {
    const row = byId.get(id);
    const pub = pubById.get(id);
    if (!row) {
      skipped.push({ id, reason: "Missing locally at apply time" });
      continue;
    }
    if (!isSourceOnlyLineupVsManual(row, pub)) {
      skipped.push({ id, reason: "No longer eligible (field values changed)" });
      continue;
    }
    if (String(row.source) !== "lineup") {
      skipped.push({ id, reason: `Local source is already ${row.source}` });
      continue;
    }
    const beforeSource = row.source;
    row.source = "manual";
    // Do not touch updatedAt or any other field
    updated.push({ id, beforeSource, afterSource: "manual" });
  }

  // Integrity: only source may change on selected rows; others identical
  const afterById = new Map((local.playerMatchPositions || []).map((r) => [positionRecordKey(r), r]));
  for (const before of beforePositions) {
    const id = positionRecordKey(before);
    const after = afterById.get(id);
    if (!after) {
      return { ok: false, error: "integrity_position_removed", id, operationId, at };
    }
    const updatedHit = updated.find((u) => u.id === id);
    for (const f of [...BUSINESS_FIELDS, "id", "updatedAt"]) {
      if (String(before[f] ?? "") !== String(after[f] ?? "")) {
        return {
          ok: false,
          error: "integrity_non_source_field_changed",
          id,
          field: f,
          operationId,
          at,
        };
      }
    }
    if (updatedHit) {
      if (String(after.source) !== "manual") {
        return { ok: false, error: "integrity_source_not_manual", id, operationId, at };
      }
    } else if (String(before.source ?? "") !== String(after.source ?? "")) {
      return { ok: false, error: "integrity_unselected_source_changed", id, operationId, at };
    }
  }

  if (JSON.stringify(local.matches) !== JSON.stringify(beforeMatches)) {
    return { ok: false, error: "integrity_matches_mutated", operationId, at };
  }
  if (JSON.stringify(local.players) !== JSON.stringify(beforePlayers)) {
    return { ok: false, error: "integrity_players_mutated", operationId, at };
  }
  if (JSON.stringify(local.teams) !== JSON.stringify(beforeTeams)) {
    return { ok: false, error: "integrity_teams_mutated", operationId, at };
  }

  if (!updated.length) {
    return { ok: false, error: "nothing_updated", skipped, operationId, at };
  }

  return {
    ok: true,
    operationId,
    at,
    nextState: local,
    selected,
    updated,
    skipped,
    before: {
      revision: localState?.dataRevision ?? null,
      positions: beforePositions.length,
      matches: beforeMatches.length,
      sourceLineupCount: beforePositions.filter((r) => r.source === "lineup").length,
    },
    after: {
      positions: (local.playerMatchPositions || []).length,
      matches: (local.matches || []).length,
      sourceLineupCount: (local.playerMatchPositions || []).filter((r) => r.source === "lineup").length,
    },
  };
}

function verifySourceConflictResolutions(beforeLocal, afterLocal, updatedIds, publishedState) {
  const beforeMap = new Map(
    (beforeLocal?.playerMatchPositions || []).map((r) => [positionRecordKey(r), r]),
  );
  const afterMap = new Map(
    (afterLocal?.playerMatchPositions || []).map((r) => [positionRecordKey(r), r]),
  );
  const updatedSet = new Set(updatedIds || []);
  const checks = [];
  let ok = true;

  for (const id of updatedSet) {
    const after = afterMap.get(id);
    const before = beforeMap.get(id);
    const sourceOk = after && String(after.source) === "manual";
    checks.push({ check: "source_manual", id, ok: sourceOk });
    if (!sourceOk) ok = false;
    for (const f of BUSINESS_FIELDS) {
      if (String(before?.[f] ?? "") !== String(after?.[f] ?? "")) {
        ok = false;
        checks.push({ check: "business_unchanged", id, field: f, ok: false });
      }
    }
    if (String(before?.updatedAt ?? "") !== String(after?.updatedAt ?? "")) {
      ok = false;
      checks.push({ check: "updatedAt_unchanged", id, ok: false });
    }
  }

  for (const [id, before] of beforeMap) {
    if (updatedSet.has(id)) continue;
    const after = afterMap.get(id);
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      ok = false;
      checks.push({ check: "excluded_unchanged", id, ok: false });
    }
  }

  const beforeOnlyPos = (beforeLocal?.playerMatchPositions || []).length;
  const afterOnlyPos = (afterLocal?.playerMatchPositions || []).length;
  const positionsPreserved = beforeOnlyPos === afterOnlyPos;
  if (!positionsPreserved) ok = false;

  const beforeMatchIds = (beforeLocal?.matches || []).map((m) => m.id).sort().join("|");
  const afterMatchIds = (afterLocal?.matches || []).map((m) => m.id).sort().join("|");
  const matchesPreserved = beforeMatchIds === afterMatchIds;
  if (!matchesPreserved) ok = false;

  const remainingPreview = buildSourceConflictResolutionPreview(afterLocal, publishedState);
  return {
    ok,
    checks,
    summary: {
      updatedCount: updatedSet.size,
      positionsBefore: beforeOnlyPos,
      positionsAfter: afterOnlyPos,
      matchesPreserved,
      remainingEligibleSourceOnly: remainingPreview.tallies.eligible,
      remainingExcluded: remainingPreview.tallies.excluded,
    },
    remainingPreviewTallies: remainingPreview.tallies,
  };
}

function buildSourceConflictResolutionLog(parts) {
  return {
    phase: "8.3C",
    operationId: parts.operationId,
    at: parts.at,
    backup: {
      filename: parts.backupFilename || null,
      checksum: parts.backupChecksum || null,
      revisionPreserved: parts.backupRevisionPreserved ?? true,
    },
    baselineLocalRevision: parts.localRevisionBefore ?? null,
    previewFingerprint: parts.previewFingerprint || null,
    selectedIds: parts.selected || [],
    updatedIds: (parts.updated || []).map((u) => u.id || u),
    updatedDetails: parts.updated || [],
    skipped: parts.skipped || [],
    verification: parts.verification || null,
    notes: parts.notes || [
      "Only source lineup→manual was mutated.",
      "No publish / Firebase / data.json write.",
    ],
    rollbackProcedure: [
      "1. Admin → Overview → Import JSON (or Data actions Import).",
      "2. Select the exact pre-apply backup file downloaded before acknowledgement.",
      "3. Validate preview counts match the backup meta (revision, matches, positions).",
      "4. Confirm import to restore fc_data_v1 exactly (including prior source=lineup values).",
      "5. Re-run Provenance / Source Conflict preview to verify eligible count restored.",
    ],
  };
}


  root.Phase83cSourceConflictResolution = {
    PHASE83B_SOURCE_BASELINE,
    businessFieldsEqual,
    isSourceOnlyLineupVsManual,
    buildSourceConflictResolutionPreview,
    selectAllEligibleSourceConflictIds,
    filterSelectableSourceConflictIds,
    applySourceConflictResolutions,
    verifySourceConflictResolutions,
    buildSourceConflictResolutionLog,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
