/**
 * Phase 8.3C — Source conflict resolution tests (no live Chrome mutation).
 * Run: node scripts/phase83c-source-conflict-resolution-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import {
  buildSourceConflictResolutionPreview,
  selectAllEligibleSourceConflictIds,
  filterSelectableSourceConflictIds,
  applySourceConflictResolutions,
  verifySourceConflictResolutions,
  isSourceOnlyLineupVsManual,
} from "./lib/phase83c-source-conflict-resolution.mjs";
import { datasetFingerprint as fp83a } from "./lib/phase83a-match-recovery.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

let passed = 0;
let failed = 0;
function assert(cond, name) {
  if (cond) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL  ${name}`);
  }
}

const teams = [
  { id: "epl_a", name: "A", leagueId: "epl" },
  { id: "epl_b", name: "B", leagueId: "epl" },
];
const players = [
  { id: "p1", name: "Alpha", teamId: "epl_a" },
  { id: "p2", name: "Beta", teamId: "epl_b" },
];

function baseLocal() {
  return {
    dataRevision: 100,
    teams: teams.map((t) => ({ ...t })),
    players: players.map((p) => ({ ...p })),
    matches: [
      {
        id: "shared_m",
        leagueId: "epl",
        matchday: "MW 1",
        time: "Sat",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_b",
        score: [1, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
      {
        id: "epl_mw10_local_only",
        leagueId: "epl",
        matchday: "MW 10",
        time: "Sun",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_b",
        score: [0, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
    ],
    playerMatchPositions: [
      {
        id: "eligible_src",
        playerId: "p1",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_a",
        position: "CB",
        status: "played",
        notes: "",
        source: "lineup",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      {
        id: "biz_diff",
        playerId: "p1",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_a",
        position: "AM",
        status: "played",
        notes: "",
        source: "lineup",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      {
        id: "pos_conflict",
        playerId: "p2",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_b",
        position: "LW",
        status: "played",
        notes: "",
        source: "lineup",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
      {
        id: "manual_only_local",
        playerId: "p2",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_b",
        position: "CM",
        status: "played",
        notes: "",
        source: "manual",
        updatedAt: "2026-11-08T00:00:00.000Z",
      },
      {
        id: "mw10_pos",
        playerId: "p1",
        matchId: "epl_mw10_local_only",
        season: "epl",
        teamId: "epl_a",
        position: "CB",
        status: "played",
        notes: "",
        source: "lineup",
        updatedAt: "2026-11-10T00:00:00.000Z",
      },
    ],
  };
}

function basePublished() {
  return {
    dataRevision: 200,
    teams: teams.map((t) => ({ ...t })),
    players: players.map((p) => ({ ...p })),
    matches: [baseLocal().matches[0]],
    playerMatchPositions: [
      {
        id: "eligible_src",
        playerId: "p1",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_a",
        position: "CB",
        status: "played",
        notes: "",
        source: "manual",
        updatedAt: "2026-11-07T00:00:00.000Z",
      },
      {
        id: "biz_diff",
        playerId: "p1",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_a",
        position: "CM",
        status: "played",
        notes: "",
        source: "manual",
        updatedAt: "2026-11-07T00:00:00.000Z",
      },
      {
        id: "pos_conflict",
        playerId: "p2",
        matchId: "shared_m",
        season: "epl",
        teamId: "epl_b",
        position: "RW",
        status: "played",
        notes: "",
        source: "lineup",
        updatedAt: "2026-11-05T00:00:00.000Z",
      },
    ],
  };
}

const local = baseLocal();
const published = basePublished();
const beforeL = JSON.stringify(local);
const beforeP = JSON.stringify(published);

assert(
  isSourceOnlyLineupVsManual(local.playerMatchPositions[0], published.playerMatchPositions[0]),
  "Eligible source-only conflict detection",
);

const preview = buildSourceConflictResolutionPreview(local, published);
assert(preview.tallies.eligible === 1, "Eligible count = 1");
assert(preview.eligible[0].id === "eligible_src", "Eligible id is source-only row");
assert(
  preview.excluded.some((e) => e.id === "biz_diff" && /position|business|source/.test(e.reason)),
  "Business-field / position difference exclusion",
);
assert(
  preview.excluded.some((e) => e.id === "pos_conflict" && e.reason.includes("position")),
  "Position conflict exclusion",
);
assert(
  !preview.eligible.some((e) => e.id === "manual_only_local"),
  "Manual-only local record preservation (not eligible)",
);
assert(
  !preview.eligible.some((e) => e.id === "mw10_pos"),
  "Local-only MW10 position preservation (not eligible)",
);

const allIds = selectAllEligibleSourceConflictIds(preview);
assert(allIds.length === 1 && allIds[0] === "eligible_src", "Select all eligible");
const filtered = filterSelectableSourceConflictIds(preview, ["eligible_src", "biz_diff", "mw10_pos"]);
assert(filtered.selected.length === 1 && filtered.rejected.length === 2, "Prevent selection of excluded");

const noAck = applySourceConflictResolutions(local, published, {
  selectedIds: ["eligible_src"],
  backupAck: false,
  confirmed: true,
});
assert(noAck.error === "backup_acknowledgement_required", "Require backup acknowledgement");

const fp = fp83a(local);
const applied = applySourceConflictResolutions(local, published, {
  selectedIds: ["eligible_src"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: preview.previewFingerprint,
  datasetFingerprintAtPreview: fp,
});
assert(applied.ok === true, "Apply succeeds for eligible");
assert(applied.updated.length === 1 && applied.updated[0].afterSource === "manual", "Source-only mutation");
const updatedRow = applied.nextState.playerMatchPositions.find((r) => r.id === "eligible_src");
assert(updatedRow.source === "manual", "Source became manual");
assert(updatedRow.updatedAt === "2026-11-01T00:00:00.000Z", "updatedAt unchanged");
assert(updatedRow.position === "CB" && updatedRow.status === "played", "Business fields unchanged");
assert(
  applied.nextState.playerMatchPositions.find((r) => r.id === "mw10_pos")?.source === "lineup",
  "No changes to excluded MW10 record",
);
assert(
  applied.nextState.playerMatchPositions.find((r) => r.id === "manual_only_local")?.source === "manual",
  "Manual-only local preserved",
);
assert(JSON.stringify(applied.nextState.matches) === JSON.stringify(local.matches), "Matches unchanged");

const staleLocal = baseLocal();
const staleFp = fp83a(staleLocal);
staleLocal.playerMatchPositions.push({
  id: "extra",
  playerId: "p1",
  matchId: "shared_m",
  season: "epl",
  teamId: "epl_a",
  position: "CB",
  status: "dnp",
  notes: "",
  source: "manual",
});
const stale = applySourceConflictResolutions(staleLocal, published, {
  selectedIds: ["eligible_src"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: preview.previewFingerprint,
  datasetFingerprintAtPreview: staleFp,
});
assert(stale.error === "stale_snapshot", "Stale preview / changed fingerprint rejection");

const badPreviewFp = applySourceConflictResolutions(baseLocal(), published, {
  selectedIds: ["eligible_src"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: "not-the-real-fingerprint",
  datasetFingerprintAtPreview: fp83a(baseLocal()),
});
assert(badPreviewFp.error === "stale_preview", "Changed preview fingerprint rejection");

const verification = verifySourceConflictResolutions(
  local,
  applied.nextState,
  applied.updated.map((u) => u.id),
  published,
);
assert(verification.ok === true, "Post-apply audit accuracy / verification");
assert(verification.summary.remainingEligibleSourceOnly === 0, "Eligible remaining 0 after apply");

assert(JSON.stringify(local) === beforeL, "No mutation of original local fixture");
assert(JSON.stringify(published) === beforeP, "No published data writes");

// Missing reference rejection
const badLocal = baseLocal();
badLocal.players = [];
const badPrev = buildSourceConflictResolutionPreview(badLocal, published);
assert(
  badPrev.eligible.length === 0 &&
    badPrev.excluded.some((e) => e.id === "eligible_src" && e.reason === "missing_reference_excluded"),
  "Missing player/match/team reference rejection",
);

// data-store integration + save failure rollback
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => {
    if (String(v).includes("__FORCE_QUOTA__")) {
      const err = new Error("simulated quota");
      err.name = "QuotaExceededError";
      throw err;
    }
    store.set(k, String(v));
  },
  removeItem: (k) => store.delete(k),
};
const sandbox = {
  console,
  localStorage: ls,
  sessionStorage: ls,
  AbortController,
  setTimeout,
  clearTimeout,
  location: { protocol: "file:", host: "127.0.0.1:9000", origin: "http://127.0.0.1:9000" },
  document: { body: { dataset: { page: "admin" } }, dispatchEvent() {} },
  CustomEvent: class CustomEvent {
    constructor(type) {
      this.type = type;
    }
  },
  fetch: async () => {
    throw new Error("fetch blocked");
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of [
  "phase82-reconciliation.js",
  "phase83a-match-recovery.js",
  "phase83b-provenance-audit.js",
  "phase83c-source-conflict-resolution.js",
  "data-store.js",
  "squad-depth.js",
]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sandbox);
}
const FC = sandbox.FCDataStore;
const seed = baseLocal();
seed.leagues = [{ id: "epl", name: "Premier League" }];
seed.miniStandings = [];
seed.topScorers = [];
seed.transfers = [];
seed.leagueMeta = { epl: { matchweek: 1, dateRange: "—" } };
FC.init(seed);

const revBefore = FC.getState().dataRevision;
const backup = FC.exportExactLocalBackupForRecovery({ kind: "fc_data_v1-source-conflict-backup" });
assert(backup.preview.playerMatchPositions === seed.playerMatchPositions.length, "Backup parse validation counts");
assert(FC.getState().dataRevision === revBefore, "Backup does not bump live revision");
assert(JSON.parse(backup.json)._backupMeta.revisionPreserved === true, "Backup restore meta present");

const prev = sandbox.Phase83cSourceConflictResolution.buildSourceConflictResolutionPreview(
  FC.getState(),
  published,
);
const fp2 = sandbox.Phase83aMatchRecovery.datasetFingerprint(FC.getState());
const applyOk = await FC.applySelectedSourceConflictResolutions({
  selectedIds: ["eligible_src"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: prev.previewFingerprint,
  datasetFingerprintAtPreview: fp2,
  publishedState: published,
  backupMeta: { filename: backup.filename, checksum: backup.checksum, revisionPreserved: true },
});
assert(applyOk.ok === true, "Store apply updates source");
assert(FC.getState().playerMatchPositions.find((r) => r.id === "eligible_src").source === "manual", "Store source manual");
assert(applyOk.firebaseWrite === false && applyOk.publishedUnchanged === true, "No Firebase/published writes");
assert(applyOk.log?.rollbackProcedure?.length >= 3, "Rollback procedure documented in log");

// Partial apply reporting: mix eligible + excluded
const seed2 = baseLocal();
seed2.leagues = [{ id: "epl", name: "Premier League" }];
seed2.miniStandings = [];
seed2.topScorers = [];
seed2.transfers = [];
seed2.leagueMeta = { epl: { matchweek: 1, dateRange: "—" } };
store.clear();
FC.init(seed2);
const prev2 = sandbox.Phase83cSourceConflictResolution.buildSourceConflictResolutionPreview(
  FC.getState(),
  published,
);
const fp3 = sandbox.Phase83aMatchRecovery.datasetFingerprint(FC.getState());
const partial = await FC.applySelectedSourceConflictResolutions({
  selectedIds: ["eligible_src", "biz_diff"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: prev2.previewFingerprint,
  datasetFingerprintAtPreview: fp3,
  publishedState: published,
  backupMeta: { filename: "x.json", checksum: "y", revisionPreserved: true },
});
assert(partial.ok === true && partial.updated.length === 1, "Partial apply reports success for eligible");
assert(partial.skipped.some((s) => s.id === "biz_diff"), "Partial apply reports skipped excluded");

// Save failure rollback
const seed3 = baseLocal();
seed3.leagues = [{ id: "epl", name: "Premier League" }];
seed3.miniStandings = [];
seed3.topScorers = [];
seed3.transfers = [];
seed3.leagueMeta = { epl: { matchweek: 1, dateRange: "—" } };
store.clear();
FC.init(seed3);
const prev3 = sandbox.Phase83cSourceConflictResolution.buildSourceConflictResolutionPreview(
  FC.getState(),
  published,
);
const fp4 = sandbox.Phase83aMatchRecovery.datasetFingerprint(FC.getState());
const originalSet = ls.setItem;
let failOnce = false;
ls.setItem = (k, v) => {
  if (!failOnce && k === FC.STORAGE_KEY) {
    failOnce = true;
    const err = new Error("simulated quota");
    err.name = "QuotaExceededError";
    throw err;
  }
  return originalSet(k, v);
};
const failApply = await FC.applySelectedSourceConflictResolutions({
  selectedIds: ["eligible_src"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: prev3.previewFingerprint,
  datasetFingerprintAtPreview: fp4,
  publishedState: published,
  backupMeta: { filename: "x.json", checksum: "y", revisionPreserved: true },
});
assert(failApply.error === "save_failed", "Save failure and rollback behaviour");
assert(
  FC.getState().playerMatchPositions.find((r) => r.id === "eligible_src").source === "lineup",
  "Rollback leaves source as lineup",
);
ls.setItem = originalSet;

// Live preview artifact (read-only) if present
const livePreviewPath = path.join(root, "backups/phase83c-source-resolution/source-conflict-resolution-preview.json");
if (fs.existsSync(livePreviewPath)) {
  // regenerate fresh
}
const liveLocalPath = path.join(root, "backups/phase83b-provenance-audit/snapshot-local-fc_data_v1.slim.json");
if (fs.existsSync(liveLocalPath)) {
  const liveLocal = JSON.parse(fs.readFileSync(liveLocalPath, "utf8"));
  const livePub = JSON.parse(fs.readFileSync(path.join(root, "data.json"), "utf8"));
  const livePrev = buildSourceConflictResolutionPreview(liveLocal, livePub, {
    localSourceName: "Chrome :8080 extract",
  });
  assert(livePrev.tallies.eligible === 263, "Live eligible source-only = 263");
  assert(livePrev.tallies.positionConflictsExcluded === 17, "Live position conflicts excluded = 17");
  assert(livePrev.tallies.sourcePlusBusinessExcluded === 8, "Live source+business excluded = 8");
  assert(livePrev.requiresFreshReview === false, "Live matches Phase 8.3B baseline");
  const dry = applySourceConflictResolutions(liveLocal, livePub, {
    selectedIds: livePrev.eligible.slice(0, 2).map((e) => e.id),
    backupAck: true,
    confirmed: true,
    previewFingerprint: livePrev.previewFingerprint,
    datasetFingerprintAtPreview: livePrev.snapshots.local.fingerprint,
    dryRun: true,
  });
  assert(dry.ok && dry.dryRun, "Live dry-run only (no persistence)");
}

console.log("\n--- Regression suites ---");
const suites = [
  "phase1-position-tests.mjs",
  "phase2-matchweek-tests.mjs",
  "phase3-player-position-ui-tests.mjs",
  "phase4-squad-depth-tests.mjs",
  "phase5-transfer-history-tests.mjs",
  "phase6-historical-audit-tests.mjs",
  "phase8-system-health-tests.mjs",
  "phase82-reconciliation-tests.mjs",
  "phase83a-match-recovery-tests.mjs",
  "phase83b-provenance-audit-tests.mjs",
];
for (const file of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], { cwd: root, encoding: "utf8" });
  assert(r.status === 0, `Regression ${file} exit 0`);
  if (r.status !== 0) {
    console.error(r.stdout);
    console.error(r.stderr);
  }
}

console.log(`\nPhase 8.3C tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
