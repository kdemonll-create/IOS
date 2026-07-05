import React, { useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";

import { colors, fonts, severityColor } from "@/src/theme";
import { SmallButton } from "@/src/components/ui";
import { useAppModel } from "@/src/state/AppModel";
import TacticalMap, { MapMarker, TacticalMapHandle } from "@/src/components/maps/TacticalMap";

export default function MapScreen() {
  const model = useAppModel();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<TacticalMapHandle>(null);
  const [showTeam, setShowTeam] = useState(false);
  const [showIncidents, setShowIncidents] = useState(true);
  const [busyPing, setBusyPing] = useState(false);

  const incidents = model.loadIncidents();

  const markers = useMemo<MapMarker[]>(() => {
    const out: MapMarker[] = [];
    if (showTeam) {
      for (const p of model.roster) {
        if (p.lat != null && p.lng != null) out.push({ lat: p.lat, lng: p.lng, color: colors.green, title: p.name });
        else if (p.lastLocation) out.push({ lat: p.lastLocation.lat, lng: p.lastLocation.lng, color: colors.green, title: p.name });
      }
    }
    if (showIncidents) {
      for (const i of incidents) {
        if (i.lat != null && i.lng != null) out.push({ lat: i.lat, lng: i.lng, color: severityColor(i.severity), title: i.title });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTeam, showIncidents, model.roster, incidents.length]);

  const locate = async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== "granted") {
      model.setFlash("Location permission needed to center on you.");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    mapRef.current?.animateTo(pos.coords.latitude, pos.coords.longitude);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} testID="map-screen">
      {/* toolbar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.toolbar}
        contentContainerStyle={{ gap: 7, paddingHorizontal: 12, paddingVertical: 10, alignItems: "center" }}
      >
        <SmallButton title="⌖ My location" onPress={locate} testID="map-locate-button" />
        <SmallButton title="◆ Incidents" active={showIncidents} onPress={() => setShowIncidents((s) => !s)} testID="map-incidents-toggle" />
        <SmallButton title="● Team" active={showTeam} onPress={() => setShowTeam((s) => !s)} testID="map-team-toggle" />
      </ScrollView>

      <View style={{ flex: 1 }}>
        <TacticalMap ref={mapRef} markers={markers} showsUser={Platform.OS !== "web"} />
        {model.isTrackingLive ? (
          <View style={styles.liveTag}>
            <Text style={styles.liveTagText}>● LIVE</Text>
          </View>
        ) : null}
      </View>

      {/* footer controls */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
        <View style={{ flex: 1 }}>
          <SmallButton
            title={busyPing ? "…" : "⌖ Ping location"}
            onPress={async () => {
              setBusyPing(true);
              await model.ping();
              setBusyPing(false);
            }}
            testID="map-ping-button"
          />
        </View>
        <View style={{ flex: 1 }}>
          <SmallButton
            title={model.isTrackingLive ? "■ Stop tracking" : "▶ Live tracking"}
            active={model.isTrackingLive}
            onPress={() => model.setLiveTracking(!model.isTrackingLive)}
            testID="map-tracking-toggle"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    maxHeight: 56,
    flexGrow: 0,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  liveTag: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "rgba(217,106,91,0.16)",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveTagText: { fontFamily: fonts.monoBold, fontSize: 9, color: colors.red, letterSpacing: 1 },
  footer: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: colors.panel,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
