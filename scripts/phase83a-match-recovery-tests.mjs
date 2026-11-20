/**
 * Phase 8.3A — Controlled match catalog recovery tests.
 * Run: node scripts/phase83a-match-recovery-tests.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import {
  buildMatchRecoveryPreview,
  selectAllEligibleMatchIds,
  filterSelectableMatchIds,
  applyMatchCatalogRecovery,
  verifyMatchCatalogRecovery,
  buildMatchRecoveryLog,
  datasetFingerprint,
  simpleChecksum,
} from "./lib/phase83a-match-recovery.mjs";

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
  { id: "epl_a", name: "Club A", leagueId: "epl" },
  { id: "epl_b", name: "Club B", leagueId: "epl" },
  { id: "epl_c", name: "Club C", leagueId: "epl" },
];
const players = [
  { id: "p1", name: "Alpha", teamId: "epl_a" },
  { id: "p2", name: "Beta", teamId: "epl_b" },
];

function baseLocal() {
  return {
    dataRevision: 100,
    leagues: [{ id: "epl", name: "Premier League" }],
    teams: teams.map((t) => ({ ...t })),
    players: players.map((p) => ({ ...p })),
    matches: [
      {
        id: "epl_mw1_a_b",
        leagueId: "epl",
        matchday: "MW 1",
        time: "Sat 1 Aug",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_b",
        score: [1, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
      {
        id: "epl_mw2_local_only",
        leagueId: "epl",
        matchday: "MW 2",
        time: "Sun 2 Aug",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_c",
        score: [0, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
    ],
    playerMatchPositions: [
      {
        id: "p1__epl_mw1_a_b",
        playerId: "p1",
        matchId: "epl_mw1_a_b",
        season: "epl",
        teamId: "epl_a",
        position: "CB",
        status: "played",
        source: "manual",
        notes: "",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
    ],
    miniStandings: [],
    topScorers: [],
    transfers: [],
  };
}

function basePublished() {
  return {
    dataRevision: 200,
    teams: teams.map((t) => ({ ...t })),
    players: players.map((p) => ({ ...p })),
    matches: [
      {
        id: "epl_mw1_a_b",
        leagueId: "epl",
        matchday: "MW 1",
        time: "Saturday 1 August",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_b",
        score: [1, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
      {
        id: "epl_mw3_pub_only",
        leagueId: "epl",
        matchday: "MW 3",
        time: "Mon 3 Aug",
        status: "FT",
        homeTeamId: "epl_b",
        awayTeamId: "epl_c",
        score: [2, 1],
        goalEvents: [{ scorer: "Beta", side: "home" }],
        scorers: [],
        lineups: { home: [], away: [] },
      },
      {
        id: "epl_mw4_bad_team",
        leagueId: "epl",
        matchday: "MW 4",
        time: "Tue 4 Aug",
        status: "FT",
        homeTeamId: "epl_missing",
        awayTeamId: "epl_c",
        score: [0, 1],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
      {
        id: "epl_mw1_a_b_DUP",
        leagueId: "epl",
        matchday: "MW 1",
        time: "Sat 1 Aug",
        status: "FT",
        homeTeamId: "epl_a",
        awayTeamId: "epl_b",
        score: [1, 0],
        goalEvents: [],
        scorers: [],
        lineups: { home: [], away: [] },
      },
    ],
    playerMatchPositions: [
      {
        id: "p2__epl_mw3_pub_only",
        playerId: "p2",
        matchId: "epl_mw3_pub_only",
        season: "epl",
        teamId: "epl_b",
        position: "CM",
        status: "played",
        source: "lineup",
      },
    ],
  };
}

const local = baseLocal();
const published = basePublished();
const localBeforeJson = JSON.stringify(local);
const publishedBeforeJson = JSON.stringify(published);

const preview = buildMatchRecoveryPreview(local, published);
assert(preview.candidates.some((c) => c.id === "epl_mw3_pub_only"), "Detect published-only matches");
assert(!preview.candidates.some((c) => c.id === "epl_mw1_a_b"), "Detect matches already existing locally (excluded)");
assert(
  preview.candidates.find((c) => c.id === "epl_mw3_pub_only")?.eligibility === "eligible",
  "Validate team references → eligible",
);
assert(
  preview.candidates.find((c) => c.id === "epl_mw4_bad_team")?.eligibility === "blocked",
  "Reject invalid team references",
);
assert(
  preview.candidates.find((c) => c.id === "epl_mw1_a_b_DUP")?.eligibility === "manual_review",
  "Reject potential duplicates (manual review)",
);

const eligibleIds = selectAllEligibleMatchIds(preview);
assert(eligibleIds.includes("epl_mw3_pub_only"), "Select all eligible matches includes good row");
assert(!eligibleIds.includes("epl_mw4_bad_team"), "Select all eligible excludes blocked");
assert(!eligibleIds.includes("epl_mw1_a_b_DUP"), "Select all eligible excludes manual/dup");

const filtered = filterSelectableMatchIds(preview, [
  "epl_mw3_pub_only",
  "epl_mw4_bad_team",
  "epl_mw1_a_b_DUP",
]);
assert(filtered.selected.length === 1 && filtered.selected[0] === "epl_mw3_pub_only", "Select individual eligible matches");
assert(filtered.rejected.length === 2, "Prevent selection of blocked matches");

// Backup-style exact export checksum (pure)
const backupPayload = JSON.parse(JSON.stringify(local));
const backupJson = JSON.stringify({ ...backupPayload, _backupMeta: { kind: "test", revisionPreserved: true } });
assert(Boolean(simpleChecksum(backupJson)), "Generate a valid local backup checksum");
assert(JSON.parse(backupJson).dataRevision === 100, "Backup preserves revision");

// Require ack + confirm
const noAck = applyMatchCatalogRecovery(local, published, {
  selectedIds: ["epl_mw3_pub_only"],
  backupAck: false,
  confirmed: true,
});
assert(noAck.ok === false && noAck.error === "backup_acknowledgement_required", "Require backup acknowledgement");

const noConfirm = applyMatchCatalogRecovery(local, published, {
  selectedIds: ["epl_mw3_pub_only"],
  backupAck: true,
  confirmed: false,
});
assert(noConfirm.ok === false && noConfirm.error === "final_confirmation_required", "Require final confirmation");

const fp = datasetFingerprint(local);
const applied = applyMatchCatalogRecovery(local, published, {
  selectedIds: ["epl_mw3_pub_only", "epl_mw4_bad_team"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: fp,
});
assert(applied.ok === true, "Apply succeeds for eligible selection");
assert(applied.restored.length === 1 && applied.restored[0] === "epl_mw3_pub_only", "Restore only selected eligible match IDs");
assert(applied.skipped.some((s) => s.id === "epl_mw4_bad_team"), "Report blocked/skipped with reason");
assert(
  applied.nextState.matches.some((m) => m.id === "epl_mw1_a_b") &&
    applied.nextState.matches.some((m) => m.id === "epl_mw2_local_only"),
  "Preserve all original local matches",
);
assert(JSON.stringify(applied.nextState.players) === JSON.stringify(local.players), "Preserve all players");
assert(JSON.stringify(applied.nextState.teams) === JSON.stringify(local.teams), "Preserve all teams");
assert(
  JSON.stringify(applied.nextState.playerMatchPositions) === JSON.stringify(local.playerMatchPositions),
  "Preserve all playerMatchPositions",
);
assert(
  applied.nextState.matches.filter((m) => m.id === "epl_mw3_pub_only").length === 1,
  "Prevent duplicate match IDs",
);

// Stale snapshot
const staleLocal = baseLocal();
const staleFp = datasetFingerprint(staleLocal);
staleLocal.matches.push({
  id: "extra",
  leagueId: "epl",
  matchday: "MW 9",
  homeTeamId: "epl_a",
  awayTeamId: "epl_b",
  status: "FT",
  score: [0, 0],
  time: "x",
  lineups: { home: [], away: [] },
});
const stale = applyMatchCatalogRecovery(staleLocal, published, {
  selectedIds: ["epl_mw3_pub_only"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: staleFp,
});
assert(stale.ok === false && stale.error === "stale_snapshot", "Detect stale snapshots before application");

const verification = verifyMatchCatalogRecovery(local, applied.nextState, applied.restored, published);
assert(verification.ok === true, "Verify before-and-after dataset integrity");
assert(verification.summary.positionsUnchanged === true, "Verification confirms positions unchanged");
assert(verification.summary.noOverwrite === true, "Verification confirms no overwrite");

const log = buildMatchRecoveryLog({
  operationId: applied.operationId,
  at: applied.at,
  publishedRevision: published.dataRevision,
  publishedChecksum: "abc",
  localRevisionBefore: local.dataRevision,
  localChecksumBefore: "def",
  before: applied.before,
  after: applied.after,
  selected: ["epl_mw3_pub_only", "epl_mw4_bad_team"],
  restored: applied.restored,
  skipped: applied.skipped,
  backupFilename: "backup.json",
  backupChecksum: "chk",
  verification,
});
assert(log.restoredMatchIds.length === 1 && log.skipped.length >= 1, "Generate complete recovery logs");
assert(log.source.firebaseUsed === false, "Confirm no Firebase as source in log");

assert(JSON.stringify(local) === localBeforeJson, "No mutation of original local fixture");
assert(JSON.stringify(published) === publishedBeforeJson, "Confirm no published-data writes/mutations");

// data-store integration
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
  location: { protocol: "file:" },
  document: { body: { dataset: { page: "admin" } }, dispatchEvent() {} },
  CustomEvent: class CustomEvent {
    constructor(type) {
      this.type = type;
    }
  },
  fetch: async () => {
    throw new Error("fetch blocked in unit test");
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase82-reconciliation.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "phase83a-match-recovery.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "data-store.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(root, "squad-depth.js"), "utf8"), sandbox);
const FC = sandbox.FCDataStore;

const seed = baseLocal();
seed.leagueMeta = { epl: { matchweek: 1, dateRange: "—" } };
FC.init(seed);
const revBeforeBackup = FC.getState().dataRevision;
const backup = FC.exportExactLocalBackupForRecovery();
assert(backup.preview.matches === seed.matches.length, "Store backup contains expected matches");
assert(FC.getState().dataRevision === revBeforeBackup, "Backup download does not bump live revision");
assert(backup.meta.revisionPreserved === true, "Backup meta marks revision preserved");

const pub = basePublished();
const previewStore = sandbox.Phase83aMatchRecovery.buildMatchRecoveryPreview(FC.getState(), pub);
assert(previewStore.tallies.eligible >= 1, "Store preview finds eligible matches");
assert(typeof FC.buildMatchRecoveryPreviewAgainstDataJson === "function", "FC exposes match recovery preview API");
assert(typeof FC.applySelectedMatchRecovery === "function", "FC exposes match recovery apply API");
assert(typeof FC.exportExactLocalBackupForRecovery === "function", "FC exposes exact backup API");

const fp2 = sandbox.Phase83aMatchRecovery.datasetFingerprint(FC.getState());
const posBefore = JSON.stringify(FC.getState().playerMatchPositions);
const applyStore = await FC.applySelectedMatchRecovery({
  selectedIds: ["epl_mw3_pub_only"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: fp2,
  publishedState: pub,
  backupMeta: { filename: backup.filename, checksum: backup.checksum, revisionPreserved: true },
});
assert(applyStore.ok === true, "Store apply restores selected match");
assert(FC.getState().matches.some((m) => m.id === "epl_mw3_pub_only"), "Restored match present in store");
assert(JSON.stringify(FC.getState().playerMatchPositions) === posBefore, "Store positions unchanged after apply");
assert(applyStore.firebaseWrite === false && applyStore.publishedUnchanged === true, "Confirm no Firebase or published writes");

// Save failure rollback
const seed2 = baseLocal();
seed2.leagueMeta = { epl: { matchweek: 1, dateRange: "—" } };
store.clear();
FC.init(seed2);
const fp3 = sandbox.Phase83aMatchRecovery.datasetFingerprint(FC.getState());
// Force next save to fail by poisoning serialized content via marker in a field that gets saved
const originalSet = ls.setItem;
let failOnce = false;
ls.setItem = (k, v) => {
  if (!failOnce && k === sandbox.FCDataStore.STORAGE_KEY) {
    failOnce = true;
    const err = new Error("simulated quota");
    err.name = "QuotaExceededError";
    throw err;
  }
  return originalSet(k, v);
};
const failApply = await FC.applySelectedMatchRecovery({
  selectedIds: ["epl_mw3_pub_only"],
  backupAck: true,
  confirmed: true,
  previewFingerprint: fp3,
  publishedState: pub,
  backupMeta: { filename: "x.json", checksum: "y", revisionPreserved: true },
});
assert(failApply.ok === false && failApply.error === "save_failed", "Handle save failures safely");
assert(!FC.getState().matches.some((m) => m.id === "epl_mw3_pub_only"), "Rollback leaves match unrestored after save failure");
ls.setItem = originalSet;

// Schema smoke: restored match keeps published catalog shape (from earlier successful pure apply)
const schemaMatch = applied.nextState.matches.find((x) => x.id === "epl_mw3_pub_only");
assert(
  schemaMatch &&
    schemaMatch.homeTeamId === "epl_b" &&
    schemaMatch.awayTeamId === "epl_c" &&
    schemaMatch.leagueId === "epl" &&
    Array.isArray(schemaMatch.score),
  "Confirm no changes to the existing schema",
);

// Live snapshot dry preview against real data.json + phase82 slim local (read-only)
const slimPath = path.join(root, "backups/phase82-reconciliation/snapshot-local-fc_data_v1.slim.json");
const dataJsonPath = path.join(root, "data.json");
if (fs.existsSync(slimPath) && fs.existsSync(dataJsonPath)) {
  const liveLocal = JSON.parse(fs.readFileSync(slimPath, "utf8"));
  const livePub = JSON.parse(fs.readFileSync(dataJsonPath, "utf8"));
  const livePreview = buildMatchRecoveryPreview(liveLocal, livePub);
  assert(livePreview.tallies.candidates === 35, "Live: 35 published-only candidates");
  assert(livePreview.tallies.eligible === 35, "Live: 35 eligible");
  assert(livePreview.tallies.blocked === 0, "Live: 0 blocked");
  assert(livePreview.requiresFreshReview === false, "Live: matches Phase 8.2 baseline");
  // Dry-run only — do not apply to any persisted store
  const dry = applyMatchCatalogRecovery(liveLocal, livePub, {
    selectedIds: selectAllEligibleMatchIds(livePreview).slice(0, 2),
    backupAck: true,
    confirmed: true,
    previewFingerprint: livePreview.snapshots.local.fingerprint,
    dryRun: true,
  });
  assert(dry.ok && dry.dryRun, "Live dry-run only (no persistence)");
}

console.log("\n--- Phase 1–8.2 regression compatibility ---");
const suites = [
  "phase1-position-tests.mjs",
  "phase2-matchweek-tests.mjs",
  "phase3-player-position-ui-tests.mjs",
  "phase4-squad-depth-tests.mjs",
  "phase5-transfer-history-tests.mjs",
  "phase6-historical-audit-tests.mjs",
  "phase8-system-health-tests.mjs",
  "phase82-reconciliation-tests.mjs",
];
for (const file of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], {
    cwd: root,
    encoding: "utf8",
  });
  assert(r.status === 0, `Regression ${file} exit 0`);
  if (r.status !== 0) {
    console.error(r.stdout);
    console.error(r.stderr);
  }
}

console.log(`\nPhase 8.3A tests: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
