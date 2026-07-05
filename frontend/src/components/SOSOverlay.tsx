// Emergency SOS overlay — a deliberate 3s HOLD-to-confirm (not a tap). Honest
// outcomes: sent / queued / not-sent. Ported from SOSOverlayView.swift.
import React, { useEffect, useRef, useState } from "react";
import { Modal, View, Text, Pressable, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts } from "../theme";
import { Ring } from "./ui";
import { useAppModel } from "../state/AppModel";

type Phase = "arming" | "sending" | "sent" | "queued" | "failed";
const HOLD_SECONDS = 3;

export function SOSOverlay({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const model = useAppModel();
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<Phase>("arming");
  const [message, setMessage] = useState(
    "Press and hold to send an emergency alert with your location to your team.",
  );
  const holding = useRef(false);
  const lastTick = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (visible) {
      setProgress(0);
      setPhase("arming");
      setMessage("Press and hold to send an emergency alert with your location to your team.");
      holding.current = false;
      lastTick.current = 0;
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    timer.current = setInterval(() => {
      setProgress((prev) => {
        if (phaseRef.current !== "arming") return prev;
        if (holding.current) {
          const next = Math.min(1, prev + 1 / 60 / HOLD_SECONDS);
          const step = Math.floor(next * 6);
          if (step !== lastTick.current) {
            lastTick.current = step;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          }
          if (next >= 1) fire();
          return next;
        }
        return prev > 0 ? Math.max(0, prev - 0.04) : 0;
      });
    }, 1000 / 60);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const phaseRef = useRef<Phase>("arming");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const fire = async () => {
    if (phaseRef.current !== "arming") return;
    setPhase("sending");
    setMessage("");
    const result = await model.fireSOS();
    if (result.confirmed) {
      setPhase("sent");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setMessage(
        "Your team has been alerted" +
          (result.fix ? " with your location" : " — location was unavailable, call your focal point if you can") +
          ". Keep this screen open and move to safety if able.",
      );
    } else if (result.reason === "auth") {
      setPhase("failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setMessage(
        "Your session expired — the alert was NOT sent. Sign in again immediately and retry, or call your focal point directly.",
      );
    } else {
      setPhase("queued");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setMessage(
        "No connection right now — the alert is queued on this device and will send the moment you’re back online. If you can, also contact your team directly.",
      );
    }
  };

  const color = phase === "sent" ? colors.green : phase === "arming" || phase === "sending" ? colors.red : colors.amber;
  const ringLabel = {
    arming: "HOLD\n3s",
    sending: "SENDING…",
    sent: "ALERT\nSENT",
    queued: "QUEUED—\nRETRYING",
    failed: "NOT\nSENT",
  }[phase];

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Text style={[styles.headline, { color }]}>Emergency SOS</Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <Pressable
          testID="sos-hold-target"
          onPressIn={() => {
            if (phaseRef.current === "arming") holding.current = true;
          }}
          onPressOut={() => {
            holding.current = false;
            if (phaseRef.current === "arming") setProgress(0);
          }}
          style={styles.ringHit}
        >
          <Ring size={210} stroke={18} color={color} track="rgba(255,255,255,0.08)" progress={progress}>
            <Text style={[styles.ringLabel, { color }]}>{ringLabel}</Text>
          </Ring>
        </Pressable>

        <Pressable style={styles.closeBtn} onPress={onClose} testID="sos-close-button">
          <Text style={styles.closeText}>{phase === "arming" ? "Cancel" : "Close"}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(6,4,4,0.96)",
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 22,
  },
  headline: { fontFamily: fonts.displayBold, fontSize: 26 },
  message: { fontFamily: fonts.display, fontSize: 15, color: colors.ink, textAlign: "center", maxWidth: 320 },
  ringHit: { alignItems: "center", justifyContent: "center" },
  ringLabel: { fontFamily: fonts.monoBold, fontSize: 15, letterSpacing: 1, textAlign: "center" },
  closeBtn: { paddingHorizontal: 26, paddingVertical: 13, borderWidth: 1, borderColor: colors.border, borderRadius: 10 },
  closeText: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
});
