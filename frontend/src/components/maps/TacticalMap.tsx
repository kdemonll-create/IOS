// Native tactical map — react-native-maps wrapper with markers, an optional
// pulsating distress beacon + accuracy circle, and an imperative recenter handle.
import React, { forwardRef, useImperativeHandle, useRef, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import MapView, { Marker, Circle, PROVIDER_DEFAULT, Region } from "react-native-maps";
import { colors } from "../../theme";

export interface MapMarker {
  lat: number;
  lng: number;
  color: string;
  title?: string;
}
export interface BeaconPoint {
  lat: number;
  lng: number;
  acc?: number | null;
  distress: boolean;
}
export interface TacticalMapHandle {
  animateTo: (lat: number, lng: number, span?: number) => void;
}

interface Props {
  markers?: MapMarker[];
  beacon?: BeaconPoint | null;
  initialRegion?: Region;
  showsUser?: boolean;
}

const DARK_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0e0e0e" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8a8a8a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0a0a0a" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#06121a" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1c1c1c" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

const TacticalMap = forwardRef<TacticalMapHandle, Props>(function TacticalMap(
  { markers = [], beacon, initialRegion, showsUser = false },
  ref,
) {
  const mapRef = useRef<MapView>(null);

  useImperativeHandle(ref, () => ({
    animateTo: (lat: number, lng: number, span = 0.01) => {
      mapRef.current?.animateToRegion(
        { latitude: lat, longitude: lng, latitudeDelta: span, longitudeDelta: span },
        450,
      );
    },
  }));

  const region: Region =
    initialRegion ??
    (beacon
      ? { latitude: beacon.lat, longitude: beacon.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }
      : { latitude: 20, longitude: 0, latitudeDelta: 60, longitudeDelta: 60 });

  useEffect(() => {
    if (beacon) mapRef.current?.animateToRegion({ latitude: beacon.lat, longitude: beacon.lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 400);
  }, [beacon?.lat, beacon?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.fill}>
      <MapView
        ref={mapRef}
        style={styles.fill}
        provider={PROVIDER_DEFAULT}
        customMapStyle={DARK_STYLE}
        initialRegion={region}
        showsUserLocation={showsUser}
        showsMyLocationButton={false}
        showsCompass={false}
        toolbarEnabled={false}
      >
        {markers.map((m, i) => (
          <Marker
            key={`${m.lat},${m.lng},${i}`}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            title={m.title}
            pinColor={m.color}
          />
        ))}
        {beacon ? (
          <>
            <Marker
              coordinate={{ latitude: beacon.lat, longitude: beacon.lng }}
              pinColor={beacon.distress ? colors.red : colors.cyan}
            />
            {beacon.acc && beacon.acc > 0 ? (
              <Circle
                center={{ latitude: beacon.lat, longitude: beacon.lng }}
                radius={beacon.acc}
                strokeColor={beacon.distress ? "rgba(217,106,91,0.5)" : "rgba(57,192,237,0.5)"}
                fillColor={beacon.distress ? "rgba(217,106,91,0.12)" : "rgba(57,192,237,0.12)"}
              />
            ) : null}
          </>
        ) : null}
      </MapView>
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
export default TacticalMap;
