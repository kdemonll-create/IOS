// Full-screen distress-beacon modal — map centered on a location with the beacon +
// accuracy ring, header, and Recenter / Open-in-Maps / Done. Ported from BeaconModalView.
import React, { useRef } from "react";
import { Modal, View, Text, Pressable, StyleSheet, Platform, Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../theme";
import { SmallButton } from "./ui";
import { ago } from "../core/format";
import TacticalMap, { TacticalMapHandle } from "./maps/TacticalMap";
import type { BeaconPresentation } from "../state/AppModel";

export function BeaconModal({
  presentation,
  onClose,
}: {
  presentation: BeaconPresentation | null;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<TacticalMapHandle>(null);
  const visible = presentation != null;
  const isDistress = presentation?.kind === "sos";
  const tint = isDistress ? colors.red : colors.cyan;

  const subtitle = (() => {
    if (!presentation) return "";
    const parts: string[] = [];
    if (presentation.subtitle) parts.push(presentation.subtitle);
    parts.push(`${presentation.lat.toFixed(5)}, ${presentation.lng.toFixed(5)}`);
    if (presentation.acc && presentation.acc > 0) parts.push(`±${Math.round(presentation.acc)} m`);
    if (presentation.at) parts.push(`captured ${ago(presentation.at)} ago`);
    return parts.join(" · ");
  })();

  const openMaps = () => {
    if (!presentation) return;
    const { lat, lng, title } = presentation;
    const url = Platform.select({
      ios: `maps:0,0?q=${encodeURIComponent(title)}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${encodeURIComponent(title)})`,
      default: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    })!;
    Linking.openURL(url);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <View style={[styles.headerMark, { backgroundColor: `${tint}29`, borderColor: tint }]}>
            <Text style={{ color: tint, fontFamily: fonts.displayBold, fontSize: 16 }}>
              {isDistress ? "◎" : "◉"}
            </Text>
          </View>
          <View style={{ flex: 1, marginLeft: 11 }}>
            <Text style={styles.title} numberOfLines={1}>
              {presentation?.title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <Pressable style={styles.closeX} onPress={onClose} testID="beacon-close-button">
            <Text style={{ color: colors.ink, fontSize: 20 }}>×</Text>
          </Pressable>
        </View>

        <View style={{ flex: 1 }}>
          {presentation ? (
            <TacticalMap
              ref={mapRef}
              beacon={{ lat: presentation.lat, lng: presentation.lng, acc: presentation.acc, distress: !!isDistress }}
            />
          ) : null}
        </View>

        <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
          <SmallButton
            title="⌖ Recenter"
            testID="beacon-recenter-button"
            onPress={() => presentation && mapRef.current?.animateTo(presentation.lat, presentation.lng)}
          />
          <SmallButton title="↗ Open in Maps" onPress={openMaps} testID="beacon-open-maps-button" />
          <SmallButton title="Done" onPress={onClose} testID="beacon-done-button" />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 11,
    backgroundColor: colors.bg2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerMark: { width: 34, height: 34, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.ink },
  subtitle: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.8, color: colors.muted },
  closeX: { width: 34, height: 34, borderRadius: 9, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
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
