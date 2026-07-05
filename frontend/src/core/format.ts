// Formatting helpers — ported 1:1 from DesignSystem/Format.swift.
// Epoch-ms in, display strings out.

export function nowMs(): number {
  return Date.now();
}

const MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

const p2 = (n: number) => String(n).padStart(2, "0");

/** Military DTG: DDHHMM'Z' MON YY (UTC), e.g. "041530Z JUL 26". */
export function dtg(epochMs: number): string {
  const d = new Date(epochMs);
  const mon = MONTHS[Math.max(0, Math.min(11, d.getUTCMonth()))];
  const yy = p2(d.getUTCFullYear() % 100);
  return `${p2(d.getUTCDate())}${p2(d.getUTCHours())}${p2(d.getUTCMinutes())}Z ${mon} ${yy}`;
}

/** Coarse "time since" — 45s / 12m / 2h 3m / 1d 4h. */
export function ago(epochMs: number): string {
  const s = Math.max(0, Math.floor((nowMs() - epochMs) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h`;
}

/** Countdown H:MM:SS (hours omitted when zero). */
export function hms(millis: number): string {
  const t = Math.max(0, Math.floor(millis / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  return (h > 0 ? `${h}:` : "") + `${p2(m)}:${p2(sec)}`;
}

export function intervalLabel(minutes?: number | null): string {
  const m = minutes ?? 720;
  if (m >= 60) {
    const h = m / 60;
    return m % 60 === 0 ? `${Math.trunc(h)}h` : `${h.toFixed(1)}h`;
  }
  return `${m}m`;
}

export function fmtCoord(d: number): string {
  return d.toFixed(5);
}
