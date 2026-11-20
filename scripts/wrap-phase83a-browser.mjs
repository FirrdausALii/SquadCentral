import fs from "fs";

// Browser build: inline Phase 8.3A helpers + import-free copies of needed 8.2 utils.
// Simpler approach: load phase82 IIFE first in HTML; phase83a depends on Phase82Reconciliation.

const src = fs.readFileSync("scripts/lib/phase83a-match-recovery.mjs", "utf8");

// Strip ESM imports/exports and bind to Phase82Reconciliation globals.
let body = src
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase82-reconciliation\.mjs["'];\s*/m, "")
  .replace(/^export /gm, "");

const out = `/** Phase 8.3A match catalog recovery (browser). Generated from scripts/lib/phase83a-match-recovery.mjs */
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

${body}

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
`;

fs.writeFileSync("phase83a-match-recovery.js", out);
console.log("wrote phase83a-match-recovery.js", out.length);
