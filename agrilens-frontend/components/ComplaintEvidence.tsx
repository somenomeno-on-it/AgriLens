"use client";

import { useEffect, useState } from "react";
import { fetchComplaintEvidence } from "@/lib/complaints";

export function ComplaintEvidence({ complaintId, file, label, preview = false }: {
  complaintId: string;
  file: string;
  label: string;
  preview?: boolean;
}) {
  const filename = file.split(/[\\/]/).pop() || file;
  const [requested, setRequested] = useState(preview);
  const [result, setResult] = useState<{ filename: string; url?: string }>();

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;

    fetchComplaintEvidence(complaintId, filename, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setResult({ filename, url: objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ filename });
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [complaintId, filename, requested]);

  const current = result?.filename === filename ? result : undefined;
  if (current?.url) {
    return (
      <a className="text-sm text-green-800 underline" href={current.url} target="_blank" rel="noreferrer">
        {preview && !filename.toLowerCase().endsWith(".pdf") ? (
          // The authenticated response is available only as a browser-local blob.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={current.url} alt="Complaint evidence" className="mb-2 h-44 w-full rounded object-cover" />
        ) : null}
        {label}
      </a>
    );
  }

  if (current) return <span role="status" className="text-sm text-muted-foreground">Evidence unavailable</span>;

  return (
    <button type="button" className="agri-btn-outline" onClick={() => setRequested(true)} disabled={requested}>
      {requested ? "Loading evidence…" : label}
    </button>
  );
}
