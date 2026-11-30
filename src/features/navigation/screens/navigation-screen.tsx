import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Linking, Platform, Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { ScreenSafeArea } from "@/components/common/screen-safe-area";
import { AppText } from "@/components/ui/app-text";
import { AppButton } from "@/components/ui/app-button";
import { AppInput } from "@/components/ui/app-input";
import { AppIcon } from "@/components/ui/app-icon";
import { AppBottomSheet } from "@/components/common/app-bottom-sheet";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useAuthStore } from "@/store/use-auth-store";
import { useProfile } from "@/features/auth/hooks/use-auth";
import { authSession } from "@/features/auth/services/auth-session";
import { useTripItineraryQuery } from "@/features/trip/api/itinerary-hooks";
import { useTripPlacesQuery } from "@/features/trip/api/trip-hooks";
import type { ItineraryResponse } from "@/features/trip/api/itinerary-types";
import { ApiError } from "@/services/api/api-error";
import { NAVIGATION_ENABLED } from "../navigation-config";
import { navigationCopy as copy, navigationError } from "../i18n/navigation-copy";
import { useNavigationSearch, useNavigationSession } from "../hooks/use-navigation";
import { buildTripTarget, type NavigationEntry } from "../utils/navigation-entry";
import { navigationPointSchema, type NavigationPoint } from "../types/navigation-contract";
import { NavigationMap } from "../components/navigation-map";
import { NavigationGuidance } from "../components/navigation-guidance";
import { NavigationDriveView } from "../components/navigation-drive-view";
import { NavigationOfflineCard } from "../components/navigation-offline-card";
import { navigationOffline } from "../services/native-navigation-offline";
import { navigationIdentity } from "../services/native-navigation-ports";
import type { OfflinePackage } from "../services/navigation-offline";
import type { NavigationTarget } from "../services/foreground-navigation";

export function NavigationScreen({ entry }: { entry: NavigationEntry | null }) {
  const authenticated = useAuthStore(state => state.status === "authenticated");
  const profile = useProfile();
  const theme = useAppTheme();
  const tripId = authenticated && NAVIGATION_ENABLED && entry && entry.kind !== "quick" ? entry.tripId : undefined;
  const itinerary = useTripItineraryQuery(entry?.kind === "trip" ? tripId : undefined);
  const places = useTripPlacesQuery(tripId);
  const selectedPlace = entry?.kind === "place" ? places.data?.find(place => place.placeId === entry.placeId)?.place : undefined;
  const selectedPoint = selectedPlace ? navigationPointSchema.safeParse({ name: selectedPlace.name, latitude: selectedPlace.latitude, longitude: selectedPlace.longitude }) : undefined;
  const initialDestination = selectedPoint?.success ? selectedPoint.data : undefined;
  const day = entry?.kind === "trip" ? itinerary.data?.days.find(item => item.date === entry.date) : undefined;
  const notice = !authenticated ? copy.login : !entry ? copy.itineraryUnavailable : Platform.OS !== "android" ? copy.androidOnly : !NAVIGATION_ENABLED ? copy.unavailable : null;
  const unvisitedIndex = day?.stops.findIndex(stop => !places.data?.some(place => place.placeId === stop.placeId && place.visited)) ?? -1;
  const nextStopIndex = unvisitedIndex < 0 && day?.settings?.returnToStart ? day.stops.length : unvisitedIndex;
  if (!notice && entry && profile.data?.id && (entry.kind === "quick" || entry.kind === "trip" && day && places.data || entry.kind === "place" && initialDestination))
    return <ConnectedNavigationScreen key={`${profile.data.id}:${authSession.getVersion()}:${JSON.stringify(entry)}:${JSON.stringify(day ?? null)}:${nextStopIndex}`} entry={entry} day={day} nextStopIndex={nextStopIndex} initialDestination={initialDestination} />;
  const pending = entry?.kind === "trip" ? itinerary.isPending || places.isPending : entry?.kind === "place" && places.isPending;
  const waiting = !profile.data?.id ? (profile.isError ? copy.profileError : copy.profileLoading)
    : pending ? copy.itineraryLoading : entry?.kind === "place" ? copy.destinationUnavailable : copy.itineraryUnavailable;
  return <ScreenSafeArea style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <View style={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
      <AppText variant="heading">{copy.title}</AppText><AppText accessibilityRole="alert">{notice ?? waiting}</AppText>
      {!notice && profile.isError ? <AppButton variant="outline" onPress={() => void profile.refetch()}>{copy.retry}</AppButton> : null}
      {!notice && itinerary.isError ? <AppButton variant="outline" onPress={() => void itinerary.refetch()}>{copy.retry}</AppButton> : null}
      {!notice && places.isError ? <AppButton variant="outline" onPress={() => void places.refetch()}>{copy.retry}</AppButton> : null}
      {!authenticated ? <AppButton onPress={() => router.replace("/login")}>{copy.login}</AppButton> : null}
      <AppButton variant="outline" onPress={() => router.back()}>{copy.back}</AppButton>
    </View>
  </ScreenSafeArea>;
}

export function ConnectedNavigationScreen({ entry, day, nextStopIndex = 0, initialDestination }: { entry: NavigationEntry; day?: ItineraryResponse["days"][number]; nextStopIndex?: number; initialDestination?: NavigationPoint }) {
  const theme = useAppTheme();
  const { height } = useWindowDimensions();
  const { runtime, state, identity, foreground } = useNavigationSession();
  const [query, setQuery] = useState("");
  const [destination, setDestination] = useState<NavigationPoint | null>(initialDestination ?? null);
  const dayMode = day?.settings?.travelMode ?? "DRIVE";
  const vehicle = entry.kind === "trip" ? "DRIVE" : "TWO_WHEELER";
  const leaving = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [settingsError, setSettingsError] = useState(false);
  const [sheet, setSheet] = useState<"details" | "orientation" | null>(null);
  const [heading, setHeading] = useState(0);
  const [detached, setDetached] = useState(false);
  const [overview, setOverview] = useState(false);
  const [overviewKey, setOverviewKey] = useState(0);
  const [bearingRequest, setBearingRequest] = useState<{ heading: number; key: number } | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const [mapInsets, setMapInsets] = useState({ top: 0, bottom: 0 });
  const offline = useSyncExternalStore(navigationOffline.subscribe, navigationOffline.getSnapshot, navigationOffline.getSnapshot);
  const [cached, setCached] = useState<{ key: string; value: OfflinePackage | null } | null>(null);
  const directStart = entry.kind !== "quick";
  const entryTarget = useMemo<NavigationTarget | null>(() => entry.kind === "trip" && day && dayMode === "DRIVE"
    ? buildTripTarget(entry, day, vehicle, nextStopIndex)
    : entry.kind === "place" && initialDestination ? { vehicle, destinations: [initialDestination] } : null,
  [entry, day, dayMode, vehicle, nextStopIndex, initialDestination]);
  useEffect(() => {
    if (!directStart || !foreground || !entryTarget || leaving.current) return;
    const current = runtime.getSnapshot();
    if (current.phase === "idle") void runtime.preview(entryTarget);
    else if (current.phase === "preview" && mapReady) void runtime.start();
  }, [directStart, foreground, entryTarget, mapReady, runtime, state.phase]);
  const nextStop = day?.stops[nextStopIndex] ?? (nextStopIndex === day?.stops.length && day?.settings?.returnToStart ? day.settings.origin : null);
  const previewStops = useMemo(() => {
    const points: NavigationPoint[] = [];
    const stop = nextStop;
    if (stop && stop.latitude !== null && stop.longitude !== null)
      points.push({ name: stop.name, latitude: stop.latitude, longitude: stop.longitude });
    return points;
  }, [nextStop]);
  const cacheKey = `${identity}:${vehicle}:${entry.kind}:${JSON.stringify(entryTarget)}`;
  const saved = cached?.key === cacheKey && foreground ? cached.value : null;
  useEffect(() => {
    let active = true;
    if (!foreground || (directStart && !entryTarget)) return;
    void navigationOffline.read(vehicle, entryTarget ?? undefined).then(value => {
      if (active) setCached({ key: cacheKey, value: value && (entry.kind === "trip" ? !!value.target.trip : !value.target.trip) ? value : null });
    });
    return () => { active = false; navigationOffline.cancel(); };
  }, [vehicle, identity, entry.kind, entryTarget, foreground, cacheKey, directStart]);
  const saveOffline = async (withMap: boolean) => {
    const snapshot = runtime.offlineSnapshot(); if (!snapshot) return;
    await navigationOffline.save(snapshot.route, snapshot.target, withMap);
    if (identity === navigationIdentity() && ["ready", "partial"].includes(navigationOffline.getSnapshot().phase))
      setCached({ key: cacheKey, value: await navigationOffline.read(vehicle, entryTarget ?? undefined) });
  };
  const busy = state.phase === "locating" || state.phase === "loading";
  const navigating = state.phase === "navigating" || state.phase === "arrived" || state.phase === "paused";
  const search = useNavigationSearch(query, identity, foreground && entry.kind === "quick" && !navigating && !busy && !destination);
  const select = (point: NavigationPoint) => { runtime.stop(); setDestination(point); setQuery(""); };
  const preview = () => {
    if (entryTarget) void runtime.preview(entryTarget);
    else if (entry.kind === "quick" && destination) void runtime.preview({ vehicle, destinations: [destination] });
  };
  const openSettings = async () => {
    try {
      setSettingsError(false);
      if (state.error === "GPS_DISABLED") await Linking.sendIntent("android.settings.LOCATION_SOURCE_SETTINGS");
      else await Linking.openSettings();
    } catch { setSettingsError(true); }
  };
  const guidanceProps = { state, mapReady, voiceEnabled, vibrationEnabled,
    onVibrationToggle: () => { const enabled = !vibrationEnabled; setVibrationEnabled(enabled); runtime.setVibrationEnabled(enabled); },
    onStart: () => { if (directStart) preview(); else void runtime.start(); },
    onStop: () => { if (directStart) leaving.current = true; runtime.stop(); if (directStart) router.back(); },
    onNext: () => void runtime.next(),
    onRetryReroute: () => void runtime.retryReroute(),
    onVoiceToggle: () => { const enabled = !voiceEnabled; setVoiceEnabled(enabled); runtime.setVoiceEnabled(enabled); } };
  const offlineMap = offline.phase === "ready" && offline.routeId === state.route?.routeId;
  const recenter = () => { setOverview(false); setDetached(false); setBearingRequest(null); setRecenterKey(value => value + 1); };
  const showOverview = () => { setBearingRequest(null); setOverview(true); setDetached(true); setOverviewKey(value => value + 1); };
  const orient = (angle: number) => { setDetached(true); setBearingRequest(value => ({ heading: angle, key: (value?.key ?? 0) + 1 })); };
  const mapSheets = <>
    {sheet === "orientation" ? <AppBottomSheet title="Xoay bản đồ" closeLabel="Đóng hướng bản đồ" onClose={() => setSheet(null)}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.sm }}>
        {([{ label: "Bắc", heading: 0 }, { label: "Đông", heading: 90 }, { label: "Nam", heading: 180 }, { label: "Tây", heading: 270 }]).map(item =>
          <AppButton key={item.heading} variant="outline" onPress={() => { orient(item.heading); setSheet(null); }}>{item.label}</AppButton>)}
      </View>
    </AppBottomSheet> : null}
  </>;
  const offlineCard = !navigating ? <NavigationOfflineCard state={offline.routeId && state.route && offline.routeId !== state.route.routeId
    ? { phase: "idle", error: null, routeId: null, percent: 0, bytes: 0 } : offline}
    canSave={state.phase === "preview"} canRestore={!!saved && !state.route} canDelete={!!saved || offline.phase === "failed"}
    disabled={!foreground || busy} onSave={() => void saveOffline(false)} onMaps={() => void saveOffline(true)}
    onRestore={() => { if (saved) runtime.restore(saved.route, saved.target); }}
    onDelete={() => { void navigationOffline.clear().then(() => setCached(null)); }} onCancel={() => navigationOffline.cancel()} /> : null;
  const detailsSheet = sheet === "details" ? <AppBottomSheet title={copy.routeDetails} closeLabel={copy.closeDetails} onClose={() => setSheet(null)} heightRatio={theme.layout.tripDayEditorSheetHeightRatio}>
    {entry.kind === "trip" && !state.route ? <>
      <AppText>{day?.settings?.origin ? copy.dayGps : copy.dayCurrentGps}</AppText>
      <AppText variant="caption" tone="muted">{copy.order}</AppText>
      {day?.settings?.returnToStart ? <AppText>{copy.returnToStart}</AppText> : null}
    </> : null}
    {state.route ? <NavigationGuidance {...guidanceProps} /> : null}
    {["GPS_PERMISSION_BLOCKED", "GPS_DISABLED", "GPS_WEAK"].includes(state.error ?? "") ? <AppButton variant="outline" onPress={() => void openSettings()}>{copy.openSettings}</AppButton> : null}
    {settingsError ? <AppText accessibilityRole="alert">{copy.settingsFailed}</AppText> : null}
    {offlineCard}
  </AppBottomSheet> : null;
  if (state.route || directStart) return <>
    <NavigationDriveView {...guidanceProps} onDetails={() => setSheet("details")}
      directStart={directStart} destinationName={entry.kind === "place" ? initialDestination?.name ?? undefined : nextStop?.name ?? undefined}
      entryError={directStart && !entryTarget ? entry.kind === "trip" && dayMode !== "DRIVE" ? copy.unsupportedTravelMode : entry.kind === "trip" && day?.stops.length && nextStopIndex < 0 ? copy.dayComplete : entry.kind === "place" ? copy.destinationUnavailable : copy.itineraryUnavailable : undefined}
      canRetry={foreground && (!directStart || !!entryTarget)}
      heading={heading} detached={detached} onNorth={() => orient(0)}
      onRecenter={recenter} onOverview={showOverview} onOrientation={() => setSheet("orientation")}
      onTopHeight={top => setMapInsets(value => value.top === top ? value : { ...value, top })}
      onBottomHeight={bottom => setMapInsets(value => value.bottom === bottom ? value : { ...value, bottom })}
      map={<NavigationMap key={offlineMap ? `offline:${state.route?.routeId}` : "online"}
        route={state.route} activeLegIndex={state.legIndex} fix={state.fix} destination={destination} following={state.phase === "navigating" && !overview}
        previewStops={previewStops}
        bearingRequest={bearingRequest} overviewKey={overviewKey}
        offlineMap={offlineMap} recenterKey={recenterKey} insets={mapInsets} onReady={setMapReady}
        onHeadingChange={setHeading} onInteraction={() => setDetached(true)} />} />
    {mapSheets}
    {detailsSheet}
  </>;
  const locationError = state.error ? <View style={{ gap: theme.spacing.sm }}>
    <AppText accessibilityRole="alert" tone="error">{navigationError(state.error)}</AppText>
    {["GPS_PERMISSION_BLOCKED", "GPS_DISABLED", "GPS_WEAK"].includes(state.error) ? <AppButton variant="outline" onPress={() => void openSettings()}>{copy.openSettings}</AppButton> : null}
    {settingsError ? <AppText accessibilityRole="alert">{copy.settingsFailed}</AppText> : null}
  </View> : null;
  return <><ScreenSafeArea style={{ flex: 1, backgroundColor: theme.colors.background }}>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{
      flexGrow: 1, width: "100%", maxWidth: theme.layout.contentMaxWidth, alignSelf: "center", padding: theme.spacing.lg, gap: theme.spacing.lg,
    }}>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: theme.spacing.md }}>
        <AppButton size="small" variant="outline" onPress={() => { runtime.stop(); router.back(); }}>{copy.back}</AppButton>
        <AppText variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{copy.quick}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel="Tùy chọn tuyến" onPress={() => setSheet("details")}
          style={{ minWidth: theme.layout.touchTarget, minHeight: theme.layout.touchTarget, alignItems: "center", justifyContent: "center" }}>
          <AppIcon name="more" />
        </Pressable>
      </View>
      {!navigating ? <>
        <>
          <AppInput label={copy.search} placeholder={copy.searchPlaceholder} value={query} maxLength={200}
            editable={!busy} autoCorrect={false} onChangeText={value => { runtime.stop(); setDestination(null); setQuery(value); }} />
          <AppText variant="caption" tone="muted">{copy.selectOnMap}</AppText>
          {search.isFetching ? <AppText accessibilityLiveRegion="polite">{copy.searching}</AppText> : null}
          {search.isError ? <>
            <AppText accessibilityRole="alert">{navigationError(search.error instanceof ApiError ? search.error.code : null)}</AppText>
            <AppButton variant="outline" disabled={search.isFetching} onPress={() => void search.refetch()}>{copy.retry}</AppButton>
          </> : null}
          {search.data?.length === 0 ? <AppText>{copy.noResults}</AppText> : null}
          {search.data?.map(place => <Pressable key={`${place.providerPlaceId ?? place.name}:${place.latitude}:${place.longitude}:${place.address}`}
            accessibilityRole="button" accessibilityLabel={place.name}
            accessibilityState={{ disabled: place.latitude === null || place.longitude === null }} disabled={place.latitude === null || place.longitude === null}
            onPress={() => { if (place.latitude !== null && place.longitude !== null) select({ name: place.name, latitude: place.latitude, longitude: place.longitude }); }}
            style={({ pressed }) => ({ minHeight: theme.layout.touchTarget, padding: theme.spacing.md,
              borderRadius: theme.radius.md, backgroundColor: pressed ? theme.colors.surface : theme.colors.background, gap: theme.spacing.xs })}>
            <AppText>{place.name}</AppText>{place.address ? <AppText variant="caption" tone="muted">{place.address}</AppText> : null}
            {place.latitude === null ? <AppText variant="caption">{copy.unknown}</AppText> : null}
          </Pressable>)}
          {destination ? <AppText variant="sectionTitle">{`${copy.destination}: ${destination.name || copy.selectedPoint}`}</AppText> : null}
        </>
      </> : null}
      <View style={{ flex: 1, minHeight: Math.max(theme.layout.tripMapPreviewHeight, height * theme.layout.tripMapHeightRatio), borderRadius: theme.radius.lg, overflow: "hidden", backgroundColor: theme.colors.surface }}>
        <NavigationMap
          route={state.route} fix={state.fix} destination={destination} following={state.phase === "navigating"}
          onReady={setMapReady} onSelect={!navigating && !busy ? select : undefined} />
      </View>
      {locationError}
      {!navigating ? <AppButton loading={busy} disabled={!foreground || !(entryTarget || destination)} onPress={preview}>
        {busy ? state.phase === "locating" ? copy.locating : copy.loading : state.error ? copy.retry : copy.preview}
      </AppButton> : null}
    </ScrollView>
  </ScreenSafeArea>{detailsSheet}</>;
}
