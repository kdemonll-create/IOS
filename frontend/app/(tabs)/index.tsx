import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, fonts } from "@/src/theme";
import { Card, BigButton, Field, Input, Ring, Pill } from "@/src/components/ui";
import { useAppModel } from "@/src/state/AppModel";
import type { CheckInSelection } from "@/src/core/types";
import { statusOf, msUntilDue, CheckInStatus } from "@/src/core/statusEngine";
import { dtg, ago, hms, intervalLabel } from "@/src/core/format";

export default function CheckInScreen() {
  const model = useAppModel();
  const insets = useSafeAreaInsets();
  const [selection, setSelection] = useState<CheckInSelection>("ok");
  const [note, setNote] = useState("");
  const [code, setCode] = useState("");
  const [attach, setAttach] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const now = Date.now();
  const st = statusOf(model.me, now);
  const ringColor = st === "due" ? colors.amber : st === "overdue" ? colors.red : colors.green;

  const countdown = () => {
    if (!model.me) return "—";
    if (st === "paused") return "||";
    return hms(Math.abs(msUntilDue(model.me, now)));
  };
  const label = st === "overdue" ? "overdue" : st === "paused" ? "paused" : "until due";

  const lastText = (() => {
    if (!model.me) return "Tap Me below to choose who you are, then check in.";
    if (model.me.lastCheckIn == null) return "No check-in recorded yet.";
    return `Last: ${dtg(model.me.lastCheckIn)} (${ago(model.me.lastCheckIn)} ago) · every ${intervalLabel(model.me.interval)}`;
  })();

  const submit = async () => {
    setBusy(true);
    await model.checkIn(selection, note, code, attach);
    setSelection("ok");
    setNote("");
    setCode("");
    setAttach(false);
    setShowCode(false);
    setBusy(false);
  };

  const log = model.me?.checkLog ?? [];

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 24, gap: 12 }}
      bottomOffset={20}
      keyboardShouldPersistTaps="handled"
      testID="checkin-screen"
    >
      {/* Hero ring */}
      <Card>
        <View style={{ alignItems: "center", paddingVertical: 8, gap: 12 }}>
          <Ring size={140} stroke={3} color={ringColor} track={colors.border} progress={1}>
            <View style={{ alignItems: "center" }}>
              <Text style={styles.countdown} testID="checkin-countdown">{countdown()}</Text>
              <Text style={styles.ringLabel}>{label.toUpperCase()}</Text>
            </View>
          </Ring>
          <Text style={styles.lastText}>{lastText}</Text>
        </View>
      </Card>

      {/* Check-in form */}
      <Card eyebrow="Proof of life" title="Check in">
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SegButton s="ok" icon="✓" label="I'm OK" tint={colors.green} sel={selection} onPress={setSelection} />
          <SegButton s="assist" icon="▲" label="Minor issue" tint={colors.amber} sel={selection} onPress={setSelection} />
          <SegButton s="emergency" icon="■" label="Need help" tint={colors.red} sel={selection} onPress={setSelection} />
        </View>

        <Field label="STATUS NOTE (OPTIONAL)">
          <Input placeholder="e.g. At guesthouse, all normal" value={note} onChangeText={setNote} testID="checkin-note" />
        </Field>

        <Pressable onPress={() => setAttach((a) => !a)} testID="checkin-attach-location">
          <View style={[styles.toggle, { borderColor: attach ? colors.primary : colors.border }]}>
            <Text style={styles.toggleLabel}>Attach my location</Text>
            <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: attach ? colors.primary : colors.muted }}>
              {attach ? "on" : "off"}
            </Text>
          </View>
        </Pressable>

        <Pressable onPress={() => setShowCode((s) => !s)} style={{ marginTop: 4 }} testID="checkin-code-toggle">
          <Text style={styles.codeToggle}>{showCode ? "▾" : "▸"} Code word (optional)</Text>
        </Pressable>
        {showCode ? (
          <View style={{ gap: 6 }}>
            <Field label="CODE WORD">
              <Input placeholder="safe word — or duress word if under coercion" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} testID="checkin-code" />
            </Field>
            <Text style={styles.faint}>
              If your team agreed a duress word, entering it checks you in normally on this screen but silently raises an alert to your watch officer.
            </Text>
          </View>
        ) : null}

        <BigButton title={busy ? "…" : "✓ Check in now"} onPress={submit} disabled={busy} testID="checkin-submit" />
      </Card>

      {/* History */}
      <Card eyebrow="Recent check-ins">
        {log.length === 0 ? (
          <Text style={styles.emptyHistory}>No history yet.</Text>
        ) : (
          log.slice(0, 12).map((e, i) => {
            const pinned = e.lat != null && e.lng != null;
            const dot = e.mode === "emergency" || e.mode === "duress" ? colors.red : e.mode === "assist" ? colors.amber : colors.green;
            return (
              <Pressable
                key={i}
                disabled={!pinned}
                testID={`checkin-history-${i}`}
                onPress={() =>
                  pinned &&
                  model.showBeacon({
                    lat: e.lat!,
                    lng: e.lng!,
                    acc: null,
                    kind: e.mode === "emergency" ? "sos" : "location",
                    title: e.mode === "emergency" ? "Assistance location" : "Check-in location",
                    subtitle: e.note || null,
                    at: e.t,
                  })
                }
              >
                <View style={styles.histRow}>
                  <View style={[styles.histDot, { backgroundColor: dot }]} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      {/* NEUTRAL: a duress entry looks identical to an ok entry. */}
                      <Text style={styles.histNote}>{e.note && e.note.length > 0 ? e.note : "Checked in"}</Text>
                      {pinned ? <Pill text="⌖ view" color={colors.cyan} /> : null}
                    </View>
                    <Text style={styles.histMeta}>
                      {dtg(e.t)} · {ago(e.t)} ago
                    </Text>
                  </View>
                </View>
                <View style={styles.hairline} />
              </Pressable>
            );
          })
        )}
      </Card>

      {model.outboxCount > 0 ? (
        <Text style={styles.outbox}>
          ⏳ {model.outboxCount} item{model.outboxCount === 1 ? "" : "s"} waiting to sync — will retry automatically.
        </Text>
      ) : null}
    </KeyboardAwareScrollView>
  );
}

function SegButton({
  s,
  icon,
  label,
  tint,
  sel,
  onPress,
}: {
  s: CheckInSelection;
  icon: string;
  label: string;
  tint: string;
  sel: CheckInSelection;
  onPress: (s: CheckInSelection) => void;
}) {
  const on = sel === s;
  return (
    <Pressable
      onPress={() => onPress(s)}
      testID={`checkin-seg-${s}`}
      style={[
        styles.seg,
        { backgroundColor: on ? `${tint}1F` : colors.panel2, borderColor: on ? tint : colors.border },
      ]}
    >
      <Text style={{ fontSize: 18, color: on ? tint : colors.ink }}>{icon}</Text>
      <Text style={[styles.segLabel, { color: on ? tint : colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  countdown: { fontFamily: fonts.monoBold, fontSize: 26, color: colors.ink },
  ringLabel: { fontFamily: fonts.monoSemi, fontSize: 9, letterSpacing: 1.6, color: colors.muted, marginTop: 2 },
  lastText: { fontFamily: fonts.mono, fontSize: 11, color: colors.muted, textAlign: "center" },
  seg: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  segLabel: { fontFamily: fonts.displaySemi, fontSize: 13 },
  toggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 11,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 4,
  },
  toggleLabel: { fontFamily: fonts.mono, fontSize: 12, color: colors.ink },
  codeToggle: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 0.8, color: colors.muted },
  faint: { fontFamily: fonts.display, fontSize: 12, color: colors.faint },
  emptyHistory: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted, textAlign: "center", paddingVertical: 18 },
  histRow: { flexDirection: "row", gap: 10, paddingVertical: 8, alignItems: "flex-start" },
  histDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5 },
  histNote: { fontFamily: fonts.display, fontSize: 14, color: colors.ink },
  histMeta: { fontFamily: fonts.mono, fontSize: 10, color: colors.muted, marginTop: 2 },
  hairline: { height: 1, backgroundColor: colors.lineSoft },
  outbox: { fontFamily: fonts.mono, fontSize: 11, color: colors.amber },
});
