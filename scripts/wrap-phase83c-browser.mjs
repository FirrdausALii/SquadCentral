import fs from "fs";

let src = fs.readFileSync("scripts/lib/phase83c-source-conflict-resolution.mjs", "utf8");
src = src
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase82-reconciliation\.mjs["'];\s*/m, "")
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase83a-match-recovery\.mjs["'];\s*/m, "")
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase83b-provenance-audit\.mjs["'];\s*/m, "")
  .replace(/^export /gm, "");

const out = `/** Phase 8.3C source conflict resolution (browser). Generated from scripts/lib. */
(function (root) {
  const P82 = root.Phase82Reconciliation;
  const P83A = root.Phase83aMatchRecovery;
  const P83B = root.Phase83bProvenanceAudit;
  if (!P82 || !P83A || !P83B) throw new Error("Phase82/83a/83b must load before Phase83cSourceConflictResolution");
  const { cloneJson, indexById, teamName, playerName, positionRecordKey } = P82;
  const { simpleChecksum, datasetFingerprint } = P83A;
  const { REPORTED_LIVE } = P83B;

${src}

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
`;

fs.writeFileSync("phase83c-source-conflict-resolution.js", out);
console.log("wrote phase83c-source-conflict-resolution.js", out.length);
