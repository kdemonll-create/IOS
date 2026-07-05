// CheckInComposer — ported 1:1 from FieldCompanionCore/CheckInComposer.swift.
import type {
  Person,
  CheckInSelection,
  CheckInMode,
  Fix,
  CheckLogEntry,
  Severity,
} from "./types";
import { fixToLastLocation } from "./types";

export const CHECK_LOG_CAP = 25;

export function applyCheckIn(
  person: Person,
  selection: CheckInSelection,
  mode: CheckInMode,
  isDuress: boolean,
  note: string | null,
  fix: Fix | null,
  now: number,
): Person {
  const p: Person = { ...person };
  p.lastCheckIn = now;
  if (isDuress || selection === "emergency") p.duressFlag = true;
  const entry: CheckLogEntry = {
    t: now,
    note: note && note.length > 0 ? note : null,
    mode,
    lat: fix?.lat ?? null,
    lng: fix?.lng ?? null,
  };
  let log = [entry, ...(p.checkLog ?? [])];
  if (log.length > CHECK_LOG_CAP) log = log.slice(0, CHECK_LOG_CAP);
  p.checkLog = log;
  if (fix) p.lastLocation = fixToLastLocation(fix, "checkin");
  return p;
}

export function applySOS(person: Person, fix: Fix | null, now: number): Person {
  const p: Person = { ...person };
  p.duressFlag = true;
  p.lastCheckIn = now;
  const entry: CheckLogEntry = {
    t: now,
    note: "SOS activated",
    mode: "duress",
    lat: fix?.lat ?? null,
    lng: fix?.lng ?? null,
  };
  let log = [entry, ...(p.checkLog ?? [])];
  if (log.length > CHECK_LOG_CAP) log = log.slice(0, CHECK_LOG_CAP);
  p.checkLog = log;
  if (fix) p.lastLocation = fixToLastLocation(fix, "sos");
  return p;
}

/** NEUTRAL success message. On duress this is forced to a plain "Checked in". */
export function successMessage(selection: CheckInSelection, isDuress: boolean): string {
  if (isDuress) return "Checked in";
  switch (selection) {
    case "emergency":
      return "Checked in — emergency raised";
    case "assist":
      return "Checked in — assistance requested";
    default:
      return "Checked in";
  }
}

export function incidentSeverity(selection: CheckInSelection): Severity | null {
  switch (selection) {
    case "emergency":
      return "critical";
    case "assist":
      return "elevated";
    default:
      return null;
  }
}
