// AEGIS API client — talks DIRECTLY to the Guardian server (globalresponseteam.org)
// using its native cookie-session contract, mirroring the original iOS APIClient:
//   POST /api/login   { user, pass }        (sets the session cookie)
//   POST /api/redeem  { code, user, pass }
//   POST /api/logout
//   GET  /api/status  -> { mode, configured, user, role }
//   GET  /api/collections/{c}          -> [record]
//   POST /api/collections/{c}  <record> -> upsert by record.id
//
// Auth is carried by the httpOnly session cookie (credentials: "include"). On
// native, fetch uses the platform cookie jar automatically; on web the server
// must send CORS Allow-Credentials for the app origin.
import type { SaveOutcome } from "../core/types";

export const DEFAULT_SERVER_BASE = "https://globalresponseteam.org";

const DEFAULT_BASE = (
  process.env.EXPO_PUBLIC_AEGIS_SERVER?.trim() || DEFAULT_SERVER_BASE
).replace(/\/$/, "");
let serverBase = DEFAULT_BASE;

export function setServerBase(u: string) {
  serverBase = (u || "").replace(/\/$/, "");
}
export function getServerBase(): string {
  return serverBase;
}

export type Collection = "gd_people" | "gd_incidents" | "gd_eaps";

export class ApiError extends Error {
  constructor(public kind: SaveOutcome, message?: string) {
    super(message ?? kind);
  }
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  if (!serverBase) throw new ApiError("offline", "No server configured");
  let resp: Response;
  try {
    resp = await fetch(`${serverBase}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json", // CSRF-critical for the AEGIS API
        Accept: "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("offline");
  }
  const text = await resp.text();
  let detail: string | undefined;
  if (text) {
    try {
      const p = JSON.parse(text);
      detail =
        typeof p?.message === "string"
          ? p.message
          : typeof p?.error === "string"
            ? p.error
            : typeof p?.detail === "string"
              ? p.detail
              : undefined;
    } catch {
      /* non-JSON body */
    }
  }
  if (resp.status === 401) throw new ApiError("auth", detail ?? "Session expired");
  if (resp.status === 403) throw new ApiError("forbidden", detail ?? "Forbidden");
  if (!resp.ok) throw new ApiError("error", detail ?? `Server ${resp.status}`);
  return (text ? JSON.parse(text) : null) as T;
}

// -------- auth
export function login(user: string, pass: string): Promise<unknown> {
  return request("/api/login", { method: "POST", body: JSON.stringify({ user, pass }) });
}

export function redeem(code: string, user: string, pass: string): Promise<unknown> {
  return request("/api/redeem", { method: "POST", body: JSON.stringify({ code, user, pass }) });
}

export function logout(): Promise<unknown> {
  return request("/api/logout", { method: "POST", body: JSON.stringify({}) });
}

export interface StatusResult {
  mode: string;
  user: string | null;
  role: string | null;
  configured?: boolean;
}
export function serverStatus(): Promise<StatusResult> {
  return request<StatusResult>("/api/status", { method: "GET" });
}

// -------- records (opaque collections)
export function listRecords<T>(col: Collection): Promise<T[]> {
  return request<T[]>(`/api/collections/${col}`, { method: "GET" });
}

export function putRecord<T extends { id: string }>(col: Collection, record: T): Promise<unknown> {
  // The AEGIS API upserts by the record's own id carried in the body.
  return request(`/api/collections/${col}`, { method: "POST", body: JSON.stringify(record) });
}
