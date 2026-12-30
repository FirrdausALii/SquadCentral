/**
 * Squad Central 2.0 — data layer.
 * Active key: fc_data_v2. Legacy fc_data_v1 is detected only; never auto-deleted.
 * Load order: app.js seed → data.json → localStorage / IndexedDB (Admin prefers local).
 * If localStorage quota is exhausted by leftover fc_data_v1, Admin still persists fc_data_v2 in IndexedDB.
 * Firebase publishing is disabled in 2.0 until player sharding exists.
 */
(function (global) {
  const STORAGE_KEY = "fc_data_v2";
  const LEGACY_STORAGE_KEY = "fc_data_v1";
  const IDB_NAME = "squadcentral_admin";
  const IDB_STORE = "persist";
  const SCHEMA_VERSION = 2;
  const AUTH_KEY = "fc_admin_session";
  const PIN_KEY = "fc_admin_pin";
  // Fallback only — never surface this value in UI copy or error messages.
  const DEFAULT_PIN = "squadcentral";
  const DATA_JSON_PATH = "./data.json";
  const FETCH_TIMEOUT_MS = 30000;
  const FETCH_MAX_ATTEMPTS = 3;

  let state = null;
  let seedSnapshot = null;
  let persistChain = Promise.resolve();
  let lastDurableError = null;
  /** Lazy in-memory indexes for playerMatchPositions (never persisted). */
  let playerMatchPositionIndex = null;
  let lastSaveError = null;
  /** Conservative soft thresholds — not claimed as exact browser quotas. */
  const STORAGE_WARN_BYTES = Math.floor(2.5 * 1024 * 1024);
  const STORAGE_HIGH_BYTES = Math.floor(4 * 1024 * 1024);

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function readDutyWindow(raw) {
    const s = String(raw?.from ?? raw?.nationalDutyFrom ?? "").trim();
    const u = String(raw?.until ?? raw?.nationalDutyUntil ?? "").trim();
    return {
      from: /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "",
      until: /^\d{4}-\d{2}-\d{2}$/.test(u) ? u : "",
    };
  }

  function defaultLeagueMeta() {
    const dutyWindow = { nationalDutyFrom: "", nationalDutyUntil: "" };
    return {
      epl: { ...dutyWindow },
      laliga: { ...dutyWindow },
      seriea: { ...dutyWindow },
      bundesliga: { ...dutyWindow },
      ligue1: { ...dutyWindow },
      msl: { ...dutyWindow },
      worldcup: { ...dutyWindow },
    };
  }

  function slimLeagueMeta(leagueMeta) {
    const src = leagueMeta && typeof leagueMeta === "object" ? leagueMeta : {};
    const out = { ...defaultLeagueMeta() };
    for (const [lid, meta] of Object.entries(src)) {
      out[lid] = {
        nationalDutyFrom: meta?.nationalDutyFrom ?? out[lid]?.nationalDutyFrom ?? "",
        nationalDutyUntil: meta?.nationalDutyUntil ?? out[lid]?.nationalDutyUntil ?? "",
      };
    }
    return out;
  }

  function isLegacyV1Payload(parsed) {
    if (!parsed || typeof parsed !== "object") return false;
    if (Number(parsed.version) === 1) return true;
    if (Array.isArray(parsed.matches) && parsed.matches.length) return true;
    if (Array.isArray(parsed.playerMatchPositions) && parsed.playerMatchPositions.length) return true;
    return false;
  }

  const PLAYER_POSITION_COUNT_TAGS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "CF"];

  function normalizePlayedPositionCountTag(tag) {
    const rawTag = String(tag ?? "").trim().toUpperCase();
    if (!rawTag) return "";
    if (rawTag === "ST") return "CF";
    if (rawTag === "CDM") return "DM";
    if (rawTag === "CAM") return "AM";
    return PLAYER_POSITION_COUNT_TAGS.includes(rawTag) ? rawTag : "";
  }

  function normalizePositionCounts(raw) {
    const next = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return next;
    for (const [key, value] of Object.entries(raw)) {
      const tag = normalizePlayedPositionCountTag(key);
      if (!tag) continue;
      const n = Math.trunc(Number(value));
      if (!Number.isFinite(n) || n <= 0) continue;
      next[tag] = Math.min(999, (next[tag] || 0) + n);
    }
    return next;
  }

  function applyPlayerPositionCounts(player) {
    if (!player || typeof player !== "object") return player;
    const counts = normalizePositionCounts(player.positionCounts);
    if (Object.keys(counts).length) player.positionCounts = counts;
    else delete player.positionCounts;
    return player;
  }

  function normalizeSecondaryPositions(raw, primaryRole) {
    const source = Array.isArray(raw)
      ? raw
      : String(raw ?? "")
          .split(/[,/|]+/)
          .map((item) => item.trim())
          .filter(Boolean);
    const primaryRaw = String(primaryRole ?? "").trim().toUpperCase();
    const primary =
      primaryRaw === "RAM" || primaryRaw === "LAM" ? "AM" : normalizePlayedPositionCountTag(primaryRole);
    const next = [];
    for (const item of source) {
      const rawTag = String(item ?? "").trim().toUpperCase();
      const tag = rawTag === "RAM" || rawTag === "LAM" ? "AM" : normalizePlayedPositionCountTag(item);
      if (!tag) continue;
      if (primary && tag === primary) continue;
      if (primary === "GK") continue;
      if (tag === "GK" && primary && primary !== "GK") continue;
      if (!next.includes(tag)) next.push(tag);
    }
    return next;
  }

  function applyPlayerSecondaryPositions(player) {
    if (!player || typeof player !== "object") return player;
    const secondary = normalizeSecondaryPositions(
      player.secondaryRoles ?? player.secondaryPositions,
      player.role,
    );
    delete player.secondaryPositions;
    if (secondary.length) player.secondaryRoles = secondary;
    else delete player.secondaryRoles;
    return player;
  }

  function applyPlayerPositionFields(player) {
    return applyPlayerSecondaryPositions(applyPlayerPositionCounts(player));
  }

  function stripMatchEraFields(raw) {
    const next = clone(raw || {});
    delete next.matches;
    delete next.playerMatchPositions;
    delete next.miniStandings;
    delete next.topScorers;
    delete next._mergeMeta;
    if (Array.isArray(next.players)) next.players = next.players.map((player) => applyPlayerPositionFields({ ...player }));
    if (Array.isArray(next.teams) && typeof TeamKits !== "undefined" && typeof TeamKits.normalizeTeamKits === "function") {
      next.teams = next.teams.map((team) => TeamKits.normalizeTeamKits({ ...team }));
    }
    if (next.leagueMeta) next.leagueMeta = slimLeagueMeta(next.leagueMeta);
    if (next.deleted && typeof next.deleted === "object") {
      next.deleted = {
        leagues: clone(next.deleted.leagues ?? []),
        teams: clone(next.deleted.teams ?? []),
        players: clone(next.deleted.players ?? []),
      };
    }
    next.version = SCHEMA_VERSION;
    return next;
  }

  function attachRuntimeCompatArrays(target) {
    if (!target) return target;
    if (!Array.isArray(target.matches)) target.matches = [];
    if (!Array.isArray(target.playerMatchPositions)) target.playerMatchPositions = [];
    if (!Array.isArray(target.miniStandings)) target.miniStandings = [];
    if (!Array.isArray(target.topScorers)) target.topScorers = [];
    return target;
  }

  function serializeV2State(src) {
    const slim = stripMatchEraFields(src);
    return {
      version: SCHEMA_VERSION,
      dataRevision: src?.dataRevision ?? slim.dataRevision ?? 0,
      publishedAt: src?.publishedAt ?? slim.publishedAt,
      leagues: slim.leagues ?? [],
      heroLeagueTabs: slim.heroLeagueTabs ?? [],
      leagueUi: slim.leagueUi ?? {},
      leagueFeatures: slim.leagueFeatures ?? {},
      leagueStadiums: slim.leagueStadiums ?? {},
      teams: slim.teams ?? [],
      players: slim.players ?? [],
      transfers: slim.transfers ?? [],
      leagueMeta: slimLeagueMeta(slim.leagueMeta ?? {}),
      nationalDutyWindow: readDutyWindow(slim.nationalDutyWindow),
      deleted: emptyTombstones(slim.deleted),
    };
  }

  function defaultWorldCupStadiums() {
    return [
      "AT&T Stadium",
      "BC Place",
      "BMO Field",
      "Estadio Akron",
      "Estadio Azteca",
      "Estadio BBVA",
      "Gillette Stadium",
      "Hard Rock Stadium",
      "Levi's Stadium",
      "Lumen Field",
      "Mercedes-Benz Stadium",
      "MetLife Stadium",
      "NRG Stadium",
      "SoFi Stadium",
    ];
  }

  const TRANSFER_LIST_KEYS = ["in", "out", "promoted", "loanReturn", "loanRecall"];

  function emptyTransferLists() {
    return { in: [], out: [], promoted: [], loanReturn: [], loanRecall: [] };
  }

  function normalizeTransfersBlock(block) {
    if (!block) return { leagueId: "", ...emptyTransferLists() };
    return {
      leagueId: block.leagueId,
      in: block.in ?? [],
      out: block.out ?? [],
      promoted: block.promoted ?? [],
      loanReturn: block.loanReturn ?? [],
      loanRecall: block.loanRecall ?? [],
    };
  }

  function normalizeTransfersList(list) {
    return (list ?? []).map(normalizeTransfersBlock);
  }

  function buildStateFromSeed(seed) {
    const built = {
      version: SCHEMA_VERSION,
      dataRevision: seed.dataRevision ?? 0,
      publishedAt: seed.publishedAt,
      leagues: clone(seed.leagues ?? []),
      heroLeagueTabs: clone(seed.heroLeagueTabs ?? []),
      leagueUi: clone(seed.leagueUi ?? {}),
      leagueFeatures: clone(seed.leagueFeatures ?? {}),
      leagueStadiums: clone(seed.leagueStadiums ?? {}),
      teams: clone(seed.teams ?? []),
      players: clone(seed.players ?? []),
      transfers: normalizeTransfersList(seed.transfers ?? []),
      leagueMeta: slimLeagueMeta(seed.leagueMeta ?? {}),
      nationalDutyWindow: readDutyWindow(seed.nationalDutyWindow),
      deleted: emptyTombstones(seed.deleted),
    };
    return attachRuntimeCompatArrays(built);
  }

  /** Tombstones record ids removed in admin so published data can't resurrect them. */
  function emptyTombstones(src) {
    return {
      leagues: clone(src?.leagues ?? []),
      teams: clone(src?.teams ?? []),
      players: clone(src?.players ?? []),
    };
  }

  function ensureTombstones() {
    if (!state.deleted) state.deleted = emptyTombstones();
    for (const k of ["leagues", "teams", "players"]) {
      if (!Array.isArray(state.deleted[k])) state.deleted[k] = [];
    }
    return state.deleted;
  }

  function tombstone(type, ids) {
    const t = ensureTombstones();
    const list = Array.isArray(ids) ? ids : [ids];
    for (const id of list) {
      if (id != null && !t[type].includes(id)) t[type].push(id);
    }
  }

  function untombstone(type, id) {
    const t = ensureTombstones();
    t[type] = t[type].filter((x) => x !== id);
  }

  function mergeState(base, patch) {
    if (!patch) return clone(base);
    return attachRuntimeCompatArrays({
      ...base,
      ...stripMatchEraFields({ ...base, ...patch }),
      dataRevision: patch.dataRevision ?? base.dataRevision ?? 0,
      leagues: patch.leagues ?? base.leagues,
      heroLeagueTabs: patch.heroLeagueTabs ?? base.heroLeagueTabs,
      leagueUi: patch.leagueUi ?? base.leagueUi,
      leagueFeatures: patch.leagueFeatures ?? base.leagueFeatures,
      leagueStadiums: patch.leagueStadiums ?? base.leagueStadiums ?? {},
      teams: patch.teams ?? base.teams,
      players: patch.players ?? base.players,
      transfers: patch.transfers ?? base.transfers,
      leagueMeta: slimLeagueMeta({ ...(base.leagueMeta || {}), ...(patch.leagueMeta ?? {}) }),
      nationalDutyWindow: readDutyWindow(patch.nationalDutyWindow ?? base.nationalDutyWindow),
      deleted: emptyTombstones(patch.deleted ?? base.deleted),
    });
  }

  async function fetchPublishedDataOnce() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      // Revalidate with the host (ETag / Last-Modified) so repeat visits stay fast
      // and a newly published revision is not hidden behind a long-lived cache.
      const res = await fetch(DATA_JSON_PATH, { cache: "no-cache", signal: controller.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.warn("data.json fetch attempt failed:", err?.name || err);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchPublishedDataFromJson() {
    if (global.location?.protocol === "file:") return null;
    for (let attempt = 1; attempt <= FETCH_MAX_ATTEMPTS; attempt += 1) {
      const data = await fetchPublishedDataOnce();
      if (data) return data;
      if (attempt < FETCH_MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
    return null;
  }

  async function fetchPublishedFromFirebase() {
    if (global.location?.protocol === "file:") return null;
    if (!global.FCFirebase?.isConfigured?.()) return null;
    try {
      await global.FCFirebase.init();
      return await global.FCFirebase.fetchPublished();
    } catch (err) {
      console.warn("Firestore fetch failed:", err?.message || err);
      return null;
    }
  }

  function pickNewerPublished(firebaseData, jsonData) {
    if (!firebaseData && !jsonData) return null;
    if (!firebaseData) return jsonData;
    if (!jsonData) return firebaseData;
    const fbRev = firebaseData.dataRevision ?? 0;
    const jsonRev = jsonData.dataRevision ?? 0;
    if (fbRev > jsonRev) return firebaseData;
    if (jsonRev > fbRev) return jsonData;
    return firebaseData;
  }

  async function fetchPublishedData() {
    if (global.location?.protocol === "file:") return null;
    const jsonData = await fetchPublishedDataFromJson();
    if (jsonData && isLegacyV1Payload(jsonData)) {
      console.warn("Squad Central 2.0 ignored a legacy v1 published snapshot.");
      return null;
    }
    return jsonData;
  }

  function parseSavedState(raw) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (isLegacyV1Payload(parsed) || Number(parsed.version) !== SCHEMA_VERSION) return null;
      return attachRuntimeCompatArrays(stripMatchEraFields(parsed));
    } catch {
      return null;
    }
  }

  function loadFromStorage() {
    try {
      return parseSavedState(localStorage.getItem(STORAGE_KEY));
    } catch {
      return null;
    }
  }

  function openPersistDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("indexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("indexedDB open failed"));
    });
  }

  async function readIndexedDbRaw() {
    const db = await openPersistDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error || new Error("indexedDB read failed"));
      });
    } finally {
      db.close();
    }
  }

  async function writeIndexedDbRaw(json) {
    const db = await openPersistDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(json, STORAGE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("indexedDB write failed"));
        tx.onabort = () => reject(tx.error || new Error("indexedDB write aborted"));
      });
    } finally {
      db.close();
    }
  }

  function queueIndexedDbWrite(json) {
    persistChain = persistChain
      .then(() => writeIndexedDbRaw(json))
      .then(() => {
        lastDurableError = null;
      })
      .catch((err) => {
        lastDurableError = {
          at: new Date().toISOString(),
          name: err?.name || "Error",
          message: String(err?.message || err),
        };
      });
    return persistChain;
  }

  async function loadSavedState() {
    const fromLocal = loadFromStorage();
    if (isPublicSite()) return fromLocal;
    let fromIdb = null;
    try {
      fromIdb = parseSavedState(await readIndexedDbRaw());
    } catch (err) {
      console.warn("IndexedDB dataset read failed:", err?.message || err);
    }
    if (!fromLocal) return fromIdb;
    if (!fromIdb) return fromLocal;
    return (fromIdb.dataRevision ?? 0) > (fromLocal.dataRevision ?? 0) ? fromIdb : fromLocal;
  }

  async function flushPersist() {
    if (isPublicSite()) return { ok: true, skipped: "public_site_does_not_persist" };
    try {
      await persistChain;
    } catch {
      /* queueIndexedDbWrite already records lastDurableError */
    }
    const local = loadFromStorage();
    let idb = null;
    try {
      idb = parseSavedState(await readIndexedDbRaw());
    } catch {
      idb = null;
    }
    const currentRev = state?.dataRevision ?? 0;
    const localOk = Boolean(local) && (local.dataRevision ?? 0) >= currentRev;
    const idbOk = Boolean(idb) && (idb.dataRevision ?? 0) >= currentRev;
    if (localOk || idbOk) {
      return {
        ok: true,
        store: localOk && idbOk ? "localStorage+indexedDB" : localOk ? "localStorage" : "indexedDB",
        localStorageOk: localOk,
        indexedDBOk: idbOk,
      };
    }
    return {
      ok: false,
      error: lastDurableError || lastSaveError || { message: "Could not persist fc_data_v2" },
    };
  }

  function detectLegacyStorage() {
    try {
      const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return { present: false };
      const parsed = JSON.parse(raw);
      return {
        present: true,
        bytes: raw.length,
        version: parsed?.version ?? 1,
        dataRevision: parsed?.dataRevision ?? 0,
        players: Array.isArray(parsed?.players) ? parsed.players.length : 0,
        teams: Array.isArray(parsed?.teams) ? parsed.teams.length : 0,
        matches: Array.isArray(parsed?.matches) ? parsed.matches.length : 0,
      };
    } catch (err) {
      return { present: true, error: String(err?.message || err) };
    }
  }

  function invalidatePlayerMatchPositionIndex() {
    playerMatchPositionIndex = null;
  }

  function positionRecordKey(row) {
    if (!row) return "";
    const id = String(row.id ?? "").trim();
    if (id) return id;
    const playerId = String(row.playerId ?? "").trim();
    const matchId = String(row.matchId ?? "").trim();
    return playerId && matchId ? playerMatchPositionId(playerId, matchId) : "";
  }

  function ensurePlayerMatchPositionIndex() {
    if (playerMatchPositionIndex) return playerMatchPositionIndex;
    const byPlayer = new Map();
    const byMatch = new Map();
    const byPlayerTeam = new Map();
    const byPlayerMatch = new Map();
    const rows = ensurePlayerMatchPositions();
    for (const row of rows) {
      const playerId = String(row?.playerId ?? "").trim();
      const matchId = String(row?.matchId ?? "").trim();
      const teamId = String(row?.teamId ?? "").trim();
      const key = positionRecordKey(row);
      if (playerId) {
        if (!byPlayer.has(playerId)) byPlayer.set(playerId, []);
        byPlayer.get(playerId).push(row);
      }
      if (matchId) {
        if (!byMatch.has(matchId)) byMatch.set(matchId, []);
        byMatch.get(matchId).push(row);
      }
      if (playerId) {
        const pt = `${playerId}__${teamId}`;
        if (!byPlayerTeam.has(pt)) byPlayerTeam.set(pt, []);
        byPlayerTeam.get(pt).push(row);
      }
      if (playerId && matchId) {
        const pm = `${playerId}__${matchId}`;
        if (!byPlayerMatch.has(pm)) byPlayerMatch.set(pm, []);
        byPlayerMatch.get(pm).push(row);
      }
      if (key && !byPlayerMatch.has(key) && playerId && matchId) {
        /* key may equal player__match already */
      }
    }
    playerMatchPositionIndex = {
      byPlayer,
      byMatch,
      byPlayerTeam,
      byPlayerMatch,
      count: rows.length,
      builtAt: Date.now(),
    };
    return playerMatchPositionIndex;
  }

  function getPlayerMatchPositionsForPlayer(playerId, opts = {}) {
    const id = String(playerId ?? "").trim();
    if (!id) return [];
    const idx = ensurePlayerMatchPositionIndex();
    const teamId = String(opts.teamId ?? "").trim();
    if (teamId) return (idx.byPlayerTeam.get(`${id}__${teamId}`) || []).slice();
    return (idx.byPlayer.get(id) || []).slice();
  }

  function getPlayerMatchPositionsForMatch(matchId) {
    const id = String(matchId ?? "").trim();
    if (!id) return [];
    return (ensurePlayerMatchPositionIndex().byMatch.get(id) || []).slice();
  }

  /**
   * Lineup-derived appearance eligibility (FT / AET / PEN only).
   * AWD / NS / LIVE / POSTP / cancelled are not automatic participation evidence.
   * Keep in sync with app.js isFixtureEligibleForLineupAppearances.
   */
  const LINEUP_APPEARANCE_ELIGIBLE_STATUSES = new Set(["FT", "AET", "PEN"]);

  function normalizeMatchStatusForLineupEligibility(status) {
    const s = String(status ?? "NS").trim().toUpperCase() || "NS";
    if (s === "HT") return "LIVE";
    if (s === "POSTPONED") return "POSTP";
    if (s === "CANCELLED" || s === "CANCELED") return "CANC";
    if (s === "ABANDONED") return "ABD";
    return s;
  }

  function isFixtureEligibleForLineupAppearances(match) {
    return LINEUP_APPEARANCE_ELIGIBLE_STATUSES.has(
      normalizeMatchStatusForLineupEligibility(match?.status),
    );
  }

  /**
   * Club-scoped played position counts using the in-memory index.
   * Same rules as SquadDepth.buildPositionCountsFromRecords for a single player.
   * Lineup-sourced rows count only when the fixture is appearance-eligible.
   */
  function buildIndexedPositionCountsForPlayer(playerId, teamId) {
    const id = String(playerId ?? "").trim();
    const clubId = String(teamId ?? "").trim();
    const counts = {};
    const seen = new Set();
    const idx = ensurePlayerMatchPositionIndex();
    const rows = clubId ? idx.byPlayerTeam.get(`${id}__${clubId}`) || [] : idx.byPlayer.get(id) || [];
    const matchById = new Map((state.matches ?? []).map((m) => [m.id, m]));
    for (const row of rows) {
      if (!row || String(row.status ?? "").toLowerCase() !== "played") continue;
      const tag = String(row.position ?? "").trim().toUpperCase();
      if (!tag) continue;
      const matchId = String(row.matchId ?? "").trim();
      if (positionRecordSource(row) === "lineup") {
        const match = matchById.get(matchId);
        if (!isFixtureEligibleForLineupAppearances(match)) continue;
      }
      const dedupe = `${id}__${matchId || seen.size}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      counts[tag] = (counts[tag] || 0) + 1;
    }
    return counts;
  }

  function estimateSerializedStateBytes(target = state) {
    if (!target) return 0;
    try {
      return JSON.stringify(target).length;
    } catch {
      return 0;
    }
  }

  function getStorageSafetyStatus(opts = {}) {
    const bytes = opts.bytes != null ? Number(opts.bytes) : estimateSerializedStateBytes();
    const warnAt = opts.warnAt ?? STORAGE_WARN_BYTES;
    const highAt = opts.highAt ?? STORAGE_HIGH_BYTES;
    let level = "ok";
    if (bytes >= highAt) level = "high";
    else if (bytes >= warnAt) level = "warn";
    return {
      bytes,
      kb: Math.round(bytes / 102.4) / 10,
      mb: Math.round((bytes / (1024 * 1024)) * 100) / 100,
      warnAt,
      highAt,
      level,
      lastSaveError,
      message:
        level === "high"
          ? "Local dataset is large — export a backup before major edits. Browser quotas vary; this is not an exact free-space reading."
          : level === "warn"
            ? "Local dataset is growing — export data.json periodically."
            : "Local storage size looks comfortable (estimate only).",
    };
  }

  function save() {
    if (!state) return { ok: false, error: "no_state" };
    if (isPublicSite()) {
      return { ok: true, skipped: "public_site_does_not_persist" };
    }
    invalidatePlayerMatchPositionIndex();
    const payload = serializeV2State(state);
    const json = JSON.stringify(payload);
    queueIndexedDbWrite(json);
    try {
      localStorage.setItem(STORAGE_KEY, json);
      const roundTrip = localStorage.getItem(STORAGE_KEY);
      if (roundTrip !== json) {
        throw new Error("Persistence verification failed after write.");
      }
      lastSaveError = null;
      return { ok: true, bytes: json.length, store: "localStorage" };
    } catch (err) {
      lastSaveError = {
        at: new Date().toISOString(),
        name: err?.name || "Error",
        message: String(err?.message || err),
      };
      // Keep the in-memory edit. IndexedDB is the fallback when leftover fc_data_v1 fills localStorage.
      return { ok: true, degraded: true, pendingDurable: true, store: "indexeddb_pending", error: lastSaveError };
    }
  }

  function getLastSaveError() {
    return lastSaveError;
  }

  function comparePlayerMatchPositionSets(localList, publishedList) {
    const local = Array.isArray(localList) ? localList : [];
    const published = Array.isArray(publishedList) ? publishedList : [];
    const localMap = new Map();
    const publishedMap = new Map();
    for (const row of local) {
      const key = positionRecordKey(row);
      if (key) localMap.set(key, row);
    }
    for (const row of published) {
      const key = positionRecordKey(row);
      if (key) publishedMap.set(key, row);
    }
    const localOnly = [];
    const publishedOnly = [];
    const valueDiffs = [];
    let shared = 0;
    for (const [key, row] of localMap) {
      if (!publishedMap.has(key)) localOnly.push(key);
      else {
        shared += 1;
        const other = publishedMap.get(key);
        if (
          String(row.position ?? "") !== String(other.position ?? "") ||
          String(row.status ?? "") !== String(other.status ?? "") ||
          String(row.teamId ?? "") !== String(other.teamId ?? "") ||
          String(row.source ?? "") !== String(other.source ?? "") ||
          String(row.notes ?? "") !== String(other.notes ?? "")
        ) {
          valueDiffs.push({
            id: key,
            local: {
              position: row.position,
              status: row.status,
              teamId: row.teamId,
              source: row.source,
            },
            published: {
              position: other.position,
              status: other.status,
              teamId: other.teamId,
              source: other.source,
            },
          });
        }
      }
    }
    for (const key of publishedMap.keys()) {
      if (!localMap.has(key)) publishedOnly.push(key);
    }
    return {
      localCount: local.length,
      publishedCount: published.length,
      localUnique: localMap.size,
      publishedUnique: publishedMap.size,
      shared,
      localOnlyCount: localOnly.length,
      publishedOnlyCount: publishedOnly.length,
      valueDiffCount: valueDiffs.length,
      localOnlySample: localOnly.slice(0, 25),
      publishedOnlySample: publishedOnly.slice(0, 25),
      valueDiffSample: valueDiffs.slice(0, 15),
    };
  }

  function formatRevisionLabel(rev) {
    const n = Number(rev);
    if (!Number.isFinite(n) || n <= 0) return "unknown";
    try {
      return new Date(n).toISOString();
    } catch {
      return String(rev);
    }
  }

  /**
   * Phase 8.2 read-only dataset reconciliation preview (local vs published).
   * Never mutates localStorage, data.json, or Firebase.
   */
  function buildDatasetReconciliationPreview(localState, publishedState, opts = {}) {
    const api = typeof globalThis !== "undefined" ? globalThis.Phase82Reconciliation : null;
    if (!api || typeof api.buildDatasetReconciliationPreview !== "function") {
      throw new Error("Phase82Reconciliation library not loaded");
    }
    return api.buildDatasetReconciliationPreview(localState || state, publishedState, opts);
  }

  async function buildDatasetReconciliationAgainstDataJson(opts = {}) {
    const local = opts.localState || state;
    let published = opts.publishedState || opts.dataJson || null;
    if (!published) {
      published = await fetchPublishedDataFromJson();
    }
    // Deep-clone inputs so preview work cannot mutate live state / fetched objects.
    const localCopy = JSON.parse(JSON.stringify(local || {}));
    const publishedCopy = JSON.parse(JSON.stringify(published || {}));
    const preview = buildDatasetReconciliationPreview(localCopy, publishedCopy, {
      capturedAt: opts.capturedAt || new Date().toISOString(),
    });
    return preview;
  }

  function phase83aApi() {
    const api = typeof globalThis !== "undefined" ? globalThis.Phase83aMatchRecovery : null;
    if (!api || typeof api.buildMatchRecoveryPreview !== "function") {
      throw new Error("Phase83aMatchRecovery library not loaded");
    }
    return api;
  }

  function phase83bApi() {
    const api = typeof globalThis !== "undefined" ? globalThis.Phase83bProvenanceAudit : null;
    if (!api || typeof api.buildProvenanceAudit !== "function") {
      throw new Error("Phase83bProvenanceAudit library not loaded");
    }
    return api;
  }

  function phase83cApi() {
    const api = typeof globalThis !== "undefined" ? globalThis.Phase83cSourceConflictResolution : null;
    if (!api || typeof api.buildSourceConflictResolutionPreview !== "function") {
      throw new Error("Phase83cSourceConflictResolution library not loaded");
    }
    return api;
  }

  /** Phase 8.3C read-only source conflict resolution preview. */
  async function buildSourceConflictResolutionPreviewAgainstDataJson(opts = {}) {
    const api = phase83cApi();
    const local = opts.localState || state;
    let published = opts.publishedState || opts.dataJson || null;
    if (!published) published = await fetchPublishedDataFromJson();
    const localCopy = JSON.parse(JSON.stringify(local || {}));
    const publishedCopy = JSON.parse(JSON.stringify(published || {}));
    return api.buildSourceConflictResolutionPreview(localCopy, publishedCopy, {
      capturedAt: opts.capturedAt || new Date().toISOString(),
      localSourceName: opts.localSourceName || "fc_data_v1",
    });
  }

  /**
   * Phase 8.3C apply: source lineup→manual only.
   * Requires backupAck + confirmed. Never writes Firebase/data.json.
   * Does not bump revision solely for appearance — touchRevision still runs on successful save
   * (normal Admin save behaviour); backup preserves pre-apply revision for rollback.
   */
  async function applySelectedSourceConflictResolutions(opts = {}) {
    const api = phase83cApi();
    const {
      selectedIds = [],
      backupAck = false,
      confirmed = false,
      previewFingerprint = null,
      datasetFingerprintAtPreview = null,
      backupMeta = null,
      dryRun = false,
      publishedState = null,
    } = opts;

    let published = publishedState || opts.dataJson || null;
    if (!published) published = await fetchPublishedDataFromJson();

    const beforeClone = clone(state);
    const operationId = opts.operationId || `source-resolve-${Date.now()}`;
    const at = new Date().toISOString();

    const result = api.applySourceConflictResolutions(state, published, {
      selectedIds,
      backupAck,
      confirmed,
      previewFingerprint,
      datasetFingerprintAtPreview,
      dryRun,
      operationId,
      at,
    });
    if (!result.ok) return result;
    if (dryRun) return result;

    const prevState = state;
    state = result.nextState;
    invalidatePlayerMatchPositionIndex();
    touchRevision();
    const saved = save();
    if (!saved.ok) {
      state = prevState;
      invalidatePlayerMatchPositionIndex();
      return {
        ok: false,
        error: "save_failed",
        message: saved.error?.message || "localStorage save failed — local dataset rolled back",
        operationId,
        at,
        backupMeta,
      };
    }

    const verification = api.verifySourceConflictResolutions(
      beforeClone,
      state,
      result.updated.map((u) => u.id),
      published,
    );

    const log = api.buildSourceConflictResolutionLog({
      operationId,
      at,
      backupFilename: backupMeta?.filename || null,
      backupChecksum: backupMeta?.checksum || null,
      backupRevisionPreserved: backupMeta?.revisionPreserved ?? true,
      localRevisionBefore: beforeClone.dataRevision ?? null,
      previewFingerprint,
      selected: selectedIds,
      updated: result.updated,
      skipped: result.skipped,
      verification,
    });

    return {
      ok: verification.ok,
      operationId,
      at,
      updated: result.updated,
      skipped: result.skipped,
      before: result.before,
      after: {
        revision: state.dataRevision ?? null,
        positions: (state.playerMatchPositions || []).length,
        matches: (state.matches || []).length,
      },
      verification,
      log,
      error: verification.ok ? null : "verification_failed",
      publishedUnchanged: true,
      firebaseWrite: false,
    };
  }

  /**
   * Phase 8.3B read-only provenance/conflict audit. Uses isolated clones only.
   */
  async function buildProvenanceAuditAgainstDataJson(opts = {}) {
    const api = phase83bApi();
    const local = opts.localState || state;
    let published = opts.publishedState || opts.dataJson || null;
    if (!published) published = await fetchPublishedDataFromJson();
    const localCopy = JSON.parse(JSON.stringify(local || {}));
    const publishedCopy = JSON.parse(JSON.stringify(published || {}));
    return api.buildProvenanceAudit(localCopy, publishedCopy, {
      capturedAt: opts.capturedAt || new Date().toISOString(),
      localSourceName: opts.localSourceName || "fc_data_v1",
      artifactIndex: opts.artifactIndex || [],
      phase82LocalMatchIds: opts.phase82LocalMatchIds || [],
      phase82LocalPositionIds: opts.phase82LocalPositionIds || new Set(),
      gitMatchIds: opts.gitMatchIds || [],
      phase83aRecoveryLogFound: Boolean(opts.phase83aRecoveryLogFound),
    });
  }

  /**
   * Phase 8.3A — read-only match recovery preview (matches only).
   * Uses isolated clones; never mutates localStorage / data.json / Firebase.
   */
  async function buildMatchRecoveryPreviewAgainstDataJson(opts = {}) {
    const api = phase83aApi();
    const local = opts.localState || state;
    let published = opts.publishedState || opts.dataJson || null;
    if (!published) published = await fetchPublishedDataFromJson();
    const localCopy = JSON.parse(JSON.stringify(local || {}));
    const publishedCopy = JSON.parse(JSON.stringify(published || {}));
    return api.buildMatchRecoveryPreview(localCopy, publishedCopy, {
      capturedAt: opts.capturedAt || new Date().toISOString(),
    });
  }

  /**
   * Exact local backup for match recovery. Does not mutate live state or bump dataRevision.
   */
  function exportExactLocalBackupForRecovery(opts = {}) {
    const api = phase83aApi();
    if (!state) throw new Error("No local state to export");
    const exportedAt = new Date().toISOString();
    const payload = clone(state);
    // Preserve exact revision — never substitute Date.now() for an existing revision.
    if (state.dataRevision != null) payload.dataRevision = state.dataRevision;
    const kind = opts.kind || "fc_data_v1-match-recovery-backup";
    const jsonBody = JSON.stringify(payload);
    const checksum = api.simpleChecksum(jsonBody);
    payload._backupMeta = {
      kind,
      phase: "8.3A",
      exportedAt,
      sourceRevision: state.dataRevision ?? null,
      revisionPreserved: true,
      playerCount: (state.players || []).length,
      matchCount: (state.matches || []).length,
      teamCount: (state.teams || []).length,
      positionCount: (state.playerMatchPositions || []).length,
      checksum,
      storageBytes: estimateSerializedStateBytes(state),
      fingerprint: api.datasetFingerprint(state),
    };
    const json = JSON.stringify(payload, null, 2);
    const parsed = JSON.parse(json);
    const check = validateImportPayload(parsed);
    if (!check.ok) throw new Error(`Backup validation failed: ${check.errors.join("; ")}`);
    const expected = {
      players: (state.players || []).length,
      matches: (state.matches || []).length,
      teams: (state.teams || []).length,
      positions: (state.playerMatchPositions || []).length,
      revision: state.dataRevision ?? null,
    };
    if (
      check.preview.players !== expected.players ||
      check.preview.matches !== expected.matches ||
      check.preview.teams !== expected.teams ||
      check.preview.playerMatchPositions !== expected.positions
    ) {
      throw new Error("Backup counts do not match live local dataset");
    }
    // Confirm live state untouched (no revision bump from backup alone).
    return {
      json,
      meta: payload._backupMeta,
      preview: check.preview,
      filename: opts.filename || `fc_data_v1-match-recovery-backup-${exportedAt.replace(/[:.]/g, "-")}.json`,
      checksum,
      liveRevisionUnchanged: true,
    };
  }

  /**
   * Apply selected published-only matches into local state.
   * Requires backupAck + confirmed. Never writes Firebase or data.json.
   * Never modifies playerMatchPositions / players / teams.
   */
  async function applySelectedMatchRecovery(opts = {}) {
    const api = phase83aApi();
    const {
      selectedIds = [],
      backupAck = false,
      confirmed = false,
      previewFingerprint = null,
      backupMeta = null,
      dryRun = false,
      publishedState = null,
    } = opts;

    let published = publishedState || opts.dataJson || null;
    if (!published) published = await fetchPublishedDataFromJson();

    const beforeClone = clone(state);
    const operationId = opts.operationId || `match-recovery-${Date.now()}`;
    const at = new Date().toISOString();

    const result = api.applyMatchCatalogRecovery(state, published, {
      selectedIds,
      backupAck,
      confirmed,
      previewFingerprint,
      dryRun,
      operationId,
      at,
    });

    if (!result.ok) return result;
    if (dryRun) return result;

    const prevState = state;
    state = result.nextState;
    for (const id of result.restored || []) untombstone("matches", id);
    touchRevision();
    const saved = save();
    if (!saved.ok) {
      state = prevState;
      invalidatePlayerMatchPositionIndex();
      return {
        ok: false,
        error: "save_failed",
        message: saved.error?.message || "localStorage save failed — local dataset rolled back",
        operationId,
        at,
        backupMeta,
      };
    }

    const verification = api.verifyMatchCatalogRecovery(
      beforeClone,
      state,
      result.restored,
      published,
    );

    const log = api.buildMatchRecoveryLog({
      operationId,
      at,
      publishedRevision: published?.dataRevision ?? null,
      publishedChecksum: api.simpleChecksum(
        JSON.stringify({
          rev: published?.dataRevision,
          matchIds: (published?.matches || []).map((m) => m.id).sort(),
        }),
      ),
      localRevisionBefore: beforeClone.dataRevision ?? null,
      localChecksumBefore: api.simpleChecksum(JSON.stringify(beforeClone)),
      before: result.before,
      after: {
        revision: state.dataRevision ?? null,
        matches: (state.matches || []).length,
        players: (state.players || []).length,
        teams: (state.teams || []).length,
        positions: (state.playerMatchPositions || []).length,
      },
      selected: selectedIds,
      restored: result.restored,
      skipped: result.skipped,
      backupFilename: backupMeta?.filename || null,
      backupChecksum: backupMeta?.checksum || null,
      backupRevisionPreserved: backupMeta?.revisionPreserved ?? true,
      verification,
    });

    return {
      ok: verification.ok,
      operationId,
      at,
      restored: result.restored,
      skipped: result.skipped,
      before: result.before,
      after: log.localAfter,
      verification,
      log,
      error: verification.ok ? null : "verification_failed",
      publishedUnchanged: true,
      firebaseWrite: false,
    };
  }

  /**
   * Read-only publish/sync status. Never writes Firebase or local data.
   */
  async function buildPublishSyncStatus(opts = {}) {
    const local = opts.localState || state;
    const localRev = local?.dataRevision ?? 0;
    const localPos = (local?.playerMatchPositions || []).length;
    const result = {
      checkedAt: new Date().toISOString(),
      local: {
        revision: localRev,
        revisionLabel: formatRevisionLabel(localRev),
        positions: localPos,
        players: (local?.players || []).length,
        matches: (local?.matches || []).length,
        storage: getStorageSafetyStatus({ bytes: estimateSerializedStateBytes(local) }),
      },
      dataJson: { available: false, revision: null, positions: null, error: null },
      firebase: { available: false, revision: null, positions: null, error: null },
      positionDiffVsJson: null,
      verdict: "unknown",
      messages: [],
    };

    let jsonData = opts.dataJson || null;
    if (!jsonData) {
      try {
        jsonData = await fetchPublishedDataFromJson();
      } catch (err) {
        result.dataJson.error = String(err?.message || err);
      }
    }
    if (jsonData) {
      result.dataJson = {
        available: true,
        revision: jsonData.dataRevision ?? 0,
        revisionLabel: formatRevisionLabel(jsonData.dataRevision),
        positions: (jsonData.playerMatchPositions || []).length,
        players: (jsonData.players || []).length,
        matches: (jsonData.matches || []).length,
        error: null,
      };
      result.positionDiffVsJson = comparePlayerMatchPositionSets(
        local?.playerMatchPositions,
        jsonData.playerMatchPositions,
      );
    }

    if (opts.skipFirebase) {
      result.firebase.error = "skipped";
    } else {
      try {
        const fb = await fetchPublishedFromFirebase();
        if (fb) {
          result.firebase = {
            available: true,
            revision: fb.dataRevision ?? 0,
            revisionLabel: formatRevisionLabel(fb.dataRevision),
            positions: (fb.playerMatchPositions || []).length,
            players: (fb.players || []).length,
            matches: (fb.matches || []).length,
            error: null,
          };
        } else {
          result.firebase.error = "Firebase published doc unavailable or not configured";
        }
      } catch (err) {
        result.firebase.error = String(err?.message || err);
      }
    }

    const jsonRev = result.dataJson.available ? result.dataJson.revision || 0 : null;
    const fbRev = result.firebase.available ? result.firebase.revision || 0 : null;
    const diff = result.positionDiffVsJson;

    if (diff && diff.localOnlyCount === 0 && diff.publishedOnlyCount === 0 && diff.valueDiffCount === 0) {
      if (jsonRev != null && localRev === jsonRev) {
        result.verdict = "local_matches_data_json";
        result.messages.push("Local playerMatchPositions match data.json (IDs and compared fields).");
      } else {
        result.verdict = "positions_match_revisions_differ";
        result.messages.push(
          "Position records match data.json, but dataRevision values differ — do not treat as fully identical publish state.",
        );
      }
    } else if (diff && localRev > (jsonRev || 0) && diff.localOnlyCount > 0) {
      result.verdict = "local_ahead_of_data_json";
      result.messages.push(
        `Local has ${diff.localOnlyCount} position id(s) not in data.json — likely unpublished local edits.`,
      );
    } else if (diff && (jsonRev || 0) > localRev && diff.publishedOnlyCount > 0) {
      result.verdict = "data_json_ahead_of_local";
      result.messages.push(
        `data.json has ${diff.publishedOnlyCount} position id(s) not in local — local may be outdated or reset.`,
      );
    } else if (diff) {
      result.verdict = "divergent";
      result.messages.push(
        `Position sets diverge (localOnly ${diff.localOnlyCount}, publishedOnly ${diff.publishedOnlyCount}, valueDiff ${diff.valueDiffCount}). Counts alone are not proof of equality.`,
      );
    } else {
      result.verdict = "unknown";
      result.messages.push("Could not compare against data.json.");
    }

    if (fbRev != null && jsonRev != null && fbRev !== jsonRev) {
      result.messages.push(
        `Firebase revision (${fbRev}) differs from data.json revision (${jsonRev}) — publish paths may be out of sync.`,
      );
    }
    if (result.firebase.error && result.firebase.error !== "skipped") {
      result.messages.push(`Firebase read-only check: ${result.firebase.error}`);
    }
    return result;
  }

  function validateImportPayload(parsed) {
    const errors = [];
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, errors: ["Backup is not a JSON object."], preview: null };
    }
    const requiredArrays = ["leagues", "teams", "players"];
    for (const key of requiredArrays) {
      if (parsed[key] != null && !Array.isArray(parsed[key])) errors.push(`Field "${key}" must be an array.`);
    }
    if (!Array.isArray(parsed.teams) || !Array.isArray(parsed.players)) {
      errors.push("A v2 dataset must include teams[] and players[].");
    }
    const legacy = isLegacyV1Payload(parsed);
    if (legacy) {
      errors.push("Legacy v1 / match-era datasets cannot be imported directly. Use the controlled v1-to-v2 migration workflow.");
    }
    if (errors.length) return { ok: false, errors, preview: null, legacy };
    let transferItems = 0;
    for (const block of parsed.transfers || []) {
      for (const key of TRANSFER_LIST_KEYS) transferItems += (block?.[key] || []).length;
    }
    const preview = {
      schemaVersion: parsed.version ?? SCHEMA_VERSION,
      dataRevision: parsed.dataRevision ?? 0,
      revisionLabel: formatRevisionLabel(parsed.dataRevision),
      leagues: (parsed.leagues || []).length,
      teams: (parsed.teams || []).length,
      players: (parsed.players || []).length,
      transfers: (parsed.transfers || []).length,
      transferItems,
      storageBytes: JSON.stringify(parsed).length,
      hasBackupMeta: Boolean(parsed._backupMeta),
      exportedAt: parsed._backupMeta?.exportedAt || null,
      legacy: false,
    };
    return { ok: true, errors: [], preview, legacy: false };
  }

  function exportBackupJson() {
    if (!state) throw new Error("No local state to export");
    const exportedAt = new Date().toISOString();
    const payload = {
      ...serializeV2State(state),
      dataRevision: state.dataRevision ?? Date.now(),
      _backupMeta: {
        kind: "fc_data_v2-backup",
        exportedAt,
        sourceRevision: state.dataRevision ?? 0,
        playerCount: (state.players || []).length,
        teamCount: (state.teams || []).length,
        storageBytes: estimateSerializedStateBytes(serializeV2State(state)),
      },
    };
    const json = JSON.stringify(payload, null, 2);
    // Verify parse round-trip before claiming success.
    const parsed = JSON.parse(json);
    const check = validateImportPayload(parsed);
    if (!check.ok) throw new Error(`Backup validation failed: ${check.errors.join("; ")}`);
    return { json, meta: payload._backupMeta, preview: check.preview };
  }

  function exportJson() {
    const payload = { ...serializeV2State(state), dataRevision: Date.now() };
    delete payload._backupMeta;
    return JSON.stringify(payload, null, 2);
  }

  function importJson(text, options = {}) {
    const parsed = JSON.parse(text);
    const check = validateImportPayload(parsed);
    if (!check.ok) throw new Error(check.errors.join(" "));
    if (options.previewOnly) return { ok: true, preview: check.preview, parsed };
    if (options.requireConfirm && !options.confirmed) {
      return { ok: false, error: "confirmation_required", preview: check.preview };
    }
    const previous = state ? clone(serializeV2State(state)) : null;
    const clean = stripMatchEraFields({ ...parsed });
    delete clean._backupMeta;
    state = mergeState(seedSnapshot ?? buildStateFromSeed(clean), clean);
    invalidatePlayerMatchPositionIndex();
    ensureLeagueStadiums();
    touchRevision();
    const saved = save();
    if (!saved.ok && previous) {
      state = attachRuntimeCompatArrays(previous);
    }
    if (!saved.ok) {
      throw new Error(
        `Import merged in memory but localStorage save failed: ${saved.error?.message || "quota or privacy error"}. Export a backup immediately if possible.`,
      );
    }
    return { ok: true, preview: check.preview, state };
  }

  function replaceArray(target, next) {
    target.length = 0;
    target.push(...next);
  }

  function pickState(publishedBase, saved, options = {}) {
    if (!saved) return clone(publishedBase);
    const pubRev = publishedBase.dataRevision ?? 0;
    const savedRev = saved.dataRevision ?? 0;
    // Admin always prefers localStorage; public site uses revision unless preferLocal.
    if (isLegacyV1Payload(saved)) return clone(publishedBase);
    if (options.preferLocal || savedRev > pubRev) return mergeState(publishedBase, saved);
    return clone(publishedBase);
  }

  function collectLeagueStadiumsFromCatalog(leagueId) {
    const names = new Set();
    for (const t of state.teams ?? []) {
      if (t.leagueId !== leagueId) continue;
      const s = String(t.stadium ?? "").trim();
      if (s && s !== "—") names.add(s);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  /** Seed leagueStadiums from team/match data when a league has no list yet. */
  function ensureLeagueStadiums(opts = {}) {
    if (!state) return;
    if (!state.leagueStadiums) state.leagueStadiums = {};
    let dirty = false;
    for (const league of state.leagues ?? []) {
      const id = league.id;
      const existing = state.leagueStadiums[id];
      if (Array.isArray(existing) && existing.length) continue;
      if (id === "worldcup") {
        state.leagueStadiums[id] = defaultWorldCupStadiums();
        dirty = true;
        continue;
      }
      const seeded = collectLeagueStadiumsFromCatalog(id);
      if (seeded.length) {
        state.leagueStadiums[id] = seeded;
        dirty = true;
      } else if (!Array.isArray(existing)) {
        state.leagueStadiums[id] = [];
        dirty = true;
      }
    }
    if (dirty && !isPublicSite() && opts.persist !== false) save();
  }

  function adoptPublishedPublicState(publishedMerged) {
    state = attachRuntimeCompatArrays(stripMatchEraFields(clone(publishedMerged)));
    state.matches = [];
    state.playerMatchPositions = [];
    state.miniStandings = [];
    state.topScorers = [];
    ensureLeagueStadiums({ persist: false });
  }

  function init(seed) {
    seedSnapshot = buildStateFromSeed(seed);
    // Public pages wait for data.json so leftover admin localStorage cannot win first paint.
    const saved = isPublicSite() ? null : loadFromStorage();
    state = pickState(seedSnapshot, saved, { preferLocal: !isPublicSite() });
    ensureLeagueStadiums({ persist: false });
    return state;
  }

  async function bootstrapSeed(seed, arrays, options = {}) {
    const builtIn = buildStateFromSeed(seed);
    seedSnapshot = clone(builtIn);
    const publicSite = isPublicSite();
    const saved = publicSite ? null : await loadSavedState();
    const pickOpts = { preferLocal: !publicSite };
    state = pickState(seedSnapshot, saved, pickOpts);
    if (arrays) hydrateInPlace(arrays);
    ensureLeagueStadiums({ persist: false });

    const published = await fetchPublishedData();
    if (published) {
      seedSnapshot = mergeState(builtIn, published);
      if (publicSite) {
        // Always show the published catalog. Local admin copies must not hide a newer data.json.
        adoptPublishedPublicState(seedSnapshot);
      } else {
        const savedNow = await loadSavedState();
        if (!savedNow) {
          state = pickState(seedSnapshot, null, pickOpts);
          ensureLeagueStadiums({ persist: false });
          save();
          await flushPersist();
        } else {
          state = pickState(seedSnapshot, savedNow, pickOpts);
        }
        if (options.preferPublishedCatalog !== false && isPublicSite()) {
          applyPublishedCatalog(seedSnapshot);
        }
        ensureLeagueStadiums({ persist: Boolean(savedNow) });
      }
      if (arrays) hydrateInPlace(arrays);
      global.document?.dispatchEvent(new CustomEvent("fc-data-updated"));
    } else if (publicSite) {
      const fallback = loadFromStorage();
      if (fallback) {
        state = pickState(seedSnapshot, fallback, { preferLocal: true });
        if (arrays) hydrateInPlace(arrays);
      }
      global.document?.dispatchEvent(new CustomEvent("fc-data-missing"));
      console.warn(
        "Squad Central: data.json was not loaded. MSL squads, logos, and fixtures need a local server (not file://).",
      );
    }
    ensureLeagueStadiums({ persist: !publicSite && Boolean(await loadSavedState()) });
    return state;
  }

  function hydrateInPlace(arrays) {
    if (!state) return;
    if (arrays.teams) replaceArray(arrays.teams, state.teams);
    if (arrays.players) replaceArray(arrays.players, state.players);
    if (arrays.matches) replaceArray(arrays.matches, state.matches ?? []);
    if (arrays.miniStandings) replaceArray(arrays.miniStandings, state.miniStandings ?? []);
    if (arrays.topScorers) replaceArray(arrays.topScorers, state.topScorers ?? []);
    if (arrays.transfers) replaceArray(arrays.transfers, state.transfers);
  }

  function preferNonPlaceholder(value, fallback) {
    const s = String(value ?? "").trim();
    if (s && s !== "—") return value;
    return fallback;
  }

  /** Keep admin-edited player fields when merging published catalog. */
  function mergePlayerDetails(published, local) {
    if (!local) return clone(published);
    const out = clone(published);
    out.name = preferNonPlaceholder(local.name, out.name);
    if (local.number != null && local.number !== "") out.number = local.number;
    out.pos = preferNonPlaceholder(local.pos, out.pos);
    out.role = preferNonPlaceholder(local.role, out.role);
    out.club = preferNonPlaceholder(local.club, out.club);
    out.nationality = preferNonPlaceholder(local.nationality, out.nationality);
    out.flag = preferNonPlaceholder(local.flag, out.flag);
    if (local.captain != null) out.captain = local.captain;
    if (local.sortOrder != null) out.sortOrder = local.sortOrder;
    if (local.instagram != null && String(local.instagram).trim()) out.instagram = String(local.instagram).trim();
    else if (local.instagram === "" || local.instagram === null) delete out.instagram;
    if (local.instagramNone && !out.instagram) out.instagramNone = true;
    else delete out.instagramNone;
    if (local.displayLastName != null) {
      const label = String(local.displayLastName ?? "").trim().slice(0, 20);
      if (label) out.displayLastName = label;
      else delete out.displayLastName;
    }
    if (
      Object.prototype.hasOwnProperty.call(local, "secondaryRoles") ||
      Object.prototype.hasOwnProperty.call(local, "secondaryPositions")
    ) {
      const secondary = normalizeSecondaryPositions(local.secondaryRoles ?? local.secondaryPositions, out.role);
      if (secondary.length) out.secondaryRoles = secondary;
      else delete out.secondaryRoles;
      delete out.secondaryPositions;
    } else {
      applyPlayerSecondaryPositions(out);
    }
    if (Object.prototype.hasOwnProperty.call(local, "positionCounts")) {
      const counts = normalizePositionCounts(local.positionCounts);
      if (Object.keys(counts).length) out.positionCounts = counts;
      else delete out.positionCounts;
    }
    return out;
  }

  /** Keep admin-edited team fields (formation, stadium, etc.) when merging published catalog. */
  function mergeTeamDetails(published, local) {
    if (!local) return clone(published);
    const out = clone(published);
    for (const key of ["name", "city", "coach", "stadium", "formation", "logo"]) {
      out[key] = preferNonPlaceholder(local[key], out[key]);
    }
    if (local.colors?.length) out.colors = clone(local.colors);
    if (local.kits && typeof local.kits === "object") out.kits = clone(local.kits);
    else if (Object.prototype.hasOwnProperty.call(local, "kits") && !local.kits) delete out.kits;
    if (local.group) out.group = local.group;
    if (local.squadDepth) out.squadDepth = clone(local.squadDepth);
    if (Array.isArray(local.ssPosEventIds)) {
      const ids = [...new Set(local.ssPosEventIds.map((id) => String(id || "").trim()).filter((id) => /^\d{4,}$/.test(id)))];
      if (ids.length) out.ssPosEventIds = ids;
      else delete out.ssPosEventIds;
    }
    if (local.nationalDuty?.length) out.nationalDuty = clone(local.nationalDuty);
    else if (Array.isArray(local.nationalDuty)) out.nationalDuty = [];
    if (local.sortOrder != null) out.sortOrder = local.sortOrder;
    return out;
  }

  /** Keep admin-edited scores, goals, and lineups when merging a published fixture row. */
  function mergeFixtureDetails(published, local) {
    if (!local) return clone(published);
    const pub = clone(published);
    const loc = local;
    if (loc.score) pub.score = clone(loc.score);
    pub.time = preferNonPlaceholder(loc.time, pub.time);
    pub.stadium = preferNonPlaceholder(loc.stadium, pub.stadium);
    if (loc.formation?.length) pub.formation = clone(loc.formation);
    if (loc.formationVerification) pub.formationVerification = clone(loc.formationVerification);
    if (loc.tacticalFormations) pub.tacticalFormations = clone(loc.tacticalFormations);
    if (loc.goalEvents?.length) pub.goalEvents = clone(loc.goalEvents);
    else if (!pub.goalEvents?.length) pub.goalEvents = [];
    if (loc.lineups) pub.lineups = clone(loc.lineups);
    if (loc.scorers?.length) pub.scorers = clone(loc.scorers);
    if (loc.status) pub.status = loc.status;
    if (loc.entryReview) pub.entryReview = clone(loc.entryReview);
    if (loc.sofaScoreEventId) pub.sofaScoreEventId = String(loc.sofaScoreEventId);
    if (loc.fbrefMatchId) pub.fbrefMatchId = String(loc.fbrefMatchId);
    return pub;
  }

  /** Teams/players from data.json; fixture rows merge in local admin edits (goals, lineups, scores). */
  function applyPublishedCatalog(published) {
    if (!state || !published) return;
    const saved = loadFromStorage();
    const localTeamsSource = saved?.teams?.length ? saved.teams : state.teams;
    const localPlayersSource = saved?.players?.length ? saved.players : state.players;
    const localTeamsById = new Map(localTeamsSource.map((t) => [t.id, t]));
    const localPlayersById = new Map(localPlayersSource.map((p) => [p.id, p]));
    const pubRev = published.dataRevision ?? 0;
    const savedRev = state.dataRevision ?? 0;

    // Tombstones: ids the admin deleted locally must not be resurrected from data.json.
    const del = emptyTombstones(saved?.deleted ?? state.deleted);
    const delLeagues = new Set(del.leagues);
    const delTeams = new Set(del.teams);
    const delPlayers = new Set(del.players);
    state.deleted = del;
    const teamDeleted = (t) => delTeams.has(t.id) || delLeagues.has(t.leagueId);
    const playerDeleted = (p) => delPlayers.has(p.id) || delTeams.has(p.teamId);

    state.leagues = clone(published.leagues ?? state.leagues).filter((l) => !delLeagues.has(l.id));
    state.heroLeagueTabs = clone(published.heroLeagueTabs ?? state.heroLeagueTabs).filter((id) => !delLeagues.has(id));
    state.leagueUi = clone(published.leagueUi ?? state.leagueUi);
    state.leagueFeatures = clone(published.leagueFeatures ?? state.leagueFeatures ?? {});
    state.leagueStadiums =
      savedRev > pubRev
        ? { ...clone(published.leagueStadiums ?? {}), ...(state.leagueStadiums ?? {}) }
        : { ...(state.leagueStadiums ?? {}), ...clone(published.leagueStadiums ?? {}) };

    const publishedTeams = (published.teams ?? []).filter((pt) => !teamDeleted(pt));
    state.teams = publishedTeams.map((pt) => mergeTeamDetails(pt, localTeamsById.get(pt.id)));
    const mergedTeamIds = new Set(state.teams.map((t) => t.id));
    for (const lt of localTeamsById.values()) {
      if (!mergedTeamIds.has(lt.id) && !teamDeleted(lt)) state.teams.push(clone(lt));
    }

    const publishedPlayers = (published.players ?? []).filter((pp) => !playerDeleted(pp));
    state.players = publishedPlayers.map((pp) => mergePlayerDetails(pp, localPlayersById.get(pp.id)));
    const mergedPlayerIds = new Set(state.players.map((p) => p.id));
    for (const lp of localPlayersById.values()) {
      if (!mergedPlayerIds.has(lp.id) && !playerDeleted(lp)) state.players.push(clone(lp));
    }

    // SquadCentral 2.0: match-era collections stay empty at runtime and are never persisted.
    attachRuntimeCompatArrays(state);
    state.matches = [];
    state.playerMatchPositions = [];
    state.miniStandings = [];
    state.topScorers = [];

    if (savedRev > pubRev) {
      state.transfers = clone(state.transfers);
      state.leagueMeta = slimLeagueMeta({ ...(published.leagueMeta ?? {}), ...state.leagueMeta });
    } else {
      const keepLeague = (x) => !delLeagues.has(x.leagueId);
      state.transfers = clone(published.transfers ?? state.transfers).filter(keepLeague);
      state.leagueMeta = slimLeagueMeta(published.leagueMeta ?? state.leagueMeta);
      if (published.dataRevision != null) state.dataRevision = published.dataRevision;
    }
    ensureLeagueStadiums();
    save();
  }

  function ensurePlayerMatchPositions() {
    if (!Array.isArray(state.playerMatchPositions)) state.playerMatchPositions = [];
    return state.playerMatchPositions;
  }

  function playerMatchPositionId(playerId, matchId) {
    return `${String(playerId)}__${String(matchId)}`;
  }

  /** Auto-tier sources (lose to manual). "fetched" = independent Sofascore position extract. */
  function isAutoPositionSource(source) {
    const s = String(source || "");
    return s === "lineup" || s === "fetched";
  }

  function positionRecordSource(row) {
    return isAutoPositionSource(row?.source) ? "lineup" : "manual";
  }

  function normalizePositionSource(source) {
    const s = String(source || "").trim();
    if (s === "lineup") return "lineup";
    if (s === "fetched") return "fetched";
    return "manual";
  }

  /**
   * Manual rows always beat lineup/fetched rows. Manual can replace auto.
   * Auto can replace auto (prefer incoming when timestamps allow).
   * Fetched records must not be treated as owner-manual.
   */
  function pickMergedPositionRecord(prev, incoming) {
    if (!incoming) return prev || null;
    if (!prev) return incoming;
    const prevSrc = positionRecordSource(prev);
    const nextSrc = positionRecordSource(incoming);
    if (prevSrc === "manual" && nextSrc === "lineup") return prev;
    if (nextSrc === "manual") return incoming;
    if (incoming.updatedAt && (!prev.updatedAt || incoming.updatedAt >= prev.updatedAt)) return incoming;
    return prev;
  }

  function mergePlayerMatchPositions(publishedList, localList) {
    const map = new Map();
    for (const row of publishedList ?? []) {
      if (row?.playerId && row?.matchId) {
        const id = row.id || playerMatchPositionId(row.playerId, row.matchId);
        map.set(id, { ...clone(row), id });
      }
    }
    for (const row of localList ?? []) {
      if (!row?.playerId || !row?.matchId) continue;
      const id = row.id || playerMatchPositionId(row.playerId, row.matchId);
      const incoming = { ...clone(row), id };
      const prev = map.get(id);
      map.set(id, pickMergedPositionRecord(prev, incoming));
    }
    return [...map.values()];
  }

  function normalizePlayerMatchPosition(rec) {
    const playerId = String(rec?.playerId ?? "").trim();
    const matchId = String(rec?.matchId ?? "").trim();
    if (!playerId || !matchId) return null;
    const status = ["played", "dnp", "unknown"].includes(rec.status) ? rec.status : "unknown";
    const position = status === "played" ? String(rec.position ?? "").trim().toUpperCase() : "";
    if (status === "played" && !position) return null;
    return {
      id: playerMatchPositionId(playerId, matchId),
      playerId,
      matchId,
      season: String(rec.season ?? "").trim(),
      teamId: String(rec.teamId ?? "").trim(),
      position,
      status,
      notes: String(rec.notes ?? "").trim(),
      source: normalizePositionSource(rec.source),
      updatedAt: rec.updatedAt || new Date().toISOString(),
    };
  }

  function upsertPlayerMatchPositions(records) {
    const list = ensurePlayerMatchPositions();
    let written = 0;
    for (const raw of records ?? []) {
      const next = normalizePlayerMatchPosition(raw);
      if (!next) continue;
      const i = list.findIndex((row) => row.id === next.id || (row.playerId === next.playerId && row.matchId === next.matchId));
      if (i >= 0) {
        const chosen = pickMergedPositionRecord(list[i], next);
        if (chosen === list[i]) continue;
        list[i] = chosen;
      } else {
        list.push(next);
      }
      written += 1;
    }
    if (written) {
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
    return written;
  }

  function clearClubPlayerMatchPositions(teamId) {
    const id = String(teamId ?? "").trim();
    if (!id) return 0;
    const playerIds = new Set(
      (state.players ?? []).filter((p) => p.teamId === id).map((p) => p.id),
    );
    const before = ensurePlayerMatchPositions();
    const next = before.filter((row) => {
      if (row.teamId === id) return false;
      if (!row.teamId && playerIds.has(row.playerId)) return false;
      return true;
    });
    const removed = before.length - next.length;
    if (removed) {
      state.playerMatchPositions = next;
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
    return removed;
  }

  function removePlayerMatchPosition(playerId, matchId) {
    const id = playerMatchPositionId(playerId, matchId);
    const before = ensurePlayerMatchPositions().length;
    state.playerMatchPositions = ensurePlayerMatchPositions().filter(
      (row) => row.id !== id && !(row.playerId === playerId && row.matchId === matchId),
    );
    if (state.playerMatchPositions.length !== before) {
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
  }

  function sideHasNamedLineupSlots(slots) {
    return (Array.isArray(slots) ? slots : []).some((slot) => String(slot?.name ?? "").trim());
  }

  function matchSideHasNamedLineup(match, teamId) {
    if (!match?.id || !teamId) return false;
    if (teamId === match.homeTeamId) return sideHasNamedLineupSlots(match.lineups?.home);
    if (teamId === match.awayTeamId) return sideHasNamedLineupSlots(match.lineups?.away);
    return false;
  }

  /**
   * Drop auto lineup seeds when the fixture/side no longer has a named XI.
   * Manual / fetched / unknown / DNP rows are kept (only source===lineup removed).
   */
  function clearLineupSeededPositionsForMatch(matchId, { teamId = "" } = {}) {
    if (!matchId) return 0;
    const before = ensurePlayerMatchPositions();
    const next = before.filter((row) => {
      if (row.matchId !== matchId) return true;
      if (row.source !== "lineup") return true;
      if (teamId && row.teamId !== teamId) return true;
      return false;
    });
    const removed = before.length - next.length;
    if (removed) {
      state.playerMatchPositions = next;
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
    return removed;
  }

  /**
   * After an eligible confirmed XI save: keep lineup seeds only for players still in the named slots.
   * Manual rows are never removed. Scope = matchId + optional teamId.
   */
  function pruneLineupSeededPositionsForMatchSide(matchId, teamId, keepPlayerIds) {
    if (!matchId) return 0;
    const keep = keepPlayerIds instanceof Set ? keepPlayerIds : new Set(keepPlayerIds || []);
    const clubId = String(teamId ?? "").trim();
    const before = ensurePlayerMatchPositions();
    const next = before.filter((row) => {
      if (row.matchId !== matchId) return true;
      if (row.source !== "lineup") return true;
      if (clubId && row.teamId !== clubId) return true;
      return keep.has(row.playerId);
    });
    const removed = before.length - next.length;
    if (removed) {
      state.playerMatchPositions = next;
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
    return removed;
  }

  /**
   * Remove lineup-sourced rows for matches/sides with no named XI.
   * Manual and independently fetched (source=fetched) rows are kept.
   * Rows whose matchId is absent are kept (historical seeds; read-path gates stats).
   */
  function clearOrphanLineupMatchPositions() {
    const list = ensurePlayerMatchPositions();
    const matchById = new Map((state.matches ?? []).map((m) => [m.id, m]));
    const next = list.filter((row) => {
      if (row.source !== "lineup") return true;
      const match = matchById.get(row.matchId);
      // Missing fixture ≠ wipe: Admin boot previously deleted 168 EPL MW3 lineup seeds this way.
      if (!match) return true;
      return matchSideHasNamedLineup(match, row.teamId);
    });
    const removed = list.length - next.length;
    if (removed) {
      state.playerMatchPositions = next;
      invalidatePlayerMatchPositionIndex();
      touchRevision();
      save();
    }
    return removed;
  }

  function normPositionName(name) {
    return String(name ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  /** One appearance per player per fixture, derived from saved XIs. Never overwrites manual rows. */
  function clearAllMatchLineups() {
    let cleared = 0;
    for (const match of state.matches ?? []) {
      const homeN = Array.isArray(match?.lineups?.home) ? match.lineups.home.length : 0;
      const awayN = Array.isArray(match?.lineups?.away) ? match.lineups.away.length : 0;
      const formation = Array.isArray(match?.formation) ? match.formation.join("") : "";
      const hasFormation = formation && !/^[\s—\-]*$/.test(formation);
      if (!homeN && !awayN && !hasFormation) continue;
      match.lineups = { home: [], away: [] };
      match.formation = ["—", "—"];
      cleared += 1;
    }
    if (cleared) {
      clearOrphanLineupMatchPositions();
      touchRevision();
      save();
    }
    return cleared;
  }

  function seedPlayerMatchPositionsFromLineups() {
    const list = ensurePlayerMatchPositions();
    const existing = new Set(list.map((row) => row.id || playerMatchPositionId(row.playerId, row.matchId)));
    const added = [];
    for (const match of state.matches ?? []) {
      if (!isFixtureEligibleForLineupAppearances(match)) continue;
      const sides = [
        [match.homeTeamId, match.lineups?.home],
        [match.awayTeamId, match.lineups?.away],
      ];
      const seenInMatch = new Set();
      for (const [teamId, slots] of sides) {
        if (!teamId || !Array.isArray(slots)) continue;
        for (const slot of slots) {
          const tag = String(slot?.tag ?? "").trim().toUpperCase();
          const slotName = normPositionName(slot?.name);
          if (!tag || !slotName) continue;
          const num = String(slot?.number ?? "").trim();
          const roster = (state.players ?? []).filter((p) => p.teamId === teamId);
          const player =
            roster.find((p) => String(p.number) === num && normPositionName(p.name) === slotName) ||
            roster.find((p) => normPositionName(p.name) === slotName) ||
            (state.players ?? []).find(
              (p) => normPositionName(p.name) === slotName && String(p.number) === num,
            );
          if (!player || seenInMatch.has(player.id)) continue;
          seenInMatch.add(player.id);
          const id = playerMatchPositionId(player.id, match.id);
          if (existing.has(id)) continue;
          existing.add(id);
          added.push({
            playerId: player.id,
            matchId: match.id,
            season: String(match.leagueId ?? ""),
            teamId,
            position: tag,
            status: "played",
            notes: "",
            source: "lineup",
          });
        }
      }
    }
    const written = upsertPlayerMatchPositions(added);
    return { added: written, scanned: (state.matches ?? []).length };
  }

  function isPublicSite() {
    return global.document?.body?.dataset?.page !== "admin";
  }

  function getState() {
    return state;
  }

  function getLeagueMeta(leagueId) {
    return state?.leagueMeta?.[leagueId] ?? { nationalDutyFrom: "", nationalDutyUntil: "" };
  }

  function setLeagueMeta(leagueId, patch) {
    if (!state.leagueMeta) state.leagueMeta = {};
    state.leagueMeta[leagueId] = { ...getLeagueMeta(leagueId), ...patch };
    touchRevision();
    save();
  }

  /** One live window for every club. Falls back to the first league that already has dates. */
  function getNationalDutyWindow() {
    const shared = readDutyWindow(state?.nationalDutyWindow);
    if (shared.from || shared.until) return shared;
    for (const meta of Object.values(state?.leagueMeta ?? {})) {
      const window = readDutyWindow(meta);
      if (window.from || window.until) return window;
    }
    return { from: "", until: "" };
  }

  function setNationalDutyWindow(window) {
    const next = readDutyWindow(window);
    state.nationalDutyWindow = next;
    if (!state.leagueMeta) state.leagueMeta = {};
    for (const id of Object.keys(state.leagueMeta)) {
      state.leagueMeta[id] = {
        ...state.leagueMeta[id],
        nationalDutyFrom: next.from,
        nationalDutyUntil: next.until,
      };
    }
    touchRevision();
    save();
    return next;
  }

  /** Create or update a league entry (id/name) plus its accent UI and feature flags. */
  function upsertLeague(league, ui, features) {
    if (!league || !league.id) return;
    const id = league.id;
    untombstone("leagues", id);
    if (!Array.isArray(state.leagues)) state.leagues = [];
    const i = state.leagues.findIndex((l) => l.id === id);
    if (i >= 0) state.leagues[i] = { ...state.leagues[i], id, name: league.name };
    else state.leagues.push({ id, name: league.name });

    if (!Array.isArray(state.heroLeagueTabs)) state.heroLeagueTabs = [];
    if (!state.heroLeagueTabs.includes(id)) state.heroLeagueTabs.push(id);

    if (ui) {
      if (!state.leagueUi) state.leagueUi = {};
      state.leagueUi[id] = { ...state.leagueUi[id], ...ui };
    }
    if (features) {
      if (!state.leagueFeatures) state.leagueFeatures = {};
      state.leagueFeatures[id] = { ...state.leagueFeatures[id], ...features };
    }
    if (!state.leagueMeta) state.leagueMeta = {};
    if (!state.leagueMeta[id]) {
      state.leagueMeta[id] = {
        matchweek: 1,
        dateRange: "Set date range in admin",
        nationalDutyFrom: "",
        nationalDutyUntil: "",
      };
    } else {
      if (state.leagueMeta[id].nationalDutyFrom == null) state.leagueMeta[id].nationalDutyFrom = "";
      if (state.leagueMeta[id].nationalDutyUntil == null) state.leagueMeta[id].nationalDutyUntil = "";
    }
    if (!state.leagueStadiums) state.leagueStadiums = {};
    if (!Array.isArray(state.leagueStadiums[id])) state.leagueStadiums[id] = [];

    touchRevision();
    save();
  }

  /** Remove a league and cascade-delete its teams, players, matches, and tables. */
  function removeLeague(id) {
    if (!id) return;
    const teamIds = (state.teams ?? []).filter((t) => t.leagueId === id).map((t) => t.id);
    const teamIdSet = new Set(teamIds);
    const playerIds = (state.players ?? []).filter((p) => teamIdSet.has(p.teamId)).map((p) => p.id);
    const matchIds = (state.matches ?? []).filter((m) => m.leagueId === id).map((m) => m.id);
    state.leagues = (state.leagues ?? []).filter((l) => l.id !== id);
    state.heroLeagueTabs = (state.heroLeagueTabs ?? []).filter((x) => x !== id);
    if (state.leagueUi) delete state.leagueUi[id];
    if (state.leagueFeatures) delete state.leagueFeatures[id];
    if (state.leagueMeta) delete state.leagueMeta[id];
    if (state.leagueStadiums) delete state.leagueStadiums[id];
    state.teams = (state.teams ?? []).filter((t) => t.leagueId !== id);
    state.players = (state.players ?? []).filter((p) => !teamIdSet.has(p.teamId));
    state.matches = (state.matches ?? []).filter((m) => m.leagueId !== id);
    state.miniStandings = (state.miniStandings ?? []).filter((x) => x.leagueId !== id);
    state.topScorers = (state.topScorers ?? []).filter((x) => x.leagueId !== id);
    state.transfers = (state.transfers ?? []).filter((x) => x.leagueId !== id);
    tombstone("leagues", id);
    tombstone("teams", teamIds);
    tombstone("players", playerIds);
    tombstone("matches", matchIds);
    touchRevision();
    save();
  }

  function setLeagueUi(leagueId, ui) {
    if (!leagueId) return;
    if (!state.leagueUi) state.leagueUi = {};
    state.leagueUi[leagueId] = { ...state.leagueUi[leagueId], ...ui };
    touchRevision();
    save();
  }

  function setLeagueFeatures(leagueId, features) {
    if (!leagueId) return;
    if (!state.leagueFeatures) state.leagueFeatures = {};
    state.leagueFeatures[leagueId] = { ...state.leagueFeatures[leagueId], ...features };
    touchRevision();
    save();
  }

  function getLeagueStadiums(leagueId) {
    ensureLeagueStadiums();
    return clone(state.leagueStadiums?.[leagueId] ?? []);
  }

  function setLeagueStadiums(leagueId, stadiums) {
    if (!leagueId) return;
    if (!state.leagueStadiums) state.leagueStadiums = {};
    const clean = [
      ...new Set(
        (stadiums ?? []).map((s) => String(s).trim()).filter((s) => s && s !== "—"),
      ),
    ].sort((a, b) => a.localeCompare(b));
    state.leagueStadiums[leagueId] = clean;
    touchRevision();
    save();
  }

  function addLeagueStadium(leagueId, name) {
    const n = String(name ?? "").trim();
    if (!n || n === "—") return false;
    const list = getLeagueStadiums(leagueId);
    if (list.includes(n)) return false;
    list.push(n);
    setLeagueStadiums(leagueId, list);
    return true;
  }

  function renameLeagueStadium(leagueId, oldName, newName) {
    const from = String(oldName ?? "").trim();
    const to = String(newName ?? "").trim();
    if (!from || !to || from === to) return false;
    const list = getLeagueStadiums(leagueId);
    const i = list.indexOf(from);
    if (i < 0) return false;
    if (list.includes(to)) return false;
    list[i] = to;
    setLeagueStadiums(leagueId, list);
    for (const m of state.matches ?? []) {
      if (m.leagueId === leagueId && String(m.stadium ?? "").trim() === from) m.stadium = to;
    }
    for (const t of state.teams ?? []) {
      if (t.leagueId === leagueId && String(t.stadium ?? "").trim() === from) t.stadium = to;
    }
    touchRevision();
    save();
    return true;
  }

  function removeLeagueStadium(leagueId, name) {
    const n = String(name ?? "").trim();
    if (!n) return false;
    setLeagueStadiums(
      leagueId,
      getLeagueStadiums(leagueId).filter((s) => s !== n),
    );
    return true;
  }

  function touchRevision() {
    state.dataRevision = Date.now();
  }

  function slugify(s) {
    return String(s)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
  }

  function makePlayerId(teamId, number, name) {
    const n = Number(number);
    const numPart = Number.isFinite(n) && n > 0 ? String(Math.trunc(n)) : "n";
    return `${teamId}_${numPart}_${String(name).replaceAll(" ", "_")}`;
  }

  function upsertTeam(team) {
    const i = state.teams.findIndex((t) => t.id === team.id);
    const prev = i >= 0 ? clone(state.teams[i]) : null;
    if (i >= 0) {
      const merged = { ...state.teams[i], ...team };
      if (Object.prototype.hasOwnProperty.call(team, "kits") && !team.kits) delete merged.kits;
      if (Object.prototype.hasOwnProperty.call(team, "ssPosEventIds")) {
        const ids = [
          ...new Set(
            (Array.isArray(team.ssPosEventIds) ? team.ssPosEventIds : [])
              .map((id) => String(id || "").trim())
              .filter((id) => /^\d{4,}$/.test(id)),
          ),
        ];
        if (ids.length) merged.ssPosEventIds = ids;
        else delete merged.ssPosEventIds;
      }
      state.teams[i] = merged;
    } else {
      if (!team.kits) delete team.kits;
      state.teams.push(team);
    }
    untombstone("teams", team.id);
    touchRevision();
    const result = save();
    if (result && result.ok === false) {
      if (prev && i >= 0) state.teams[i] = prev;
      else if (i < 0) {
        const ni = state.teams.findIndex((t) => t.id === team.id);
        if (ni >= 0) state.teams.splice(ni, 1);
      }
      touchRevision();
      return result;
    }
    return result || { ok: true };
  }

  function removeTeam(teamId) {
    const playerIds = state.players.filter((p) => p.teamId === teamId).map((p) => p.id);
    const matchIds = state.matches.filter((m) => m.homeTeamId === teamId || m.awayTeamId === teamId).map((m) => m.id);
    state.teams = state.teams.filter((t) => t.id !== teamId);
    state.players = state.players.filter((p) => p.teamId !== teamId);
    state.matches = state.matches.filter((m) => m.homeTeamId !== teamId && m.awayTeamId !== teamId);
    tombstone("teams", teamId);
    tombstone("players", playerIds);
    tombstone("matches", matchIds);
    touchRevision();
    save();
  }

  function stripCaptainSuffix(name) {
    return String(name ?? "").replace(/\s*\(C\)\s*$/i, "").trim();
  }

  function playerNameMarksCaptain(name) {
    return /\s*\(C\)\s*$/i.test(String(name ?? "").trim());
  }

  function clearOtherCaptains(teamId, keepPlayerId) {
    if (!teamId) return;
    for (const p of state.players) {
      if (p.teamId !== teamId || p.id === keepPlayerId) continue;
      if (p.captain) delete p.captain;
      if (playerNameMarksCaptain(p.name)) p.name = stripCaptainSuffix(p.name);
    }
  }

  function normalizePlayerCaptainFields(player) {
    const next = { ...player };
    if (playerNameMarksCaptain(next.name)) {
      next.captain = true;
      next.name = stripCaptainSuffix(next.name);
    }
    if (next.captain && next.teamId) clearOtherCaptains(next.teamId, next.id);
    else if (next.captain === false) delete next.captain;
    return next;
  }

  function upsertPlayer(player) {
    const normalized = applyPlayerPositionFields(normalizePlayerCaptainFields(player));
    const i = state.players.findIndex((p) => p.id === normalized.id);
    if (i >= 0) {
      const merged = { ...state.players[i], ...normalized };
      if (Object.prototype.hasOwnProperty.call(normalized, "instagram") && !normalized.instagram) {
        delete merged.instagram;
      }
      if (merged.instagram || normalized.instagramNone === false) delete merged.instagramNone;
      else if (normalized.instagramNone) merged.instagramNone = true;
      if (Object.prototype.hasOwnProperty.call(normalized, "displayLastName")) {
        const label = String(normalized.displayLastName ?? "").trim().slice(0, 20);
        if (label) merged.displayLastName = label;
        else delete merged.displayLastName;
      }
      if (Object.prototype.hasOwnProperty.call(normalized, "number")) {
        const n = Number(normalized.number);
        if (Number.isFinite(n) && n > 0) merged.number = Math.trunc(n);
        else delete merged.number;
      }
      if (Object.prototype.hasOwnProperty.call(player, "positionCounts")) {
        const counts = normalizePositionCounts(player.positionCounts);
        if (Object.keys(counts).length) merged.positionCounts = counts;
        else delete merged.positionCounts;
      }
      if (
        Object.prototype.hasOwnProperty.call(player, "secondaryRoles") ||
        Object.prototype.hasOwnProperty.call(player, "secondaryPositions")
      ) {
        const secondary = normalizeSecondaryPositions(
          player.secondaryRoles ?? player.secondaryPositions,
          merged.role,
        );
        if (secondary.length) merged.secondaryRoles = secondary;
        else delete merged.secondaryRoles;
        delete merged.secondaryPositions;
      }
      if (merged.captain) clearOtherCaptains(merged.teamId, merged.id);
      else if (merged.captain === false) delete merged.captain;
      state.players[i] = applyPlayerPositionFields(merged);
    } else {
      const next = { ...normalized };
      if (!next.instagram) delete next.instagram;
      if (next.instagram || next.instagramNone === false) delete next.instagramNone;
      else if (!next.instagramNone) delete next.instagramNone;
      if (!next.displayLastName) delete next.displayLastName;
      const n = Number(next.number);
      if (!Number.isFinite(n) || n <= 0) delete next.number;
      else next.number = Math.trunc(n);
      if (next.captain) clearOtherCaptains(next.teamId, next.id);
      state.players.push(applyPlayerPositionFields(next));
    }
    untombstone("players", player.id);
    touchRevision();
    save();
  }

  function stripPlayerFromSquadDepth(depth, playerId) {
    if (!depth || !playerId) return depth;
    const next = clone(depth);
    if (Array.isArray(next.goalkeepers)) {
      next.goalkeepers = next.goalkeepers.map((id) => (id === playerId ? "" : id));
    }
    if (Array.isArray(next.slots)) {
      next.slots = next.slots.map((slot) => ({
        ...slot,
        players: (slot.players ?? ["", ""]).map((id) => (id === playerId ? "" : id)),
      }));
    }
    return next;
  }

  /** Strip a player id from every team's saved squadDepth (no position-history writes). */
  function stripPlayerFromAllSquadDepth(playerId) {
    const id = String(playerId ?? "").trim();
    if (!id) return 0;
    let touched = 0;
    for (const team of state.teams ?? []) {
      if (!team?.squadDepth) continue;
      const before = JSON.stringify(team.squadDepth);
      team.squadDepth = stripPlayerFromSquadDepth(team.squadDepth, id);
      if (JSON.stringify(team.squadDepth) !== before) touched += 1;
    }
    return touched;
  }

  function countPlayerMatchPositionsFor(playerId) {
    const id = String(playerId ?? "").trim();
    if (!id) return 0;
    return ensurePlayerMatchPositions().filter((row) => row.playerId === id).length;
  }

  /**
   * Remove player from active roster only.
   * Does NOT delete playerMatchPositions or match lineups.
   * Strips the id from all squadDepth charts.
   */
  function removePlayer(playerId) {
    const id = String(playerId ?? "").trim();
    const positionRecordsKept = countPlayerMatchPositionsFor(id);
    const depthChartsTouched = stripPlayerFromAllSquadDepth(id);
    state.players = state.players.filter((p) => p.id !== id);
    tombstone("players", id);
    touchRevision();
    save();
    return { ok: true, playerId: id, positionRecordsKept, depthChartsTouched };
  }

  /** Canonical played tags (ST is flagged so it can be proposed as CF). */
  const AUDIT_PLAYED_POSITION_TAGS = new Set([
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
  ]);

  function normAuditPlayerName(name) {
    return String(name ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function lineupNameKey(name) {
    return normAuditPlayerName(String(name ?? "").replaceAll("_", " "));
  }

  /**
   * Best-effort parse of makePlayerId(teamId, number, name) = teamId_number_Name_Parts.
   * Returns null when the shape is ambiguous — never invents a player.
   */
  function parseMakePlayerIdShape(playerId, teamIds) {
    const id = String(playerId ?? "").trim();
    if (!id || !id.includes("_")) return null;
    const known = [...(teamIds || [])].sort((a, b) => b.length - a.length);
    let teamId = "";
    let rest = "";
    for (const tid of known) {
      if (id.startsWith(`${tid}_`)) {
        teamId = tid;
        rest = id.slice(tid.length + 1);
        break;
      }
    }
    if (!teamId) {
      const m = id.match(/^([^_]+)_(.+)$/);
      if (!m) return null;
      teamId = m[1];
      rest = m[2];
    }
    const m2 = rest.match(/^([^_]+)_(.+)$/);
    if (!m2) return null;
    const numberRaw = m2[1];
    const number = numberRaw === "n" ? null : Number(numberRaw);
    const name = m2[2].replaceAll("_", " ").trim();
    if (!name) return null;
    return {
      teamId,
      number: Number.isFinite(number) && number > 0 ? Math.trunc(number) : null,
      name,
      nameKey: lineupNameKey(name),
    };
  }

  function findLineupTeamForName(match, nameKey) {
    if (!match || !nameKey) return null;
    const sides = [
      ["home", match.homeTeamId, match.lineups?.home],
      ["away", match.awayTeamId, match.lineups?.away],
    ];
    const hits = [];
    for (const [side, teamId, xi] of sides) {
      if (!teamId || !Array.isArray(xi)) continue;
      if (xi.some((slot) => lineupNameKey(slot?.name) === nameKey)) hits.push({ side, teamId });
    }
    if (hits.length === 1) return hits[0];
    return null;
  }

  function suggestPlayerForOrphanId(orphanId, players, teamIds) {
    const parsed = parseMakePlayerIdShape(orphanId, teamIds);
    if (!parsed) return { candidates: [], confidence: "Low", evidence: "Player id is not a recognisable makePlayerId shape." };
    const list = (players || []).filter((p) => p?.id);
    const byNameNum = list.filter(
      (p) =>
        lineupNameKey(p.name) === parsed.nameKey &&
        (parsed.number == null || Number(p.number) === parsed.number),
    );
    if (byNameNum.length === 1) {
      return {
        candidates: byNameNum,
        confidence: "High",
        evidence: `Exact name${parsed.number != null ? "+shirt" : ""} match to live player ${byNameNum[0].id} (id shape parse only — not current club).`,
        parsed,
      };
    }
    const byName = list.filter((p) => lineupNameKey(p.name) === parsed.nameKey);
    if (byName.length === 1) {
      return {
        candidates: byName,
        confidence: "Medium",
        evidence: `Single live player name match for parsed name "${parsed.name}". Shirt/team not uniquely confirmed.`,
        parsed,
      };
    }
    if (byName.length > 1) {
      return {
        candidates: byName.slice(0, 8),
        confidence: "Low",
        evidence: `Multiple live players share parsed name "${parsed.name}" — manual investigation required.`,
        parsed,
      };
    }
    return {
      candidates: [],
      confidence: "Low",
      evidence: `No live player matches parsed name "${parsed.name}" from orphan id.`,
      parsed,
    };
  }

  /**
   * Non-destructive audit of playerMatchPositions integrity.
   * Does not rewrite or delete records.
   */
  function auditPlayerMatchPositions(opts = {}) {
    const records = opts.records ?? ensurePlayerMatchPositions();
    const players = opts.players ?? state.players ?? [];
    const matches = opts.matches ?? state.matches ?? [];
    const teams = opts.teams ?? state.teams ?? [];
    const playerIds = new Set(players.map((p) => p?.id).filter(Boolean));
    const teamIds = new Set(teams.map((t) => t?.id).filter(Boolean));
    const matchById = new Map(matches.map((m) => [m.id, m]));
    const teamById = new Map(teams.map((t) => [t.id, t]));
    const playerById = new Map(players.map((p) => [p.id, p]));
    const issues = [];
    const seen = new Map();
    const attentionIds = new Set();
    let validRecords = 0;

    for (const row of records ?? []) {
      const playerId = String(row?.playerId ?? "").trim();
      const matchId = String(row?.matchId ?? "").trim();
      const teamId = String(row?.teamId ?? "").trim();
      const status = String(row?.status ?? "").trim().toLowerCase();
      const position = String(row?.position ?? "").trim().toUpperCase();
      const recordId = String(row?.id || (playerId && matchId ? playerMatchPositionId(playerId, matchId) : "")).trim();
      const match = matchId ? matchById.get(matchId) : null;
      const player = playerId ? playerById.get(playerId) : null;
      const team = teamId ? teamById.get(teamId) : null;
      const home = match ? teamById.get(match.homeTeamId) : null;
      const away = match ? teamById.get(match.awayTeamId) : null;
      const base = {
        recordId,
        playerId,
        matchId,
        teamId,
        status,
        position,
        source: row?.source === "lineup" ? "lineup" : "manual",
        notes: String(row?.notes ?? ""),
        updatedAt: row?.updatedAt || "",
        season: String(row?.season ?? ""),
        playerName: player?.name || "",
        teamName: team?.name || "",
        matchday: match ? String(match.matchday ?? "") : "",
        matchTime: match ? String(match.time ?? "") : "",
        homeTeamId: match?.homeTeamId || "",
        awayTeamId: match?.awayTeamId || "",
        homeTeamName: home?.name || "",
        awayTeamName: away?.name || "",
        record: clone(row),
      };
      const rowIssues = [];

      if (!playerId) rowIssues.push({ type: "missing_player_id", ...base });
      else if (!player) {
        const orphan = suggestPlayerForOrphanId(playerId, players, teamIds);
        rowIssues.push({
          type: "missing_player",
          ...base,
          orphanSuspect: Boolean(orphan.parsed),
          orphanParsed: orphan.parsed || null,
          orphanCandidates: (orphan.candidates || []).map((p) => ({ id: p.id, name: p.name, teamId: p.teamId, number: p.number })),
          orphanConfidence: orphan.confidence,
          orphanEvidence: orphan.evidence,
        });
        if (orphan.parsed) {
          rowIssues.push({
            type: "orphan_player_ref",
            ...base,
            orphanSuspect: true,
            orphanParsed: orphan.parsed,
            orphanCandidates: (orphan.candidates || []).map((p) => ({ id: p.id, name: p.name, teamId: p.teamId, number: p.number })),
            orphanConfidence: orphan.confidence,
            orphanEvidence: orphan.evidence,
          });
        }
      }

      if (!matchId) rowIssues.push({ type: "missing_match_id", ...base });
      else if (!match) rowIssues.push({ type: "missing_match", ...base });

      if (!teamId) rowIssues.push({ type: "ambiguous_club", ...base });
      else if (!team) rowIssues.push({ type: "invalid_team", ...base });
      else if (match && match.homeTeamId !== teamId && match.awayTeamId !== teamId) {
        rowIssues.push({ type: "mismatched_club_fixture", ...base });
      }

      if (status === "played") {
        if (!position) rowIssues.push({ type: "played_without_position", ...base });
        else if (!AUDIT_PLAYED_POSITION_TAGS.has(position)) {
          rowIssues.push({ type: "invalid_position", ...base });
          rowIssues.push({ type: "invalid_position_tag", ...base });
        }
      } else if (status && !["played", "dnp", "unknown"].includes(status)) {
        rowIssues.push({ type: "invalid_status", ...base });
      }

      if (playerId && matchId) {
        const key = `${playerId}__${matchId}`;
        if (seen.has(key)) {
          rowIssues.push({
            type: "duplicate_player_match",
            ...base,
            duplicateOf: seen.get(key),
          });
        } else {
          seen.set(key, recordId || key);
        }
      }

      if (rowIssues.length) {
        for (const issue of rowIssues) {
          issues.push(issue);
          attentionIds.add(recordId || `${playerId}__${matchId}__${issues.length}`);
        }
      } else {
        validRecords += 1;
      }
    }

    const summary = {};
    for (const issue of issues) {
      summary[issue.type] = (summary[issue.type] || 0) + 1;
    }
    return {
      issues,
      summary,
      totalRecords: (records ?? []).length,
      validRecords,
      attentionRecords: attentionIds.size,
    };
  }

  function buildPlayerMatchPositionRepairProposals(opts = {}) {
    const audit = opts.audit || auditPlayerMatchPositions(opts);
    const players = opts.players ?? state.players ?? [];
    const matches = opts.matches ?? state.matches ?? [];
    const teams = opts.teams ?? state.teams ?? [];
    const teamIds = new Set(teams.map((t) => t?.id).filter(Boolean));
    const matchById = new Map(matches.map((m) => [m.id, m]));
    const proposals = [];
    const seenKeys = new Set();

    function pushProposal(p) {
      const key = `${p.action}:${p.recordId}:${p.field || ""}:${p.proposed?.playerId || ""}:${p.proposed?.teamId || ""}:${p.proposed?.position || ""}:${p.proposed?.status || ""}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      proposals.push(p);
    }

    for (const issue of audit.issues || []) {
      const original = clone(issue.record || {});
      const recordId =
        issue.recordId ||
        original.id ||
        (original.playerId && original.matchId ? playerMatchPositionId(original.playerId, original.matchId) : "");
      const match = matchById.get(issue.matchId);

      if (issue.type === "missing_player" || issue.type === "orphan_player_ref") {
        const orphan = suggestPlayerForOrphanId(issue.playerId, players, teamIds);
        if (orphan.candidates.length === 1 && (orphan.confidence === "High" || orphan.confidence === "Medium")) {
          const target = orphan.candidates[0];
          const proposed = {
            ...original,
            playerId: target.id,
            id: playerMatchPositionId(target.id, String(original.matchId || issue.matchId || "")),
          };
          pushProposal({
            id: `rebind-player:${recordId}:${target.id}`,
            action: "rebind_player",
            field: "playerId",
            recordId,
            issueTypes: [issue.type],
            confidence: orphan.confidence,
            reason: "Rebind orphaned playerMatchPositions row to the unique live player suggested by id-shape/name evidence.",
            evidence: orphan.evidence,
            original,
            proposed,
            requiresManual: false,
          });
        } else {
          pushProposal({
            id: `manual-orphan:${recordId}`,
            action: "manual_investigation",
            field: "playerId",
            recordId,
            issueTypes: [issue.type],
            confidence: "Low",
            reason: "Manual Investigation Required — cannot safely reassign orphan player id.",
            evidence: orphan.evidence || "No unique live player candidate.",
            original,
            proposed: null,
            requiresManual: true,
            candidates: orphan.candidates.map((p) => ({ id: p.id, name: p.name, teamId: p.teamId })),
          });
        }
        continue;
      }

      if (issue.type === "ambiguous_club" || issue.type === "mismatched_club_fixture") {
        const nameKey =
          (issue.orphanParsed && issue.orphanParsed.nameKey) ||
          lineupNameKey(issue.playerName) ||
          (parseMakePlayerIdShape(issue.playerId, teamIds)?.nameKey ?? "");
        const hit = findLineupTeamForName(match, nameKey);
        if (hit) {
          const proposed = { ...original, teamId: hit.teamId };
          pushProposal({
            id: `set-team:${recordId}:${hit.teamId}`,
            action: "set_team_id",
            field: "teamId",
            recordId,
            issueTypes: [issue.type],
            confidence: "High",
            reason: "Set historical teamId from unique lineup name match on one fixture side (not from current club).",
            evidence: `Name matched ${hit.side} XI for team ${hit.teamId}. Current player.teamId was not used.`,
            original,
            proposed,
            requiresManual: false,
          });
        } else {
          pushProposal({
            id: `manual-club:${recordId}:${issue.type}`,
            action: "manual_investigation",
            field: "teamId",
            recordId,
            issueTypes: [issue.type],
            confidence: "Low",
            reason: "Manual Investigation Required — historical club cannot be proven from lineup evidence.",
            evidence:
              issue.type === "ambiguous_club"
                ? "Blank teamId and no unique lineup-side name match."
                : "teamId is not home/away for the fixture; no unique lineup-side name match.",
            original,
            proposed: null,
            requiresManual: true,
          });
        }
        continue;
      }

      if (issue.type === "invalid_position" || issue.type === "invalid_position_tag") {
        const raw = String(issue.position || original.position || "").trim().toUpperCase();
        const aliases = { CDM: "DM", CAM: "AM", ST: "CF", RWB: "RB", LWB: "LB" };
        if (aliases[raw] && AUDIT_PLAYED_POSITION_TAGS.has(aliases[raw])) {
          pushProposal({
            id: `canon-pos:${recordId}:${aliases[raw]}`,
            action: "canonicalize_position",
            field: "position",
            recordId,
            issueTypes: [issue.type],
            confidence: "High",
            reason: `Canonicalise known alias ${raw} → ${aliases[raw]}.`,
            evidence: "Alias map only; does not invent an unrelated position.",
            original,
            proposed: { ...original, position: aliases[raw], status: "played" },
            requiresManual: false,
          });
        } else {
          pushProposal({
            id: `manual-pos:${recordId}`,
            action: "manual_investigation",
            field: "position",
            recordId,
            issueTypes: [issue.type],
            confidence: "Low",
            reason: "Manual Investigation Required — position tag is not a known alias.",
            evidence: `Stored position "${raw || "—"}" is not in the valid played-position set.`,
            original,
            proposed: null,
            requiresManual: true,
          });
        }
        continue;
      }

      if (issue.type === "duplicate_player_match") {
        pushProposal({
          id: `manual-dup:${recordId}`,
          action: "manual_investigation",
          field: "duplicate",
          recordId,
          issueTypes: [issue.type],
          confidence: "Low",
          reason: "Manual Investigation Required — duplicates are never auto-deleted. Prefer keeping manual over lineup when reviewing.",
          evidence: `Duplicate key ${issue.playerId}__${issue.matchId}; other id ${issue.duplicateOf || "—"}.`,
          original,
          proposed: null,
          requiresManual: true,
        });
      }
    }

    return { audit, proposals };
  }

  function exportPlayerMatchPositionsBackup(records, meta = {}) {
    return JSON.stringify(
      {
        kind: "playerMatchPositions-repair-backup",
        exportedAt: new Date().toISOString(),
        count: (records || []).length,
        meta,
        records: clone(records || []),
      },
      null,
      2,
    );
  }

  /**
   * Apply only explicitly selected repair proposals after backup.
   * Never mutates unselected rows. Does not auto-delete duplicates.
   * Manual→lineup protection still applies via pickMergedPositionRecord on upserts.
   */
  function applyPlayerMatchPositionRepairs(selectedProposals, opts = {}) {
    const list = ensurePlayerMatchPositions();
    const selected = (selectedProposals || []).filter((p) => p && p.proposed && !p.requiresManual);
    if (!selected.length) {
      return { ok: false, error: "No applyable proposals selected.", applied: [], backup: null, skipped: selectedProposals || [] };
    }
    if (opts.requireBackup !== false && !opts.backupAck) {
      return { ok: false, error: "Backup acknowledgement required before repair.", applied: [], backup: null, skipped: selected };
    }

    const originals = [];
    for (const proposal of selected) {
      const matchId = String(proposal.original?.matchId || "").trim();
      const playerId = String(proposal.original?.playerId || "").trim();
      const id = String(proposal.original?.id || proposal.recordId || "").trim();
      const row =
        list.find((r) => (id && r.id === id) || (playerId && matchId && r.playerId === playerId && r.matchId === matchId)) ||
        null;
      if (row) originals.push(clone(row));
      else if (proposal.original) originals.push(clone(proposal.original));
    }
    const backup = {
      json: exportPlayerMatchPositionsBackup(originals, { repairCount: selected.length }),
      records: originals,
      createdAt: new Date().toISOString(),
    };

    const applied = [];
    const skipped = [];
    for (const proposal of selected) {
      if (proposal.action === "manual_investigation" || !proposal.proposed) {
        skipped.push({ proposal, reason: "manual_investigation" });
        continue;
      }
      const matchId = String(proposal.original?.matchId || proposal.proposed.matchId || "").trim();
      const oldPlayerId = String(proposal.original?.playerId || "").trim();
      const id = String(proposal.original?.id || proposal.recordId || "").trim();
      const idx = list.findIndex(
        (r) => (id && r.id === id) || (oldPlayerId && matchId && r.playerId === oldPlayerId && r.matchId === matchId),
      );
      if (idx < 0) {
        skipped.push({ proposal, reason: "original_not_found" });
        continue;
      }
      const prev = list[idx];
      if (prev.source === "manual" && proposal.proposed.source === "lineup" && proposal.action !== "rebind_player") {
        skipped.push({ proposal, reason: "manual_protected" });
        continue;
      }
      const nextRaw = {
        ...prev,
        ...proposal.proposed,
        source: prev.source === "manual" ? "manual" : proposal.proposed.source || prev.source,
        updatedAt: new Date().toISOString(),
      };
      if (proposal.action === "rebind_player") {
        nextRaw.playerId = proposal.proposed.playerId;
        nextRaw.id = playerMatchPositionId(nextRaw.playerId, nextRaw.matchId);
      } else {
        nextRaw.id = playerMatchPositionId(nextRaw.playerId, nextRaw.matchId);
      }
      const normalized = normalizePlayerMatchPosition(nextRaw);
      if (!normalized) {
        skipped.push({ proposal, reason: "normalize_failed" });
        continue;
      }
      // Keep manual source if original was manual.
      if (prev.source === "manual") normalized.source = "manual";
      const chosen = pickMergedPositionRecord(prev, { ...normalized, source: normalized.source });
      // For intentional rebind/set_team/canonicalize, prefer normalized when same source family.
      const finalRow =
        proposal.action === "rebind_player" || proposal.action === "set_team_id" || proposal.action === "canonicalize_position"
          ? { ...normalized, source: prev.source === "manual" ? "manual" : normalized.source }
          : chosen;
      list[idx] = finalRow;
      applied.push({ proposalId: proposal.id, action: proposal.action, before: clone(prev), after: clone(finalRow) });
    }

    if (applied.length) {
      touchRevision();
      save();
    }
    return { ok: true, applied, skipped, backup };
  }

  /**
   * Move an existing player to another team (same record, stable player id).
   * Clears them from all squad depth charts; historical playerMatchPositions are kept as-is
   * (teamId on those rows is NOT rewritten).
   * @param {string} playerId
   * @param {string} toTeamId
   * @param {{ fromTeamId?: string, sortOrder?: number }} [options]
   * @returns {{ ok: true, player: object, fromTeamId: string, toTeamId: string, previousPlayerId: string, positionRecordsKept: number } | { ok: false, error: string }}
   */
  function transferPlayer(playerId, toTeamId, options = {}) {
    const id = String(playerId ?? "").trim();
    const destTeamId = String(toTeamId ?? "").trim();
    if (!id) return { ok: false, error: "Player id is required." };
    if (!destTeamId) return { ok: false, error: "Destination team is required." };

    const idx = state.players.findIndex((p) => p.id === id);
    if (idx < 0) return { ok: false, error: "Player not found." };

    const player = state.players[idx];
    const fromTeamId = player.teamId;
    if (!fromTeamId) return { ok: false, error: "Player has no current team." };
    if (options.fromTeamId && options.fromTeamId !== fromTeamId) {
      return { ok: false, error: "Player is not on the expected source team." };
    }
    if (fromTeamId === destTeamId) return { ok: false, error: "Player is already on that team." };

    const destTeam = state.teams.find((t) => t.id === destTeamId);
    if (!destTeam) return { ok: false, error: "Destination team not found." };
    const fromTeam = state.teams.find((t) => t.id === fromTeamId);

    const positionRecordsKept = countPlayerMatchPositionsFor(id);
    const depthChartsTouched = stripPlayerFromAllSquadDepth(id);

    // Snapshot for save-failure rollback (player + club-scoped national duty only).
    const prevPlayer = { ...player };
    const prevFromDuty = Array.isArray(fromTeam?.nationalDuty) ? clone(fromTeam.nationalDuty) : fromTeam?.nationalDuty;
    const prevToDuty = Array.isArray(destTeam?.nationalDuty) ? clone(destTeam.nationalDuty) : destTeam?.nationalDuty;

    // Club-scoped ND: move duty entry with the player so they stay on duty under the new club.
    // Transfer does NOT mean return from international duty.
    let nationalDutyMigrated = false;
    let nationalDutyEntry = null;
    if (fromTeam && typeof global.NationalDuty?.migrateDutyOnClubTransfer === "function") {
      const mig = global.NationalDuty.migrateDutyOnClubTransfer(
        fromTeam.nationalDuty,
        destTeam.nationalDuty,
        id,
      );
      fromTeam.nationalDuty = mig.fromDuty;
      destTeam.nationalDuty = mig.toDuty;
      nationalDutyMigrated = Boolean(mig.moved);
      nationalDutyEntry = mig.entry;
    } else if (fromTeam && Array.isArray(fromTeam.nationalDuty)) {
      const fromList = fromTeam.nationalDuty.filter(Boolean);
      const hitIdx = fromList.findIndex((e) => String(e?.playerId ?? "").trim() === id);
      if (hitIdx >= 0) {
        nationalDutyEntry = { ...fromList[hitIdx] };
        fromTeam.nationalDuty = fromList.filter((_, i) => i !== hitIdx);
        const toList = Array.isArray(destTeam.nationalDuty) ? [...destTeam.nationalDuty] : [];
        if (!toList.some((e) => String(e?.playerId ?? "").trim() === id)) {
          toList.push(nationalDutyEntry);
        }
        destTeam.nationalDuty = toList;
        nationalDutyMigrated = true;
      }
    }

    const targetMax = state.players
      .filter((p) => p.teamId === destTeamId && p.id !== id)
      .reduce((m, p) => Math.max(m, p.sortOrder ?? -1), -1);
    const moved = {
      ...player,
      id,
      teamId: destTeamId,
      sortOrder: options.sortOrder ?? targetMax + 1,
    };

    state.players[idx] = moved;
    untombstone("players", id);
    touchRevision();
    const saveResult = save();
    if (saveResult && saveResult.ok === false) {
      state.players[idx] = prevPlayer;
      if (fromTeam) fromTeam.nationalDuty = prevFromDuty;
      if (destTeam) destTeam.nationalDuty = prevToDuty;
      touchRevision();
      return {
        ok: false,
        error: saveResult.error?.message || saveResult.error || "Could not persist transfer.",
        rolledBack: true,
      };
    }

    return {
      ok: true,
      player: moved,
      fromTeamId,
      toTeamId: destTeamId,
      previousPlayerId: id,
      positionRecordsKept,
      depthChartsTouched,
      nationalDutyMigrated,
      nationalDutyEntry,
    };
  }

  /** Persist drag-and-drop order for a team’s squad list (Players tab + public roster). */
  function reorderTeamPlayers(teamId, orderedPlayerIds) {
    if (!teamId || !orderedPlayerIds?.length) return;
    const orderMap = new Map(orderedPlayerIds.map((id, i) => [id, i]));
    for (const p of state.players) {
      if (p.teamId !== teamId) continue;
      if (orderMap.has(p.id)) p.sortOrder = orderMap.get(p.id);
    }
    touchRevision();
    save();
  }

  /** Persist drag-and-drop order for clubs within a league (Teams tab + public site). */
  function reorderLeagueTeams(leagueId, orderedTeamIds) {
    if (!leagueId || !orderedTeamIds?.length) return;
    const orderMap = new Map(orderedTeamIds.map((id, i) => [id, i]));
    for (const t of state.teams) {
      if (t.leagueId !== leagueId) continue;
      if (orderMap.has(t.id)) t.sortOrder = orderMap.get(t.id);
    }
    touchRevision();
    save();
  }

  /** Persist drag order for fixtures (Matchweek cards + public match list). Restores prior order if save fails. */
  function reorderMatches(orderedMatchIds) {
    if (!orderedMatchIds?.length) return { ok: false, error: "empty" };
    const orderMap = new Map(orderedMatchIds.map((id, i) => [id, i]));
    const previous = [];
    for (const m of state.matches) {
      if (!orderMap.has(m.id)) continue;
      previous.push({
        id: m.id,
        hadSortOrder: Object.prototype.hasOwnProperty.call(m, "sortOrder"),
        sortOrder: m.sortOrder,
      });
      m.sortOrder = orderMap.get(m.id);
    }
    touchRevision();
    const result = save();
    if (!result?.ok) {
      const prevMap = new Map(previous.map((row) => [row.id, row]));
      for (const m of state.matches) {
        const prev = prevMap.get(m.id);
        if (!prev) continue;
        if (prev.hadSortOrder) m.sortOrder = prev.sortOrder;
        else delete m.sortOrder;
      }
      touchRevision();
      return result;
    }
    return result;
  }

  function upsertMatch(match) {
    const i = state.matches.findIndex((m) => m.id === match.id);
    if (i >= 0) state.matches[i] = match;
    else state.matches.push(match);
    untombstone("matches", match.id);
    touchRevision();
    return save();
  }

  function removeMatch(matchId) {
    state.matches = state.matches.filter((m) => m.id !== matchId);
    tombstone("matches", matchId);
    touchRevision();
    save();
  }

  function setStandings(leagueId, rowsOrPayload) {
    const block = state.miniStandings.find((x) => x.leagueId === leagueId);
    if (rowsOrPayload && typeof rowsOrPayload === "object" && !Array.isArray(rowsOrPayload) && rowsOrPayload.groups) {
      const payload = rowsOrPayload;
      if (block) {
        block.groups = payload.groups;
        block.rows = payload.rows ?? [];
      } else {
        state.miniStandings.push({ leagueId, groups: payload.groups, rows: payload.rows ?? [] });
      }
    } else {
      const rows = rowsOrPayload;
      if (block) {
        block.rows = rows;
        if (leagueId === "worldcup") delete block.groups;
      } else state.miniStandings.push({ leagueId, rows });
    }
    touchRevision();
    save();
  }

  function setTopScorers(leagueId, rows) {
    const block = state.topScorers.find((x) => x.leagueId === leagueId);
    if (block) block.rows = rows;
    else state.topScorers.push({ leagueId, rows });
    touchRevision();
    save();
  }

  function setTransfers(leagueId, patch) {
    const block = state.transfers.find((x) => x.leagueId === leagueId);
    const prev = block ? clone(block) : null;
    if (block) {
      for (const key of TRANSFER_LIST_KEYS) {
        if (patch[key] != null) block[key] = patch[key];
      }
    } else {
      state.transfers.push(normalizeTransfersBlock({ leagueId, ...patch }));
    }
    touchRevision();
    const result = save();
    if (result && result.ok === false) {
      const i = state.transfers.findIndex((x) => x.leagueId === leagueId);
      if (prev && i >= 0) state.transfers[i] = prev;
      else if (!prev && i >= 0) state.transfers.splice(i, 1);
      touchRevision();
      return result;
    }
    return result || { ok: true };
  }

  function resetToSeed() {
    if (!seedSnapshot) return;
    state = clone(seedSnapshot);
    invalidatePlayerMatchPositionIndex();
    save();
  }

  function getPin() {
    try {
      return localStorage.getItem(PIN_KEY) || DEFAULT_PIN;
    } catch {
      return DEFAULT_PIN;
    }
  }

  function setPin(pin) {
    localStorage.setItem(PIN_KEY, String(pin));
  }

  function isAuthed() {
    try {
      return sessionStorage.getItem(AUTH_KEY) === "1";
    } catch {
      return false;
    }
  }

  function login(pin) {
    if (String(pin) === getPin()) {
      sessionStorage.setItem(AUTH_KEY, "1");
      return true;
    }
    return false;
  }

  function logout() {
    sessionStorage.removeItem(AUTH_KEY);
  }

  function previewLegacyMigration(v2Payload) {
    const legacy = detectLegacyStorage();
    const v2Check = v2Payload ? validateImportPayload(v2Payload) : { ok: false, errors: ["No v2 payload"] };
    const v2Json = v2Payload ? JSON.stringify(serializeV2State(v2Payload)) : "";
    return {
      legacy,
      v2Ok: Boolean(v2Check.ok),
      v2Errors: v2Check.errors || [],
      v2Preview: v2Check.preview || null,
      v2Utf16Estimate: v2Json.length * 2,
      coexistenceLikely: false,
      steps: [
        "Detect fc_data_v1",
        "Export and validate the latest owner dataset",
        "Confirm source revision",
        "Verify external rollback backup",
        "Validate prepared v2 dataset",
        "Estimate storage requirements",
        "Present preview and explicit confirmation",
        "Remove fc_data_v1 only after owner authorisation and backup verification",
        "Write and verify fc_data_v2",
        "Confirm persisted counts and content",
        "Recover from backup if the new write fails",
      ],
    };
  }

  function applyLegacyMigration(options = {}) {
    if (!options.confirmed) return { ok: false, error: "confirmation_required" };
    if (!options.backupVerified) return { ok: false, error: "backup_not_verified" };
    if (!options.v2Payload) return { ok: false, error: "missing_v2_payload" };
    const check = validateImportPayload(options.v2Payload);
    if (!check.ok) return { ok: false, error: check.errors.join(" ") };
    const previousV2 = localStorage.getItem(STORAGE_KEY);
    try {
      if (options.removeLegacyKey) {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
      state = buildStateFromSeed(options.v2Payload);
      const saved = save();
      if (!saved.ok) {
        if (previousV2) localStorage.setItem(STORAGE_KEY, previousV2);
        return { ok: false, error: saved.error, recovery: "Previous fc_data_v2 restored if it existed. Legacy key was not auto-cleared unless removal already succeeded." };
      }
      const verify = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const countsOk =
        (verify?.players || []).length === (options.v2Payload.players || []).length &&
        (verify?.teams || []).length === (options.v2Payload.teams || []).length;
      if (!countsOk) {
        if (previousV2) localStorage.setItem(STORAGE_KEY, previousV2);
        return { ok: false, error: "persisted_count_mismatch" };
      }
      return { ok: true, preview: check.preview, legacyRemoved: Boolean(options.removeLegacyKey) };
    } catch (err) {
      if (previousV2) localStorage.setItem(STORAGE_KEY, previousV2);
      return { ok: false, error: String(err?.message || err) };
    }
  }

  global.FCDataStore = {
    DATA_JSON_PATH,
    init,
    bootstrapSeed,
    hydrateInPlace,
    applyPublishedCatalog,
    fetchPublishedData,
    getState,
    getLeagueMeta,
    setLeagueMeta,
    getNationalDutyWindow,
    setNationalDutyWindow,
    upsertLeague,
    removeLeague,
    setLeagueUi,
    setLeagueFeatures,
    getLeagueStadiums,
    setLeagueStadiums,
    addLeagueStadium,
    renameLeagueStadium,
    removeLeagueStadium,
    ensureLeagueStadiums,
    defaultLeagueMeta,
    slugify,
    makePlayerId,
    upsertTeam,
    removeTeam,
    upsertPlayer,
    removePlayer,
    transferPlayer,
    stripPlayerFromSquadDepth,
    stripPlayerFromAllSquadDepth,
    countPlayerMatchPositionsFor,
    auditPlayerMatchPositions,
    buildPlayerMatchPositionRepairProposals,
    exportPlayerMatchPositionsBackup,
    applyPlayerMatchPositionRepairs,
    parseMakePlayerIdShape,
    suggestPlayerForOrphanId,
    reorderTeamPlayers,
    reorderLeagueTeams,
    reorderMatches,
    upsertMatch,
    removeMatch,
    upsertPlayerMatchPositions,
    removePlayerMatchPosition,
    clearClubPlayerMatchPositions,
    clearLineupSeededPositionsForMatch,
    pruneLineupSeededPositionsForMatchSide,
    clearOrphanLineupMatchPositions,
    isFixtureEligibleForLineupAppearances,
    seedPlayerMatchPositionsFromLineups,
    mergePlayerMatchPositions,
    clearAllMatchLineups,
    setStandings,
    setTopScorers,
    setTransfers,
    TRANSFER_LIST_KEYS,
    emptyTransferLists,
    normalizeTransfersBlock,
    normalizeTransfersList,
    resetToSeed,
    exportJson,
    exportBackupJson,
    validateImportPayload,
    importJson,
    save,
    flushPersist,
    loadSavedState,
    getLastSaveError,
    estimateSerializedStateBytes,
    getStorageSafetyStatus,
    comparePlayerMatchPositionSets,
    buildPublishSyncStatus,
    buildDatasetReconciliationPreview,
    buildDatasetReconciliationAgainstDataJson,
    buildMatchRecoveryPreviewAgainstDataJson,
    exportExactLocalBackupForRecovery,
    applySelectedMatchRecovery,
    buildProvenanceAuditAgainstDataJson,
    buildSourceConflictResolutionPreviewAgainstDataJson,
    applySelectedSourceConflictResolutions,
    invalidatePlayerMatchPositionIndex,
    ensurePlayerMatchPositionIndex,
    getPlayerMatchPositionsForPlayer,
    getPlayerMatchPositionsForMatch,
    buildIndexedPositionCountsForPlayer,
    STORAGE_KEY,
    LEGACY_STORAGE_KEY,
    SCHEMA_VERSION,
    detectLegacyStorage,
    isLegacyV1Payload,
    serializeV2State,
    normalizePositionCounts,
    previewLegacyMigration,
    applyLegacyMigration,
    STORAGE_WARN_BYTES,
    STORAGE_HIGH_BYTES,
    getPin,
    setPin,
    login,
    logout,
    isAuthed,
  };
})(typeof window !== "undefined" ? window : globalThis);
