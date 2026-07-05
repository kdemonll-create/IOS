// Persistent chrome: the top app bar, the flash toast, and the live-tracking banner.
import React, { useEffect, useRef } from "react";
import { View, Text, Pressable, StyleSheet, Animated } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../theme";
import { StatusDot } from "./ui";
import { useAppModel } from "../state/AppModel";

export function TopAppBar({ onSOS }: { onSOS: () => void }) {
  const insets = useSafeAreaInsets();
  const model = useAppModel();

  const subline = (() => {
    if (!model.me) return "TAP “ME” TO SIGN IN";
    return [model.me.role, model.me.location]
      .filter((s) => s && String(s).length > 0)
      .join(" · ")
      .toUpperCase();
  })();

  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]} testID="top-app-bar">
      <View style={styles.mark}>
        <Text style={styles.markText}>A</Text>
      </View>
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={styles.name} numberOfLines={1} testID="app-bar-identity">
          {model.me?.name ?? "Not signed in"}
        </Text>
        <Text style={styles.subline} numberOfLines={1}>
          {subline}
        </Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginRight: 10 }}>
        <StatusDot state={model.isOnline ? (model.isSecure ? "on" : "warn") : "off"} />
        <StatusDot state={model.gps} />
      </View>
      <Pressable style={styles.sos} onPress={onSOS} testID="sos-button">
        <Text style={styles.sosText}>SOS</Text>
      </Pressable>
    </View>
  );
}

export function FlashToast({ text }: { text: string }) {
  const insets = useSafeAreaInsets();
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [op]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toastWrap, { bottom: insets.bottom + 78, opacity: op }]}
    >
      <View style={styles.toast} testID="flash-toast">
        <Text style={styles.toastText}>{text}</Text>
      </View>
    </Animated.View>
  );
}

export function LiveBanner({ onStop }: { onStop: () => void }) {
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0.3, duration: 1100, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [blink]);
  return (
    <View style={styles.liveBanner} testID="live-tracking-banner">
      <Animated.View style={[styles.liveDot, { opacity: blink }]} />
      <Text style={styles.liveText}>LIVE LOCATION ON</Text>
      <View style={{ flex: 1 }} />
      <Pressable onPress={onStop} testID="live-tracking-stop">
        <Text style={styles.liveStop}>STOP</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: colors.bg2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { fontFamily: fonts.displayBold, fontSize: 16, color: colors.primary },
  name: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.ink },
  subline: { fontFamily: fonts.mono, fontSize: 9, letterSpacing: 1.4, color: colors.muted },
  sos: {
    backgroundColor: colors.red,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
  },
  sosText: { fontFamily: fonts.monoBold, fontSize: 12, letterSpacing: 1, color: "#160806" },

  toastWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  toast: {
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginHorizontal: 24,
  },
  toastText: { fontFamily: fonts.displaySemi, fontSize: 14, color: colors.ink },

  liveBanner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 12,
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.red,
    backgroundColor: "rgba(217,106,91,0.16)",
    gap: 7,
  },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  liveText: { fontFamily: fonts.monoSemi, fontSize: 10, letterSpacing: 1, color: colors.red },
  liveStop: { fontFamily: fonts.monoBold, fontSize: 10, color: colors.red, letterSpacing: 1 },
});
