/**
 * Phase 9B — pure Players overview / filter helpers (no DOM, no storage writes).
 */

export function isValidRosterPlayer(player, teamIdSet) {
  if (!player || typeof player !== "object") return false;
  const id = String(player.id ?? "").trim();
  const teamId = String(player.teamId ?? "").trim();
  if (!id || !teamId) return false;
  if (teamIdSet && !teamIdSet.has(teamId)) return false;
  return true;
}

/** Deduplicate by player id; first occurrence wins. Drop invalid / orphan team refs. */
export function uniqueValidLeaguePlayers(players, teams) {
  const teamIdSet = new Set((teams ?? []).map((t) => String(t?.id ?? "").trim()).filter(Boolean));
  const byId = new Map();
  for (const p of players ?? []) {
    if (!isValidRosterPlayer(p, teamIdSet)) continue;
    if (!byId.has(p.id)) byId.set(p.id, p);
  }
  return [...byId.values()];
}

export function playerMissingInstagram(player) {
  if (player?.instagramNone) return false;
  return !String(player?.instagram ?? "").trim();
}

export function squadPositionBreakdown(players) {
  const counts = { GK: 0, DF: 0, MF: 0, FW: 0 };
  for (const p of players ?? []) {
    const pos = String(p?.pos ?? "").trim().toUpperCase();
    if (Object.prototype.hasOwnProperty.call(counts, pos)) counts[pos] += 1;
  }
  return counts;
}

export function playersOverviewStats(players, teams) {
  const unique = uniqueValidLeaguePlayers(players, teams);
  const clubs = new Set(unique.map((p) => p.teamId));
  const pos = squadPositionBreakdown(unique);
  let igMissing = 0;
  for (const p of unique) {
    if (playerMissingInstagram(p)) igMissing += 1;
  }
  return {
    total: unique.length,
    clubs: clubs.size,
    pos,
    igMissing,
  };
}

export function playerSearchHaystack(player, teamName = "") {
  return [player?.number, player?.name, player?.displayLastName, player?.pos, player?.role, player?.nationality, player?.club, teamName]
    .filter((x) => x != null && String(x).trim())
    .join(" ")
    .toLowerCase();
}

/**
 * @param {object[]} players
 * @param {object} opts
 * @param {object[]} opts.teams
 * @param {string} [opts.query]
 * @param {string} [opts.clubId] empty = all clubs
 * @param {string} [opts.posGroup] all|GK|DF|MF|FW
 * @param {boolean} [opts.igGapOnly]
 * @param {Record<string,string>} [opts.teamNameById]
 */
export function filterLeaguePlayers(players, opts = {}) {
  const teams = opts.teams ?? [];
  const teamNameById = opts.teamNameById || Object.fromEntries(teams.map((t) => [t.id, t.name]));
  let list = uniqueValidLeaguePlayers(players, teams);
  const clubId = String(opts.clubId ?? "").trim();
  if (clubId) list = list.filter((p) => p.teamId === clubId);
  const posGroup = String(opts.posGroup ?? "all").trim().toUpperCase();
  if (posGroup && posGroup !== "ALL") {
    list = list.filter((p) => String(p.pos ?? "").trim().toUpperCase() === posGroup);
  }
  if (opts.igGapOnly) list = list.filter((p) => playerMissingInstagram(p));
  const q = String(opts.query ?? "")
    .trim()
    .toLowerCase();
  if (q) {
    list = list.filter((p) => playerSearchHaystack(p, teamNameById[p.teamId] || "").includes(q));
  }
  return list;
}

/** Stable overview sort: club name → existing sortOrder → jersey → name. */
export function sortPlayersForOverview(players, teamNameById = {}) {
  return [...(players ?? [])].sort((a, b) => {
    const ca = String(teamNameById[a.teamId] ?? a.teamId ?? "");
    const cb = String(teamNameById[b.teamId] ?? b.teamId ?? "");
    const clubCmp = ca.localeCompare(cb);
    if (clubCmp) return clubCmp;
    const ao = a.sortOrder ?? 1e9;
    const bo = b.sortOrder ?? 1e9;
    if (ao !== bo) return ao - bo;
    const na = Number(a.number);
    const nb = Number(b.number);
    const hasA = Number.isFinite(na);
    const hasB = Number.isFinite(nb);
    if (hasA && hasB && na !== nb) return na - nb;
    if (hasA !== hasB) return hasA ? -1 : 1;
    return String(a.name ?? "").localeCompare(String(b.name ?? ""));
  });
}
