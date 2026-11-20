import fs from "fs";

let src = fs.readFileSync("scripts/lib/phase83b-provenance-audit.mjs", "utf8");
src = src
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase82-reconciliation\.mjs["'];\s*/m, "")
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*["']\.\/phase83a-match-recovery\.mjs["'];\s*/m, "")
  .replace(/^export /gm, "");

const out = `/** Phase 8.3B provenance audit (browser). Generated from scripts/lib/phase83b-provenance-audit.mjs */
(function (root) {
  const P82 = root.Phase82Reconciliation;
  const P83A = root.Phase83aMatchRecovery;
  if (!P82) throw new Error("Phase82Reconciliation must load before Phase83bProvenanceAudit");
  if (!P83A) throw new Error("Phase83aMatchRecovery must load before Phase83bProvenanceAudit");
  const {
    cloneJson,
    indexById,
    teamName,
    playerName,
    positionRecordKey,
    validateMatch,
    countGoalEvents,
    findPotentialDuplicates,
    buildDatasetReconciliationPreview,
  } = P82;
  const { simpleChecksum, datasetFingerprint } = P83A;

${src}

  root.Phase83bProvenanceAudit = {
    REPORTED_LIVE,
    scanArtifactPresence,
    classifyLocalOnlyMatch,
    classifyLocalOnlyPosition,
    classifySourceConflict,
    classifyPositionConflict,
    buildProvenanceAudit,
    summarizeProvenanceAudit,
    cloneJson,
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
`;

fs.writeFileSync("phase83b-provenance-audit.js", out);
console.log("wrote phase83b-provenance-audit.js", out.length);
