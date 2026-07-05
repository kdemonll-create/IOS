// Web fallback for the tactical map (react-native-maps has no web renderer).
// Renders a dark grid panel with a marker/coordinate readout.
import React, { forwardRef, useImperativeHandle } from "react";
import { View, Text, ScrollView, StyleSheet } from "react-native";
import { colors, fonts } from "../../theme";
import type { MapMarker, BeaconPoint, TacticalMapHandle } from "./TacticalMap";

interface Props {
  markers?: MapMarker[];
  beacon?: BeaconPoint | null;
  showsUser?: boolean;
}

const TacticalMapWeb = forwardRef<TacticalMapHandle, Props>(function TacticalMapWeb(
  { markers = [], beacon },
  ref,
) {
  useImperativeHandle(ref, () => ({ animateTo: () => {} }));
  return (
    <View style={styles.fill}>
      <View style={styles.grid}>
        <Text style={styles.watermark}>◈ TACTICAL MAP</Text>
        <Text style={styles.note}>Live map renders on the mobile app (Expo Go / device).</Text>
      </View>
      <ScrollView style={styles.list} contentContainerStyle={{ padding: 12, gap: 8 }}>
        {beacon ? (
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: beacon.distress ? colors.red : colors.cyan }]} />
            <Text style={styles.rowText}>
              BEACON {beacon.lat.toFixed(5)}, {beacon.lng.toFixed(5)}
              {beacon.acc ? ` ±${Math.round(beacon.acc)}m` : ""}
            </Text>
          </View>
        ) : null}
        {markers.length === 0 && !beacon ? (
          <Text style={styles.empty}>No plotted markers.</Text>
        ) : null}
        {markers.map((m, i) => (
          <View key={i} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: m.color }]} />
            <Text style={styles.rowText}>
              {(m.title ?? "MARKER").toUpperCase()} · {m.lat.toFixed(5)}, {m.lng.toFixed(5)}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg2 },
  grid: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  watermark: { fontFamily: fonts.monoSemi, fontSize: 16, letterSpacing: 2, color: colors.faint },
  note: { fontFamily: fonts.mono, fontSize: 11, color: colors.faint, paddingHorizontal: 24, textAlign: "center" },
  list: { maxHeight: 220, backgroundColor: colors.panel },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowText: { fontFamily: fonts.mono, fontSize: 11, color: colors.ink },
  empty: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted },
});
export default TacticalMapWeb;
