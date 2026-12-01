import { useEffect, useMemo, useRef, useState } from "react";
import { NativeModules, View } from "react-native";
import type { Camera as CameraRef } from "@rnmapbox/maps";
import { AppText } from "@/components/ui/app-text";
import { AppButton } from "@/components/ui/app-button";
import { AppIcon } from "@/components/ui/app-icon";
import { useAppTheme } from "@/hooks/use-app-theme";
import { TRIP_MAP_DEFAULT_CENTER } from "@/features/trip/utils/trip-mapbox";
import { navigationStyleURL } from "../utils/navigation-presentation";
import { navigationPointSchema } from "../types/navigation-contract";
import { navigationCopy } from "../i18n/navigation-copy";
import { offlineBounds, offlinePolicy } from "../services/navigation-offline";
import type { NavigationMapProps } from "./navigation-map";

const token = process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? "";
const mapAvailable = () => !!NativeModules.RNMBXModule && token.startsWith("pk.");
const navigationZoom = 17.5;
const navigationPitch = 45;
export function NavigationMap({ route, fix, following, destination, previewGeometry, previewStops, offlineMap, mapType = "default", recenterKey = 0, overviewKey = 0, activeLegIndex = 0, bearingRequest, insets, onSelect, onReady, onInteraction, onHeadingChange }: NavigationMapProps) {
  const theme = useAppTheme();
  const styleURL = navigationStyleURL(mapType, theme.dark, offlineMap);
  const camera = useRef<CameraRef>(null);
  const appliedRecenter = useRef(0);
  const [sdk, setSdk] = useState<typeof import("@rnmapbox/maps") | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failedStyle, setFailedStyle] = useState<string | null>(() => mapAvailable() ? null : styleURL);
  const failed = failedStyle === styleURL || !mapAvailable();
  const [attempt, setAttempt] = useState(0);
  const [unfollowedView, setUnfollowedView] = useState<string | null>(null);
  const [bearing, setBearing] = useState(0);
  const viewKey = `${route?.routeId ?? "map"}:${following}:${recenterKey}`;
  const follow = !bearingRequest && unfollowedView !== viewKey;
  const region = useMemo(() => offlineMap && route ? offlineBounds(route) : null, [offlineMap, route]);
  const paths = useMemo(() => route ? route.legs.slice(activeLegIndex, activeLegIndex + 1).map(leg => leg.geometry.map(point => [point.longitude, point.latitude]))
    : previewGeometry && previewGeometry.length > 1 ? [previewGeometry.map(point => [point.longitude, point.latitude])] : [], [route, previewGeometry, activeLegIndex]);
  useEffect(() => {
    if (loaded && !following && !route && destination) camera.current?.setCamera({
      centerCoordinate: [destination.longitude, destination.latitude], zoomLevel: navigationZoom, animationDuration: 0,
    });
  }, [loaded, following, route, destination]);
  useEffect(() => {
    let active = true;
    if (!NativeModules.RNMBXModule || !token.startsWith("pk.")) { onReady(false); return; }
    void import("@rnmapbox/maps").then(async module => { await module.setAccessToken(token); if (active) setSdk(module); })
      .catch(() => { if (active) { setFailedStyle(styleURL); onReady(false); } });
    return () => { active = false; onReady(false); };
  }, [onReady, attempt, styleURL]);
  useEffect(() => {
    if (!loaded || following) return;
    const points = route ? route.legs[activeLegIndex]?.geometry ?? [] : previewGeometry?.length ? previewGeometry : previewStops ?? [];
    const first = points[0];
    if (!first) return;
    const ne = [first.longitude, first.latitude], sw = [...ne];
    for (const point of points) { ne[0] = Math.max(ne[0], point.longitude); ne[1] = Math.max(ne[1], point.latitude);
      sw[0] = Math.min(sw[0], point.longitude); sw[1] = Math.min(sw[1], point.latitude); }
    camera.current?.setCamera({ pitch: 0, heading: 0, animationDuration: 0 });
    if (ne[0] === sw[0] && ne[1] === sw[1]) camera.current?.setCamera({ centerCoordinate: ne, zoomLevel: navigationZoom, animationDuration: 0 });
    else camera.current?.fitBounds(ne, sw, insets ? [insets.top + theme.spacing.lg, theme.spacing.section, insets.bottom + theme.spacing.xl, theme.spacing.section] : theme.spacing.section, 0);
  }, [loaded, route, activeLegIndex, previewGeometry, previewStops, following, overviewKey, theme.spacing.section, theme.spacing.lg, theme.spacing.xl, insets]);
  useEffect(() => {
    if (!loaded || !fix || !recenterKey || appliedRecenter.current === recenterKey) return;
    appliedRecenter.current = recenterKey;
    camera.current?.setCamera({ centerCoordinate: [fix.longitude, fix.latitude], zoomLevel: navigationZoom,
      pitch: navigationPitch, heading: fix.heading ?? 0, animationDuration: 0 });
  }, [loaded, recenterKey, fix, following]);
  useEffect(() => {
    if (!loaded || !bearingRequest) return;
    camera.current?.setCamera({ heading: bearingRequest.heading, animationDuration: 0 });
  }, [loaded, bearingRequest, viewKey]);
  useEffect(() => {
    if (loaded && following && follow && fix && !bearingRequest) camera.current?.setCamera({
      centerCoordinate: [fix.longitude, fix.latitude], zoomLevel: navigationZoom,
      pitch: navigationPitch,
      ...(fix.heading !== null ? { heading: fix.heading } : {}), animationDuration: 0,
    });
  }, [loaded, following, follow, fix, recenterKey, bearingRequest]);
  const fallbackStyle = { flex: 1, paddingHorizontal: theme.spacing.lg, paddingTop: (insets?.top ?? 0) + theme.spacing.lg,
    paddingBottom: (insets?.bottom ?? 0) + theme.spacing.lg, gap: theme.spacing.md, justifyContent: "center" as const };
  if (failed) return <View style={fallbackStyle}>
    <AppText accessibilityRole="alert">{navigationCopy.mapUnavailable}</AppText>
    {mapAvailable() ? <AppButton variant="outline" onPress={() => { setFailedStyle(null); setSdk(null); setLoaded(false); setAttempt(value => value + 1); }}>{navigationCopy.retry}</AppButton> : null}
  </View>;
  if (!sdk) return <View style={fallbackStyle}><AppText>{navigationCopy.mapLoading}</AppText></View>;
  const { MapView, Camera, ShapeSource, LineLayer, CircleLayer, MarkerView } = sdk;
  return <View style={{ flex: 1 }}>
    <MapView key={`${offlineMap ? route?.routeId : "online"}:${attempt}`} style={{ flex: 1 }} styleURL={styleURL} surfaceView={false}
      logoEnabled attributionEnabled scaleBarEnabled={false}
      logoPosition={{ left: theme.spacing.md, bottom: (insets?.bottom ?? 0) + theme.spacing.xs }}
      attributionPosition={{ right: theme.spacing.md, bottom: (insets?.bottom ?? 0) + theme.spacing.xs }}
      onWillStartLoadingMap={() => onReady(false)}
      onDidFinishLoadingMap={() => { setLoaded(true); onReady(true); }}
      onMapLoadingError={() => { setFailedStyle(styleURL); onReady(false); }}
      onCameraChanged={event => { setBearing(event.properties.heading); onHeadingChange?.(event.properties.heading); }}
      onTouchStart={() => { setUnfollowedView(viewKey); onInteraction?.(); }}
      onPress={event => {
        if (following || !onSelect || event.geometry.type !== "Point") return;
        const [longitude, latitude] = event.geometry.coordinates;
        const parsed = navigationPointSchema.safeParse({ latitude, longitude, name: navigationCopy.selectedPoint });
        if (parsed.success) onSelect(parsed.data);
      }}>
      <Camera ref={camera} defaultSettings={{ centerCoordinate: fix ? [fix.longitude, fix.latitude]
        : route ? [route.waypoints[0].longitude, route.waypoints[0].latitude]
        : previewGeometry?.[0] ? [previewGeometry[0].longitude, previewGeometry[0].latitude]
        : previewStops?.[0] ? [previewStops[0].longitude, previewStops[0].latitude]
        : destination ? [destination.longitude, destination.latitude] : TRIP_MAP_DEFAULT_CENTER,
        zoomLevel: region ? offlinePolicy.minZoom : route || fix || previewGeometry?.length || previewStops?.length ? navigationZoom : 10 }}
        padding={following && insets ? { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: theme.spacing.lg, paddingRight: theme.spacing.lg } : undefined}
        {...(region ? { minZoomLevel: offlinePolicy.minZoom, maxZoomLevel: offlinePolicy.maxZoom, maxBounds: { ne: region[0], sw: region[1] } } : {})} />
      {paths.length ? <ShapeSource id="navigation-route" shape={{ type: "MultiLineString", coordinates: paths }}>
        <LineLayer id="navigation-route-casing" style={{ lineColor: theme.colors.surface, lineWidth: theme.spacing.sm + theme.spacing.xxs, lineCap: "round", lineJoin: "round" }} />
        <LineLayer id="navigation-route-line" aboveLayerID="navigation-route-casing" style={{ lineColor: theme.colors.navigationRoute, lineWidth: theme.spacing.sm, lineCap: "round", lineJoin: "round" }} />
      </ShapeSource> : null}
      {fix && fix.heading !== null ? <MarkerView coordinate={[fix.longitude, fix.latitude]} allowOverlap>
        <View collapsable={false} aria-hidden style={{ width: theme.layout.buttonHeight, height: theme.layout.buttonHeight,
          borderRadius: theme.radius.full, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.primary,
          borderWidth: theme.spacing.xs, borderColor: theme.colors.surface, transform: [{ rotate: `${fix.heading - bearing - 45}deg` }] }}>
          <AppIcon name="navigation" color={theme.colors.onPrimary} size={theme.layout.iconLarge} />
        </View>
      </MarkerView> : fix ? <ShapeSource id="navigation-gps" shape={{ type: "Point", coordinates: [fix.longitude, fix.latitude] }}>
        <CircleLayer id="navigation-gps-point" style={{ circleColor: theme.colors.primaryText, circleRadius: theme.spacing.sm, circleStrokeColor: theme.colors.surface, circleStrokeWidth: theme.spacing.xxs }} />
      </ShapeSource> : null}
      {route || destination || previewStops?.length ? <ShapeSource id="navigation-stops" shape={{ type: "MultiPoint",
        coordinates: (route ? route.waypoints.slice(activeLegIndex + 1, activeLegIndex + 2) : previewStops?.length ? previewStops : destination ? [destination] : []).map(point => [point.longitude, point.latitude]) }}>
        <CircleLayer id="navigation-stop-points" style={{ circleColor: theme.colors.surface, circleRadius: theme.spacing.sm,
          circleStrokeColor: theme.colors.primaryText, circleStrokeWidth: theme.spacing.xxs }} />
      </ShapeSource> : null}
    </MapView>
    {following && !follow && !insets ? <View style={{ position: "absolute", bottom: theme.spacing.xl, right: theme.spacing.lg }}>
      <AppButton size="small" variant="outline" onPress={() => setUnfollowedView(null)}>{navigationCopy.follow}</AppButton>
    </View> : null}
  </View>;
}
