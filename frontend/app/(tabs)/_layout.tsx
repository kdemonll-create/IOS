import React, { useState } from "react";
import { View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts } from "@/src/theme";
import { useAppModel } from "@/src/state/AppModel";
import { TopAppBar, FlashToast, LiveBanner } from "@/src/components/chrome";
import { SOSOverlay } from "@/src/components/SOSOverlay";
import { BeaconModal } from "@/src/components/BeaconModal";

export default function TabsLayout() {
  const model = useAppModel();
  const [showSOS, setShowSOS] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <TopAppBar onSOS={() => setShowSOS(true)} />
      {model.isTrackingLive ? <LiveBanner onStop={() => model.setLiveTracking(false)} /> : null}

      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.bg2,
            borderTopColor: colors.border,
            borderTopWidth: 1,
          },
          tabBarLabelStyle: { fontFamily: fonts.monoMed, fontSize: 10, letterSpacing: 0.5 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Check-In",
            tabBarIcon: ({ color, size }) => <Ionicons name="shield-checkmark-outline" size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="report"
          options={{
            title: "Report",
            tabBarIcon: ({ color, size }) => <Ionicons name="create-outline" size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="map"
          options={{
            title: "Map",
            tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="me"
          options={{
            title: "Me",
            tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color} />,
          }}
        />
      </Tabs>

      {model.flash ? <FlashToast text={model.flash} /> : null}
      <SOSOverlay visible={showSOS} onClose={() => setShowSOS(false)} />
      <BeaconModal presentation={model.beacon} onClose={model.dismissBeacon} />
    </View>
  );
}
