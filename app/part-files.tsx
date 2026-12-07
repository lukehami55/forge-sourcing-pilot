"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";

export type PartFile = { name: string; size: number };
const handoffKey = "forge.intake.files";

function mergeFiles(existing: PartFile[], incoming: PartFile[], accepts: RegExp) {
  if (incoming.some(file => !accepts.test(file.name) || !file.size || file.size > 20_000_000 || file.name.length > 160)) {
    throw new Error("Check the file type and choose nonempty files up to 20 MB each.");
  }
  const files = new Map(existing.map(file => [file.name, file]));
  incoming.forEach(({ name, size }) => files.set(name, { name, size }));
  if (files.size > 10) throw new Error("Choose up to ten files per request.");
  return [...files.values()];
}

export function readHandoff(): PartFile[] {
  if (new URLSearchParams(location.search).get("from") !== "design") return [];
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(handoffKey) || "[]");
    if (!Array.isArray(saved) || saved.some(item => typeof item?.name !== "string" || !Number.isInteger(item?.size) || item.size < 1)) return [];
    return mergeFiles([], saved, /\.(step|stp|pdf)$/i);
  } catch { return []; }
}

export function FileDrop({ title, accept, files, onFiles }: {
  title: string; accept: "cad" | "drawing" | "both"; files: PartFile[]; onFiles: (files: PartFile[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const formats = accept === "cad" ? ".step,.stp" : accept === "drawing" ? ".pdf" : ".step,.stp,.pdf";
  const pattern = accept === "cad" ? /\.(step|stp)$/i : accept === "drawing" ? /\.pdf$/i : /\.(step|stp|pdf)$/i;
  function select(picked: FileList | null) {
    if (!picked?.length) return;
    try {
      const next = mergeFiles(files, Array.from(picked), pattern);
      setError("");
      onFiles(next);
    } catch (err) { setError(err instanceof Error ? err.message : "Open the quote form to choose your files."); }
    if (input.current) input.current.value = "";
  }
  return <div className="file-control">
    <button className={"file-drop" + (dragging ? " dragging" : "")} type="button" onClick={() => input.current?.click()}
      onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); select(event.dataTransfer.files); }}>
      <FileUp aria-hidden="true" size={27}/><strong>{title}</strong>
      <span>{accept === "both" ? "STEP model required · PDF drawing optional" : "Drop or choose " + (accept === "cad" ? "STEP files" : "PDF files")}</span>
    </button>
    <input type="file" ref={input} accept={formats} multiple hidden aria-label={title} onChange={event => select(event.target.files)} />
    {error && <p className="inline-error" role="alert">{error}</p>}
  </div>;
}

export function StartQuote() {
  function continueWithFiles(files: PartFile[]) {
    if (!files.some(file => /\.(step|stp)$/i.test(file.name))) {
      throw new Error("Add a sample STEP model along with the PDF drawing.");
    }
    try { sessionStorage.setItem(handoffKey, JSON.stringify(files)); }
    catch { throw new Error("Browser storage is unavailable. Open the quote form to choose files."); }
    location.assign("/workspace?view=new&from=design");
  }
  return <div className="start-quote">
    <h2>Start with a sample design</h2>
    <FileDrop title="Drop or choose sample files" accept="both" files={[]} onFiles={continueWithFiles} />
    <p>Use sample files up to 20 MB each. This pilot records file names and sizes only.</p>
    <a href="/workspace?view=new&sample=1">Use the sample housing</a>
  </div>;
}
