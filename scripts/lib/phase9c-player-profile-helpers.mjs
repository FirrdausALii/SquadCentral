/**
 * Phase 9C — pure player profile / match-position helpers (no DOM, no storage writes).
 * Appearance / position rules mirror Phase 1: status===played AND non-empty position; dedupe by matchId.
 */

export function isValidPlayedPositionRow(row, playerId) {
  if (!row) return false;
  if (playerId && row.playerId !== playerId) return false;
  if (String(row.status ?? "").toLowerCase() !== "played") return false;
  return Boolean(String(row.position ?? "").trim());
}

export function normalizePlayerNameKey(name) {
  return String(name ?? "")
    .replace(/\s*\(c\)\s*$/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Deduped played appearances (null if none — not the same as 0). */
export function countPlayedAppearances(records, playerId) {
  const seen = new Set();
  let n = 0;
  for (const row of records ?? []) {
    if (!isValidPlayedPositionRow(row, playerId)) continue;
    const mid = String(row.matchId ?? "").trim();
    if (!mid || seen.has(mid)) continue;
    seen.add(mid);
    n += 1;
  }
  return n === 0 ? null : n;
}

export function positionDistributionFromRecords(records, playerId) {
  const counts = {};
  const seen = new Set();
  for (const row of records ?? []) {
    if (!isValidPlayedPositionRow(row, playerId)) continue;
    const mid = String(row.matchId ?? "").trim();
    if (!mid || seen.has(mid)) continue;
    seen.add(mid);
    const tag = String(row.position ?? "").trim().toUpperCase();
    counts[tag] = (counts[tag] || 0) + 1;
  }
  return counts;
}

export function recentPlayedActivity(records, matches, playerId, { limit = 5, teamNameById = {} } = {}) {
  const matchById = new Map((matches ?? []).map((m) => [m.id, m]));
  const seen = new Set();
  const rows = [];
  for (const row of records ?? []) {
    if (!isValidPlayedPositionRow(row, playerId)) continue;
    const mid = String(row.matchId ?? "").trim();
    if (!mid || seen.has(mid)) continue;
    seen.add(mid);
    const match = matchById.get(mid);
    rows.push({
      matchId: mid,
      position: String(row.position ?? "").trim().toUpperCase(),
      teamId: row.teamId || "",
      teamName: teamNameById[row.teamId] || "",
      matchday: match?.matchday || "",
      time: match?.time || "",
      score: Array.isArray(match?.score) ? match.score : null,
      homeTeamId: match?.homeTeamId || "",
      awayTeamId: match?.awayTeamId || "",
    });
  }
  rows.sort((a, b) => {
    const ta = String(a.time || "");
    const tb = String(b.time || "");
    if (ta && tb && ta !== tb) return tb.localeCompare(ta);
    return String(b.matchday || "").localeCompare(String(a.matchday || ""));
  });
  return rows.slice(0, Math.max(0, limit));
}

/**
 * Historical clubs from position-record teamIds (not inferred from current club alone).
 * Excludes currentTeamId. Does not invent clubs without evidence.
 */
export function historicalClubsFromRecords(records, playerId, { currentTeamId = "", teamNameById = {} } = {}) {
  const cur = String(currentTeamId ?? "").trim();
  const seen = new Set();
  const out = [];
  for (const row of records ?? []) {
    if (!row || row.playerId !== playerId) continue;
    const tid = String(row.teamId ?? "").trim();
    if (!tid || tid === cur || seen.has(tid)) continue;
    seen.add(tid);
    out.push({ teamId: tid, name: teamNameById[tid] || tid });
  }
  return out;
}

/**
 * Goals/assists from match goalEvents by normalized name.
 * Returns { available, goals, assists }. available=false when no scorable events exist in scope.
 */
export function countGoalsAssistsForPlayer(playerName, matches, { playerTeamIds = null } = {}) {
  const key = normalizePlayerNameKey(playerName);
  if (!key) return { available: false, goals: null, assists: null };
  let goals = 0;
  let assists = 0;
  let sawEvent = false;
  const teamSet = playerTeamIds instanceof Set ? playerTeamIds : null;
  for (const m of matches ?? []) {
    if (teamSet) {
      const onTeam = teamSet.has(m?.homeTeamId) || teamSet.has(m?.awayTeamId);
      if (!onTeam) continue;
    }
    for (const ev of m?.goalEvents ?? []) {
      const type = String(ev?.type ?? "").toLowerCase();
      if (type === "og" || type === "own goal") continue;
      const scorer = normalizePlayerNameKey(ev?.scorer);
      const assist = normalizePlayerNameKey(ev?.assist);
      if (scorer || assist) sawEvent = true;
      if (scorer && scorer === key) goals += 1;
      if (assist && assist === key) assists += 1;
    }
  }
  if (!sawEvent) return { available: false, goals: null, assists: null };
  return { available: true, goals, assists };
}

export function matchPositionProgressFromKinds(kinds) {
  let recorded = 0;
  let played = 0;
  let needPos = 0;
  let dnp = 0;
  let unknown = 0;
  let open = 0;
  for (const kind of kinds ?? []) {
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
  return {
    total: (kinds ?? []).length,
    recorded,
    played,
    needPos,
    dnp,
    unknown,
    open: open,
    notRecorded: open,
  };
}

export function validatePlayedRequiresPosition(status, position) {
  if (status !== "played") return { ok: true };
  if (String(position ?? "").trim()) return { ok: true };
  return { ok: false, error: "Played requires a position" };
}

export function bulkApplyPreview({ selectedCount, status, position }) {
  const n = Number(selectedCount) || 0;
  if (n <= 0) return "Select fixtures to apply";
  if (status === "__clear__") return `Clear ${n} selected record${n === 1 ? "" : "s"} (needs confirm)`;
  if (!status) return `Choose an appearance for ${n} selected`;
  if (status === "played" && !String(position ?? "").trim()) {
    return `Played needs a position · ${n} selected`;
  }
  if (status === "played") return `Apply Played · ${String(position).trim().toUpperCase()} to ${n}`;
  if (status === "dnp") return `Apply DNP to ${n}`;
  if (status === "unknown") return `Apply Unknown to ${n}`;
  return `Apply ${status} to ${n}`;
}

export function buildPlayerProfileSummary({
  player,
  records,
  matches,
  teams,
  currentTeam,
} = {}) {
  const playerId = player?.id || "";
  const teamNameById = Object.fromEntries((teams ?? []).map((t) => [t.id, t.name]));
  const apps = countPlayedAppearances(records, playerId);
  const positions = positionDistributionFromRecords(records, playerId);
  const recent = recentPlayedActivity(records, matches, playerId, { limit: 5, teamNameById });
  const historicalClubs = historicalClubsFromRecords(records, playerId, {
    currentTeamId: player?.teamId || currentTeam?.id || "",
    teamNameById,
  });
  const teamIds = new Set(
    (records ?? [])
      .filter((r) => r?.playerId === playerId && r?.teamId)
      .map((r) => r.teamId),
  );
  if (player?.teamId) teamIds.add(player.teamId);
  const ga = countGoalsAssistsForPlayer(player?.name, matches, { playerTeamIds: teamIds });

  return {
    playerId,
    name: String(player?.name ?? "").trim(),
    number: player?.number ?? null,
    clubId: player?.teamId || "",
    clubName: currentTeam?.name || teamNameById[player?.teamId] || "",
    nationality: player?.nationality || "",
    flag: player?.flag || "",
    pos: player?.pos || "",
    role: player?.role || "",
    captain: Boolean(player?.captain),
    appearances: apps,
    appearancesLabel: apps == null ? "—" : String(apps),
    goals: ga.goals,
    assists: ga.assists,
    goalsAvailable: ga.available,
    positionCounts: positions,
    recent,
    historicalClubs,
  };
}
