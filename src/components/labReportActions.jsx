import { useRef, useState } from "react";
import { API_BASE } from "../config.js";
import { authFetch } from "../lib/authFetch.js";

export default function LabReportActions({ url, task, onResolved }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [downloaded, setDownloaded] = useState(false);
  const [preview, setPreview] = useState("");

  async function run(action) {
    if (busy) return;
    setDownloaded(false);
    setBusy(true);
    setError("");
    try {
      if (action === "close") {
        const response = await authFetch(`${API_BASE}/doctor/lab-tasks/close`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ doctor_id: task.doctorId, id: task.id, revision: task.raw.revision }),
        });
        if (!response.ok || !(await response.json()).closed) throw Error();
        onResolved?.(task.id);
        return;
      }
      const base = new URL(API_BASE || "/", location.origin);
      const target = new URL(url.startsWith("/") ? API_BASE + url : url, location.origin);
      if (target.origin !== base.origin) throw Error();
      const response = await authFetch(target.href, { cache: "no-store", redirect: "error" });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf")) throw Error();
      const objectUrl = URL.createObjectURL(await response.blob());
      if (action === "open") {
        setPreview(objectUrl);
        dialog.current.showModal();
      } else {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = "lab-results.pdf";
        link.click();
        setDownloaded(true);
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
      }
    } catch {
      setError(action === "close" ? "Could not confirm closure. Refresh the inbox." : "Report unavailable. Refresh to check for updates.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className={task ? "clinical-primary-action" : "btn-ghost"} disabled={busy || !url} onClick={() => run("open")}>Open PDF</button>
    <button type="button" className={task ? "clinical-secondary-action" : "btn-ghost"} disabled={busy || !url} onClick={() => run("download")}>Download results</button>
    {task?.raw.revision && <button type="button" className="clinical-secondary-action" disabled={busy} onClick={() => run("close")}>Close lab task</button>}
    {downloaded && <span role="status">Download started · lab-results.pdf</span>}
    {error && <p role="alert">{error}</p>}
    <dialog ref={dialog} aria-label="Lab report" className="lab-preview" onClose={() => { URL.revokeObjectURL(preview); setPreview(""); }}>
      <button type="button" className="btn-ghost" onClick={() => dialog.current.close()}>Close preview</button>
      {preview && <iframe title="Lab report PDF" src={preview} />}
    </dialog>
  </>;
}
