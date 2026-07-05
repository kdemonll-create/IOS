// Local-first store: an in-memory + persisted mirror of each collection, plus a
// durable outbox. Writes update the mirror immediately, then attempt to sync to the
// backend when a token is present; failures queue for retry (OutboxPolicy parity).
import { storage } from "@/src/utils/storage";
import * as api from "./api";
import type { Collection } from "./api";
import type { SaveOutcome } from "../core/types";
import { ApiError } from "./api";

async function loadJSON<T>(key: string, fallback: T): Promise<T> {
  const raw = await storage.getItem(key, "");
  if (!raw) return fallback;
  try {
    return JSON.parse(raw as string) as T;
  } catch {
    return fallback;
  }
}
async function saveJSON(key: string, val: unknown): Promise<void> {
  await storage.setItem(key, JSON.stringify(val));
}

const COLLECTIONS: Collection[] = ["gd_people", "gd_incidents", "gd_eaps"];
const mirrorKey = (c: Collection) => `aegis.mirror.${c}`;
const OUTBOX_KEY = "aegis.outbox";

interface OutboxItem {
  id: string;
  collection: Collection;
  recordId: string;
  record: any;
  label: string;
  createdAt: number;
  attempts: number;
}

type AnyRecord = { id: string; [k: string]: unknown };

export class Store {
  private mirror: Record<Collection, Map<string, AnyRecord>> = {
    gd_people: new Map(),
    gd_incidents: new Map(),
    gd_eaps: new Map(),
  };
  private outbox: OutboxItem[] = [];
  online = true;
  private secureMode = false;
  onOutboxSynced?: (count: number) => void;

  setSecure(v: boolean) {
    this.secureMode = v;
  }
  private secure() {
    return this.secureMode;
  }

  async loadLocal(): Promise<void> {
    for (const c of COLLECTIONS) {
      const arr = await loadJSON<AnyRecord[]>(mirrorKey(c), []);
      this.mirror[c] = new Map(arr.map((r) => [r.id, r]));
    }
    this.outbox = await loadJSON<OutboxItem[]>(OUTBOX_KEY, []);
  }

  private async persist(c: Collection): Promise<void> {
    await saveJSON(mirrorKey(c), Array.from(this.mirror[c].values()));
  }
  private async persistOutbox(): Promise<void> {
    await saveJSON(OUTBOX_KEY, this.outbox);
  }

  list<T = AnyRecord>(c: Collection): T[] {
    return Array.from(this.mirror[c].values()) as unknown as T[];
  }
  get<T = AnyRecord>(c: Collection, id: string): T | undefined {
    return this.mirror[c].get(id) as unknown as T | undefined;
  }

  /** Pull reference data from the backend into the mirror (secure mode only). */
  async pullReference(): Promise<void> {
    if (!this.secure()) return;
    for (const c of COLLECTIONS) {
      try {
        const rows = await api.listRecords<AnyRecord>(c);
        this.mirror[c] = new Map(rows.map((r) => [r.id, r]));
        await this.persist(c);
      } catch {
        // keep local mirror on failure
      }
    }
  }

  /** Write a record locally then attempt to sync. */
  async put(c: Collection, record: AnyRecord, label: string): Promise<SaveOutcome> {
    this.mirror[c].set(record.id, record);
    await this.persist(c);

    if (!this.secure()) return "ok"; // local-only device mode

    try {
      await api.putRecord(c, record as any);
      this.online = true;
      return "ok";
    } catch (e) {
      const kind = e instanceof ApiError ? e.kind : "error";
      if (kind === "auth") return "auth"; // never queue a 401
      if (kind === "forbidden" || kind === "offline") {
        if (kind === "offline") this.online = false;
        this.enqueue(c, record, label);
        await this.persistOutbox();
        return kind;
      }
      return "error";
    }
  }

  private enqueue(c: Collection, record: AnyRecord, label: string): void {
    const idx = this.outbox.findIndex((o) => o.collection === c && o.recordId === record.id);
    const base: OutboxItem = {
      id: `${c}:${record.id}`,
      collection: c,
      recordId: record.id,
      record,
      label,
      createdAt: Date.now(),
      attempts: 0,
    };
    if (idx >= 0) {
      // de-dup: newer full-record write replaces the queued one
      base.createdAt = this.outbox[idx].createdAt;
      base.attempts = this.outbox[idx].attempts;
      this.outbox[idx] = base;
    } else {
      this.outbox.push(base);
    }
  }

  outboxCount(): number {
    return this.outbox.length;
  }

  async flushOutbox(): Promise<void> {
    if (!this.secure() || this.outbox.length === 0) return;
    const remaining: OutboxItem[] = [];
    let synced = 0;
    for (const item of this.outbox) {
      try {
        await api.putRecord(item.collection, item.record as any);
        synced += 1;
      } catch (e) {
        const kind = e instanceof ApiError ? e.kind : "error";
        if (kind === "auth") {
          remaining.push(item); // keep; user must re-auth
        } else {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        }
      }
    }
    this.outbox = remaining;
    await this.persistOutbox();
    if (synced > 0) this.onOutboxSynced?.(synced);
  }

  async wipe(): Promise<void> {
    for (const c of COLLECTIONS) {
      this.mirror[c] = new Map();
      await this.persist(c);
    }
    this.outbox = [];
    await this.persistOutbox();
  }
}

export const store = new Store();
