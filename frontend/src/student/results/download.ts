// A JSON file the server builds for the learner (FR-34, FR-38), saved through
// fetch first: an expired session goes to the login page instead of the browser
// saving an error page as the file.
export async function downloadJson(url: string, filename: string): Promise<void> {
  const r = await fetch(url, { credentials: "same-origin" });
  if (r.status === 401) {
    window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname + window.location.hash)}`);
    return;
  }
  if (!r.ok) throw new Error("export failed");
  const blob = await r.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
