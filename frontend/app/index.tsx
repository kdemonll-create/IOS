import React from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { Redirect } from "expo-router";
import { useAppModel } from "@/src/state/AppModel";
import { colors, fonts } from "@/src/theme";

export default function Index() {
  const { session } = useAppModel();

  if (session === "onboarding") return <Redirect href="/onboarding" />;
  if (session === "ready") return <Redirect href="/(tabs)" />;

  return (
    <View style={styles.container} testID="splash-screen">
      <View style={styles.mark}>
        <Text style={styles.markText}>A</Text>
      </View>
      <Text style={styles.brand}>AEGIS</Text>
      <Text style={styles.sub}>FIELD COMPANION</Text>
      <ActivityIndicator color={colors.primary} style={{ marginTop: 12 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", gap: 8 },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { fontFamily: fonts.displayBold, fontSize: 30, color: colors.primary },
  brand: { fontFamily: fonts.displayBold, fontSize: 24, color: colors.ink, marginTop: 8 },
  sub: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 2, color: colors.muted },
});
