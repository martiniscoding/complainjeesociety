"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Toast } from "@/components/Toast";
import { ComplaintRow } from "@/components/admin/ComplaintRow";
import { EmptyState } from "@/components/admin/EmptyState";
import { FilterTabs } from "@/components/admin/FilterTabs";
import { SearchBar } from "@/components/admin/SearchBar";
import { StatBand, StatCard } from "@/components/admin/StatCard";
import type {
  AdminComplaintsResponse,
  ComplaintRecord,
  ComplaintStats,
} from "@/lib/types";
import type { ComplaintFilter } from "@/lib/validation";

const EMPTY_STATS: ComplaintStats = { total: 0, pending: 0, resolved: 0 };

export function AdminDashboard() {
  const router = useRouter();

  const [filter, setFilter] = useState<ComplaintFilter>("all");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [complaints, setComplaints] = useState<ComplaintRecord[]>([]);
  const [stats, setStats] = useState<ComplaintStats>(EMPTY_STATS);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());

  // Which query the list on screen belongs to. Comparing it with the query we
  // want gives us "busy" and "has ever loaded" without storing either.
  const requestKey = `${filter}\u0000${debouncedQuery}`;
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const busy = settledKey !== requestKey;
  const loaded = settledKey !== null;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();

    const params = new URLSearchParams({ filter });
    if (debouncedQuery) params.set("q", debouncedQuery);

    fetch(`/api/admin/complaints?${params}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/admin/login");
          return null;
        }
        if (!response.ok) throw new Error("request failed");
        return (await response.json()) as AdminComplaintsResponse;
      })
      .then((payload) => {
        if (!payload) return;
        setComplaints(payload.complaints);
        setStats(payload.stats);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setToast("Couldn't load complaints. Check your connection.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSettledKey(requestKey);
      });

    return () => controller.abort();
  }, [filter, debouncedQuery, requestKey, router]);

  const toggleResolved = useCallback(
    async (complaint: ComplaintRecord, next: boolean) => {
      const previous = complaint;

      // Optimistic: the row flips now, the server catches up.
      setPendingIds((ids) => new Set(ids).add(complaint.id));
      setComplaints((rows) =>
        rows.map((row) =>
          row.id === complaint.id
            ? {
                ...row,
                isResolved: next,
                resolvedAt: next ? new Date().toISOString() : null,
              }
            : row,
        ),
      );
      setStats((current) => ({
        total: current.total,
        resolved: current.resolved + (next ? 1 : -1),
        pending: current.pending + (next ? -1 : 1),
      }));

      try {
        const response = await fetch(
          `/api/admin/complaints/${complaint.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isResolved: next }),
          },
        );

        if (response.status === 401) {
          router.replace("/admin/login");
          return;
        }
        if (!response.ok) throw new Error("update failed");

        const payload = (await response.json()) as {
          complaint: ComplaintRecord;
        };
        setComplaints((rows) =>
          rows.map((row) =>
            row.id === complaint.id ? payload.complaint : row,
          ),
        );
      } catch {
        // Roll back to exactly what we had.
        setComplaints((rows) =>
          rows.map((row) => (row.id === complaint.id ? previous : row)),
        );
        setStats((current) => ({
          total: current.total,
          resolved: current.resolved + (next ? -1 : 1),
          pending: current.pending + (next ? 1 : -1),
        }));
        setToast(
          next
            ? "Couldn't mark that as resolved. Try again."
            : "Couldn't reopen that complaint. Try again.",
        );
      } finally {
        setPendingIds((ids) => {
          const nextIds = new Set(ids);
          nextIds.delete(complaint.id);
          return nextIds;
        });
      }
    },
    [router],
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const empty = useMemo(() => {
    if (debouncedQuery) {
      return {
        title: "No matches",
        body: `Nothing from a mentor or student called “${debouncedQuery}”. Try a shorter spelling.`,
      };
    }
    if (filter === "pending") {
      return {
        title: "Nothing pending",
        body: "Every complaint has been ticked off. Enjoy it while it lasts.",
      };
    }
    if (filter === "resolved") {
      return {
        title: "Nothing resolved yet",
        body: "Tick a complaint off in the Pending tab and it will show up here.",
      };
    }
    return {
      title: "No complaints yet",
      body: "When a student submits the form, it lands here — newest first.",
    };
  }, [debouncedQuery, filter]);

  return (
    <>
      <StatBand>
        <StatCard label="Total" value={stats.total} />
        <StatCard label="Pending" value={stats.pending} emphasis />
        <StatCard label="Resolved" value={stats.resolved} />
      </StatBand>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs value={filter} onChange={setFilter} />
        <SearchBar value={query} onChange={setQuery} />
      </div>

      <div
        className="mt-5 divide-y divide-line rounded-panel border border-line bg-panel"
        aria-busy={busy}
      >
        {!loaded && busy ? (
          <SkeletonRows />
        ) : complaints.length === 0 ? (
          <EmptyState title={empty.title} body={empty.body} />
        ) : (
          complaints.map((complaint) => (
            <ComplaintRow
              key={complaint.id}
              complaint={complaint}
              pending={pendingIds.has(complaint.id)}
              onToggle={(next) => toggleResolved(complaint, next)}
            />
          ))
        )}
      </div>

      {loaded && complaints.length > 0 ? (
        <p className="mt-3 text-[0.8125rem] text-faint">
          Showing {complaints.length}{" "}
          {complaints.length === 1 ? "complaint" : "complaints"}
          {busy ? ", refreshing…" : ""}
        </p>
      ) : null}

      {toast ? <Toast message={toast} onDismiss={dismissToast} /> : null}
    </>
  );
}

function SkeletonRows() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex gap-4 px-4 py-5 sm:px-5">
          <div className="size-5 shrink-0 rounded bg-field" />
          <div className="flex-1 space-y-2.5">
            <div className="h-3.5 w-1/3 rounded bg-field" />
            <div className="h-3 w-full rounded bg-field" />
            <div className="h-3 w-4/5 rounded bg-field" />
          </div>
        </div>
      ))}
    </div>
  );
}
