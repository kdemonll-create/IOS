// StatusEngine — ported 1:1 from FieldCompanionCore/StatusEngine.swift.
import type { Person } from "./types";

export type CheckInStatus = "ok" | "due" | "overdue" | "paused";

export const DEFAULT_INTERVAL = 720; // minutes
export const DEFAULT_WARN_MIN = 30; // minutes

export function nextDue(p: Person, now: number): number {
  const last = p.lastCheckIn ?? now;
  return last + (p.interval ?? DEFAULT_INTERVAL) * 60_000;
}

export function statusOf(p: Person | null | undefined, now: number): CheckInStatus {
  if (!p) return "due";
  if (p.status === "paused") return "paused";
  if (p.lastCheckIn == null) return "due";
  const next = nextDue(p, now);
  const warn = (p.warnMin ?? DEFAULT_WARN_MIN) * 60_000;
  if (now >= next) return "overdue";
  if (now >= next - warn) return "due";
  return "ok";
}

/** Milliseconds until due (positive) or since overdue (negative). */
export function msUntilDue(p: Person, now: number): number {
  return nextDue(p, now) - now;
}
