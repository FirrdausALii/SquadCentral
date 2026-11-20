/**
 * Phase 9D — Matchweek ↔ Players navigation & recording-progress helpers.
 * Pure functions only. No DOM, no storage writes, no auto-assignment.
 */

export const FINISHED_STATUSES = new Set(["FT", "AET", "PEN", "AWD"]);

export function normalizeFixtureStatus(status) {
  return String(status ?? "NS").trim().toUpperCase() || "NS";
}

/** Completed for position-recording entry (FT / AET / PEN / AWD). */
export function isFixtureCompletedForPositions(match) {
  return FINISHED_STATUSES.has(normalizeFixtureStatus(match?.status));
}

export function recordKindFromStatusPosition(status, position) {
  const st = String(status ?? "")
    .trim()
    .toLowerCase();
  const pos = String(position ?? "").trim();
  if (st === "played" && pos) return "played";
  if (st === "played") return "need-pos";
  if (st === "dnp") return "dnp";
  if (st === "unknown") return "unknown";
  return "open";
}

export function isRecordedKind(kind) {
  return kind === "played" || kind === "need-pos" || kind === "dnp" || kind === "unknown";
}

export function playerMatchKey(playerId, matchId) {
  return `${String(playerId || "").trim()}::${String(matchId || "").trim()}`;
}

/**
 * Deduplicate rows by playerId+matchId (first wins).
 * Does not invent rows or rewrite teamId.
 */
export function dedupeRecordsByPlayerMatch(records) {
  const seen = new Set();
  const out = [];
  for (const row of records ?? []) {
    const pid = String(row?.playerId ?? "").trim();
    const mid = String(row?.matchId ?? "").trim();
    if (!pid || !mid) continue;
    const key = playerMatchKey(pid, mid);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

/**
 * Build Matchweek → Players navigation payload.
 * Does not write data. Opening this context must not create records.
 */
export function buildMatchweekToPlayersNav({ match, teamId, side } = {}) {
  const matchId = String(match?.id ?? "").trim();
  const clubId = String(teamId ?? "").trim();
  const sideNorm = side === "away" ? "away" : side === "home" ? "home" : "";
  if (!matchId || !clubId || !sideNorm) {
    return { ok: false, error: "matchId, teamId and side (home|away) are required" };
  }
  if (!isFixtureCompletedForPositions(match)) {
    return {
      ok: false,
      error: "Position recording is available after the fixture is completed (FT / AET / PEN / AWD)",
      completed: false,
    };
  }
  const expected =
    sideNorm === "home" ? String(match.homeTeamId || "") : String(match.awayTeamId || "");
  if (expected && expected !== clubId) {
    return { ok: false, error: "teamId does not match fixture side" };
  }
  const mw = Number(String(match.matchday || "").replace(/\D+/g, "")) || 0;
  return {
    ok: true,
    completed: true,
    writesOnOpen: false,
    autoAssign: false,
    context: {
      type: "record-positions",
      matchId,
      teamId: clubId,
      side: sideNorm,
      leagueId: String(match.leagueId || ""),
      matchweek: mw,
      focusMatchId: matchId,
    },
  };
}

/**
 * Build Players → Matchweek navigation payload.
 * Preserves league, matchweek, matchId, playerId, club context.
 */
export function buildPlayersToMatchweekNav({ match, playerId = "", teamId = "" } = {}) {
  const matchId = String(match?.id ?? "").trim();
  if (!matchId) return { ok: false, error: "matchId is required" };
  const mw = Number(String(match.matchday || "").replace(/\D+/g, "")) || 0;
  return {
    ok: true,
    writesOnOpen: false,
    context: {
      type: "view-fixture",
      matchId,
      leagueId: String(match.leagueId || ""),
      matchweek: mw,
      playerId: String(playerId || ""),
      teamId: String(teamId || ""),
      focusMatchId: matchId,
    },
  };
}

/**
 * Recording progress for one club on one completed fixture.
 * Denominator = current roster length when roster is provided and non-empty.
 * Does not treat roster as match participation — label as recording progress only.
 * Historical teamId is read from records but never rewritten.
 */
export function clubMatchRecordingProgress({
  matchId,
  teamId,
  rosterPlayers = [],
  records = [],
} = {}) {
  const mid = String(matchId || "").trim();
  const tid = String(teamId || "").trim();
  const roster = Array.isArray(rosterPlayers) ? rosterPlayers.filter((p) => p && p.id) : [];
  const eligibleAvailable = roster.length > 0;
  const eligible = eligibleAvailable ? roster.length : null;

  // Filter to this match + club (or blank teamId) before dedupe so historical other-club
  // duplicates cannot shadow the club-scoped row.
  const scoped = [];
  for (const row of records ?? []) {
    if (String(row?.matchId || "") !== mid) continue;
    const pid = String(row?.playerId || "");
    if (!pid) continue;
    const rowTeam = String(row.teamId || "");
    if (rowTeam && tid && rowTeam !== tid) continue;
    scoped.push(row);
  }
  const byPlayer = new Map();
  for (const row of dedupeRecordsByPlayerMatch(scoped)) {
    const pid = String(row.playerId || "");
    if (!byPlayer.has(pid)) byPlayer.set(pid, row);
  }

  let recorded = 0;
  let played = 0;
  let needPos = 0;
  let dnp = 0;
  let unknown = 0;
  let open = 0;
  const scopedPlayers = eligibleAvailable
    ? roster
    : [...byPlayer.keys()].map((id) => ({ id }));

  const seen = new Set();
  for (const p of scopedPlayers) {
    const pid = String(p.id);
    if (!pid || seen.has(pid)) continue;
    seen.add(pid);
    const row = byPlayer.get(pid);
    const kind = recordKindFromStatusPosition(row?.status, row?.position);
    if (kind === "open") open += 1;
    else {
      recorded += 1;
      if (kind === "played") played += 1;
      else if (kind === "need-pos") {
        played += 1;
        needPos += 1;
      } else if (kind === "dnp") dnp += 1;
      else if (kind === "unknown") unknown += 1;
    }
  }

  // When no roster denominator, still report recorded from matching rows, open unknown.
  if (!eligibleAvailable) {
    open = null;
  }

  return {
    label: "recording_progress",
    notParticipation: true,
    matchId: mid,
    teamId: tid,
    eligibleAvailable,
    eligible,
    recorded,
    played,
    needPos,
    incomplete: needPos,
    dnp,
    unknown,
    open,
    remainingNotRecorded: open,
    ratioLabel: eligibleAvailable ? `${recorded}/${eligible}` : recorded > 0 ? `${recorded} recorded` : "—",
  };
}

/** Fixture context display fields (no invented score). */
export function fixtureContextSummary(match, { teamId = "", teamNameById = {} } = {}) {
  const mid = String(match?.id ?? "").trim();
  if (!mid) return null;
  const homeId = String(match.homeTeamId || "");
  const awayId = String(match.awayTeamId || "");
  const tid = String(teamId || "");
  const side = tid && tid === homeId ? "home" : tid && tid === awayId ? "away" : "";
  const oppId = side === "home" ? awayId : side === "away" ? homeId : "";
  const scoreOk = Array.isArray(match.score) && match.score.length >= 2;
  const mw = Number(String(match.matchday || "").replace(/\D+/g, "")) || 0;
  return {
    matchId: mid,
    leagueId: String(match.leagueId || ""),
    matchweek: mw,
    matchday: match.matchday || (mw ? `MW ${mw}` : ""),
    date: String(match.time || "").trim() || "",
    status: normalizeFixtureStatus(match.status),
    completed: isFixtureCompletedForPositions(match),
    side,
    teamId: tid,
    opponentId: oppId,
    opponentName: oppId ? teamNameById[oppId] || oppId : "",
    homeName: teamNameById[homeId] || homeId,
    awayName: teamNameById[awayId] || awayId,
    score: scoreOk ? [Number(match.score[0]) || 0, Number(match.score[1]) || 0] : null,
    scoreLabel: scoreOk ? `${Number(match.score[0]) || 0}–${Number(match.score[1]) || 0}` : "—",
  };
}

/**
 * Dirty-state leave gate. Pure: returns whether confirm is required / allowed.
 * Does not discard — caller must confirm with user.
 */
export function dirtyNavigationDecision({ dirty = false, confirmResult = null } = {}) {
  if (!dirty) return { needsConfirm: false, allow: true, discarded: false };
  if (confirmResult === true) return { needsConfirm: true, allow: true, discarded: true };
  if (confirmResult === false) return { needsConfirm: true, allow: false, discarded: false };
  return { needsConfirm: true, allow: null, discarded: false };
}

/** Opening a workspace must never imply writes or auto status. */
export function workspaceOpenGuarantees() {
  return {
    createsRecords: false,
    autoAssignPlayed: false,
    autoAssignDnp: false,
    autoAssignUnknown: false,
    autoAssignPosition: false,
    autoSave: false,
  };
}
