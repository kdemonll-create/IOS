// Domain models — ported from FieldCompanionCore/Models.swift.
// All timestamps are epoch MILLISECONDS (number).

export type Severity = "low" | "elevated" | "high" | "critical";
export type CheckInSelection = "ok" | "assist" | "emergency";
export type CheckInMode = "ok" | "assist" | "emergency" | "duress" | "code";

export interface CheckLogEntry {
  t: number;
  note?: string | null;
  mode: string; // "ok" | "assist" | "emergency" | "duress" | "code"
  lat?: number | null;
  lng?: number | null;
}

export interface LastLocation {
  lat: number;
  lng: number;
  acc?: number | null; // rounded metres
  t: number;
  source: string; // "checkin" | "ping" | "track" | "sos"
}

export interface Person {
  id: string;
  name: string;
  role?: string | null;
  org?: string | null;
  location?: string | null; // free-text assigned base/city (NOT a coordinate)
  phone?: string | null;
  interval?: number | null; // minutes; default 720
  warnMin?: number | null; // minutes; default 30
  status?: string | null; // "active" | "paused"
  lastCheckIn?: number | null; // epoch ms; null => due
  checkLog?: CheckLogEntry[] | null; // newest-first, capped 25
  lastLocation?: LastLocation | null;
  eapId?: string | null;
  safeWord?: string | null;
  duressWord?: string | null;
  // WRITTEN by check-in/SOS but NEVER READ into any on-device UI. §7.
  duressFlag?: boolean | null;
  lat?: number | null;
  lng?: number | null;
  [k: string]: unknown; // preserve unknown server fields
}

export interface IncidentLogEntry {
  t: number;
  kind: string; // "status" | "alert"
  text: string;
}

export interface ChecklistItem {
  text: string;
  done: boolean;
  at?: number | null;
}

export interface Incident {
  id: string;
  title: string;
  type: string;
  severity: Severity;
  location: string;
  lat?: number | null;
  lng?: number | null;
  eapId: string;
  personIds: string[];
  status: string; // "active" | "stood-down" | "closed"
  opened: number;
  closed?: number | null;
  log: IncidentLogEntry[];
  checklist: ChecklistItem[];
  outcome: string;
  source: string; // "field-companion"
  reportedBy: string;
  photo?: string | null;
  [k: string]: unknown;
}

export interface EAPStep {
  t: string; // "action" steps seed the checklist
  x: string;
}

export interface EAP {
  id: string;
  category?: string | null;
  steps?: EAPStep[] | null;
}

export interface Fix {
  lat: number;
  lng: number;
  acc: number; // metres
  t: number; // epoch ms
}

export function fixToLastLocation(f: Fix, source: string): LastLocation {
  return {
    lat: f.lat,
    lng: f.lng,
    acc: f.acc > 0 ? Math.round(f.acc) : null,
    t: f.t,
    source,
  };
}

// Write outcome — mirrors OutboxPolicy.SaveOutcome.
export type SaveOutcome = "ok" | "auth" | "forbidden" | "offline" | "error";
