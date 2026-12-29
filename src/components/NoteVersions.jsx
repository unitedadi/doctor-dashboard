import * as React from "react";
export default function NoteVersions({ note }) {
  const versions = note.versions || [];
  if (versions.length < 2) return null;
  return <details className="doctor-note-versions"><summary>Version history ({versions.length})</summary>
    {versions.map(version => <article key={version.version_id}>
      <strong>{version.actor?.display_name || "Clinical team"}</strong>{" · "}
      <time>{version.created_at ? new Date(version.created_at).toLocaleString() : "Time unavailable"}</time>
      {version.legacy_snapshot ? <span> · Existing note before history tracking</span> : null}
      <p>{version.note_text}</p>
    </article>)}
  </details>;
}
