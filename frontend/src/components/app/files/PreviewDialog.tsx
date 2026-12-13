"use client";

import { useEffect, useRef, useState } from "react";
import { PreviewStudio } from "./PreviewStudio";

/** The editor asks the server for the project's default page, including a live app when present. */
export function PreviewDialog({ projectApi, title, onClose }: { projectApi: string; title: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={`Preview: ${title}`} className="pv-modal">
      <PreviewStudio title={title} kind="website" website={{ base: projectApi, revision: String(revision) }}
        onClose={() => dialog.current?.close()} onRefresh={() => setRevision((n) => n + 1)} />
    </dialog>
  );
}
