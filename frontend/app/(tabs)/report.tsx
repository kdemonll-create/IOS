import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import { colors, fonts, severityColor } from "@/src/theme";
import { Card, BigButton, SmallButton, Field, Input, Pill } from "@/src/components/ui";
import { useAppModel } from "@/src/state/AppModel";
import type { Incident, Severity } from "@/src/core/types";
import { dtg, fmtCoord } from "@/src/core/format";

const TYPES = [
  "Medical",
  "Security",
  "Vehicle / Accident",
  "Detention / Arrest",
  "Harassment / Threat",
  "Natural hazard",
  "Theft / Loss",
  "Other",
];
const SEVERITIES: Severity[] = ["low", "elevated", "high", "critical"];

export default function ReportScreen() {
  const model = useAppModel();
  const insets = useSafeAreaInsets();

  const [type, setType] = useState<string | null>(null);
  const [severity, setSeverity] = useState<Severity>("elevated");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [location, setLocation] = useState("");
  const [locHint, setLocHint] = useState<string | null>(null);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [recent, setRecent] = useState<Incident[]>([]);

  const refresh = () => setRecent(model.myReports());
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const captureLocation = async () => {
    setLocating(true);
    const fix = await model.fixForForm();
    if (fix) {
      setLat(fix.lat);
      setLng(fix.lng);
      setLocation(`${fmtCoord(fix.lat)}, ${fmtCoord(fix.lng)}`);
      setLocHint(`⌖ ${fmtCoord(fix.lat)}, ${fmtCoord(fix.lng)} (±${Math.round(fix.acc)} m)`);
    } else {
      setLat(null);
      setLng(null);
      setLocHint("Location unavailable — enter manually");
    }
    setLocating(false);
  };

  const pickPhoto = async () => {
    if (photo) {
      setPhoto(null);
      return;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      model.setFlash("Photo library permission needed to attach a photo.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.5,
      base64: true,
    });
    if (!res.canceled && res.assets?.[0]?.base64) {
      setPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
    }
  };

  const submit = async () => {
    if (!type && !title.trim()) {
      model.setFlash("Pick a type or enter a title first");
      return;
    }
    setBusy(true);
    await model.report({
      type: type ?? "Other",
      severity,
      title: title.trim(),
      desc,
      location,
      lat,
      lng,
      photo,
    });
    setType(null);
    setSeverity("elevated");
    setTitle("");
    setDesc("");
    setLocation("");
    setLocHint(null);
    setLat(null);
    setLng(null);
    setPhoto(null);
    setBusy(false);
    refresh();
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 24, gap: 12 }}
      bottomOffset={20}
      keyboardShouldPersistTaps="handled"
      testID="report-screen"
    >
      <Card eyebrow="Field report" title="Report an incident">
        <Text style={styles.label}>TYPE</Text>
        <View style={styles.chips}>
          {TYPES.map((t) => {
            const on = type === t;
            return (
              <Pressable
                key={t}
                onPress={() => setType(on ? null : t)}
                testID={`report-type-${t}`}
                style={[styles.chip, { backgroundColor: on ? `${colors.primary}1F` : colors.panel2, borderColor: on ? colors.primary : colors.border }]}
              >
                <Text style={[styles.chipText, { color: on ? colors.primary : colors.ink }]}>{t}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.label, { marginTop: 4 }]}>SEVERITY</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {SEVERITIES.map((s) => {
            const on = severity === s;
            const c = severityColor(s);
            return (
              <Pressable
                key={s}
                onPress={() => setSeverity(s)}
                testID={`report-severity-${s}`}
                style={[styles.sev, { backgroundColor: on ? `${c}24` : colors.panel2, borderColor: on ? c : colors.border }]}
              >
                <Text style={[styles.sevText, { color: on ? c : colors.ink }]}>{s.charAt(0).toUpperCase() + s.slice(1)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Field label="TITLE">
          <Input placeholder="Short summary" value={title} onChangeText={setTitle} testID="report-title" />
        </Field>
        <Field label="WHAT HAPPENED">
          <Input placeholder="Describe the incident" value={desc} onChangeText={setDesc} multiline numberOfLines={4} style={{ minHeight: 90, textAlignVertical: "top" }} testID="report-desc" />
        </Field>

        {/* Location */}
        <View style={{ gap: 6, marginTop: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={styles.label}>LOCATION</Text>
            <SmallButton title={locating ? "…" : "⌖ GPS"} onPress={captureLocation} testID="report-gps-button" />
          </View>
          <View style={styles.inputBox}>
            <Input placeholder="Where it happened" value={location} onChangeText={setLocation} testID="report-location" />
          </View>
          {locHint ? <Text style={styles.faint}>{locHint}</Text> : null}
        </View>

        {/* Photo */}
        <View style={{ gap: 6, marginTop: 4 }}>
          <Text style={styles.label}>PHOTO (OPTIONAL)</Text>
          <Pressable onPress={pickPhoto} testID="report-photo-button" style={[styles.photoBtn, { borderColor: photo ? colors.primary : colors.border }]}>
            <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: photo ? colors.primary : colors.ink }}>
              {photo ? "✓ Photo attached" : "＋ Add a photo"}
            </Text>
            {photo ? <Text style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.muted }}>remove</Text> : null}
          </Pressable>
        </View>

        <BigButton title={busy ? "…" : "Submit report"} onPress={submit} disabled={busy} testID="report-submit" />
      </Card>

      <Card eyebrow="My recent reports">
        {recent.length === 0 ? (
          <Text style={styles.empty}>No reports yet.</Text>
        ) : (
          recent.slice(0, 12).map((inc) => (
            <View key={inc.id}>
              <View style={{ paddingVertical: 8, gap: 3 }}>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text style={styles.recTitle}>{inc.title}</Text>
                  <View style={{ flex: 1 }} />
                  <Pill text={inc.severity} color={severityColor(inc.severity)} />
                </View>
                <Text style={styles.recMeta}>
                  {inc.type} · {dtg(inc.opened)} · {inc.status}
                </Text>
              </View>
              <View style={styles.hairline} />
            </View>
          ))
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

const styles = StyleSheet.create({
  label: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1, color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { borderWidth: 1, borderRadius: 9, paddingVertical: 10, paddingHorizontal: 12 },
  chipText: { fontFamily: fonts.displaySemi, fontSize: 13 },
  sev: { flex: 1, borderWidth: 1, borderRadius: 9, paddingVertical: 9, alignItems: "center" },
  sevText: { fontFamily: fonts.displaySemi, fontSize: 12 },
  inputBox: { borderRadius: 9, backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.border },
  faint: { fontFamily: fonts.mono, fontSize: 11, color: colors.faint },
  photoBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 11,
    borderRadius: 9,
    borderWidth: 1,
  },
  empty: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted, textAlign: "center", paddingVertical: 18 },
  recTitle: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.ink },
  recMeta: { fontFamily: fonts.mono, fontSize: 10, color: colors.muted },
  hairline: { height: 1, backgroundColor: colors.lineSoft },
  outbox: { fontFamily: fonts.mono, fontSize: 11, color: colors.amber },
});
