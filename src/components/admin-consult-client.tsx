"use client";

import { useCallback, useEffect, useState } from "react";
import { ADMIN_SECRET_HEADER } from "@/lib/admin-secret-header";

type ConsultAdminPayload = {
  assessmentId: string;
  email: string;
  customerName: string;
  paidAt: string | null;
  amountCents: number | null;
  commandCenterSyncStatus: string | null;
  commandCenterSyncError: string | null;
  canResyncEnrollment: boolean;
};

const STORAGE_KEY = "scalemaker-admin-secret";

function syncLabel(status: string | null): string {
  if (status === "pending" || status === "sent" || status === "failed") return status;
  if (!status) return "not started";
  return status;
}

export function AdminConsultClient({ initialAssessmentId = "" }: { initialAssessmentId?: string }) {
  const [assessmentId, setAssessmentId] = useState(initialAssessmentId);
  const [adminSecret, setAdminSecret] = useState("");
  const [consult, setConsult] = useState<ConsultAdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resyncing, setResyncing] = useState(false);

  useEffect(() => {
    if (initialAssessmentId) setAssessmentId(initialAssessmentId);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setAdminSecret(stored);
    } catch {
      // ignore
    }
  }, [initialAssessmentId]);

  const loadConsult = useCallback(async () => {
    setError(null);
    setConsult(null);
    const id = assessmentId.trim();
    const secret = adminSecret.trim();
    if (!id || !secret) {
      setError("Enter an assessment id and admin secret.");
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, secret);
    } catch {
      // ignore
    }
    setLoading(true);
    try {
      const response = await fetch(
        `/api/admin/consult?assessmentId=${encodeURIComponent(id)}`,
        { headers: { [ADMIN_SECRET_HEADER]: secret } }
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        consult?: ConsultAdminPayload;
      };
      if (!response.ok || !payload.ok || !payload.consult) {
        setError(payload.error ?? "Could not load consult.");
        return;
      }
      setConsult(payload.consult);
    } catch {
      setError("Could not load consult.");
    } finally {
      setLoading(false);
    }
  }, [adminSecret, assessmentId]);

  async function resyncEnrollment() {
    if (!consult?.canResyncEnrollment) return;
    const secret = adminSecret.trim();
    if (!secret) return;
    setResyncing(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/consult/resync-enrollment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [ADMIN_SECRET_HEADER]: secret,
        },
        body: JSON.stringify({ assessmentId: consult.assessmentId }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        commandCenterSyncStatus?: string | null;
        commandCenterSyncError?: string | null;
      };
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Resync failed.");
        return;
      }
      setConsult((prev) =>
        prev
          ? {
              ...prev,
              commandCenterSyncStatus: payload.commandCenterSyncStatus ?? prev.commandCenterSyncStatus,
              commandCenterSyncError: payload.commandCenterSyncError ?? null,
              canResyncEnrollment: payload.commandCenterSyncStatus === "failed",
            }
          : prev
      );
    } catch {
      setError("Resync failed.");
    } finally {
      setResyncing(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-10 font-sans text-forest">
      <h1 className="font-heading text-2xl font-bold">Project Plan consult</h1>
      <p className="mt-2 text-sm text-muted-foreground">Stacey admin lookup (not indexed).</p>
      <div className="mt-6 space-y-3">
        <label className="block text-sm">
          Assessment id
          <input
            className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
            value={assessmentId}
            onChange={(event) => setAssessmentId(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="block text-sm">
          Admin secret
          <input
            type="password"
            className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
            value={adminSecret}
            onChange={(event) => setAdminSecret(event.target.value)}
            autoComplete="off"
          />
        </label>
        <button
          type="button"
          className="rounded bg-forest px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          onClick={() => void loadConsult()}
          disabled={loading}
        >
          {loading ? "Loading…" : "Load consult"}
        </button>
      </div>
      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
      {consult ? (
        <section className="mt-8 space-y-2 rounded border border-border p-4 text-sm">
          <p>
            <span className="font-medium">Company:</span> {consult.customerName || "(none)"}
          </p>
          <p>
            <span className="font-medium">Email:</span> {consult.email}
          </p>
          <p>
            <span className="font-medium">Paid:</span> {consult.paidAt ?? "(not paid)"}
          </p>
          <p>
            <span className="font-medium">Amount (cents):</span>{" "}
            {consult.amountCents ?? "(unknown)"}
          </p>
          <p>
            <span className="font-medium">Command Center sync:</span>{" "}
            {syncLabel(consult.commandCenterSyncStatus)}
          </p>
          {consult.commandCenterSyncError ? (
            <p className="text-red-700">{consult.commandCenterSyncError}</p>
          ) : null}
          {consult.canResyncEnrollment ? (
            <button
              type="button"
              className="mt-2 rounded border border-forest px-3 py-1.5 text-sm disabled:opacity-50"
              disabled={resyncing}
              onClick={() => void resyncEnrollment()}
            >
              {resyncing ? "Resyncing…" : "Resync enrollment"}
            </button>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}