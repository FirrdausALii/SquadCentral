/**
 * Squad depth chart — up to 3 GK + 10 outfield slots × 2 players (partial picks allowed).
 */
(function (global) {
  const DEPTH_GK_COUNT = 3;
  const DEPTH_OUTFIELD_SLOTS = 10;
  const DEPTH_PLAYERS_PER_SLOT = 2;
  const DEPTH_CHART_SIZE = DEPTH_GK_COUNT + DEPTH_OUTFIELD_SLOTS * DEPTH_PLAYERS_PER_SLOT;

  /**
   * Outfield slot tags left → right, back → front (GK is separate).
   * Full XI order after GK:
   * 4-3-3 GK,LB,CB,CB,RB,CM,DM,CM,LW,CF,RW
   * 4-2-3-1 GK,LB,CB,CB,RB,CM,CM,LW,AM,RW,CF
   * 4-4-2 GK,LB,CB,CB,RB,LM,CM,CM,RM,CF,CF
   * 4-1-4-1 GK,LB,CB,CB,RB,DM,LW,AM,AM,RW,CF
   * 4-3-1-2 GK,LB,CB,CB,RB,CM,DM,CM,AM,CF,CF
   * 4-2-2-2 GK,LB,CB,CB,RB,DM,DM,AM,AM,CF,CF
   * 4-4-1-1 GK,LB,CB,CB,RB,LM,CM,CM,RM,AM,CF
   * 3-4-3 GK,CB,CB,CB,LM,CM,CM,RM,LW,CF,RW
   * 3-4-2-1 GK,CB,CB,CB,LM,CM,CM,RM,AM,AM,CF
   * 3-5-2 GK,CB,CB,CB,LM,CM,DM,CM,RM,CF,CF
   * 3-4-1-2 GK,CB,CB,CB,LM,CM,CM,RM,AM,CF,CF
   * 3-3-2-2 GK,CB,CB,CB,LM,CM,RM,AM,AM,CF,CF
   * 5-3-2 GK,LB,CB,CB,CB,RB,CM,DM,CM,CF,CF
   * 5-4-1 GK,LB,CB,CB,CB,RB,LM,CM,CM,RM,CF
   * 5-2-3 GK,LB,CB,CB,CB,RB,CM,CM,LW,CF,RW
   */
  const FORMATION_SLOT_TEMPLATES = {
    "4-3-3": ["LB", "CB", "CB", "RB", "CM", "DM", "CM", "LW", "CF", "RW"],
    "4-2-3-1": ["LB", "CB", "CB", "RB", "CM", "CM", "LW", "AM", "RW", "CF"],
    "4-4-2": ["LB", "CB", "CB", "RB", "LM", "CM", "CM", "RM", "CF", "CF"],
    "4-1-4-1": ["LB", "CB", "CB", "RB", "DM", "LW", "AM", "AM", "RW", "CF"],
    "4-3-1-2": ["LB", "CB", "CB", "RB", "CM", "DM", "CM", "AM", "CF", "CF"],
    "4-2-2-2": ["LB", "CB", "CB", "RB", "DM", "DM", "AM", "AM", "CF", "CF"],
    "4-4-1-1": ["LB", "CB", "CB", "RB", "LM", "CM", "CM", "RM", "AM", "CF"],
    "3-4-3": ["CB", "CB", "CB", "LM", "CM", "CM", "RM", "LW", "CF", "RW"],
    "3-4-2-1": ["CB", "CB", "CB", "LM", "CM", "CM", "RM", "AM", "AM", "CF"],
    "3-5-2": ["CB", "CB", "CB", "LM", "CM", "DM", "CM", "RM", "CF", "CF"],
    "3-4-1-2": ["CB", "CB", "CB", "LM", "CM", "CM", "RM", "AM", "CF", "CF"],
    "3-3-2-2": ["CB", "CB", "CB", "LM", "CM", "RM", "AM", "AM", "CF", "CF"],
    "3-4-3 Diamond": ["CB", "CB", "CB", "DM", "CM", "CM", "AM", "LW", "CF", "RW"],
    "5-3-2": ["LB", "CB", "CB", "CB", "RB", "CM", "DM", "CM", "CF", "CF"],
    "5-4-1": ["LB", "CB", "CB", "CB", "RB", "LM", "CM", "CM", "RM", "CF"],
    "5-2-3": ["LB", "CB", "CB", "CB", "RB", "CM", "CM", "LW", "CF", "RW"],
  };

  function formationTemplateKey(formation) {
    const raw = String(formation ?? "").trim();
    if (/diamond/i.test(raw)) return "3-4-3 Diamond";
    return normalizeFormationKey(raw);
  }

  function parseFormationLines(formation) {
    return String(formation ?? "")
      .split(/[^0-9]+/)
      .map((n) => parseInt(n, 10))
      .filter((n) => Number.isFinite(n) && n > 0);
  }

  function normalizeFormationKey(formation) {
    const lines = parseFormationLines(formation);
    return lines.length ? lines.join("-") : String(formation ?? "").trim();
  }

  function genericSlotTagsForFormation(formation) {
    const lines = parseFormationLines(formation);
    const sum = lines.reduce((a, b) => a + b, 0);
    if (!lines.length || sum !== DEPTH_OUTFIELD_SLOTS) {
      return ["LB", "CB", "CB", "RB", "DM", "DM", "LW", "AM", "RW", "ST"];
    }
    const tags = [];
    const lastIdx = lines.length - 1;
    for (let li = 0; li < lines.length; li++) {
      const n = lines[li];
      const isLast = li === lastIdx;
      const isFirst = li === 0;
      let row;
      if (n === 1) row = ["ST"];
      else if (n === 2) row = isLast ? ["ST", "CF"] : ["DM", "DM"];
      else if (n === 3) {
        if (isFirst) row = ["LCB", "CB", "RCB"];
        else if (isLast) row = ["LW", "ST", "RW"];
        else row = ["LM", "CM", "RM"];
      } else if (n === 4) row = ["LB", "CB", "CB", "RB"];
      else if (n === 5) row = ["LWB", "DM", "CM", "DM", "RWB"];
      else row = Array.from({ length: n }, (_, i) => `S${tags.length + i + 1}`);
      for (let i = 0; i < n; i++) tags.push(row[i] ?? `S${tags.length + 1}`);
    }
    return tags.slice(0, DEPTH_OUTFIELD_SLOTS);
  }

  function defaultSlotTagsForFormation(formation) {
    const key = formationTemplateKey(formation);
    const template = FORMATION_SLOT_TEMPLATES[key];
    if (template?.length === DEPTH_OUTFIELD_SLOTS) return template.slice();
    return genericSlotTagsForFormation(formation);
  }

  function hasFormationTemplate(formation) {
    const key = formationTemplateKey(formation);
    return Boolean(FORMATION_SLOT_TEMPLATES[key]);
  }

  function emptySquadDepth(formation) {
    const form = String(formation ?? "4-2-3-1").trim() || "4-2-3-1";
    const tags = defaultSlotTagsForFormation(form);
    return {
      formation: form,
      goalkeepers: Array(DEPTH_GK_COUNT).fill(""),
      slots: tags.map((tag) => ({ tag, players: ["", ""] })),
    };
  }

  function normalizeSquadDepth(raw, fallbackFormation) {
    const base = emptySquadDepth(raw?.formation || fallbackFormation || "4-2-3-1");
    if (!raw || typeof raw !== "object") return base;

    const formation = String(raw.formation ?? base.formation).trim() || base.formation;
    const tags = defaultSlotTagsForFormation(formation);
    const useTemplateTags = hasFormationTemplate(formation);
    const gks = Array.isArray(raw.goalkeepers) ? raw.goalkeepers.map(String) : [];
    const slotsIn = Array.isArray(raw.slots) ? raw.slots : [];
    const slotCount = slotsIn.length ? slotsIn.length : DEPTH_OUTFIELD_SLOTS;
    const canonical = slotCount === DEPTH_OUTFIELD_SLOTS;

    return {
      formation,
      goalkeepers: Array.from({ length: DEPTH_GK_COUNT }, (_, i) => gks[i] ?? ""),
      slots: Array.from({ length: slotCount }, (_, i) => {
        const slot = slotsIn[i] ?? {};
        const players = Array.isArray(slot.players) ? slot.players.map(String) : [];
        return {
          tag: canonical && useTemplateTags ? tags[i] : String(slot.tag ?? tags[i] ?? `S${i + 1}`),
          players: [players[0] ?? "", players[1] ?? ""],
        };
      }),
    };
  }

  function syncDepthFormation(depth, formation) {
    const next = normalizeSquadDepth(depth, formation);
    next.formation = formation;
    const tags = defaultSlotTagsForFormation(formation);
    next.slots = next.slots.map((slot, i) => ({
      tag: tags[i] ?? slot.tag,
      players: slot.players.slice(0, DEPTH_PLAYERS_PER_SLOT),
    }));
    while (next.slots.length < DEPTH_OUTFIELD_SLOTS) {
      next.slots.push({ tag: tags[next.slots.length] ?? "—", players: ["", ""] });
    }
    return next;
  }

  function depthPlayerIds(depth) {
    const ids = new Set();
    for (const id of depth.goalkeepers ?? []) {
      if (id) ids.add(id);
    }
    for (const slot of depth.slots ?? []) {
      for (const id of slot.players ?? []) {
        if (id) ids.add(id);
      }
    }
    return ids;
  }

  function countDepthPlayers(depth) {
    return depthPlayerIds(depth).size;
  }

  function hasSquadDepthContent(depth) {
    return countDepthPlayers(depth) > 0;
  }

  /** Only blocks duplicate picks — partial charts (2 GK, 1 player per slot, etc.) are fine. */
  function validateSquadDepth(depth) {
    const errors = [];
    const ids = [];
    for (const id of depth.goalkeepers ?? []) {
      if (id) ids.push(id);
    }
    for (const slot of depth.slots ?? []) {
      for (const id of slot.players ?? []) {
        if (id) ids.push(id);
      }
    }
    const uniq = new Set(ids);
    if (uniq.size !== ids.length) errors.push("Each player can only appear once on the depth chart.");
    return { ok: errors.length === 0, errors, count: uniq.size };
  }

  function buildOutfieldRows(formation, slots) {
    const lines = parseFormationLines(formation);
    const sum = lines.reduce((a, b) => a + b, 0);
    if (!lines.length || sum !== DEPTH_OUTFIELD_SLOTS) {
      return [slots];
    }
    const rows = [];
    let idx = 0;
    for (const n of lines) {
      rows.push(centerDmInPitchRow(slots.slice(idx, idx + n)));
      idx += n;
    }
    return rows;
  }

  function isDmTag(tag) {
    const t = String(tag ?? "").toUpperCase();
    return t === "DM" || t === "CDM" || t === "DMF";
  }

  /** Place DM slot(s) in the middle of a pitch row (display only — slot data unchanged). */
  function centerDmInPitchRow(items, getTag = (x) => x?.tag) {
    if (!items?.length) return items;
    const dm = [];
    const rest = [];
    for (const item of items) {
      if (isDmTag(getTag(item))) dm.push(item);
      else rest.push(item);
    }
    if (!dm.length) return items.slice();

    const n = items.length;
    const out = Array(n).fill(null);
    const dmStart = Math.floor((n - dm.length) / 2);
    for (let i = 0; i < dm.length; i++) out[dmStart + i] = dm[i];

    let ri = 0;
    for (let i = 0; i < n; i++) {
      if (!out[i]) out[i] = rest[ri++];
    }
    return out;
  }

  function isSquadDepthComplete(depth) {
    return hasSquadDepthContent(depth);
  }

  function formationSlotSummary(formation) {
    const key = normalizeFormationKey(formation);
    const tags = defaultSlotTagsForFormation(formation);
    const counts = { GK: 1 };
    for (const t of tags) counts[t] = (counts[t] ?? 0) + 1;
    const posOrder = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "CF", "ST"];
    const parts = posOrder.filter((t) => counts[t]).map((t) => `${counts[t]} ${t}`);
    return { key, tags, label: parts.join(", ") };
  }

  function playerPosBlob(player) {
    return `${player?.pos ?? ""} ${player?.role ?? ""}`.toUpperCase().replace(/[./_-]+/g, " ");
  }

  function isGoalkeeperPlayer(player) {
    const blob = playerPosBlob(player);
    return /\bGK\b|\bG\.?K\.?\b|\bGOALKEEP/.test(blob);
  }

  /** Normalize position tags for matching (CAM→AM, ST→CF, etc.). */
  function canonicalPosTag(tag) {
    const t = String(tag ?? "").trim().toUpperCase();
    if (!t) return "";
    if (t === "GK" || t === "G") return "GK";
    if (t === "SW" || t === "RCB" || t === "LCB") return "CB";
    if (t === "RWB") return "RB";
    if (t === "LWB") return "LB";
    if (t === "CDM" || t === "DMF" || t === "ANC") return "DM";
    if (t === "CAM" || t === "OMF" || t === "RAM" || t === "LAM") return "AM";
    if (t === "RCM" || t === "LCM" || t === "MC") return "CM";
    if (t === "ST" || t === "SS" || t === "CFW" || t === "RF" || t === "LF") return "CF";
    if (t === "RMF") return "RM";
    if (t === "LMF") return "LM";
    return t;
  }

  function tagsLooselyMatch(a, b) {
    const ca = canonicalPosTag(a);
    const cb = canonicalPosTag(b);
    if (!ca || !cb) return false;
    if (ca === cb) return true;
    if ((ca === "CB" || ca === "LB" || ca === "RB") && (cb === "CB" || cb === "LB" || cb === "RB")) {
      return ca === "CB" || cb === "CB" ? ca === cb : false;
    }
    if ((ca === "CM" || ca === "DM" || ca === "AM") && (cb === "CM" || cb === "DM" || cb === "AM")) {
      return ca === "CM" || cb === "CM";
    }
    if ((ca === "LW" || ca === "LM") && (cb === "LW" || cb === "LM")) return true;
    if ((ca === "RW" || ca === "RM") && (cb === "RW" || cb === "RM")) return true;
    if ((ca === "CF" || ca === "ST") && (cb === "CF" || cb === "ST")) return true;
    return false;
  }

  /**
   * Score how well a roster player fits a depth-slot tag (higher is better).
   * 0 = no fit.
   */
  function scorePlayerForTag(tag, player) {
    if (!player?.id) return 0;
    const want = canonicalPosTag(tag);
    if (!want) return 0;
    if (isGoalkeeperPlayer(player)) return want === "GK" ? 100 : 0;

    const blob = playerPosBlob(player);
    const role = String(player.role ?? "").toUpperCase().trim();
    const pos = String(player.pos ?? "").toUpperCase().trim();
    let score = 0;

    if (role && canonicalPosTag(role) === want) score += 50;
    if (role && tagsLooselyMatch(role, want)) score += 30;
    if (blob.includes(` ${want} `) || blob.startsWith(`${want} `) || blob.endsWith(` ${want}`) || blob === want) {
      score += 40;
    }

    const isDf = /\bDF\b|\bDEF\b|\bBACK\b|\bCB\b|\bLB\b|\bRB\b|\bWB\b/.test(blob) || pos === "DF";
    const isMf = /\bMF\b|\bMID\b|\bCM\b|\bDM\b|\bAM\b|\bCDM\b|\bCAM\b/.test(blob) || pos === "MF";
    const isFw = /\bFW\b|\bATT\b|\bST\b|\bCF\b|\bWING\b|\bLW\b|\bRW\b/.test(blob) || pos === "FW";

    if (want === "CB" || want === "LB" || want === "RB") {
      if (isDf) score += 12;
      if (want === "LB" && /\bL\b|LEFT|LB|LWB/.test(blob)) score += 18;
      if (want === "RB" && /\bR\b|RIGHT|RB|RWB/.test(blob)) score += 18;
      if (want === "CB" && /\bCB\b|CENTR|CENTRE BACK|CENTER BACK/.test(blob)) score += 18;
    } else if (want === "DM" || want === "CM" || want === "AM" || want === "LM" || want === "RM") {
      if (isMf) score += 12;
      if (want === "DM" && /\bDM\b|CDM|DEFENSIVE MID/.test(blob)) score += 20;
      if (want === "AM" && /\bAM\b|CAM|ATTACKING MID|OMF/.test(blob)) score += 20;
      if (want === "LM" && /\bLM\b|LEFT MID|LMF/.test(blob)) score += 18;
      if (want === "RM" && /\bRM\b|RIGHT MID|RMF/.test(blob)) score += 18;
      if (want === "CM" && /\bCM\b|CENTRAL MID|MC\b/.test(blob)) score += 18;
    } else if (want === "LW" || want === "RW" || want === "CF") {
      if (isFw) score += 12;
      if (want === "LW" && /\bLW\b|LEFT W|LAM\b/.test(blob)) score += 20;
      if (want === "RW" && /\bRW\b|RIGHT W|RAM\b/.test(blob)) score += 20;
      if (want === "CF" && /\bST\b|\bCF\b|STRIKER|FORWARD|CENTRE F|CENTER F/.test(blob)) score += 20;
    }

    if (score > 0 && Number.isFinite(Number(player.number))) {
      /* Prefer regulars slightly (lower shirt numbers tend to be starters). */
      score += Math.max(0, 8 - Math.min(8, Number(player.number) / 5));
    }
    return score;
  }

  function sortRosterForPicks(a, b) {
    const na = Number(a.number);
    const nb = Number(b.number);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a.name ?? "").localeCompare(String(b.name ?? ""));
  }

  /** Clear picks, keep formation/tags. */
  function clearDepthPicks(depth) {
    const next = normalizeSquadDepth(depth);
    next.goalkeepers = Array(DEPTH_GK_COUNT).fill("");
    next.slots = next.slots.map((s) => ({ tag: s.tag, players: ["", ""] }));
    return next;
  }

  /**
   * Auto-place roster players into depth slots by pos/role heuristics.
   * @param {{ replaceExisting?: boolean }} opts — default replace all picks.
   */
  function autoFillDepthFromRoster(depth, roster, opts = {}) {
    const replaceExisting = opts.replaceExisting !== false;
    const next = replaceExisting ? clearDepthPicks(depth) : normalizeSquadDepth(depth);
    const used = depthPlayerIds(next);
    const list = Array.isArray(roster) ? roster.filter((p) => p?.id) : [];

    const freeGks = list.filter((p) => isGoalkeeperPlayer(p) && !used.has(p.id)).sort(sortRosterForPicks);
    let gi = 0;
    for (let i = 0; i < DEPTH_GK_COUNT; i++) {
      if (next.goalkeepers[i]) continue;
      while (gi < freeGks.length && used.has(freeGks[gi].id)) gi++;
      if (gi >= freeGks.length) break;
      next.goalkeepers[i] = freeGks[gi].id;
      used.add(freeGks[gi].id);
      gi++;
    }

    for (const pass of [0, 1]) {
      for (let si = 0; si < next.slots.length; si++) {
        if (next.slots[si].players[pass]) continue;
        const tag = next.slots[si].tag;
        let best = null;
        let bestScore = 0;
        for (const p of list) {
          if (used.has(p.id) || isGoalkeeperPlayer(p)) continue;
          const score = scorePlayerForTag(tag, p);
          if (score > bestScore) {
            bestScore = score;
            best = p;
          }
        }
        const minScore = pass === 0 ? 12 : 18;
        if (best && bestScore >= minScore) {
          next.slots[si].players[pass] = best.id;
          used.add(best.id);
        }
      }
    }
    return next;
  }

  /** Compatible tags for a formation slot. Exact tag is first. */
  const POSITION_SLOT_FAMILY = {
    GK: ["GK"],
    RB: ["RB", "RWB", "RCB"],
    LB: ["LB", "LWB", "LCB"],
    CB: ["CB", "RCB", "LCB"],
    RCB: ["RCB", "CB", "RB"],
    LCB: ["LCB", "CB", "LB"],
    RWB: ["RWB", "RB", "RM"],
    LWB: ["LWB", "LB", "LM"],
    DM: ["DM", "CM"],
    CM: ["CM", "DM", "AM"],
    AM: ["AM", "CM", "RAM", "LAM"],
    RAM: ["RAM", "AM", "RM", "RW"],
    LAM: ["LAM", "AM", "LM", "LW"],
    RM: ["RM", "RW", "RWB", "RAM"],
    LM: ["LM", "LW", "LWB", "LAM"],
    RW: ["RW", "RM", "RAM"],
    LW: ["LW", "LM", "LAM"],
    CF: ["CF", "ST"],
    ST: ["ST", "CF"],
  };

  /** Tags accepted from Players-tab fixture records (Phase 1+3). */
  const VALID_PLAYED_POSITION_TAGS = new Set([
    "GK",
    "CB",
    "RB",
    "LB",
    "RM",
    "LM",
    "DM",
    "CM",
    "AM",
    "RAM",
    "LAM",
    "RW",
    "LW",
    "CF",
    "ST",
  ]);

  function positionTagKey(tag) {
    const t = String(tag ?? "").trim().toUpperCase();
    if (t === "CDM") return "DM";
    if (t === "CAM") return "AM";
    return t;
  }

  function normalizePlayedPositionTag(tag) {
    const raw = String(tag ?? "").trim().toUpperCase();
    if (!raw) return "";
    if (VALID_PLAYED_POSITION_TAGS.has(raw)) return raw === "ST" ? "CF" : raw;
    const canon = canonicalPosTag(raw);
    if (VALID_PLAYED_POSITION_TAGS.has(canon)) return canon === "ST" ? "CF" : canon;
    return "";
  }

  function isValidPlayedPositionTag(tag) {
    return Boolean(normalizePlayedPositionTag(tag));
  }

  /**
   * Build per-player position frequency from playerMatchPositions rows.
   * Only status===played with a valid tag; DNP/Unknown/empty/invalid excluded.
   * Duplicate player+match pairs count once. Optional teamId / roster / match filters.
   *
   * Club scope (when opts.teamId set):
   * - Requires row.teamId === teamId (blank/other club excluded — no silent current-club inference).
   * - If opts.matches provided, also requires the match involves that club as home or away.
   */
  function isLineupAppearanceEligibleStatus(status) {
    if (typeof global.FCDataStore?.isFixtureEligibleForLineupAppearances === "function") {
      return global.FCDataStore.isFixtureEligibleForLineupAppearances({ status });
    }
    const s = String(status ?? "NS").trim().toUpperCase();
    return s === "FT" || s === "AET" || s === "PEN";
  }

  function buildPositionCountsFromRecords(records, opts = {}) {
    const teamId = String(opts.teamId ?? "").trim();
    const rosterIds = opts.rosterIds instanceof Set ? opts.rosterIds : new Set(opts.rosterIds || []);
    const matchIds = opts.matchIds instanceof Set ? opts.matchIds : opts.matchIds ? new Set(opts.matchIds) : null;
    const matchById =
      opts.matches instanceof Map
        ? opts.matches
        : Array.isArray(opts.matches)
          ? new Map(opts.matches.map((m) => [m.id, m]))
          : null;
    const byPlayer = {};
    const seen = new Set();
    for (const row of records || []) {
      if (!row || String(row.status ?? "").toLowerCase() !== "played") continue;
      const playerId = String(row.playerId ?? "").trim();
      if (!playerId) continue;
      if (rosterIds.size && !rosterIds.has(playerId)) continue;
      const rowTeamId = String(row.teamId ?? "").trim();
      if (teamId) {
        if (!rowTeamId || rowTeamId !== teamId) continue;
      }
      const matchId = String(row.matchId ?? "").trim();
      if (matchIds && matchId && !matchIds.has(matchId)) continue;
      if (teamId && matchById && matchId) {
        const match = matchById.get(matchId);
        if (match && match.homeTeamId !== teamId && match.awayTeamId !== teamId) continue;
      }
      if (row.source === "lineup" || row.source === "fetched") {
        const match = matchById?.get?.(matchId);
        if (!match || !isLineupAppearanceEligibleStatus(match.status)) continue;
      }
      const tag = normalizePlayedPositionTag(row.position);
      if (!tag) continue;
      const dedupeKey = `${playerId}__${matchId || `row:${seen.size}`}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      if (!byPlayer[playerId]) byPlayer[playerId] = {};
      byPlayer[playerId][tag] = (byPlayer[playerId][tag] || 0) + 1;
    }
    return byPlayer;
  }

  function playedTotalFromCounts(counts) {
    return Object.values(counts || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
  }

  /** Highest-frequency tag; ties break alphabetically for stability. */
  function primaryTagFromCounts(counts) {
    let bestTag = "";
    let bestN = -1;
    for (const [tag, nRaw] of Object.entries(counts || {})) {
      const n = Number(nRaw) || 0;
      if (n <= 0) continue;
      if (n > bestN || (n === bestN && tag.localeCompare(bestTag) < 0)) {
        bestN = n;
        bestTag = tag;
      }
    }
    return bestTag;
  }

  function formatCountsSummary(counts) {
    return Object.entries(counts || {})
      .filter(([, n]) => Number(n) > 0)
      .sort((a, b) => Number(b[1]) - Number(a[1]) || String(a[0]).localeCompare(String(b[0])))
      .map(([tag, n]) => `${tag} ${n}`)
      .join(" · ");
  }

  const PLAYER_POSITION_COUNT_TAGS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "CF"];

  function normalizeSecondaryPositionTag(tag) {
    const next = normalizePlayedPositionTag(tag);
    if (next === "RAM" || next === "LAM") return "AM";
    return next;
  }

  function secondaryPositionCompatible(primaryRole, candidate) {
    const primary = normalizeSecondaryPositionTag(primaryRole) || canonicalPosTag(primaryRole);
    const tag = normalizeSecondaryPositionTag(candidate);
    if (!tag || !PLAYER_POSITION_COUNT_TAGS.includes(tag)) return false;
    if (primary && tag === primary) return false;
    if (primary === "GK") return false;
    if (tag === "GK" && primary && primary !== "GK") return false;
    return true;
  }

  function normalizeSecondaryPositions(raw, primaryRole) {
    const source = Array.isArray(raw)
      ? raw
      : String(raw ?? "")
          .split(/[,/|]+/)
          .map((item) => item.trim())
          .filter(Boolean);
    const next = [];
    for (const item of source) {
      const tag = normalizeSecondaryPositionTag(item);
      if (!secondaryPositionCompatible(primaryRole, tag)) continue;
      if (!next.includes(tag)) next.push(tag);
    }
    return next;
  }

  function playerSecondaryPositions(player) {
    return normalizeSecondaryPositions(player?.secondaryRoles || player?.secondaryPositions || [], player?.role);
  }

  function normalizePositionCounts(raw) {
    const next = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return next;
    for (const [key, value] of Object.entries(raw)) {
      const tag = normalizePlayedPositionTag(key);
      if (!tag || !PLAYER_POSITION_COUNT_TAGS.includes(tag)) continue;
      const n = Math.trunc(Number(value));
      if (!Number.isFinite(n) || n <= 0) continue;
      next[tag] = Math.min(999, (next[tag] || 0) + n);
    }
    return next;
  }

  function playerHasPositionCounts(player) {
    return playedTotalFromCounts(normalizePositionCounts(player?.positionCounts)) > 0;
  }

  function positionCountForTag(player, tag) {
    const want = normalizePlayedPositionTag(tag);
    if (!want) return 0;
    return Number(normalizePositionCounts(player?.positionCounts)[want] || 0);
  }

  function findStaleSquadDepthIds(depth, roster) {
    const rosterIds = new Set((roster || []).map((p) => p?.id).filter(Boolean));
    const stale = [];
    const normalized = normalizeSquadDepth(depth);
    for (const id of normalized.goalkeepers || []) {
      if (id && !rosterIds.has(id)) stale.push(id);
    }
    for (const slot of normalized.slots || []) {
      for (const id of slot.players || []) {
        if (id && !rosterIds.has(id)) stale.push(id);
      }
    }
    return [...new Set(stale)];
  }

  function clearSelectedDepthPicks(depth, selectedKeys) {
    const next = normalizeSquadDepth(depth);
    const keys = selectedKeys instanceof Set ? selectedKeys : new Set(selectedKeys || []);
    for (const key of keys) {
      const gk = String(key).match(/^gk:(\d+)$/);
      if (gk) {
        const i = Number(gk[1]);
        if (i >= 0 && i < DEPTH_GK_COUNT) next.goalkeepers[i] = "";
        continue;
      }
      const slot = String(key).match(/^slot:(\d+)(?::([01]))?$/);
      if (slot) {
        const i = Number(slot[1]);
        if (i < 0 || i >= next.slots.length) continue;
        if (slot[2] == null) next.slots[i].players = ["", ""];
        else next.slots[i].players[Number(slot[2])] = "";
      }
    }
    return next;
  }

  /**
   * Rank depth from recorded match positions.
   * countsByPlayer: { [playerId]: { [tag]: number } }
   * Profile role/pos is used only when that player has no valid played tags.
   * Tie-break: higher slot score → higher total played → roster order → playerId → slot index.
   * Does not write player profiles or persist squadDepth.
   *
   * opts.mode: "all" | "empty" | "selected" (default all when replaceExisting!==false)
   * opts.selectedKeys: ["gk:0","slot:3"] for mode "selected"
   * opts.returnMeta: if true, returns { depth, assignments, staleIds, warnings }
   */
  function fillDepthFromPositionHistory(depth, roster, countsByPlayer, opts = {}) {
    return fillDepthFromCurrentPositions(depth, roster, opts);
    const mode =
      opts.mode ||
      (opts.replaceExisting === false ? "empty" : opts.selectedKeys?.length ? "selected" : "all");
    const previous = normalizeSquadDepth(depth);
    let next;
    if (mode === "all") next = clearDepthPicks(depth);
    else if (mode === "selected") next = clearSelectedDepthPicks(depth, opts.selectedKeys);
    else next = normalizeSquadDepth(depth);

    const used = depthPlayerIds(next);
    const list = Array.isArray(roster) ? roster.filter((p) => p?.id) : [];
    const rosterIndex = new Map(list.map((p, i) => [p.id, i]));
    const countsFor = (playerId) => countsByPlayer?.[playerId] || countsByPlayer?.get?.(playerId) || {};
    const playedTotal = (playerId) => playedTotalFromCounts(countsFor(playerId));

    function gkEligible(player) {
      const counts = countsFor(player.id);
      const played = playedTotal(player.id);
      if (played > 0) return Number(counts.GK || 0) > 0;
      return isGoalkeeperPlayer(player);
    }

    function outfieldEligible(player) {
      const counts = countsFor(player.id);
      const played = playedTotal(player.id);
      if (played > 0) {
        return Object.entries(counts).some(([tag, n]) => Number(n) > 0 && positionTagKey(tag) !== "GK");
      }
      return !isGoalkeeperPlayer(player);
    }

    function scoreForSlot(tag, player) {
      const want = positionTagKey(tag);
      const family = POSITION_SLOT_FAMILY[want] || [want];
      const counts = countsFor(player.id);
      const played = playedTotal(player.id);
      const isGkSlot = want === "GK";
      if (isGkSlot && !gkEligible(player)) return { score: 0, source: null, freq: 0, totalPlayed: played };
      if (!isGkSlot && !outfieldEligible(player)) return { score: 0, source: null, freq: 0, totalPlayed: played };

      if (played > 0) {
        let score = 0;
        let exactFreq = 0;
        family.forEach((token, index) => {
          const key = positionTagKey(token);
          const n = Number(counts[token] || counts[key] || 0);
          if (n > 0) {
            score += n * (index === 0 ? 1000 : 100);
            if (index === 0) exactFreq = n;
          }
        });
        const primary = primaryTagFromCounts(counts);
        if (primary && positionTagKey(primary) === want) score += 500;
        return { score, source: score > 0 ? "history" : null, freq: exactFreq, totalPlayed: played };
      }

      const role = positionTagKey(player.role);
      let score = 0;
      if (role && family[0] === role) score = 20;
      else if (role && family.includes(role)) score = 10;
      else {
        const pos = String(player.pos ?? "").trim().toUpperCase();
        if (!role && pos === "GK" && family[0] === "GK") score = 8;
        else if (!role && pos === "DF" && ["RB", "LB", "CB", "RWB", "LWB", "RCB", "LCB"].includes(family[0])) score = 8;
        else if (!role && pos === "MF" && ["DM", "CM", "AM", "LM", "RM", "RAM", "LAM"].includes(family[0])) score = 8;
        else if (!role && pos === "FW" && ["CF", "ST", "LW", "RW"].includes(family[0])) score = 8;
      }
      return { score, source: score > 0 ? "profile" : null, freq: 0, totalPlayed: 0 };
    }

    const candidates = [];
    next.goalkeepers.forEach((_, index) => {
      if (next.goalkeepers[index]) return;
      for (const player of list) {
        if (used.has(player.id)) continue;
        const scored = scoreForSlot("GK", player);
        if (scored.score > 0) {
          candidates.push({
            kind: "gk",
            index,
            pass: 0,
            playerId: player.id,
            tag: "GK",
            ...scored,
            rosterIndex: rosterIndex.get(player.id) ?? 9999,
          });
        }
      }
    });
    next.slots.forEach((slot, index) => {
      for (const pass of [0, 1]) {
        if (slot.players[pass]) continue;
        for (const player of list) {
          if (used.has(player.id)) continue;
          const scored = scoreForSlot(slot.tag, player);
          if (scored.score > 0) {
            candidates.push({
              kind: "slot",
              index,
              pass,
              playerId: player.id,
              tag: slot.tag,
              ...scored,
              rosterIndex: rosterIndex.get(player.id) ?? 9999,
            });
          }
        }
      }
    });

    candidates.sort(
      (a, b) =>
        b.score - a.score ||
        b.totalPlayed - a.totalPlayed ||
        a.rosterIndex - b.rosterIndex ||
        String(a.playerId).localeCompare(String(b.playerId)) ||
        a.index - b.index ||
        a.pass - b.pass,
    );

    const applied = [];
    for (const row of candidates) {
      if (used.has(row.playerId)) continue;
      if (row.kind === "gk") {
        if (next.goalkeepers[row.index]) continue;
        next.goalkeepers[row.index] = row.playerId;
        used.add(row.playerId);
        applied.push(row);
        continue;
      }
      if (next.slots[row.index].players[row.pass]) continue;
      if (next.slots[row.index].players.includes(row.playerId)) continue;
      next.slots[row.index].players[row.pass] = row.playerId;
      used.add(row.playerId);
      applied.push(row);
    }

    if (!opts.returnMeta) return next;

    const rosterMap = new Map(list.map((p) => [p.id, p]));
    const assignments = [];
    next.goalkeepers.forEach((id, index) => {
      const prev = previous.goalkeepers[index] || "";
      const player = id ? rosterMap.get(id) : null;
      const counts = id ? countsFor(id) : {};
      const source =
        applied.find((a) => a.kind === "gk" && a.index === index)?.source ||
        (id ? (playedTotal(id) > 0 ? "history" : "profile") : null);
      assignments.push({
        key: `gk:${index}`,
        kind: "gk",
        index,
        pass: 0,
        tag: "GK",
        label: `GK ${index + 1}`,
        playerId: id || "",
        playerName: player?.name || "",
        previousPlayerId: prev,
        source: id ? source : null,
        countsSummary: formatCountsSummary(counts),
        freq: Number(counts.GK || 0),
        empty: !id,
        replacedManual: Boolean(prev && prev !== id),
        keptManual: Boolean(prev && prev === id && mode !== "all"),
      });
    });
    next.slots.forEach((slot, index) => {
      for (const pass of [0, 1]) {
        const id = slot.players[pass] || "";
        const prev = previous.slots[index]?.players?.[pass] || "";
        const player = id ? rosterMap.get(id) : null;
        const counts = id ? countsFor(id) : {};
        const appliedRow = applied.find((a) => a.kind === "slot" && a.index === index && a.pass === pass);
        const source =
          appliedRow?.source || (id ? (playedTotal(id) > 0 ? "history" : "profile") : null);
        assignments.push({
          key: `slot:${index}:${pass}`,
          kind: "slot",
          index,
          pass,
          tag: slot.tag,
          label: `${slot.tag} · ${pass === 0 ? "1st" : "2nd"}`,
          playerId: id || "",
          playerName: player?.name || "",
          previousPlayerId: prev,
          source: id ? source : null,
          countsSummary: formatCountsSummary(counts),
          freq: appliedRow?.freq || 0,
          empty: !id,
          replacedManual: Boolean(prev && prev !== id),
          keptManual: Boolean(prev && prev === id && mode !== "all"),
        });
      }
    });

    const staleIds = findStaleSquadDepthIds(previous, list);
    const warnings = [];
    if (staleIds.length) {
      warnings.push(
        `${staleIds.length} stale player id${staleIds.length === 1 ? "" : "s"} on the saved chart (not on this roster). Excluded from new suggestions.`,
      );
    }
    return { depth: next, assignments, staleIds, warnings, mode, previous };
  }

  /** Preview helper — never persists. Same as fillDepthFromPositionHistory(..., { returnMeta: true }). */
  function proposeDepthFromPositionHistory(depth, roster, countsByPlayer, opts = {}) {
    return fillDepthFromPositionHistory(depth, roster, countsByPlayer, { ...opts, returnMeta: true });
  }

  function playerRoleTokens(player) {
    const tokens = [];
    const role = String(player?.role ?? "").trim();
    const pos = String(player?.pos ?? "").trim();
    if (role) tokens.push(role);
    const secondary = player?.secondaryRoles || player?.secondaryPositions || [];
    if (Array.isArray(secondary)) {
      for (const item of secondary) {
        const t = String(item ?? "").trim();
        if (t) tokens.push(t);
      }
    }
    if (pos) tokens.push(pos);
    return tokens;
  }

  function scorePlayerForSlotCurrent(tag, player) {
    const want = canonicalPosTag(tag);
    if (!player?.id || !want) return { score: 0, source: null };
    const counts = normalizePositionCounts(player.positionCounts);
    const total = playedTotalFromCounts(counts);
    if (total > 0) {
      const n = Number(counts[normalizePlayedPositionTag(want)] || 0);
      if (n > 0) {
        return {
          score: 1000 + n,
          source: "counts",
          countsSummary: formatCountsSummary(counts),
          freq: n,
        };
      }
    }
    if (want === "GK") {
      return isGoalkeeperPlayer(player) ? { score: 100, source: "primary" } : { score: 0, source: null };
    }
    if (isGoalkeeperPlayer(player)) return { score: 0, source: null };
    const role = String(player.role ?? "").trim();
    if (role && canonicalPosTag(role) === want) return { score: 80, source: "primary" };
    if (role && tagsLooselyMatch(role, want)) return { score: 55, source: "primary" };
    const secondary = playerSecondaryPositions(player);
    for (const item of secondary) {
      if (canonicalPosTag(item) === want) return { score: 40, source: "secondary" };
      if (tagsLooselyMatch(item, want)) return { score: 28, source: "secondary" };
    }
    if (total > 0) return { score: 0, source: null };
    const fallback = scorePlayerForTag(tag, player);
    if (fallback > 0) return { score: Math.min(fallback, 24), source: "band" };
    return { score: 0, source: null };
  }

  function compareDepthCandidates(a, b) {
    return (
      b.score - a.score ||
      (a.source === "primary" ? 0 : 1) - (b.source === "primary" ? 0 : 1) ||
      (Number(a.number) || 99) - (Number(b.number) || 99) ||
      String(a.name || "").localeCompare(String(b.name || "")) ||
      String(a.playerId).localeCompare(String(b.playerId))
    );
  }

  /**
   * Fill empty depth slots from current roster positions only.
   * Manual picks are kept. No match history or invented ratings.
   */
  function fillDepthFromCurrentPositions(depth, roster, opts = {}) {
    const mode = opts.mode || "empty";
    const previous = normalizeSquadDepth(depth);
    const next = mode === "all" ? clearDepthPicks(depth) : normalizeSquadDepth(depth);
    const used = depthPlayerIds(next);
    const list = Array.isArray(roster) ? roster.filter((p) => p?.id) : [];
    const applied = [];

    const pickBest = (tag, excludeGk, allowSecondary, allowBand) => {
      let best = null;
      for (const player of list) {
        if (used.has(player.id)) continue;
        if (excludeGk && isGoalkeeperPlayer(player)) continue;
        const scored = scorePlayerForSlotCurrent(tag, player);
        if (scored.score <= 0) continue;
        if (!allowSecondary && scored.source === "secondary") continue;
        if (!allowBand && scored.source === "band") continue;
        const row = { playerId: player.id, name: player.name, number: player.number, ...scored };
        if (!best || compareDepthCandidates(row, best) < 0) best = row;
      }
      return best;
    };

    const fillEmptySlots = (allowSecondary, allowBand) => {
      for (let i = 0; i < next.goalkeepers.length; i += 1) {
        if (next.goalkeepers[i]) continue;
        const best = pickBest("GK", false, allowSecondary, allowBand);
        if (!best) continue;
        next.goalkeepers[i] = best.playerId;
        used.add(best.playerId);
        applied.push({ kind: "gk", index: i, ...best });
      }
      next.slots.forEach((slot, index) => {
        for (const pass of [0, 1]) {
          if (slot.players[pass]) continue;
          const best = pickBest(slot.tag, true, allowSecondary, allowBand);
          if (!best) continue;
          slot.players[pass] = best.playerId;
          used.add(best.playerId);
          applied.push({ kind: "slot", index, pass, tag: slot.tag, ...best });
        }
      });
    };

    fillEmptySlots(false, false);
    fillEmptySlots(true, false);
    fillEmptySlots(true, true);

    if (!opts.returnMeta) return next;
    const rosterMap = new Map(list.map((p) => [p.id, p]));
    const assignments = [];
    next.goalkeepers.forEach((id, index) => {
      const prev = previous.goalkeepers[index] || "";
      const player = id ? rosterMap.get(id) : null;
      const appliedRow = applied.find((a) => a.kind === "gk" && a.index === index);
      assignments.push({
        key: `gk:${index}`,
        kind: "gk",
        index,
        pass: 0,
        tag: "GK",
        label: `GK ${index + 1}`,
        playerId: id || "",
        playerName: player?.name || "",
        previousPlayerId: prev,
        source: id ? appliedRow?.source || "manual" : null,
        countsSummary: appliedRow?.countsSummary || (appliedRow ? appliedRow.source : id ? "manual" : ""),
        freq: appliedRow?.freq || 0,
        empty: !id,
        replacedManual: Boolean(prev && prev !== id),
        keptManual: Boolean(prev && prev === id),
        suggested: Boolean(appliedRow),
      });
    });
    next.slots.forEach((slot, index) => {
      for (const pass of [0, 1]) {
        const id = slot.players[pass] || "";
        const prev = previous.slots[index]?.players?.[pass] || "";
        const player = id ? rosterMap.get(id) : null;
        const appliedRow = applied.find((a) => a.kind === "slot" && a.index === index && a.pass === pass);
        assignments.push({
          key: `slot:${index}:${pass}`,
          kind: "slot",
          index,
          pass,
          tag: slot.tag,
          label: `${slot.tag} · ${pass === 0 ? "1st" : "2nd"}`,
          playerId: id || "",
          playerName: player?.name || "",
          previousPlayerId: prev,
          source: id ? appliedRow?.source || "manual" : null,
          countsSummary: appliedRow?.countsSummary || (appliedRow ? appliedRow.source : id ? "manual" : ""),
          freq: appliedRow?.freq || 0,
          empty: !id,
          replacedManual: Boolean(prev && prev !== id),
          keptManual: Boolean(prev && prev === id),
          suggested: Boolean(appliedRow),
        });
      }
    });
    const staleIds = findStaleSquadDepthIds(previous, list);
    const warnings = [];
    if (staleIds.length) {
      warnings.push(
        `${staleIds.length} stale player id${staleIds.length === 1 ? "" : "s"} remain on the saved chart for review.`,
      );
    }
    if ((previous.slots || []).length !== DEPTH_OUTFIELD_SLOTS) {
      warnings.push(
        `Stored chart has ${previous.slots.length} outfield slots. Existing picks were preserved; formation repair is unresolved.`,
      );
    }
    return { depth: next, assignments, staleIds, warnings, mode, previous };
  }

  function proposeDepthFromCurrentPositions(depth, roster, opts = {}) {
    return fillDepthFromCurrentPositions(depth, roster, { ...opts, returnMeta: true });
  }

  /**
   * Map a match XI (lineup slots with tag + player) into depth starters.
   * @param {Array<{ id?: string, tag?: string, pos?: string, name?: string, number?: * }>} lineupSlots
   * @param {(slot: object) => object|null|undefined} resolvePlayer
   */
  function seedDepthFromLineup(depth, lineupSlots, resolvePlayer) {
    const next = clearDepthPicks(depth);
    const used = new Set();
    const slots = Array.isArray(lineupSlots) ? lineupSlots : [];

    for (const slot of slots) {
      const player = typeof resolvePlayer === "function" ? resolvePlayer(slot) : null;
      if (!player?.id || used.has(player.id)) continue;

      const rawTag = String(slot?.tag ?? slot?.pos ?? "").trim();
      const tag = canonicalPosTag(rawTag) || (isGoalkeeperPlayer(player) ? "GK" : "");

      if (tag === "GK" || isGoalkeeperPlayer(player)) {
        const gkIdx = next.goalkeepers.findIndex((id) => !id);
        if (gkIdx >= 0) {
          next.goalkeepers[gkIdx] = player.id;
          used.add(player.id);
        }
        continue;
      }

      let idx = next.slots.findIndex((s) => !s.players[0] && tagsLooselyMatch(s.tag, tag || s.tag));
      if (idx < 0 && tag) {
        idx = next.slots.findIndex((s) => !s.players[0] && canonicalPosTag(s.tag) === tag);
      }
      if (idx < 0) {
        idx = next.slots.findIndex((s) => !s.players[0]);
      }
      if (idx >= 0) {
        next.slots[idx].players[0] = player.id;
        used.add(player.id);
      }
    }
    return next;
  }

  global.SquadDepth = {
    DEPTH_GK_COUNT,
    DEPTH_OUTFIELD_SLOTS,
    DEPTH_PLAYERS_PER_SLOT,
    DEPTH_CHART_SIZE,
    FORMATION_SLOT_TEMPLATES,
    parseFormationLines,
    normalizeFormationKey,
    formationTemplateKey,
    defaultSlotTagsForFormation,
    hasFormationTemplate,
    formationSlotSummary,
    emptySquadDepth,
    normalizeSquadDepth,
    syncDepthFormation,
    depthPlayerIds,
    countDepthPlayers,
    hasSquadDepthContent,
    validateSquadDepth,
    buildOutfieldRows,
    centerDmInPitchRow,
    isDmTag,
    isSquadDepthComplete,
    playerPosBlob,
    isGoalkeeperPlayer,
    canonicalPosTag,
    tagsLooselyMatch,
    scorePlayerForTag,
    clearDepthPicks,
    autoFillDepthFromRoster,
    VALID_PLAYED_POSITION_TAGS,
    normalizePlayedPositionTag,
    isValidPlayedPositionTag,
    buildPositionCountsFromRecords,
    playedTotalFromCounts,
    primaryTagFromCounts,
    formatCountsSummary,
    PLAYER_POSITION_COUNT_TAGS,
    normalizeSecondaryPositions,
    playerSecondaryPositions,
    secondaryPositionCompatible,
    normalizePositionCounts,
    playerHasPositionCounts,
    positionCountForTag,
    findStaleSquadDepthIds,
    clearSelectedDepthPicks,
    fillDepthFromPositionHistory,
    proposeDepthFromPositionHistory,
    fillDepthFromCurrentPositions,
    proposeDepthFromCurrentPositions,
    scorePlayerForSlotCurrent,
    seedDepthFromLineup,
  };
})(typeof window !== "undefined" ? window : globalThis);
