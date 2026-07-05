// IncidentFactory + id generator — ported from IncidentFactory.swift & AppModel.newId.
import type {
  Incident,
  IncidentLogEntry,
  ChecklistItem,
  Person,
  EAP,
  Severity,
} from "./types";

/** Mirror of the web uid(): prefix + base36(time) + 5 random base36 chars. */
export function newId(prefix: string): string {
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 7);
  return prefix + t + r;
}

export function defaultEAP(person: Person | null, eaps: EAP[]): string {
  const pid = person?.eapId;
  if (pid && eaps.some((e) => e.id === pid)) return pid;
  const comms = eaps.find((e) => e.category === "Comms");
  if (comms) return comms.id;
  return eaps[0]?.id ?? "";
}

export function checklistForEAP(eapId: string, eaps: EAP[]): ChecklistItem[] {
  const eap = eaps.find((e) => e.id === eapId);
  if (!eap) return [];
  return (eap.steps ?? [])
    .filter((s) => s.t === "action")
    .map((s) => ({ text: s.x, done: false, at: null }));
}

export function makeIncident(opts: {
  type: string;
  severity: Severity;
  title: string;
  desc?: string | null;
  location: string;
  lat?: number | null;
  lng?: number | null;
  me: Person | null;
  eaps: EAP[];
  now: number;
  photo?: string | null;
  extraLog?: IncidentLogEntry | null;
}): Incident {
  const { type, severity, title, desc, location, lat, lng, me, eaps, now, photo, extraLog } = opts;
  const eapId = defaultEAP(me, eaps);
  const log: IncidentLogEntry[] = [
    {
      t: now,
      kind: "status",
      text: "Reported from field companion" + (desc ? `: ${desc}` : ""),
    },
  ];
  if (extraLog) log.push(extraLog);
  return {
    id: newId("inc_"),
    title: title || type,
    type,
    severity,
    location,
    lat: lat ?? null,
    lng: lng ?? null,
    eapId,
    personIds: me ? [me.id] : [],
    status: "active",
    opened: now,
    closed: null,
    log,
    checklist: checklistForEAP(eapId, eaps),
    outcome: "",
    source: "field-companion",
    reportedBy: me?.name ?? "Unregistered device",
    photo: photo ?? null,
  };
}
