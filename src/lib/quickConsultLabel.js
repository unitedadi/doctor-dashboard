// Display labels only. Workflow decisions continue to use source, track and kind.
export function quickConsultTrackLabel(trackKey, consultationKind) {
  const track = String(trackKey || "").trim().toLowerCase();
  const labels = { "weight-loss": "Weight Loss", peptides: "Peptides", lab: "Lab results" };
  if (track) return Object.hasOwn(labels, track) ? labels[track] : "";

  // Older payloads may omit track. Use explicit contract markers, never absence.
  const kind = String(consultationKind || "").trim().toUpperCase();
  if (kind === "QUICK_LAB") return "Lab results";
  if (kind === "QUICK_PEPTIDES") return "Peptides";
  if (kind === "QUICK_WLP") return "Weight Loss";
  return "";
}
