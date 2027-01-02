// GET /api/graduation-requirements?major=ce&admissionYear=2026
export const requirementProfile = { majorId: "ce", admissionYear: "2026" };
export const requirements = (
  [
    { id: "total", category: "total", requiredCredits: 130 },
    { id: "required", category: "major_required", requiredCredits: 24 },
    { id: "elective", category: "major_elective", requiredCredits: 45 },
  ] as const
).map((row) => ({ ...row, trackId: null, sourceUrl: null }));

// Credits earned before the sample plan, excluding courses in the planner.
export const previousCredits = { total: 28, required: 3, elective: 6 };
