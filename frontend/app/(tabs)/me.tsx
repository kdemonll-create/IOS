import React, { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, Modal, Share, Platform } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { colors, fonts } from "@/src/theme";
import { Card, BigButton, SmallButton, Field, Input } from "@/src/components/ui";
import { useAppModel } from "@/src/state/AppModel";
import type { Person } from "@/src/core/types";

export default function MeScreen() {
  const model = useAppModel();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [picker, setPicker] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollName, setEnrollName] = useState("");
  const [enrollRole, setEnrollRole] = useState("");
  const [safeWord, setSafeWord] = useState("");
  const [duressWord, setDuressWord] = useState("");
  const [savingCode, setSavingCode] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    setSafeWord(model.me?.safeWord ?? "");
    setDuressWord(model.me?.duressWord ?? "");
  }, [model.me]);

  const personLabel = (p: Person) => p.name + (p.role ? ` · ${p.role}` : "");

  const doEnroll = async () => {
    const name = enrollName.trim();
    if (!name) {
      model.setFlash("Enter a name to enroll");
      return;
    }
    await model.enroll(name, enrollRole.trim() || null);
    setEnrollName("");
    setEnrollRole("");
    setEnrolling(false);
  };

  const doExport = async () => {
    const payload = {
      app: "aegis-field-companion",
      exported: new Date().toISOString(),
      me: model.me?.name ?? "",
      reports: model.myReports().length,
    };
    const json = JSON.stringify(payload, null, 2);
    try {
      if (Platform.OS === "web") {
        const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
        if (nav?.share) {
          await nav.share({ title: "AEGIS export", text: json });
        } else if (nav?.clipboard?.writeText) {
          await nav.clipboard.writeText(json);
          model.setFlash("Export copied to clipboard");
        } else {
          model.setFlash("Export ready — sharing not supported here");
        }
      } else {
        await Share.share({ message: json });
      }
    } catch {
      model.setFlash("Export cancelled");
    }
  };

  const doSignOut = async () => {
    await model.signOut();
    router.replace("/onboarding");
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 24, gap: 12 }}
      bottomOffset={20}
      keyboardShouldPersistTaps="handled"
      testID="me-screen"
    >
      {/* Identity */}
      <Card eyebrow="Identity" title="Who you are">
        {model.roster.length === 0 ? (
          <Text style={styles.muted}>No people on this device yet. Enroll below to check in.</Text>
        ) : (
          <Pressable onPress={() => setPicker(true)} style={styles.select} testID="identity-select">
            <Text style={{ fontFamily: fonts.display, fontSize: 15, color: model.me ? colors.ink : colors.muted }}>
              {model.me ? personLabel(model.me) : "Choose who you are"}
            </Text>
            <Text style={{ color: colors.muted }}>▾</Text>
          </Pressable>
        )}
        <SmallButton title="＋ Enroll me on this device…" onPress={() => setEnrolling(true)} testID="enroll-button" />
      </Card>

      {/* Location & privacy */}
      <Card eyebrow="Location & privacy">
        <ToggleRow label="Share location with check-ins" on={model.settings.shareLoc} onPress={() => model.updateSettings((s) => ({ ...s, shareLoc: !s.shareLoc }))} testID="toggle-shareloc" />
        <View style={styles.hairline} />
        <ToggleRow label="Allow live tracking" on={model.settings.trackDefault} onPress={() => model.updateSettings((s) => ({ ...s, trackDefault: !s.trackDefault }))} testID="toggle-track" />
        <Text style={styles.faint}>While live tracking is on, a red indicator stays visible on every screen.</Text>
        {model.locationBlocked ? (
          <SmallButton title="⚙ Open Settings — location is blocked" onPress={model.openLocationSettings} testID="open-settings-button" />
        ) : null}
      </Card>

      {/* Account */}
      <Card eyebrow="Account / session">
        <Row label="Account" value={model.user ?? "—"} />
        <Row label="Mode" value={model.isSecure ? "Paired to Guardian server" : "On this device only"} />
        <SmallButton title="⏻ Sign out" onPress={doSignOut} testID="signout-button" />
      </Card>

      {/* Code words */}
      <Card eyebrow="Code words">
        <Field label="SAFE WORD">
          <Input placeholder="Safe word" value={safeWord} onChangeText={setSafeWord} autoCapitalize="none" autoCorrect={false} testID="safe-word" />
        </Field>
        <Field label="DURESS WORD">
          <Input placeholder="Duress word" value={duressWord} onChangeText={setDuressWord} autoCapitalize="none" autoCorrect={false} testID="duress-word" />
        </Field>
        <Text style={styles.faint}>Stored on your record and used only during check-in. Keep them private.</Text>
        <BigButton
          title={savingCode ? "…" : "Save code words"}
          disabled={savingCode || model.me == null}
          onPress={async () => {
            setSavingCode(true);
            await model.saveCodeWords(safeWord, duressWord);
            setSavingCode(false);
          }}
          testID="save-code-words"
        />
        {model.me == null ? <Text style={styles.muted}>Pick or enroll an identity first to store code words.</Text> : null}
      </Card>

      {/* Data */}
      <Card eyebrow="Data">
        <SmallButton title="⤓ Export my data" onPress={doExport} testID="export-button" />
        <SmallButton title="⌫ Clear local data" onPress={() => setConfirmWipe(true)} testID="wipe-button" />
      </Card>

      <Text style={styles.version}>AEGIS Field Companion · 1.0</Text>

      {/* Identity picker modal */}
      <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setPicker(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>SELECT IDENTITY</Text>
            <Pressable style={styles.sheetRow} onPress={() => { model.selectIdentity(null); setPicker(false); }}>
              <Text style={styles.sheetRowText}>— None —</Text>
            </Pressable>
            {model.roster.map((p) => (
              <Pressable key={p.id} style={styles.sheetRow} onPress={() => { model.selectIdentity(p.id); setPicker(false); }} testID={`identity-option-${p.id}`}>
                <Text style={styles.sheetRowText}>{personLabel(p)}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Enroll modal */}
      <Modal visible={enrolling} transparent animationType="fade" onRequestClose={() => setEnrolling(false)}>
        <View style={styles.centerBackdrop}>
          <Card title="Enroll on this device" style={{ maxWidth: 420 }}>
            <Text style={styles.faint}>Creates a local identity you can check in as.</Text>
            <Field label="YOUR NAME">
              <Input placeholder="Your name" value={enrollName} onChangeText={setEnrollName} testID="enroll-name" />
            </Field>
            <Field label="ROLE (OPTIONAL)">
              <Input placeholder="Role" value={enrollRole} onChangeText={setEnrollRole} testID="enroll-role" />
            </Field>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <SmallButton title="Cancel" onPress={() => { setEnrolling(false); setEnrollName(""); setEnrollRole(""); }} />
              </View>
              <View style={{ flex: 1 }}>
                <BigButton title="Enroll" onPress={doEnroll} testID="enroll-confirm" />
              </View>
            </View>
          </Card>
        </View>
      </Modal>

      {/* Wipe confirm modal */}
      <Modal visible={confirmWipe} transparent animationType="fade" onRequestClose={() => setConfirmWipe(false)}>
        <View style={styles.centerBackdrop}>
          <Card title="Clear local data?" style={{ maxWidth: 420 }}>
            <Text style={styles.faint}>Removes your identity and settings from this device. This cannot be undone.</Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
              <View style={{ flex: 1 }}>
                <SmallButton title="Cancel" onPress={() => setConfirmWipe(false)} />
              </View>
              <View style={{ flex: 1 }}>
                <BigButton title="Clear" tint={colors.red} onPress={async () => { setConfirmWipe(false); await model.wipeLocal(); }} testID="wipe-confirm" />
              </View>
            </View>
          </Card>
        </View>
      </Modal>
    </KeyboardAwareScrollView>
  );
}

function ToggleRow({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} style={styles.toggleRow} testID={testID}>
      <Text style={{ fontFamily: fonts.display, fontSize: 14, color: colors.ink }}>{label}</Text>
      <Text style={{ fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1, color: on ? colors.primary : colors.muted }}>
        {on ? "ON" : "OFF"}
      </Text>
    </Pressable>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={{ fontFamily: fonts.mono, fontSize: 11, color: colors.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.display, fontSize: 14, color: colors.ink, flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { fontFamily: fonts.display, fontSize: 13, color: colors.muted },
  faint: { fontFamily: fonts.display, fontSize: 12, color: colors.faint },
  select: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 9,
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 8 },
  hairline: { height: 1, backgroundColor: colors.lineSoft },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4, gap: 12 },
  version: { fontFamily: fonts.mono, fontSize: 10, color: colors.faint, textAlign: "center", marginTop: 4 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.panel, borderTopWidth: 1, borderColor: colors.border, padding: 16, gap: 4 },
  sheetTitle: { fontFamily: fonts.monoSemi, fontSize: 10, letterSpacing: 1.5, color: colors.muted, marginBottom: 6 },
  sheetRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  sheetRowText: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  centerBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", padding: 20 },
});
