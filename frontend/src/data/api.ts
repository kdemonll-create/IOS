// Thin fetch wrapper over the AEGIS backend. Bearer-token auth (JWT).
import type { SaveOutcome } from "../core/types";

const BASE = (process.env.EXPO_PUBLIC_BACKEND_URL ?? "").replace(/\/$/, "") + "/api";

export type Collection = "gd_people" | "gd_incidents" | "gd_eaps";

export class ApiError extends Error {
  constructor(public kind: SaveOutcome, message?: string) {
    super(message ?? kind);
  }
}

let token: string | null = null;
export function setToken(t: string | null) {
  token = t;
}
export function getToken(): string | null {
  return token;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(`${BASE}${path}`, { ...init, headers: { ...headers(), ...(init.headers ?? {}) } });
  } catch {
    throw new ApiError("offline");
  }
  const text = await resp.text();
  let detail: string | undefined;
  if (text) {
    try {
      const parsed = JSON.parse(text);
      detail = typeof parsed?.detail === "string" ? parsed.detail : undefined;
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
export interface AuthResult {
  access_token: string;
  user: string;
  role: string;
}

export function login(username: string, password: string): Promise<AuthResult> {
  return request<AuthResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function register(username: string, password: string, invite_code: string): Promise<AuthResult> {
  return request<AuthResult>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, password, invite_code }),
  });
}

export interface StatusResult {
  mode: string;
  user: string | null;
  role: string | null;
}
export function serverStatus(): Promise<StatusResult> {
  return request<StatusResult>("/status", { method: "GET" });
}

// -------- records
export function listRecords<T>(col: Collection): Promise<T[]> {
  return request<T[]>(`/records/${col}`, { method: "GET" });
}

export function putRecord<T extends { id: string }>(col: Collection, record: T): Promise<T> {
  return request<T>(`/records/${col}/${record.id}`, {
    method: "PUT",
    body: JSON.stringify(record),
  });
}
