// Shared UI building blocks — ported from DesignSystem/Components.swift.
import React from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ViewStyle,
  TextInputProps,
  StyleProp,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, fonts, radius } from "../theme";

export function Eyebrow({ text }: { text: string }) {
  return <Text style={styles.eyebrow}>{text.toUpperCase()}</Text>;
}

export function Card({
  eyebrow,
  title,
  children,
  style,
  testID,
}: {
  eyebrow?: string;
  title?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View style={[styles.card, style]} testID={testID}>
      {eyebrow ? <Eyebrow text={eyebrow} /> : null}
      {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
      {children}
    </View>
  );
}

export function Pill({ text, color = colors.muted }: { text: string; color?: string }) {
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Text style={[styles.pillText, { color }]}>{text.toUpperCase()}</Text>
    </View>
  );
}

export function BigButton({
  title,
  onPress,
  tint = colors.primary,
  filled = true,
  disabled = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  tint?: string;
  filled?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.bigBtn,
        filled ? { backgroundColor: tint } : { borderWidth: 1, borderColor: colors.border },
        (pressed || disabled) && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.bigBtnText, { color: filled ? colors.onBrand : colors.ink }]}>{title}</Text>
    </Pressable>
  );
}

export function SmallButton({
  title,
  onPress,
  active = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  active?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [
        styles.smallBtn,
        { borderColor: active ? colors.primary : colors.border },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.smallBtnText, { color: active ? colors.primary : colors.ink }]}>{title}</Text>
    </Pressable>
  );
}

export function StatusDot({ state }: { state: "on" | "warn" | "off" }) {
  const c = state === "on" ? colors.green : state === "warn" ? colors.amber : colors.red;
  return (
    <View
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: c,
        shadowColor: c,
        shadowOpacity: state === "on" ? 0.6 : 0,
        shadowRadius: 3,
      }}
    />
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 6, marginTop: 4 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldBox}>{children}</View>
    </View>
  );
}

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.faint}
      {...props}
      style={[styles.input, props.style]}
    />
  );
}

/** A circular progress ring (countdown / SOS). */
export function Ring({
  size,
  stroke,
  color,
  track = colors.border,
  progress = 1,
  children,
}: {
  size: number;
  stroke: number;
  color: string;
  track?: string;
  progress?: number; // 0..1 of the arc drawn
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, progress)) * c;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 15,
    borderRadius: radius.md,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    width: "100%",
  },
  eyebrow: {
    fontFamily: fonts.monoSemi,
    fontSize: 9.5,
    letterSpacing: 1.5,
    color: colors.muted,
  },
  cardTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 18,
    color: colors.ink,
  },
  pill: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  pillText: {
    fontFamily: fonts.monoSemi,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  bigBtn: {
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  bigBtnText: {
    fontFamily: fonts.displayBold,
    fontSize: 17,
    letterSpacing: 0.5,
  },
  smallBtn: {
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: colors.panel2,
    borderWidth: 1,
  },
  smallBtnText: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  fieldLabel: {
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.muted,
  },
  fieldBox: {
    borderRadius: 9,
    backgroundColor: colors.panel2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: colors.ink,
    fontFamily: fonts.display,
    fontSize: 15,
  },
});
