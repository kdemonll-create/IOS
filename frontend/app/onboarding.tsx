import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { colors, fonts } from "@/src/theme";
import { Card, BigButton, SmallButton, Field, Input } from "@/src/components/ui";
import { useAppModel } from "@/src/state/AppModel";

export default function Onboarding() {
  const model = useAppModel();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [showInvite, setShowInvite] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteUser, setInviteUser] = useState("");
  const [invitePass, setInvitePass] = useState("");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const [localName, setLocalName] = useState("");
  const [localRole, setLocalRole] = useState("");
  const [showLocal, setShowLocal] = useState(false);

  const [showServer, setShowServer] = useState(false);
  const [serverInput, setServerInput] = useState(model.serverUrl);

  const doSignIn = async () => {
    setSignInError(null);
    const u = user.trim();
    if (!u || !pass) {
      setSignInError("Enter your username and password.");
      return;
    }
    setSigningIn(true);
    try {
      await model.login(u, pass);
      router.replace("/(tabs)");
    } catch (e: any) {
      setSignInError(e?.message ?? "Sign in failed");
    } finally {
      setSigningIn(false);
    }
  };

  const doRedeem = async () => {
    setInviteError(null);
    const c = inviteCode.trim();
    const u = inviteUser.trim();
    if (!c || !u || !invitePass) {
      setInviteError("Enter the code, a username, and a password.");
      return;
    }
    setRedeeming(true);
    try {
      await model.register(c, u, invitePass);
      router.replace("/(tabs)");
    } catch (e: any) {
      setInviteError(e?.message ?? "Could not redeem invite");
    } finally {
      setRedeeming(false);
    }
  };

  const continueLocal = async () => {
    const name = localName.trim();
    if (!name) {
      model.setFlash("Enter a name to continue");
      return;
    }
    await model.continueLocal(name, localRole.trim() || null);
    router.replace("/(tabs)");
  };

  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 40, gap: 16 }}
      bottomOffset={24}
      keyboardShouldPersistTaps="handled"
      testID="onboarding-screen"
    >
      {/* header */}
      <View style={styles.header}>
        <View style={styles.mark}>
          <Text style={styles.markText}>A</Text>
        </View>
        <Text style={styles.brand}>AEGIS</Text>
        <Text style={styles.sub}>FIELD COMPANION</Text>
      </View>

      <Card>
        {/* Sign in */}
        <Text style={styles.section}>SIGN IN</Text>
        <Field label="USERNAME">
          <Input
            placeholder="Username"
            value={user}
            onChangeText={setUser}
            autoCapitalize="none"
            autoCorrect={false}
            testID="signin-username"
          />
        </Field>
        <Field label="PASSWORD">
          <Input placeholder="Password" value={pass} onChangeText={setPass} secureTextEntry testID="signin-password" />
        </Field>
        {signInError ? <Text style={styles.error} testID="signin-error">{signInError}</Text> : null}
        <BigButton title={signingIn ? "…" : "Sign in"} onPress={doSignIn} disabled={signingIn} testID="signin-button" />

        <View style={styles.divider} />

        {/* Invite */}
        <Pressable onPress={() => setShowInvite((s) => !s)} testID="invite-toggle">
          <Text style={styles.disclosure}>{showInvite ? "▾" : "▸"} Have an invite code?</Text>
        </Pressable>
        {showInvite ? (
          <View style={{ gap: 10, marginTop: 4 }}>
            <Field label="INVITE CODE">
              <Input placeholder="Code" value={inviteCode} onChangeText={setInviteCode} autoCapitalize="characters" autoCorrect={false} testID="invite-code" />
            </Field>
            <Field label="USERNAME">
              <Input placeholder="Choose a username" value={inviteUser} onChangeText={setInviteUser} autoCapitalize="none" autoCorrect={false} testID="invite-username" />
            </Field>
            <Field label="PASSWORD">
              <Input placeholder="Choose a password" value={invitePass} onChangeText={setInvitePass} secureTextEntry testID="invite-password" />
            </Field>
            {inviteError ? <Text style={styles.error} testID="invite-error">{inviteError}</Text> : null}
            <BigButton title={redeeming ? "…" : "Redeem invite"} onPress={doRedeem} disabled={redeeming} testID="invite-redeem-button" />
          </View>
        ) : null}

        <View style={styles.divider} />

        {/* Local */}
        <Pressable onPress={() => setShowLocal((s) => !s)} testID="local-toggle">
          <Text style={styles.disclosure}>→ Continue on this device</Text>
        </Pressable>
        <Text style={styles.hint}>Local, offline use — nothing leaves this device until you pair with a server.</Text>
        {showLocal ? (
          <View style={{ gap: 10, marginTop: 4 }}>
            <Field label="YOUR NAME">
              <Input placeholder="Your name" value={localName} onChangeText={setLocalName} testID="local-name" />
            </Field>
            <Field label="ROLE (OPTIONAL)">
              <Input placeholder="e.g. Field Officer" value={localRole} onChangeText={setLocalRole} testID="local-role" />
            </Field>
            <BigButton title="Continue on this device" onPress={continueLocal} filled={false} testID="local-continue-button" />
          </View>
        ) : (
          <SmallButton title="Set up local identity…" onPress={() => setShowLocal(true)} testID="local-setup-button" />
        )}

        <View style={styles.divider} />

        {/* Advanced: server URL */}
        <Pressable onPress={() => setShowServer((s) => !s)} testID="server-toggle">
          <Text style={styles.disclosure}>{showServer ? "▾" : "▸"} Advanced: server URL</Text>
        </Pressable>
        {showServer ? (
          <View style={{ gap: 10, marginTop: 4 }}>
            <Field label="SERVER URL">
              <Input
                placeholder="https://guardian.example.org"
                value={serverInput}
                onChangeText={setServerInput}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                testID="server-url"
              />
            </Field>
            <SmallButton
              title="Save & connect"
              testID="server-save-button"
              onPress={async () => {
                const s = serverInput.trim();
                if (!s) {
                  model.setFlash("Enter a server URL first");
                  return;
                }
                await model.setServerURL(s);
                model.setFlash("Server updated");
              }}
            />
            <Text style={styles.hint}>Connects sign-in and sync to your AEGIS Guardian server.</Text>
          </View>
        ) : (
          <Text style={styles.hint}>Server: {model.serverUrl || "not set (local only)"}</Text>
        )}
      </Card>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: "center", gap: 8, marginBottom: 4 },
  mark: { width: 60, height: 60, borderRadius: 14, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  markText: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.primary },
  brand: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, marginTop: 6 },
  sub: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 2, color: colors.muted },
  section: { fontFamily: fonts.monoSemi, fontSize: 10, letterSpacing: 1.5, color: colors.muted },
  error: { fontFamily: fonts.display, fontSize: 13, color: colors.red },
  divider: { height: 1, backgroundColor: colors.lineSoft, marginVertical: 4 },
  disclosure: { fontFamily: fonts.mono, fontSize: 13, color: colors.muted },
  hint: { fontFamily: fonts.display, fontSize: 12, color: colors.faint },
});
