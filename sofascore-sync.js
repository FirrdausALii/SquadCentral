/**
 * Fetch SofaScore lineups via the local serve.ps1 proxy (Chrome dump-dom),
 * then map starting XIs into Squad Central lineup slots.
 * Phase 2 (mw-ss-accuracy-p2): MYT kickoff helpers, event validation,
 * safer incident parsing, goal compare, lineup placement confidence.
 */
(function (global) {
  const UNIQUE_TOURNAMENT_IDS = {
    epl: 17,
    laliga: 8,
    seriea: 23,
    bundesliga: 35,
    ligue1: 34,
    ucl: 7,
    worldcup: 16,
    msl: 2660,
  };

  /** Display / normalisation timezone for confirmed kickoffs (not browser-local). */
  const MYT_TZ = "Asia/Kuala_Lumpur";

  /** Minimum score for auto-binding an SS event without review. */
  const EVENT_AUTO_BIND_MIN = 150;
  /** Scores within this margin of the best are treated as ambiguous. */
  const EVENT_AMBIGUOUS_MARGIN = 25;

  const MONTHS = {
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
  };

  /** Sofascore startTimestamp is Unix seconds; tolerate ms. */
  function normalizeUnixMs(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return NaN;
    return n > 1e12 ? n : n * 1000;
  }

  function mytPartsFromMs(ms) {
    if (!Number.isFinite(ms)) return null;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: MYT_TZ,
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = fmt.formatToParts(d);
    const get = (type) => parts.find((p) => p.type === type)?.value || "";
    const year = get("year");
    const monthName = get("month");
    const day = get("day");
    const weekday = get("weekday");
    const hour = get("hour");
    const minute = get("minute");
    const monNum = MONTHS[String(monthName).slice(0, 3).toLowerCase()] || 0;
    if (!year || !monNum || !day) return null;
    const dateIso = `${year}-${String(monNum).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    const clock = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    return {
      dateIso,
      clock,
      weekday,
      monthName,
      day: Number(day),
      year: Number(year),
      timeLabel: `${weekday}, ${Number(day)} ${monthName} ${year} · ${clock} MYT`,
      startTimestamp: Math.floor(ms / 1000),
      kickoffKind: "confirmed",
      timeZone: MYT_TZ,
    };
  }

  /** Confirmed Sofascore kickoff → MYT parts (single conversion; browser-TZ independent). */
  function formatKickoffMyt(startTimestamp) {
    return mytPartsFromMs(normalizeUnixMs(startTimestamp));
  }

  /**
   * Date-only provisional label in MYT calendar (noon MYT anchor).
   * Does not invent a kickoff clock.
   */
  function formatDateOnlyMyt(dateIso) {
    const iso = String(dateIso ?? "").trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { dateIso: "", timeLabel: "", kickoffKind: "none" };
    // Interpret calendar date as MYT civil date via fixed offset noon (UTC+8), not browser local.
    const ms = Date.parse(`${iso}T04:00:00.000Z`); // 12:00 MYT
    if (!Number.isFinite(ms)) return { dateIso: iso, timeLabel: "", kickoffKind: "date-only" };
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: MYT_TZ,
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    return {
      dateIso: iso,
      timeLabel: fmt.format(new Date(ms)),
      kickoffKind: "date-only",
      timeZone: MYT_TZ,
      startTimestamp: null,
      clock: "",
    };
  }

  function kickoffFieldsFromEntity(entity) {
    const parts = formatKickoffMyt(entity?.startTimestamp);
    if (!parts) return null;
    return {
      startTimestamp: parts.startTimestamp,
      dateIso: parts.dateIso,
      time: parts.timeLabel,
      kickoff: parts.clock,
      kickoffKind: "confirmed",
    };
  }

  function isLocalProxyHost() {
    const host = String(global.location?.hostname ?? "").toLowerCase();
    return host === "127.0.0.1" || host === "localhost";
  }

  function looksLikeHtml(text) {
    const s = String(text ?? "").trim().slice(0, 200).toLowerCase();
    return s.startsWith("<!doctype") || s.startsWith("<html") || s.includes("<head");
  }

  function toAsciiName(name) {
    if (typeof global.TransfermarktSync !== "undefined" && TransfermarktSync.toAsciiName) {
      return TransfermarktSync.toAsciiName(name);
    }
    return String(name ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function namesLooselyMatch(a, b, opts) {
    if (typeof global.TransfermarktSync !== "undefined" && TransfermarktSync.namesLooselyMatch) {
      return TransfermarktSync.namesLooselyMatch(a, b, opts);
    }
    const na = toAsciiName(a).toLowerCase();
    const nb = toAsciiName(b).toLowerCase();
    return Boolean(na && nb && (na === nb || na.includes(nb) || nb.includes(na)));
  }

  /**
   * Resolve numeric Sofascore event id from pasted id / URL.
   * Custom non-numeric "match codes" are NOT interchangeable with event ids.
   */
  function parseEventId(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return "";
    if (/^\d{4,}$/.test(s)) return s;
    const hashId = s.match(/[#&?]id=(\d{4,})/i) || s.match(/#id:(\d{4,})/i);
    if (hashId) return hashId[1];
    const eventPath = s.match(/\/(?:event|events)\/(?:football\/)?(\d{4,})/i);
    if (eventPath) return eventPath[1];
    const labeled = s.match(/\b(?:eventId|event_id|id)\s*[:=]\s*(\d{4,})/i);
    if (labeled) return labeled[1];
    const sofascoreTail = s.match(/sofascore\.com\/[^\s#]*#id:(\d{4,})/i);
    if (sofascoreTail) return sofascoreTail[1];
    // Trailing numeric path segment on sofascore football URLs
    const pathTail = s.match(/sofascore\.com\/(?:[^\s/]+\/)+(\d{6,})(?:[/?#]|$)/i);
    if (pathTail) return pathTail[1];
    return "";
  }

  function describeEventIdInput(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return { ok: false, eventId: "", reason: "empty" };
    const id = parseEventId(s);
    if (id) return { ok: true, eventId: id, reason: /^\d{4,}$/.test(s) ? "numeric-id" : "url" };
    if (/^[a-z0-9_-]{4,}$/i.test(s) && !/^\d+$/.test(s)) {
      return {
        ok: false,
        eventId: "",
        reason: "unsupported-match-code",
        message: "Custom match codes are not Sofascore event ids — paste a numeric event id or match URL.",
      };
    }
    return { ok: false, eventId: "", reason: "unresolved", message: "Could not resolve a Sofascore event id." };
  }

  async function fetchProxyText(url, label, timeoutMs = 55000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res;
    try {
      res = await fetch(url, { cache: "no-store", signal: controller.signal });
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error(`${label} timed out — restart serve.bat and try again.`);
      }
      throw new Error("Cannot reach local SofaScore proxy — start serve.bat and open admin via http://127.0.0.1");
    } finally {
      clearTimeout(timer);
    }
    const body = await res.text();
    if (!res.ok) {
      let detail = body.trim();
      if (res.status === 404 || looksLikeHtml(detail) || /^404\b/i.test(detail)) {
        throw new Error(
          "SofaScore proxy missing — close the old serve.bat window, run serve.bat again, then reopen admin.",
        );
      }
      try {
        const parsed = JSON.parse(body);
        if (parsed && typeof parsed.error === "string") detail = parsed.error;
        else if (parsed?.error?.message) detail = String(parsed.error.message);
      } catch {
        /* plain text */
      }
      if (res.status === 403) throw new Error("SofaScore blocked this request (403). Wait and try again.");
      if (res.status === 429) throw new Error("SofaScore rate-limited this request (429). Wait and try again.");
      if (res.status === 502) throw new Error(detail || "SofaScore proxy failed (502). Restart serve.bat and try again.");
      throw new Error(detail || `SofaScore fetch failed (${res.status})`);
    }
    return body;
  }

  async function fetchProxyJson(url, label, timeoutMs) {
    const body = await fetchProxyText(url, label, timeoutMs);
    if (looksLikeHtml(body) && !body.includes("{")) {
      throw new Error(
        "SofaScore proxy missing — restart serve.bat so /api/ss-lineups is available.",
      );
    }
    try {
      const parsed = JSON.parse(body);
      if (parsed?.error) {
        const code = Number(parsed.error.code || parsed.error.status || 0);
        const message = String(parsed.error.message || parsed.error || "SofaScore request failed");
        if (code === 403) throw new Error("SofaScore blocked this request (403). Wait and try again.");
        if (code === 429) throw new Error("SofaScore rate-limited this request (429). Wait and try again.");
        if (code === 404) throw new Error("SofaScore match was not found.");
        throw new Error(message);
      }
      return parsed;
    } catch (err) {
      if (err instanceof SyntaxError) throw new Error(`${label} returned invalid JSON`);
      throw err;
    }
  }

  function jerseyNumber(row) {
    const n = Number(row?.shirtNumber ?? row?.jerseyNumber ?? row?.player?.jerseyNumber);
    return Number.isFinite(n) && n > 0 ? n : "";
  }

  function isCaptainRow(row) {
    const player = row?.player || {};
    const flag = row?.captain ?? player.captain ?? row?.isCaptain ?? player.isCaptain;
    if (flag === true || flag === 1 || flag === "1") return true;
    if (typeof flag === "string" && /^(true|yes|c)$/i.test(flag)) return true;
    return false;
  }

  function mapRow(row) {
    const player = row?.player || {};
    return {
      name: toAsciiName(player.name || player.shortName || ""),
      shortName: toAsciiName(player.shortName || player.name || ""),
      number: jerseyNumber(row),
      captain: isCaptainRow(row),
      yellow: false,
      red: false,
      nationality: String(player.country?.name ?? "").trim(),
      position: String(row?.position || player.position || "").trim(),
      playerId: Number(player.id) || 0,
    };
  }

  function formationLines(formation) {
    return String(formation ?? "")
      .split("-")
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n > 0);
  }

  /** SofaScore lists each line right-to-left; admin tags are left-to-right (GK, LB, CB, CB, RB…). */
  function mirrorFormationRows(players, formation) {
    const list = (players ?? []).slice(0, 11);
    if (list.length < 2) return list;
    const rows = formationLines(formation);
    const gk = list[0];
    const rest = list.slice(1);
    const out = [gk];
    let i = 0;
    for (const n of rows) {
      const band = rest.slice(i, i + n);
      if (band.length === n && n >= 2) out.push(...band.slice().reverse());
      else out.push(...band);
      i += n;
    }
    if (i < rest.length) out.push(...rest.slice(i));
    return out;
  }

  function roleLetter(player) {
    return String(player?.position || "").toUpperCase().charAt(0);
  }

  function sortLeftToRight(list) {
    return list.slice().sort((a, b) => (Number(b.ay) || 0) - (Number(a.ay) || 0));
  }

  function spliceAll(unused, chosen) {
    const set = new Set(chosen);
    for (let i = unused.length - 1; i >= 0; i--) {
      if (set.has(unused[i])) unused.splice(i, 1);
    }
  }

  function takeByLowestX(unused, n) {
    const chosen = unused
      .slice()
      .sort((a, b) => (Number(a.ax) || 0) - (Number(b.ax) || 0) || (Number(b.ay) || 0) - (Number(a.ay) || 0))
      .slice(0, n);
    spliceAll(unused, chosen);
    return sortLeftToRight(chosen);
  }

  function takeLastLine(unused, n) {
    const forwards = unused.filter((p) => roleLetter(p) === "F");
    const chosen = [];
    if (n === 1) {
      const f = forwards.slice().sort((a, b) => (Number(b.ax) || 0) - (Number(a.ax) || 0))[0];
      chosen.push(f || unused.slice().sort((a, b) => (Number(b.ax) || 0) - (Number(a.ax) || 0))[0]);
    } else if (n === 3 && forwards.length) {
      const striker = forwards.slice().sort((a, b) => (Number(b.ax) || 0) - (Number(a.ax) || 0))[0];
      const rest = unused
        .filter((p) => p !== striker)
        .sort((a, b) => (Number(b.ay) || 0) - (Number(a.ay) || 0));
      chosen.push(rest[0], striker, rest[1]);
    } else {
      const prefer = (forwards.length ? forwards : unused)
        .slice()
        .sort((a, b) => (Number(b.ax) || 0) - (Number(a.ax) || 0));
      chosen.push(...prefer.slice(0, n));
      if (chosen.length < n) {
        const extra = unused.filter((p) => !chosen.includes(p)).sort((a, b) => (Number(b.ax) || 0) - (Number(a.ax) || 0));
        chosen.push(...extra.slice(0, n - chosen.length));
      }
    }
    const picked = chosen.filter(Boolean).slice(0, n);
    spliceAll(unused, picked);
    return n === 3 && picked.length === 3 ? picked : sortLeftToRight(picked);
  }

  function assignToFormationSlots(players, formation) {
    const lines = formationLines(formation);
    const unused = players.filter((p) => Number.isFinite(p.ax) && Number.isFinite(p.ay));
    const leftovers = players.filter((p) => !unused.includes(p));
    if (unused.length < 8) return fallbackRoleOrder(players);

    const gkI = unused.findIndex((p) => roleLetter(p) === "G");
    const gk = gkI >= 0
      ? unused.splice(gkI, 1)[0]
      : unused.sort((a, b) => a.ax - b.ax).shift();
    const out = [gk];

    const lastN = lines.length ? lines[lines.length - 1] : 0;
    const lastLine = lastN > 0 ? takeLastLine(unused, lastN) : [];

    for (let li = 0; li < lines.length - 1; li++) {
      const n = lines[li];
      if (li === 0) {
        const defs = unused.filter((p) => roleLetter(p) === "D");
        const use = (defs.length >= n ? defs : unused)
          .slice()
          .sort((a, b) => a.ax - b.ax)
          .slice(0, n);
        spliceAll(unused, use);
        out.push(...sortLeftToRight(use));
        continue;
      }
      out.push(...takeByLowestX(unused, n));
    }
    out.push(...lastLine);
    return out.concat(unused, leftovers).slice(0, 11);
  }

  function indexAveragePositions(avgJson) {
    const map = new Map();
    const sides = [avgJson?.home, avgJson?.away];
    for (const list of sides) {
      for (const row of list ?? []) {
        const id = Number(row?.player?.id);
        const ax = Number(row?.averageX);
        const ay = Number(row?.averageY);
        if (!id || !Number.isFinite(ax) || !Number.isFinite(ay)) continue;
        map.set(id, { ax, ay });
        const name = toAsciiName(row?.player?.name || "").toLowerCase();
        if (name) map.set(`n:${name}`, { ax, ay });
      }
    }
    return map;
  }

  function attachAveragePoints(players, avgMap) {
    return players.map((p) => {
      const byId = p.playerId ? avgMap.get(p.playerId) : null;
      const byName = avgMap.get(`n:${String(p.name || "").toLowerCase()}`);
      const pt = byId || byName;
      return pt ? { ...p, ax: pt.ax, ay: pt.ay } : { ...p };
    });
  }

  function fallbackRoleOrder(players) {
    const rank = { G: 0, D: 1, M: 2, F: 3 };
    return players
      .map((p, i) => ({ p, i }))
      .sort((a, b) => {
        const ra = rank[String(a.p.position || "").toUpperCase().charAt(0)] ?? 9;
        const rb = rank[String(b.p.position || "").toUpperCase().charAt(0)] ?? 9;
        return ra - rb || a.i - b.i;
      })
      .map(({ p }) => p);
  }

  function orderStarters(rows, formation, avgMap) {
    const withFp = rows
      .map((row, i) => ({ row, i, fp: Number(row?.formationPosition) }))
      .filter((x) => Number.isFinite(x.fp) && x.fp > 0);
    if (withFp.length >= 8) {
      const ordered = rows
        .map((row, i) => ({ row, i, fp: Number(row?.formationPosition) }))
        .sort((a, b) => {
          const aFp = Number.isFinite(a.fp) && a.fp > 0 ? a.fp : 999;
          const bFp = Number.isFinite(b.fp) && b.fp > 0 ? b.fp : 999;
          return aFp - bFp || a.i - b.i;
        })
        .map(({ row }) => row);
      const players = mirrorFormationRows(ordered.slice(0, 11).map(mapRow), formation);
      return {
        players,
        placementConfidence: "source-formation-position",
        placementNote: "Ordered from Sofascore formationPosition (R→L mirrored to L→R tags).",
      };
    }
    const mapped = rows.slice(0, 11).map(mapRow);
    const withPts = attachAveragePoints(mapped, avgMap || new Map());
    const located = withPts.filter((p) => Number.isFinite(p.ax) && Number.isFinite(p.ay)).length;
    if (located >= 8) {
      return {
        players: assignToFormationSlots(withPts, formation),
        placementConfidence: "inferred-average-positions",
        placementNote: "Average positions used as supporting slot evidence — review recommended.",
      };
    }
    // Live Sofascore lineup payloads often omit formationPosition; starter arrays are
    // typically listed right-to-left within lines (same convention as formationPosition).
    // Mirror role-ordered bands to L→R tags when a formation string is available.
    const roleOrdered = fallbackRoleOrder(mapped);
    const lines = formationLines(formation);
    const mirrored =
      lines.length && roleOrdered.length >= 8 ? mirrorFormationRows(roleOrdered, formation) : roleOrdered;
    return {
      players: mirrored,
      placementConfidence: "unresolved-role-fallback",
      placementNote:
        "Role-order fallback with R→L band mirror — tactical slots not source-confirmed; review recommended.",
    };
  }

  function parseSidePlayers(side, avgMap) {
    const rows = Array.isArray(side?.players) ? side.players : [];
    const starters = rows.filter((row) => !row?.substitute);
    const substitutes = rows.filter((row) => row?.substitute).map(mapRow);
    const ordered = orderStarters(starters, side?.formation, avgMap || new Map());
    return { ...ordered, substitutes };
  }

  function validateLineupSide(side) {
    const players = side?.players ?? [];
    const formation = String(side?.formation ?? "").trim();
    const lines = formationLines(formation);
    const outfieldExpected = lines.reduce((a, b) => a + b, 0);
    const issues = [];
    if (!formation) issues.push("missing-formation");
    if (players.length && players.length !== 11) issues.push("starter-count");
    if (outfieldExpected && players.length >= 11 && outfieldExpected !== 10) {
      issues.push("formation-outfield-mismatch");
    }
    const names = players.map((p) => String(p.name || "").toLowerCase()).filter(Boolean);
    if (names.length !== new Set(names).size) issues.push("duplicate-players");
    const gk = players[0];
    const gkRole = String(gk?.position || "").toUpperCase().charAt(0);
    if (players.length && gkRole && gkRole !== "G") issues.push("missing-goalkeeper");
    const confidence = side?.placementConfidence || "unresolved-role-fallback";
    if (confidence !== "source-formation-position") issues.push("placement-uncertain");
    return {
      ok: issues.length === 0,
      issues,
      placementConfidence: confidence,
      formation,
      starterCount: players.length,
    };
  }

  function parseLineupsJson(data, eventId, avgJson) {
    const home = data?.home || {};
    const away = data?.away || {};
    const avgMap = indexAveragePositions(avgJson);
    const homeParsed = parseSidePlayers(home, avgMap);
    const awayParsed = parseSidePlayers(away, avgMap);
    const homeSide = {
      formation: String(home.formation ?? "").trim(),
      teamName: String(home.team?.name || home.name || data?.homeTeam?.name || "").trim(),
      players: homeParsed.players,
      placementConfidence: homeParsed.placementConfidence,
      placementNote: homeParsed.placementNote,
      substitutes: homeParsed.substitutes || [],
    };
    const awaySide = {
      formation: String(away.formation ?? "").trim(),
      teamName: String(away.team?.name || away.name || data?.awayTeam?.name || "").trim(),
      players: awayParsed.players,
      placementConfidence: awayParsed.placementConfidence,
      placementNote: awayParsed.placementNote,
      substitutes: awayParsed.substitutes || [],
    };
    return {
      eventId: String(eventId || data?.eventId || ""),
      confirmed: Boolean(data?.confirmed),
      home: homeSide,
      away: awaySide,
      homeValidation: validateLineupSide(homeSide),
      awayValidation: validateLineupSide(awaySide),
    };
  }

  async function fetchAvgPositions(eventId) {
    try {
      return await fetchProxyJson(
        `/api/ss-avg-positions?eventId=${encodeURIComponent(eventId)}`,
        "SofaScore positions",
      );
    } catch {
      return null;
    }
  }

  function lineupBandsMatchFormation(players, lines) {
    if (!Array.isArray(players) || players.length < 11 || !lines.length) return false;
    if (roleLetter(players[0]) !== "G") return false;
    let index = 1;
    for (let li = 0; li < lines.length; li++) {
      const n = lines[li];
      const band = players.slice(index, index + n);
      if (band.length !== n) return false;
      const hits = band.filter((p) => {
        const role = roleLetter(p);
        if (li === 0) return role === "D";
        if (li === lines.length - 1) return role === "F" || (n > 1 && role === "M");
        return role === "M" || role === "F";
      }).length;
      if (hits < Math.ceil(n / 2)) return false;
      index += n;
    }
    return true;
  }

  function placeBulkLineupStarters(side, avgMap) {
    const rows = Array.isArray(side?.players) ? side.players.filter((row) => !row?.substitute) : [];
    const formation = String(side?.formation ?? "").trim();
    const lines = formationLines(formation);
    const withFp = rows.filter((row) => Number(row?.formationPosition) > 0);
    if (withFp.length >= 8) {
      const ordered = orderStarters(rows, formation, avgMap || new Map());
      return { ...ordered, placementConfidence: "source-formation-position" };
    }
    const mapped = rows.slice(0, 11).map(mapRow);
    if (mapped.length === 11 && lines.reduce((a, b) => a + b, 0) === 10) {
      const bandsOk = lineupBandsMatchFormation(mapped, lines);
      return {
        players: mirrorFormationRows(mapped, formation),
        placementConfidence: bandsOk ? "lineup-order" : "lineup-order-uncertain",
        placementNote: bandsOk
          ? "Ordered from the SofaScore starting lineup and formation."
          : "Starting order did not clearly match the formation lines — review positions.",
      };
    }
    return orderStarters(rows, formation, avgMap || new Map());
  }

  function summarizeEventEntity(payload, eventId) {
    const entity = payload?.event || payload || {};
    return {
      eventId: String(eventId || entity.id || ""),
      homeName: String(entity.homeTeam?.name || entity.homeTeam?.shortName || "").trim(),
      awayName: String(entity.awayTeam?.name || entity.awayTeam?.shortName || "").trim(),
      homeTeamId: Number(entity.homeTeam?.id) || 0,
      awayTeamId: Number(entity.awayTeam?.id) || 0,
      status: String(entity.status?.type || entity.status?.description || "").trim(),
      startTimestamp: Number(entity.startTimestamp) || 0,
    };
  }

  async function fetchEventSummary(eventId) {
    const id = parseEventId(eventId) || String(eventId ?? "").trim();
    if (!/^\d{4,}$/.test(id)) throw new Error("Invalid SofaScore match id");
    if (!isLocalProxyHost()) {
      throw new Error("SofaScore match fetch only works on your computer with serve.bat.");
    }
    const data = await fetchProxyJson(`/api/ss-event?eventId=${encodeURIComponent(id)}`, "SofaScore match");
    const summary = summarizeEventEntity(data, id);
    if (!summary.homeName || !summary.awayName) throw new Error("SofaScore match details did not include both teams.");
    return summary;
  }

  async function fetchBulkPositionLineups(eventId) {
    const id = parseEventId(eventId) || String(eventId ?? "").trim();
    if (!/^\d{4,}$/.test(id)) throw new Error("Invalid SofaScore match id");
    if (!isLocalProxyHost()) {
      throw new Error("SofaScore lineup fetch only works on your computer with serve.bat.");
    }
    const [data, avgJson] = await Promise.all([
      fetchProxyJson(`/api/ss-lineups?eventId=${encodeURIComponent(id)}`, "SofaScore lineups"),
      fetchAvgPositions(id),
    ]);
    if (!data?.home && !data?.away) throw new Error("SofaScore has no starting XI yet for this match.");
    const avgMap = indexAveragePositions(avgJson);
    const sideFrom = (side) => {
      const placed = placeBulkLineupStarters(side, avgMap);
      return {
        formation: String(side?.formation ?? "").trim(),
        players: placed.players || [],
        placementConfidence: placed.placementConfidence || "",
        placementNote: placed.placementNote || "",
      };
    };
    const home = sideFrom(data.home || {});
    const away = sideFrom(data.away || {});
    if (home.players.length < 11 && away.players.length < 11) {
      throw new Error(
        data?.confirmed ? "Could not parse starting XIs from SofaScore." : "SofaScore has no starting XI yet for this match.",
      );
    }
    return {
      eventId: id,
      confirmed: Boolean(data?.confirmed),
      home,
      away,
    };
  }

  async function fetchAndParseLineups(eventId) {
    const id = parseEventId(eventId) || String(eventId ?? "").trim();
    if (!/^\d{4,}$/.test(id)) throw new Error("Invalid SofaScore match id");
    if (!isLocalProxyHost()) {
      throw new Error(
        "SofaScore lineup fetch only works on your computer with serve.bat (not on phone / GitHub Pages).",
      );
    }
    const [data, avgJson] = await Promise.all([
      fetchProxyJson(`/api/ss-lineups?eventId=${encodeURIComponent(id)}`, "SofaScore lineups"),
      fetchAvgPositions(id),
    ]);
    if (!data?.home && !data?.away) {
      throw new Error("SofaScore has no starting XI yet for this match.");
    }
    const parsed = parseLineupsJson(data, id, avgJson);
    if (!parsed.home.players.length && !parsed.away.players.length) {
      throw new Error(
        parsed.confirmed
          ? "Could not parse starting XIs from SofaScore."
          : "SofaScore has no starting XI yet for this match.",
      );
    }
    return parsed;
  }

  function incidentPlayerName(player) {
    if (!player || typeof player !== "object") return "";
    return toAsciiName(player.name || player.shortName || player.nickname || "");
  }

  function incidentAssistName(row) {
    const assist =
      row?.assist1 ||
      row?.assist ||
      row?.playerAssist ||
      (Array.isArray(row?.assists) ? row.assists[0] : null);
    if (!assist) return "";
    if (typeof assist === "string") return toAsciiName(assist);
    return incidentPlayerName(assist?.player || assist);
  }

  /**
   * Assist classification — missing field ≠ confirmed unassisted.
   * @returns {"confirmed"|"unassisted"|"unavailable"|"unresolved"|"none"}
   */
  function classifyAssistStatus(row, { ownGoal = false } = {}) {
    if (ownGoal) return "none";
    const raw =
      row?.assist1 ||
      row?.assist ||
      row?.playerAssist ||
      (Array.isArray(row?.assists) ? row.assists[0] : null);
    if (raw == null) {
      // Explicit empty assist marker from some feeds
      if (row?.isAssist === false || row?.assisted === false) return "unassisted";
      return "unavailable";
    }
    if (typeof raw === "string") {
      const t = raw.trim();
      if (!t) return "unavailable";
      if (/^(none|n\/a|unassisted|-|—)$/i.test(t)) return "unassisted";
      return "confirmed";
    }
    const name = incidentPlayerName(raw?.player || raw);
    if (!name) return "unresolved";
    return "confirmed";
  }

  function isGoalIncident(row) {
    const type = String(row?.incidentType || row?.type || "").toLowerCase();
    return type === "goal" || type === "owngoal";
  }

  function isPenaltyShootoutIncident(row) {
    const type = String(row?.incidentType || row?.type || "").toLowerCase();
    const cls = String(row?.incidentClass || "").toLowerCase();
    if (type === "penaltyShootout" || type === "penaltyshootout") return true;
    if (cls === "penaltyShootout" || cls === "shootout") return true;
    if (row?.isPenaltyShootout === true) return true;
    // Period 5 / shootout flags used by some SS payloads
    const period = Number(row?.period ?? row?.timePeriod);
    if (period === 5 && (cls === "penalty" || type === "goal")) return true;
    return false;
  }

  function isDisallowedGoalIncident(row) {
    const type = String(row?.incidentType || row?.type || "").toLowerCase();
    const cls = String(row?.incidentClass || "").toLowerCase();
    // Sofascore uses reversedPeriodTime as a period countdown field on valid goals —
    // do NOT treat its presence as a cancelled/disallowed marker.
    if (type === "goal" && (cls === "cancelled" || cls === "disallowed" || cls === "varcancelled")) return true;
    if (row?.isCancelled === true || row?.cancelled === true) return true;
    if (type === "varDecision" && /goal/.test(cls) && /cancel|disallow/.test(cls)) return true;
    return false;
  }

  function isOwnGoalIncident(row) {
    const type = String(row?.incidentType || row?.type || "").toLowerCase();
    const cls = String(row?.incidentClass || "").toLowerCase();
    return type === "owngoal" || cls === "owngoal" || cls === "own_goal" || Boolean(row?.isOwnGoal);
  }

  function incidentMinute(row) {
    const base = Number(row?.time ?? row?.minute ?? row?.elapsed);
    const added = Number(row?.addedTime ?? row?.injuryTime ?? 0);
    if (!Number.isFinite(base) || base < 0) return 0;
    // Store base minute for sorting; addedTime kept separately for stoppage display.
    return base;
  }

  function incidentStoppageLabel(row) {
    const base = Number(row?.time ?? row?.minute ?? row?.elapsed);
    const added = Number(row?.addedTime ?? row?.injuryTime ?? 0);
    if (!Number.isFinite(base) || base < 0) return "";
    if (Number.isFinite(added) && added > 0) return `${base}+${added}`;
    return String(base);
  }

  function parseIncidentsJson(data) {
    const list = Array.isArray(data?.incidents)
      ? data.incidents
      : Array.isArray(data?.events)
        ? data.events
        : Array.isArray(data)
          ? data
          : [];
    const goals = [];
    for (const row of list) {
      if (isPenaltyShootoutIncident(row)) continue;
      if (isDisallowedGoalIncident(row)) continue;
      if (!isGoalIncident(row)) continue;
      const scorer = incidentPlayerName(row?.player || row?.playerName) || toAsciiName(row?.playerName || "");
      if (!scorer) continue;
      const ownGoal = isOwnGoalIncident(row);
      const isHome = row?.isHome === true || row?.isHome === 1 || row?.side === 1 || row?.side === "home";
      const isAway =
        row?.isHome === false ||
        row?.isHome === 0 ||
        row?.side === 2 ||
        row?.side === "away" ||
        (!isHome && (row?.isHome != null || row?.side != null));
      let side = isAway && !isHome ? "away" : "home";
      // SofaScore own goals: scorer is on the team that conceded; keep side as the scoring side for the board.
      if (ownGoal && row?.isHome != null) {
        side = row.isHome ? "home" : "away";
      }
      const assistStatus = classifyAssistStatus(row, { ownGoal });
      const assistName = ownGoal ? null : incidentAssistName(row) || null;
      const assist =
        assistStatus === "confirmed" ? assistName : assistStatus === "unassisted" ? null : assistName || null;
      const cls = String(row?.incidentClass || "").toLowerCase();
      let type = "goal";
      if (ownGoal) type = "og";
      else if (cls === "penalty" || cls === "penaltykick") type = "pen";
      const sourceIncidentId = row?.id != null ? String(row.id) : row?.incidentId != null ? String(row.incidentId) : "";
      const added = Number(row?.addedTime ?? row?.injuryTime ?? 0);
      goals.push({
        minute: incidentMinute(row),
        addedTime: Number.isFinite(added) && added > 0 ? added : 0,
        minuteLabel: incidentStoppageLabel(row),
        side,
        scorer,
        assist,
        assistStatus,
        type,
        sourceIncidentId,
        scorerPlayerId: Number(row?.player?.id) || 0,
        assistPlayerId: Number(
          (row?.assist1 || row?.assist || row?.playerAssist)?.id ||
            (row?.assist1 || row?.assist || row?.playerAssist)?.player?.id ||
            0,
        ),
      });
    }
    goals.sort(
      (a, b) =>
        a.minute - b.minute ||
        (a.addedTime || 0) - (b.addedTime || 0) ||
        String(a.scorer).localeCompare(String(b.scorer)),
    );
    return goals;
  }

  function goalEventKey(g) {
    const min = Number(g?.minute) || 0;
    const added = Number(g?.addedTime) || 0;
    const side = g?.side === "away" ? "away" : "home";
    const scorer = toAsciiName(g?.scorer || "").toLowerCase();
    const type = String(g?.type || "goal").toLowerCase();
    if (g?.sourceIncidentId) return `id:${g.sourceIncidentId}`;
    return `${min}+${added}|${side}|${scorer}|${type}`;
  }

  /**
   * Conservative compare of saved vs fetched goal events (no silent overwrite).
   */
  function compareGoalEvents(existing, incoming) {
    const saved = Array.isArray(existing) ? existing : [];
    const fetched = Array.isArray(incoming) ? incoming : [];
    const savedMap = new Map(saved.map((g) => [goalEventKey(g), g]));
    const fetchedMap = new Map(fetched.map((g) => [goalEventKey(g), g]));
    const matched = [];
    const conflicts = [];
    const onlySaved = [];
    const onlyFetched = [];
    for (const [key, fg] of fetchedMap) {
      const sg = savedMap.get(key);
      if (!sg) {
        onlyFetched.push(fg);
        continue;
      }
      const assistConflict =
        String(sg.assist ?? "").trim() !== String(fg.assist ?? "").trim() &&
        (String(sg.assist ?? "").trim() || String(fg.assist ?? "").trim());
      const typeConflict = String(sg.type || "goal") !== String(fg.type || "goal");
      if (assistConflict || typeConflict) {
        conflicts.push({ key, saved: sg, fetched: fg, assistConflict, typeConflict });
      } else {
        matched.push({ key, saved: sg, fetched: fg });
      }
    }
    for (const [key, sg] of savedMap) {
      if (!fetchedMap.has(key)) onlySaved.push(sg);
    }
    const incompleteFetch = fetched.length === 0 && saved.length > 0;
    return {
      matched,
      conflicts,
      onlySaved,
      onlyFetched,
      incompleteFetch,
      canAutoReplace: !incompleteFetch && !conflicts.length && !onlySaved.length,
    };
  }

  /**
   * Merge fetched goals into saved conservatively.
   * - Never clear saved on empty fetch
   * - Add new fetched events
   * - Keep saved assist when fetch assist unavailable
   * - Conflicts returned for review (saved kept unless applyConflicts)
   */
  function mergeGoalEventsConservative(existing, incoming, { applyConflicts = false } = {}) {
    const cmp = compareGoalEvents(existing, incoming);
    if (cmp.incompleteFetch) {
      return { goalEvents: (existing ?? []).slice(), comparison: cmp, applied: false };
    }
    const byKey = new Map((existing ?? []).map((g) => [goalEventKey(g), { ...g }]));
    for (const g of incoming ?? []) {
      const key = goalEventKey(g);
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, { ...g });
        continue;
      }
      const fetchAssistStatus = g.assistStatus || (g.assist ? "confirmed" : "unavailable");
      let assist = prev.assist;
      if (fetchAssistStatus === "confirmed" && g.assist) {
        if (!prev.assist || applyConflicts) assist = g.assist;
        else if (String(prev.assist) !== String(g.assist)) {
          /* keep prev; conflict already recorded */
          assist = prev.assist;
        }
      } else if (fetchAssistStatus === "unassisted" && applyConflicts) {
        assist = null;
      }
      // unavailable: preserve existing assist
      byKey.set(key, {
        ...prev,
        ...g,
        assist,
        assistStatus: fetchAssistStatus === "unavailable" && prev.assist ? "confirmed" : fetchAssistStatus,
        type: applyConflicts ? g.type || prev.type : prev.type || g.type,
      });
    }
    if (applyConflicts) {
      for (const c of cmp.conflicts) {
        byKey.set(c.key, { ...c.fetched });
      }
    }
    const goalEvents = [...byKey.values()].sort(
      (a, b) => a.minute - b.minute || (a.addedTime || 0) - (b.addedTime || 0),
    );
    return { goalEvents, comparison: cmp, applied: true };
  }

  async function fetchAndParseIncidents(eventId) {
    const id = parseEventId(eventId) || String(eventId ?? "").trim();
    if (!/^\d{4,}$/.test(id)) throw new Error("Invalid SofaScore match id");
    if (!isLocalProxyHost()) {
      throw new Error(
        "SofaScore incidents fetch only works on your computer with serve.bat (not on phone / GitHub Pages).",
      );
    }
    const data = await fetchProxyJson(
      `/api/ss-incidents?eventId=${encodeURIComponent(id)}`,
      "SofaScore incidents",
    );
    return parseIncidentsJson(data);
  }

  async function fetchWeekEnrichment(eventIds, { lineups = true } = {}) {
    const ids = [
      ...new Set(
        (eventIds ?? [])
          .map((id) => parseEventId(id) || String(id ?? "").trim())
          .filter((id) => /^\d{4,}$/.test(id)),
      ),
    ];
    if (!ids.length) return [];
    if (!isLocalProxyHost()) {
      throw new Error(
        "SofaScore week enrich only works on your computer with serve.bat (not on phone / GitHub Pages).",
      );
    }
    const lineupFlag = lineups ? "1" : "0";
    const chunkSize = 20;
    const out = [];
    for (let i = 0; i < ids.length; i += chunkSize) {
      const chunk = ids.slice(i, i + chunkSize);
      const data = await fetchProxyJson(
        `/api/ss-week-enrich?eventIds=${encodeURIComponent(chunk.join(","))}&includeLineups=${lineupFlag}`,
        "SofaScore week enrich",
        Math.max(90000, chunk.length * (lineups ? 70000 : 35000)),
      );
      const rows = Array.isArray(data?.results) ? data.results : [];
      for (const row of rows) {
        const eventId = String(row?.eventId ?? "").trim();
        if (row?.error) {
          out.push({ eventId, error: String(row.error), lineups: null, goalEvents: [] });
          continue;
        }
        let parsedLineups = null;
        try {
          if (row?.lineups) {
            // Prefer avg-positions from enrich payload when present; soft-fetch if missing.
            let avgJson = row?.averagePositions || row?.avgPositions || null;
            parsedLineups = parseLineupsJson(row.lineups, eventId, avgJson);
            const needsAvg =
              !avgJson &&
              (parsedLineups?.home?.placementConfidence === "unresolved-role-fallback" ||
                parsedLineups?.away?.placementConfidence === "unresolved-role-fallback");
            if (needsAvg) {
              avgJson = await fetchAvgPositions(eventId);
              if (avgJson) parsedLineups = parseLineupsJson(row.lineups, eventId, avgJson);
            }
          }
        } catch (err) {
          out.push({
            eventId,
            error: err?.message || "Could not parse lineups",
            lineups: null,
            goalEvents: parseIncidentsJson(row?.incidents),
            components: { goals: "retrieved", lineups: "request-failed" },
          });
          continue;
        }
        const goalEvents = parseIncidentsJson(row?.incidents);
        out.push({
          eventId,
          error: "",
          lineups: parsedLineups,
          goalEvents,
          kickoff: kickoffFieldsFromEntity(row?.event || row?.entity) || null,
          components: {
            goals: goalEvents.length ? "retrieved" : "source-unavailable",
            lineups: parsedLineups
              ? parsedLineups.confirmed
                ? "retrieved"
                : "partial"
              : lineups
                ? "source-unavailable"
                : "not-applicable",
          },
        });
      }
      if (i + chunkSize < ids.length) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }
    return out;
  }

  function matchRoundEventsToFixtures(events, fixtures, { leagueId } = {}) {
    return (fixtures ?? []).map((fix) => {
      const preferId = parseEventId(fix.sofaScoreEventId) || "";
      let entity = null;
      let decision = null;
      if (preferId) {
        entity = (events ?? []).find((e) => String(e?.id) === preferId) || null;
        if (entity) {
          const validation = validateEventAgainstFixture(entity, {
            homeName: fix.homeName,
            awayName: fix.awayName,
            leagueId: leagueId || fix.leagueId,
            seasonYear: fix.seasonYear,
            round: fix.round,
            startTimestamp: fix.startTimestamp,
          });
          decision = {
            event: entity,
            score: validation.ok ? 999 : 50,
            status: validation.ok ? "validated-existing" : "existing-mismatch",
            ambiguous: !validation.ok,
            validation,
          };
          // Preserve historical mapping; flag mismatch for review instead of silent rewrite.
        } else {
          decision = {
            event: null,
            score: 0,
            status: "stale-existing-id",
            ambiguous: true,
            validation: { ok: false, reasons: ["event-not-in-round"] },
          };
        }
      }
      if (!preferId) {
        decision = pickEventForTeamsDetailed(events, {
          homeName: fix.homeName,
          awayName: fix.awayName,
          time: fix.time || fix.timeLabel,
          leagueId: leagueId || fix.leagueId,
          seasonYear: fix.seasonYear,
          round: fix.round,
          startTimestamp: fix.startTimestamp,
          allowFuture: true,
        });
        entity = decision.status === "matched" ? decision.event : null;
      }
      const boundId = preferId || (entity?.id ? String(entity.id) : "");
      const boundEntity = entity || (preferId ? (events ?? []).find((e) => String(e?.id) === preferId) : null) || null;
      const match = boundEntity ? eventMatchesTeams(boundEntity, fix.homeName, fix.awayName) : null;
      const kickoff = boundEntity ? kickoffFieldsFromEntity(boundEntity) : null;
      return {
        ...fix,
        sofaScoreEventId: boundId,
        ssEntity: boundEntity || null,
        ssMatchDecision: decision,
        ssAmbiguous:
          Boolean(decision?.ambiguous) ||
          decision?.status === "ambiguous" ||
          decision?.status === "existing-mismatch" ||
          decision?.status === "stale-existing-id" ||
          decision?.status === "low-confidence",
        swapped: Boolean(match?.swapped),
        startTimestamp: kickoff?.startTimestamp || fix.startTimestamp || null,
        dateIso: kickoff?.dateIso || fix.dateIso || "",
        kickoffKind: kickoff?.kickoffKind || fix.kickoffKind || "",
      };
    });
  }

  function parseSearchResults(data) {
    const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
    return rows
      .map((row) => (row?.entity && row?.type === "event" ? row.entity : row?.type === "event" ? row : row?.entity?.id ? row.entity : null))
      .filter((entity) => entity && entity.id && entity.homeTeam && entity.awayTeam);
  }

  async function fetchRoundEvents(leagueId, seasonYear, round) {
    const utid = UNIQUE_TOURNAMENT_IDS[String(leagueId ?? "").trim()];
    const year = Number(seasonYear);
    const rd = Number(round);
    if (!utid || !Number.isInteger(year) || year < 1990 || !Number.isInteger(rd) || rd <= 0) return [];
    if (!isLocalProxyHost()) {
      throw new Error(
        "SofaScore round fetch only works on your computer with serve.bat (not on phone / GitHub Pages).",
      );
    }
    const data = await fetchProxyJson(
      `/api/ss-round?tournamentId=${encodeURIComponent(String(utid))}` +
        `&seasonYear=${encodeURIComponent(String(year))}` +
        `&round=${encodeURIComponent(String(rd))}`,
      "SofaScore round",
    );
    return Array.isArray(data?.events) ? data.events : [];
  }

  async function searchEvents(query) {
    const q = String(query ?? "").trim();
    if (!q) return [];
    if (!isLocalProxyHost()) {
      throw new Error(
        "SofaScore search only works on your computer with serve.bat (not on phone / GitHub Pages).",
      );
    }
    const data = await fetchProxyJson(
      `/api/ss-search?q=${encodeURIComponent(q.slice(0, 80))}`,
      "SofaScore search",
    );
    return parseSearchResults(data);
  }

  function uniqueTournamentId(entity) {
    return Number(
      entity?.tournament?.uniqueTournament?.id ?? entity?.uniqueTournament?.id ?? 0,
    );
  }

  function parseDayMonth(time) {
    const s = String(time ?? "").trim();
    const m = s.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*/i);
    if (!m) return null;
    const day = Number(m[1]);
    const month = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (!day || !month) return null;
    return { day, month };
  }

  function eventMatchesTeams(entity, homeName, awayName) {
    const h = entity?.homeTeam?.name;
    const a = entity?.awayTeam?.name;
    const same = namesLooselyMatch(h, homeName) && namesLooselyMatch(a, awayName);
    const swapped = namesLooselyMatch(h, awayName) && namesLooselyMatch(a, homeName);
    return same || swapped ? { same: Boolean(same), swapped: Boolean(swapped) } : null;
  }

  function entitySeasonYear(entity) {
    const y = Number(
      entity?.season?.year ??
        entity?.season?.id ??
        String(entity?.season?.name ?? "").match(/20\d{2}/)?.[0],
    );
    return Number.isFinite(y) && y > 1900 ? y : 0;
  }

  function entityRound(entity) {
    const r = Number(entity?.roundInfo?.round ?? entity?.round ?? 0);
    return Number.isInteger(r) && r > 0 ? r : 0;
  }

  /**
   * Validate a candidate SS event against a SquadCentral fixture.
   * Does not mutate historical mappings — caller decides.
   */
  function validateEventAgainstFixture(entity, fixture = {}) {
    const reasons = [];
    if (!entity?.id) return { ok: false, reasons: ["missing-event"], score: 0 };
    const teams = eventMatchesTeams(entity, fixture.homeName, fixture.awayName);
    if (!teams) reasons.push("teams-mismatch");
    const wantUtid = UNIQUE_TOURNAMENT_IDS[String(fixture.leagueId ?? "").trim()] || 0;
    const utid = uniqueTournamentId(entity);
    if (wantUtid && utid && utid !== wantUtid) reasons.push("competition-mismatch");
    const wantSeason = Number(fixture.seasonYear) || 0;
    const gotSeason = entitySeasonYear(entity);
    if (wantSeason && gotSeason && Math.abs(wantSeason - gotSeason) > 1) reasons.push("season-mismatch");
    const wantRound = Number(fixture.round) || 0;
    const gotRound = entityRound(entity);
    if (wantRound && gotRound && wantRound !== gotRound) reasons.push("round-mismatch");
    const wantTs = normalizeUnixMs(fixture.startTimestamp);
    const gotTs = normalizeUnixMs(entity.startTimestamp);
    if (Number.isFinite(wantTs) && Number.isFinite(gotTs)) {
      const diffH = Math.abs(wantTs - gotTs) / 3600000;
      if (diffH > 36) reasons.push("kickoff-mismatch");
    }
    const hardFail = reasons.some((r) =>
      ["teams-mismatch", "competition-mismatch", "season-mismatch"].includes(r),
    );
    let score = hardFail ? 0 : 100;
    if (teams?.same) score += 40;
    if (teams?.swapped) score += 10;
    if (wantUtid && utid === wantUtid) score += 40;
    if (wantRound && gotRound === wantRound) score += 20;
    if (!reasons.includes("kickoff-mismatch") && Number.isFinite(wantTs) && Number.isFinite(gotTs)) score += 30;
    return {
      ok: !hardFail && reasons.filter((r) => r !== "round-mismatch").length === 0,
      softOk: !hardFail,
      reasons,
      score,
      swapped: Boolean(teams?.swapped),
      entity,
    };
  }

  function scoreEventCandidate(entity, { homeName, awayName, time, leagueId, seasonYear, round, startTimestamp, allowFuture = false } = {}) {
    const match = eventMatchesTeams(entity, homeName, awayName);
    if (!match) return null;
    const wantUtid = UNIQUE_TOURNAMENT_IDS[String(leagueId ?? "").trim()] || 0;
    const hint = parseDayMonth(time);
    const now = Date.now();
    let score = 10;
    const utid = uniqueTournamentId(entity);
    if (wantUtid && utid === wantUtid) score += 80;
    else if (wantUtid && utid && utid !== wantUtid) score -= 200; // hard reject wrong competition
    const wantSeason = Number(seasonYear) || 0;
    const gotSeason = entitySeasonYear(entity);
    if (wantSeason && gotSeason) {
      if (wantSeason === gotSeason || wantSeason + 1 === gotSeason) score += 35;
      else score -= 120;
    }
    const wantRound = Number(round) || 0;
    const gotRound = entityRound(entity);
    if (wantRound && gotRound) {
      if (wantRound === gotRound) score += 40;
      else score -= 30;
    }
    const tsMs = normalizeUnixMs(entity.startTimestamp);
    if (Number.isFinite(tsMs)) {
      const myt = formatKickoffMyt(entity.startTimestamp);
      // Prefer MYT calendar day/month over browser-local for date hints
      if (hint && myt && myt.day === hint.day) {
        const hintMon = hint.month;
        const mytMon = MONTHS[String(myt.monthName).slice(0, 3).toLowerCase()];
        if (hintMon && mytMon === hintMon) score += 120;
      } else if (hint) {
        const d = new Date(tsMs);
        if (d.getUTCDate() === hint.day && d.getUTCMonth() + 1 === hint.month) score += 60;
      }
      const wantTs = normalizeUnixMs(startTimestamp);
      if (Number.isFinite(wantTs)) {
        const diffH = Math.abs(wantTs - tsMs) / 3600000;
        if (diffH <= 3) score += 80;
        else if (diffH <= 36) score += 20;
        else score -= 60;
      }
      const days = Math.abs(tsMs - now) / 86400000;
      if (days <= 21) score += 40 - days;
      else if (days <= 180) score += 15 - days / 20;
      else score -= Math.min(40, days / 40);
      if (!allowFuture && tsMs > now + 12 * 3600 * 1000) score -= 80;
    }
    if (match.swapped) score -= 15;
    return { entity, score, match };
  }

  /**
   * Rank candidates; auto-bind only when clearly best and above threshold.
   */
  function pickEventForTeamsDetailed(events, opts = {}) {
    const scored = [];
    for (const entity of events ?? []) {
      const row = scoreEventCandidate(entity, opts);
      if (row) scored.push(row);
    }
    scored.sort((a, b) => b.score - a.score);
    if (!scored.length) return { event: null, score: 0, status: "unmatched", candidates: [] };
    const best = scored[0];
    const second = scored[1];
    const ambiguous =
      second && best.score - second.score < EVENT_AMBIGUOUS_MARGIN && second.score >= EVENT_AUTO_BIND_MIN - 40;
    if (ambiguous) {
      return {
        event: null,
        score: best.score,
        status: "ambiguous",
        candidates: scored.slice(0, 5),
        ambiguous: true,
      };
    }
    if (best.score < EVENT_AUTO_BIND_MIN) {
      return {
        event: null,
        score: best.score,
        status: "low-confidence",
        candidates: scored.slice(0, 5),
        ambiguous: false,
      };
    }
    return {
      event: best.entity,
      score: best.score,
      status: "matched",
      candidates: scored.slice(0, 5),
      ambiguous: false,
    };
  }

  function pickEventForTeams(events, opts = {}) {
    const detailed = pickEventForTeamsDetailed(events, opts);
    return detailed.event;
  }

  function compareLineupSides(savedSlots, fetchedSide) {
    const saved = (savedSlots ?? []).filter((s) => String(s?.name ?? "").trim());
    const fetched = fetchedSide?.players ?? [];
    const formationSaved = "";
    const formationFetched = String(fetchedSide?.formation ?? "").trim();
    const savedNames = saved.map((s) => toAsciiName(s.name).toLowerCase());
    const fetchedNames = fetched.map((p) => toAsciiName(p.name).toLowerCase());
    const onlySaved = savedNames.filter((n) => !fetchedNames.includes(n));
    const onlyFetched = fetchedNames.filter((n) => !savedNames.includes(n));
    const orderMismatch =
      savedNames.length === fetchedNames.length &&
      savedNames.length > 0 &&
      savedNames.some((n, i) => n !== fetchedNames[i]);
    return {
      formationFetched,
      formationSaved,
      onlySaved,
      onlyFetched,
      orderMismatch,
      placementConfidence: fetchedSide?.placementConfidence || "",
      emptyFetch: !fetched.length,
    };
  }

  global.SofaScoreSync = {
    UNIQUE_TOURNAMENT_IDS,
    MYT_TZ,
    EVENT_AUTO_BIND_MIN,
    isLocalProxyHost,
    parseEventId,
    describeEventIdInput,
    normalizeUnixMs,
    formatKickoffMyt,
    formatDateOnlyMyt,
    kickoffFieldsFromEntity,
    parseLineupsJson,
    placeBulkLineupStarters,
    fetchEventSummary,
    summarizeEventEntity,
    parseIncidentsJson,
    classifyAssistStatus,
    compareGoalEvents,
    mergeGoalEventsConservative,
    goalEventKey,
    validateLineupSide,
    compareLineupSides,
    validateEventAgainstFixture,
    pickEventForTeamsDetailed,
    fetchAndParseLineups,
    fetchBulkPositionLineups,
    fetchAndParseIncidents,
    fetchWeekEnrichment,
    fetchRoundEvents,
    matchRoundEventsToFixtures,
    searchEvents,
    pickEventForTeams,
    namesLooselyMatch,
    toAsciiName,
    mirrorFormationRows,
    formationLines,
    orderStarters,
  };
})(typeof window !== "undefined" ? window : globalThis);
