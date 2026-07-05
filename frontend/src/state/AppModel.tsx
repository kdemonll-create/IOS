// AppModel — the shared application state + safety actions. Ported from the iOS
// AppModel.swift. Delegates every safety decision to the pure core modules; this
// provider is orchestration only.
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Platform } from "react-native";
import * as Location from "expo-location";
import { storage } from "@/src/utils/storage";

import type {
  Person,
  EAP,
  Incident,
  CheckInSelection,
  Fix,
  Severity,
  SaveOutcome,
} from "../core/types";
import { resolveDuress } from "../core/duress";
import {
  applyCheckIn,
  applySOS,
  successMessage,
  incidentSeverity,
} from "../core/checkInComposer";
import { makeIncident, newId } from "../core/incidentFactory";
import { store } from "../data/store";
import * as api from "../data/api";

export type Session = "loading" | "onboarding" | "ready";
export type DotState = "on" | "warn" | "off";

export interface DeviceSettings {
  shareLoc: boolean;
  trackDefault: boolean;
  interval: number; // live-tracking ping interval, seconds
}
const DEFAULT_SETTINGS: DeviceSettings = { shareLoc: false, trackDefault: false, interval: 60 };

export type BeaconKind = "sos" | "location";
export interface BeaconPresentation {
  lat: number;
  lng: number;
  acc?: number | null;
  kind: BeaconKind;
  title: string;
  subtitle?: string | null;
  at?: number | null;
}

export interface SOSResult {
  confirmed: boolean;
  reason: SaveOutcome;
  fix: Fix | null;
}

const SERVER_KEY = "aegis.server";
const SECURE_KEY = "aegis.secure"; // "1" once a server session has been established
const ME_KEY = "aegis.field.me";
const SETTINGS_KEY = "aegis.field.settings";

interface AppModelValue {
  session: Session;
  user: string | null;
  role: string | null;
  isSecure: boolean;
  isOnline: boolean;
  me: Person | null;
  roster: Person[];
  eaps: EAP[];
  settings: DeviceSettings;
  gps: DotState;
  outboxCount: number;
  flash: string | null;
  beacon: BeaconPresentation | null;
  isTrackingLive: boolean;
  locationBlocked: boolean;
  serverUrl: string;

  setFlash: (s: string | null) => void;
  setServerURL: (s: string) => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  register: (code: string, username: string, password: string) => Promise<void>;
  continueLocal: (name: string, role?: string | null) => Promise<void>;
  signOut: () => Promise<void>;
  selectIdentity: (id: string | null) => void;
  enroll: (name: string, role?: string | null) => Promise<void>;
  checkIn: (
    selection: CheckInSelection,
    note: string,
    code: string,
    attachLocation: boolean,
  ) => Promise<void>;
  report: (opts: {
    type: string;
    severity: Severity;
    title: string;
    desc: string;
    location: string;
    lat: number | null;
    lng: number | null;
    photo: string | null;
  }) => Promise<SaveOutcome>;
  fireSOS: () => Promise<SOSResult>;
  ping: () => Promise<void>;
  setLiveTracking: (on: boolean) => void;
  saveCodeWords: (safe: string, duress: string) => Promise<void>;
  updateSettings: (mutate: (s: DeviceSettings) => DeviceSettings) => void;
  fixForForm: () => Promise<Fix | null>;
  loadIncidents: () => Incident[];
  myReports: () => Incident[];
  showBeacon: (b: BeaconPresentation) => void;
  dismissBeacon: () => void;
  wipeLocal: () => Promise<void>;
  openLocationSettings: () => void;
}

const Ctx = createContext<AppModelValue | null>(null);

export function useAppModel(): AppModelValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppModel must be used within AppModelProvider");
  return v;
}

function messageFor(o: SaveOutcome): string {
  switch (o) {
    case "ok":
      return "";
    case "auth":
      return "Your session expired — sign in again to save this.";
    case "forbidden":
      return "Your account can’t save changes right now. Queued — it will sync once you have access.";
    case "offline":
      return "No connection — queued, will sync automatically.";
    default:
      return "Something went wrong saving that.";
  }
}

export function AppModelProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>("loading");
  const [user, setUser] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [isSecure, setIsSecure] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [me, setMe] = useState<Person | null>(null);
  const [roster, setRoster] = useState<Person[]>([]);
  const [eaps, setEaps] = useState<EAP[]>([]);
  const [settings, setSettings] = useState<DeviceSettings>(DEFAULT_SETTINGS);
  const [gps, setGps] = useState<DotState>("off");
  const [outboxCount, setOutboxCount] = useState(0);
  const [flash, setFlashState] = useState<string | null>(null);
  const [beacon, setBeacon] = useState<BeaconPresentation | null>(null);
  const [isTrackingLive, setIsTrackingLive] = useState(false);
  const [locationBlocked, setLocationBlocked] = useState(false);
  const [serverUrl, setServerUrl] = useState<string>(api.getServerBase());

  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackSub = useRef<Location.LocationSubscription | null>(null);

  const setFlash = useCallback((s: string | null) => {
    setFlashState(s);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    if (s) flashTimer.current = setTimeout(() => setFlashState(null), 2600);
  }, []);

  const refreshOutbox = useCallback(() => setOutboxCount(store.outboxCount()), []);

  const loadReference = useCallback(() => {
    setRoster(store.list<Person>("gd_people"));
    setEaps(store.list<EAP>("gd_eaps"));
  }, []);

  const resolveSavedIdentity = useCallback(async () => {
    const id = await storage.getItem(ME_KEY, "");
    if (id) {
      const found = store.list<Person>("gd_people").find((p) => p.id === id);
      if (found) setMe(found);
    }
  }, []);

  // ---- bootstrap
  const bootstrap = useCallback(async () => {
    store.onOutboxSynced = (n) => {
      setFlash(`${n} queued item${n === 1 ? "" : "s"} synced`);
      refreshOutbox();
    };
    await store.loadLocal();

    const savedSettings = await storage.getItem(SETTINGS_KEY, "");
    if (savedSettings) {
      try {
        setSettings(JSON.parse(savedSettings as string));
      } catch {}
    }

    // Server base: saved override or the env default.
    const savedServer = await storage.getItem(SERVER_KEY, "");
    if (savedServer) {
      api.setServerBase(savedServer as string);
      setServerUrl(savedServer as string);
    }
    const wasSecure = (await storage.getItem(SECURE_KEY, "")) === "1";

    if (api.getServerBase()) {
      try {
        const s = await api.serverStatus();
        setIsOnline(true);
        if (s.mode === "secure" && s.user) {
          setIsSecure(true);
          store.setSecure(true);
          await storage.setItem(SECURE_KEY, "1");
          setUser(s.user);
          setRole(s.role);
          await store.pullReference();
          await store.flushOutbox();
          loadReference();
          await resolveSavedIdentity();
          refreshOutbox();
          setSession("ready");
          return;
        }
        // Reachable but no active session -> clear the stale secure flag.
        await storage.removeItem(SECURE_KEY);
      } catch {
        // Server unreachable (offline / blocked). If we were paired before,
        // keep using the app in secure-offline mode so writes queue.
        setIsOnline(false);
        if (wasSecure) {
          setIsSecure(true);
          store.setSecure(true);
          loadReference();
          await resolveSavedIdentity();
          refreshOutbox();
          setSession(store.list<Person>("gd_people").length ? "ready" : "onboarding");
          return;
        }
      }
    }

    // local-only device mode
    setIsSecure(false);
    store.setSecure(false);
    loadReference();
    await resolveSavedIdentity();
    refreshOutbox();
    setSession(store.list<Person>("gd_people").length ? "ready" : "onboarding");
  }, [loadReference, resolveSavedIdentity, refreshOutbox, setFlash]);

  useEffect(() => {
    bootstrap();
    return () => {
      if (trackSub.current) trackSub.current.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- server config
  const setServerURL = useCallback(
    async (s: string) => {
      const trimmed = s.trim();
      api.setServerBase(trimmed);
      setServerUrl(api.getServerBase());
      await storage.setItem(SERVER_KEY, trimmed);
      await bootstrap();
    },
    [bootstrap],
  );

  // ---- auth
  const login = useCallback(
    async (username: string, password: string) => {
      await api.login(username, password); // sets the session cookie
      await bootstrap();
    },
    [bootstrap],
  );

  const register = useCallback(
    async (code: string, username: string, password: string) => {
      await api.redeem(code, username, password);
      await bootstrap();
    },
    [bootstrap],
  );

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* best-effort */
    }
    await storage.removeItem(SECURE_KEY);
    store.setSecure(false);
    setMe(null);
    setUser(null);
    setRole(null);
    setIsSecure(false);
    setSession("onboarding");
  }, []);

  // ---- identity
  const selectIdentity = useCallback((id: string | null) => {
    const found = id ? store.list<Person>("gd_people").find((p) => p.id === id) ?? null : null;
    setMe(found);
    storage.setItem(ME_KEY, id ?? "");
  }, []);

  const enroll = useCallback(
    async (name: string, r?: string | null) => {
      const rec: Person = {
        id: newId("gp_"),
        name,
        role: r ?? null,
        org: "",
        location: "",
        phone: "",
        interval: 720,
        warnMin: 30,
        status: "active",
        lastCheckIn: null,
        checkLog: [],
      };
      const outcome = await store.put("gd_people", rec as any, "enrollment");
      loadReference();
      setMe(rec);
      await storage.setItem(ME_KEY, rec.id);
      setSession("ready");
      setFlash(outcome === "ok" ? `Enrolled as ${name}` : messageFor(outcome));
      refreshOutbox();
    },
    [loadReference, refreshOutbox, setFlash],
  );

  const continueLocal = useCallback(
    async (name: string, r?: string | null) => {
      await enroll(name, r);
    },
    [enroll],
  );

  // ---- location
  const captureFix = useCallback(
    async (timeoutMs = 12000): Promise<Fix | null> => {
      try {
        let perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== "granted") {
          if (perm.canAskAgain) {
            perm = await Location.requestForegroundPermissionsAsync();
          }
        }
        if (perm.status !== "granted") {
          setLocationBlocked(!perm.canAskAgain);
          setGps("off");
          setFlash("Location permission needed. Enable it to attach your position.");
          return null;
        }
        setLocationBlocked(false);
        const pos = (await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs)),
        ])) as Location.LocationObject;
        setGps("on");
        return {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: pos.coords.accuracy ?? 0,
          t: pos.timestamp,
        };
      } catch {
        setGps("off");
        return null;
      }
    },
    [setFlash],
  );

  const fixForForm = useCallback(() => captureFix(), [captureFix]);

  // ---- check-in
  const checkIn = useCallback(
    async (selection: CheckInSelection, note: string, code: string, attachLocation: boolean) => {
      if (!me) {
        setFlash("Pick who you are on the Me tab first");
        return;
      }
      const resolved = resolveDuress(code, selection, me);
      let fix: Fix | null = null;
      if (attachLocation || settings.shareLoc) fix = await captureFix();
      const now = Date.now();
      const person = applyCheckIn(me, selection, resolved.mode, resolved.isDuress, note, fix, now);
      const outcome = await store.put("gd_people", person as any, "check-in");
      setMe(person);
      loadReference();

      const sev = incidentSeverity(selection);
      if (sev) {
        const title = (selection === "emergency" ? "Emergency — " : "Assistance — ") + person.name;
        const type = selection === "emergency" ? "Emergency — self-reported" : "Assistance requested";
        const inc = makeIncident({
          type,
          severity: sev,
          title,
          desc: note || null,
          location: person.location ?? "",
          lat: fix?.lat ?? null,
          lng: fix?.lng ?? null,
          me: person,
          eaps,
          now,
        });
        await store.put("gd_incidents", inc as any, "incident report");
      }
      // NEUTRAL messaging.
      setFlash(
        outcome === "ok"
          ? successMessage(selection, resolved.isDuress)
          : messageFor(outcome),
      );
      refreshOutbox();
    },
    [me, settings.shareLoc, eaps, captureFix, loadReference, refreshOutbox, setFlash],
  );

  // ---- report
  const report = useCallback(
    async (opts: {
      type: string;
      severity: Severity;
      title: string;
      desc: string;
      location: string;
      lat: number | null;
      lng: number | null;
      photo: string | null;
    }): Promise<SaveOutcome> => {
      const inc = makeIncident({
        type: opts.type,
        severity: opts.severity,
        title: opts.title || opts.type,
        desc: opts.desc || null,
        location: opts.location,
        lat: opts.lat,
        lng: opts.lng,
        me,
        eaps,
        now: Date.now(),
        photo: opts.photo,
      });
      const outcome = await store.put("gd_incidents", inc as any, "incident report");
      setFlash(outcome === "ok" ? "Report submitted to Guardian" : messageFor(outcome));
      refreshOutbox();
      return outcome;
    },
    [me, eaps, refreshOutbox, setFlash],
  );

  // ---- SOS
  const fireSOS = useCallback(async (): Promise<SOSResult> => {
    const fix = await captureFix(8000);
    let personOutcome: SaveOutcome = "ok";
    let updated = me;
    if (me) {
      updated = applySOS(me, fix, Date.now());
      personOutcome = await store.put("gd_people", updated as any, "SOS");
      setMe(updated);
      loadReference();
    }
    const extra = {
      t: Date.now(),
      kind: "alert",
      text: fix ? `SOS beacon @ ${fix.lat}, ${fix.lng}` : "SOS beacon — location unavailable",
    };
    const inc = makeIncident({
      type: "SOS / Emergency",
      severity: "critical",
      title: "SOS — " + (me?.name ?? "Unregistered device"),
      desc: "Emergency SOS activated from field companion",
      location: me?.location ?? "",
      lat: fix?.lat ?? null,
      lng: fix?.lng ?? null,
      me: updated,
      eaps,
      now: Date.now(),
      extraLog: extra,
    });
    const incOutcome = await store.put("gd_incidents", inc as any, "incident report");
    refreshOutbox();
    const confirmed = personOutcome === "ok" && incOutcome === "ok";
    if (fix) {
      setBeacon({
        lat: fix.lat,
        lng: fix.lng,
        acc: fix.acc,
        kind: "sos",
        title: "SOS location sent",
        subtitle: null,
        at: Date.now(),
      });
    }
    return { confirmed, reason: incOutcome === "ok" ? personOutcome : incOutcome, fix };
  }, [me, eaps, captureFix, loadReference, refreshOutbox]);

  // ---- ping + tracking
  const ping = useCallback(async () => {
    const fix = await captureFix();
    if (!fix) {
      setFlash("Location unavailable.");
      return;
    }
    if (me) {
      const updated: Person = {
        ...me,
        lastLocation: { lat: fix.lat, lng: fix.lng, acc: Math.round(fix.acc), t: fix.t, source: "ping" },
      };
      const outcome = await store.put("gd_people", updated as any, "location ping");
      setMe(updated);
      loadReference();
      setFlash(outcome === "ok" ? "Location pinged — visible in Guardian" : messageFor(outcome));
    } else {
      setFlash("Location pinged (pick who you are on the Me tab to share it)");
    }
    refreshOutbox();
  }, [me, captureFix, loadReference, refreshOutbox, setFlash]);

  const onTrackFix = useCallback(
    async (pos: Location.LocationObject) => {
      setMe((cur) => {
        if (!cur) return cur;
        const updated: Person = {
          ...cur,
          lastLocation: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: Math.round(pos.coords.accuracy ?? 0),
            t: pos.timestamp,
            source: "track",
          },
        };
        store.put("gd_people", updated as any, "live tracking");
        return updated;
      });
    },
    [],
  );

  const setLiveTracking = useCallback(
    (on: boolean) => {
      if (on) {
        if (!settings.trackDefault) {
          setFlash("Turn on “Allow live tracking” on the Me tab first");
          return;
        }
        (async () => {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.status !== "granted") {
            setLocationBlocked(!perm.canAskAgain);
            setFlash("Location permission needed for live tracking.");
            return;
          }
          if (trackSub.current) trackSub.current.remove();
          trackSub.current = await Location.watchPositionAsync(
            { accuracy: Location.Accuracy.Balanced, timeInterval: settings.interval * 1000, distanceInterval: 25 },
            onTrackFix,
          );
          setIsTrackingLive(true);
          setFlash("Live tracking on — a red indicator will stay visible");
        })();
      } else {
        if (trackSub.current) {
          trackSub.current.remove();
          trackSub.current = null;
        }
        setIsTrackingLive(false);
        setFlash("Live tracking off");
      }
    },
    [settings.trackDefault, settings.interval, onTrackFix, setFlash],
  );

  // ---- code words
  const saveCodeWords = useCallback(
    async (safe: string, duress: string) => {
      if (!me) {
        setFlash("Sign in first to store your code words");
        return;
      }
      const updated: Person = { ...me, safeWord: safe.trim(), duressWord: duress.trim() };
      const outcome = await store.put("gd_people", updated as any, "code words");
      setMe(updated);
      loadReference();
      setFlash(outcome === "ok" ? "Code words saved" : messageFor(outcome));
    },
    [me, loadReference, setFlash],
  );

  const updateSettings = useCallback(
    (mutate: (s: DeviceSettings) => DeviceSettings) => {
      setSettings((cur) => {
        const next = mutate({ ...cur });
        storage.setItem(SETTINGS_KEY, JSON.stringify(next));
        if (!next.trackDefault && isTrackingLive) setLiveTracking(false);
        return next;
      });
    },
    [isTrackingLive, setLiveTracking],
  );

  const loadIncidents = useCallback(() => store.list<Incident>("gd_incidents"), []);
  const myReports = useCallback(() => {
    return store
      .list<Incident>("gd_incidents")
      .filter((i) => i.source === "field-companion" || i.reportedBy === me?.name)
      .sort((a, b) => b.opened - a.opened);
  }, [me]);

  const showBeacon = useCallback((b: BeaconPresentation) => setBeacon(b), []);
  const dismissBeacon = useCallback(() => setBeacon(null), []);

  const wipeLocal = useCallback(async () => {
    await storage.removeItem(ME_KEY);
    await storage.removeItem(SETTINGS_KEY);
    await store.wipe();
    setSettings(DEFAULT_SETTINGS);
    setMe(null);
    loadReference();
    setFlash("Local companion data cleared");
  }, [loadReference, setFlash]);

  const openLocationSettings = useCallback(() => {
    if (Platform.OS !== "web") Location.enableNetworkProviderAsync?.();
    // On native we redirect the user to app settings.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Linking } = require("react-native");
    Linking.openSettings?.();
  }, []);

  const value: AppModelValue = {
    session,
    user,
    role,
    isSecure,
    isOnline,
    me,
    roster,
    eaps,
    settings,
    gps,
    outboxCount,
    flash,
    beacon,
    isTrackingLive,
    locationBlocked,
    serverUrl,
    setFlash,
    setServerURL,
    login,
    register,
    continueLocal,
    signOut,
    selectIdentity,
    enroll,
    checkIn,
    report,
    fireSOS,
    ping,
    setLiveTracking,
    saveCodeWords,
    updateSettings,
    fixForForm,
    loadIncidents,
    myReports,
    showBeacon,
    dismissBeacon,
    wipeLocal,
    openLocationSettings,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
