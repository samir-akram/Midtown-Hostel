/// <reference types="google.maps" />
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  Footprints,
  Loader2,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { cn } from '../../lib/utils.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/switch.tsx';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

interface ResolvedPlace {
  id: string;
  name: string;
  address: string;
  category?: string;
  rating?: number;
  googleMapsURI?: string;
  location: google.maps.LatLngLiteral;
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface SessionMapData {
  hotel: ResolvedPlace;
  nearby: ResolvedPlace[];
}

// In-session cache keyed by locale to avoid redundant API requests across route navigation
const SESSION_CACHE: Record<string, SessionMapData> = {};

function isQuotaError(err: unknown): boolean {
  const obj = err as { status?: number | string; code?: string; message?: string } | null;
  const msg = `${obj?.message ?? ''} ${obj?.code ?? ''} ${String(err ?? '')}`;
  return (
    obj?.status === 429 ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

function toLatLngLiteral(loc: google.maps.LatLng | google.maps.LatLngLiteral): google.maps.LatLngLiteral {
  if (typeof (loc as google.maps.LatLng).lat === 'function') {
    const ll = loc as google.maps.LatLng;
    return { lat: ll.lat(), lng: ll.lng() };
  }
  const lit = loc as google.maps.LatLngLiteral;
  return { lat: lit.lat, lng: lit.lng };
}

function toResolvedPlace(place: google.maps.places.Place, fallbackCategory?: string): ResolvedPlace | null {
  if (!place.location) return null;
  return {
    id: place.id,
    name: place.displayName || place.formattedAddress || 'Cairo Place',
    address: place.formattedAddress || '',
    category: place.primaryTypeDisplayName || fallbackCategory,
    rating: typeof place.rating === 'number' ? place.rating : undefined,
    googleMapsURI: place.googleMapsURI || undefined,
    location: toLatLngLiteral(place.location),
  };
}

function LandmarkMarker({
  place,
  selected,
  onSelect,
  onCloseInfo,
  showInfo,
  locale,
}: {
  place: ResolvedPlace;
  selected: boolean;
  onSelect: (place: ResolvedPlace) => void;
  onCloseInfo: () => void;
  showInfo: boolean;
  locale: 'en' | 'ar';
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        zIndex={selected ? 40 : 10}
        onClick={() => onSelect(place)}
      >
        <Pin
          background={selected ? '#B88A36' : '#334155'}
          borderColor={selected ? '#FFFFFF' : '#CBD5E1'}
          glyphColor="#FFFFFF"
          scale={selected ? 1.15 : 0.92}
        />
      </AdvancedMarker>

      {showInfo && marker && (
        <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onCloseInfo}>
          <div className="p-1 text-stone-900 space-y-1.5" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <p className="font-semibold text-sm leading-snug">{place.name}</p>
            {place.category && (
              <p className="text-[11px] text-stone-500">{place.category}</p>
            )}
            {place.address && (
              <p className="text-xs text-stone-600 leading-relaxed">{place.address}</p>
            )}
            {place.rating !== undefined && (
              <p className="text-xs font-medium text-amber-700">
                ★ {place.rating.toFixed(1)}
              </p>
            )}
            {place.googleMapsURI && (
              <a
                href={place.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D3E] hover:underline pt-0.5"
              >
                <span>{locale === 'ar' ? 'عرض في خرائط جوجل' : 'View on Google Maps'}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function HotelMarker({
  hotel,
  showInfo,
  onToggleInfo,
  onCloseInfo,
  locale,
}: {
  hotel: ResolvedPlace;
  showInfo: boolean;
  onToggleInfo: () => void;
  onCloseInfo: () => void;
  locale: 'en' | 'ar';
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={hotel.location}
        title="New Midtown — 8 Gawad Housny"
        zIndex={50}
        onClick={onToggleInfo}
      >
        <Pin
          background="#0F3D3E"
          borderColor="#D4A84F"
          glyphColor="#FFFFFF"
          scale={1.3}
        />
      </AdvancedMarker>

      {showInfo && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onCloseInfo}>
          <div className="p-1 text-stone-900 space-y-1.5" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
            <p className="font-semibold text-sm">
              {locale === 'ar' ? 'فندق نيو ميدتاون' : 'New Midtown Hotel'}
            </p>
            <p className="text-xs text-stone-600">
              {hotel.address ||
                (locale === 'ar'
                  ? '8 شارع جواد حسني، الطابق الرابع، وسط البلد، القاهرة'
                  : '8 Gawad Housny, 4th Floor, Downtown Cairo, Egypt')}
            </p>
            {hotel.googleMapsURI && (
              <a
                href={hotel.googleMapsURI}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F3D3E] hover:underline"
              >
                <span>{locale === 'ar' ? 'احصل على الاتجاهات' : 'Open in Google Maps'}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function CairoMapCanvas({
  locale,
  theme,
}: {
  locale: 'en' | 'ar';
  theme: 'light' | 'dark' | 'system';
}) {
  const isDarkTheme =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const [hotel, setHotel] = useState<ResolvedPlace | null>(() => SESSION_CACHE[locale]?.hotel ?? null);
  const [nearby, setNearby] = useState<ResolvedPlace[]>(() => SESSION_CACHE[locale]?.nearby ?? []);
  const [selectedPlace, setSelectedPlace] = useState<ResolvedPlace | null>(
    () => SESSION_CACHE[locale]?.nearby?.[0] ?? null
  );
  const [activeInfoId, setActiveInfoId] = useState<string | null>('hotel');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<SessionMapData> } | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const routeCacheRef = useRef<
    Record<string, { route: google.maps.routes.Route; summary: RouteSummary }>
  >({});

  const mapsUrl =
    hotel?.googleMapsURI ||
    'https://www.google.com/maps/search/?api=1&query=8+Gawad+Housny+Downtown+Cairo+Egypt';

  const clearPolylines = useCallback(() => {
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  // Load hotel location + nearby Downtown Cairo attractions once per locale via Places API (New)
  useEffect(() => {
    if (!placesLib) return;
    const requestKey = locale;

    if (SESSION_CACHE[requestKey]) {
      const cached = SESSION_CACHE[requestKey];
      setHotel(cached.hotel);
      setNearby(cached.nearby);
      setSelectedPlace((prev) => prev ?? cached.nearby[0] ?? null);
      lastFetchedKeyRef.current = requestKey;
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;

    const loadPlaces = async (): Promise<SessionMapData> => {
      const lang = locale === 'ar' ? 'ar' : 'en';
      const hotelSearch = await placesLib.Place.searchByText({
        textQuery: '8 Gawad Housny, Downtown Cairo, Egypt',
        fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
        maxResultCount: 1,
        language: lang,
        region: 'EG',
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });

      const rawHotel = hotelSearch.places?.[0];
      const resolvedHotel = rawHotel ? toResolvedPlace(rawHotel) : null;
      if (!resolvedHotel) {
        throw new Error('Could not resolve hotel coordinates from Google Maps.');
      }

      const nearbySearch = await placesLib.Place.searchNearby({
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'primaryTypeDisplayName',
          'rating',
          'googleMapsURI',
        ],
        locationRestriction: {
          center: resolvedHotel.location,
          radius: 2200,
        },
        includedPrimaryTypes: ['tourist_attraction', 'museum', 'cafe'],
        maxResultCount: 6,
        language: lang,
        region: 'EG',
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });

      const resolvedNearby = (nearbySearch.places ?? [])
        .map((p) => toResolvedPlace(p))
        .filter((p): p is ResolvedPlace => Boolean(p && p.id !== resolvedHotel.id));

      return { hotel: resolvedHotel, nearby: resolvedNearby };
    };

    const reusesInFlight = inFlightRef.current?.key === requestKey;
    const activePromise = reusesInFlight && inFlightRef.current
      ? inFlightRef.current.promise
      : loadPlaces();

    if (!reusesInFlight) {
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    setIsLoadingPlaces(true);
    setPlaceError(null);

    activePromise
      .then((data) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        SESSION_CACHE[requestKey] = data;
        setHotel(data.hotel);
        setNearby(data.nearby);
        setSelectedPlace(data.nearby[0] ?? null);
        setIsLoadingPlaces(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        setIsLoadingPlaces(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setPlaceError(
          locale === 'ar'
            ? 'تعذر تحميل بيانات الموقع من خرائط جوجل حالياً.'
            : 'Unable to load Downtown Cairo map data right now.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, locale]);

  const handleSelectPlace = (place: ResolvedPlace) => {
    setSelectedPlace(place);
    setActiveInfoId(place.id);
    setRouteError(null);
    if (map) {
      map.panTo(place.location);
      if ((map.getZoom() ?? 15) < 15) {
        map.setZoom(15);
      }
    }
  };

  const handleRecenter = () => {
    if (!hotel) return;
    clearPolylines();
    setRouteSummary(null);
    setRouteError(null);
    setActiveInfoId('hotel');
    if (map) {
      map.panTo(hotel.location);
      map.setZoom(15);
    }
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placesLib || !hotel || !searchQuery.trim() || isSearching) return;
    setIsSearching(true);
    setPlaceError(null);
    try {
      const { places } = await placesLib.Place.searchByText({
        textQuery: `${searchQuery.trim()} Cairo Egypt`,
        fields: [
          'id',
          'displayName',
          'formattedAddress',
          'location',
          'primaryTypeDisplayName',
          'rating',
          'googleMapsURI',
        ],
        locationBias: hotel.location,
        maxResultCount: 5,
        language: locale === 'ar' ? 'ar' : 'en',
        region: 'EG',
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });

      const found = (places ?? [])
        .map((p) => toResolvedPlace(p))
        .filter((p): p is ResolvedPlace => Boolean(p));

      if (found.length > 0) {
        setNearby(found);
        handleSelectPlace(found[0]);
      } else {
        setPlaceError(
          locale === 'ar'
            ? 'لم يتم العثور على أماكن مطابقة.'
            : 'No matching Cairo places found.'
        );
      }
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setPlaceError(
        locale === 'ar' ? 'تعذر البحث في الخريطة.' : 'Unable to complete place search.'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleComputeWalkingRoute = async (target: ResolvedPlace) => {
    if (!routesLib || !hotel || !map || isRouting) return;
    setSelectedPlace(target);
    setRouteError(null);

    const cacheKey = `${hotel.id}->${target.id}:${theme}`;
    const cached = routeCacheRef.current[cacheKey];
    if (cached) {
      clearPolylines();
      const lines = cached.route.createPolylines();
      lines.forEach((line: google.maps.Polyline) => {
        line.setOptions({
          strokeColor: isDarkTheme ? '#D4A84F' : '#0F3D3E',
          strokeWeight: 5,
          strokeOpacity: 0.9,
        });
        line.setMap(map);
      });
      polylinesRef.current = lines;
      if (cached.route.viewport) {
        map.fitBounds(cached.route.viewport);
      }
      setRouteSummary(cached.summary);
      return;
    }

    setIsRouting(true);
    try {
      const response = await routesLib.Route.computeRoutes({
        origin: hotel.location,
        destination: target.location,
        travelMode: 'WALKING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        internalUsageAttributionIds: [ATTRIBUTION_ID],
      });

      const primaryRoute = response.routes?.[0];
      if (!primaryRoute) {
        setRouteError(
          locale === 'ar' ? 'تعذر حساب مسار المشي.' : 'No walking route available.'
        );
        return;
      }

      clearPolylines();
      const newLines = primaryRoute.createPolylines();
      newLines.forEach((line: google.maps.Polyline) => {
        line.setOptions({
          strokeColor: isDarkTheme ? '#D4A84F' : '#0F3D3E',
          strokeWeight: 5,
          strokeOpacity: 0.9,
        });
        line.setMap(map);
      });
      polylinesRef.current = newLines;

      if (primaryRoute.viewport) {
        map.fitBounds(primaryRoute.viewport);
      }

      const summary: RouteSummary = {
        distanceMeters: primaryRoute.distanceMeters ?? 0,
        durationMillis: primaryRoute.durationMillis ?? 0,
      };
      routeCacheRef.current[cacheKey] = { route: primaryRoute, summary };
      setRouteSummary(summary);
    } catch (err: unknown) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setRouteError(
        locale === 'ar'
          ? 'تعذر حساب المسار حالياً.'
          : 'Unable to calculate route right now.'
      );
    } finally {
      setIsRouting(false);
    }
  };

  if (loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 text-center space-y-3">
        <p className="font-semibold text-base">
          {locale === 'ar' ? '8 شارع جواد حسني · وسط البلد، القاهرة' : '8 Gawad Housny · Downtown Cairo'}
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {locale === 'ar'
            ? 'تعذر تحميل الخريطة التفاعلية حالياً. يمكنك فتح الموقع مباشرة في خرائط جوجل.'
            : 'The interactive map could not be loaded. Open the hotel location directly in Google Maps.'}
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F3D3E] dark:bg-[#D4A84F] text-white dark:text-[#0B1215] px-4 py-2 text-sm font-medium"
        >
          <span>{locale === 'ar' ? 'افتح في خرائط جوجل' : 'Open in Google Maps'}</span>
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      {/* Live Interactive Google Map */}
      <div className="lg:col-span-7 flex flex-col rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-200 dark:border-[#223238]">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {locale === 'ar' ? 'خريطة وسط البلد التفاعلية' : 'Interactive Downtown Cairo Map'}
            </p>
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {locale === 'ar' ? '8 شارع جواد حسني · الطابق الرابع' : '8 Gawad Housny · 4th Floor'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={mapTypeId} onValueChange={(v) => setMapTypeId(v as 'roadmap' | 'hybrid')}>
              <TabsList>
                <TabsTrigger value="roadmap" className="text-xs px-2.5 py-1">
                  {locale === 'ar' ? 'خريطة' : 'Map'}
                </TabsTrigger>
                <TabsTrigger value="hybrid" className="text-xs px-2.5 py-1">
                  {locale === 'ar' ? 'قمر صناعي' : 'Satellite'}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRecenter}
              disabled={!hotel}
              aria-label={locale === 'ar' ? 'العودة للفندق' : 'Recenter on hotel'}
            >
              <Compass className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === 'ar' ? 'الفندق' : 'Hotel'}
              </span>
            </Button>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline whitespace-nowrap shrink-0 px-1"
            >
              <span>{locale === 'ar' ? 'خرائط جوجل' : 'Google Maps'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Explicit pixel height container (CF2) */}
        <div className="relative h-[430px] w-full bg-stone-100 dark:bg-[#0B1215]">
          {hotel ? (
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={hotel.location}
              defaultZoom={15}
              mapTypeId={mapTypeId}
              colorScheme={
                theme === 'dark'
                  ? ColorScheme.DARK
                  : theme === 'light'
                    ? ColorScheme.LIGHT
                    : ColorScheme.FOLLOW_SYSTEM
              }
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={true}
              fullscreenControl={true}
              internalUsageAttributionIds={[ATTRIBUTION_ID]}
              style={{ width: '100%', height: '100%' }}
            >
              <HotelMarker
                hotel={hotel}
                showInfo={activeInfoId === 'hotel'}
                onToggleInfo={() =>
                  setActiveInfoId((prev) => (prev === 'hotel' ? null : 'hotel'))
                }
                onCloseInfo={() => setActiveInfoId(null)}
                locale={locale}
              />

              {nearby.map((place) => (
                <LandmarkMarker
                  key={place.id}
                  place={place}
                  selected={selectedPlace?.id === place.id}
                  showInfo={activeInfoId === place.id}
                  onSelect={handleSelectPlace}
                  onCloseInfo={() => setActiveInfoId(null)}
                  locale={locale}
                />
              ))}
            </GoogleMap>
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              {placeError ? (
                <>
                  <p className="text-sm text-stone-600 dark:text-stone-300">{placeError}</p>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D3E] dark:text-[#D4A84F] hover:underline"
                  >
                    <span>{locale === 'ar' ? 'افتح في خرائط جوجل' : 'Open in Google Maps'}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </>
              ) : (
                <>
                  <Loader2 className="h-6 w-6 animate-spin text-[#0F3D3E] dark:text-[#D4A84F]" />
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {locale === 'ar'
                      ? 'جاري تحميل خريطة وسط البلد الحية...'
                      : 'Loading live Downtown Cairo map...'}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Status / Route summary bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-stone-200 dark:border-[#223238] text-xs text-stone-600 dark:text-stone-300">
          {routeSummary && selectedPlace ? (
            <>
              <div className="flex items-center gap-2 font-medium text-[#0F3D3E] dark:text-[#D4A84F]">
                <Footprints className="h-4 w-4 shrink-0" />
                <span>
                  {locale === 'ar'
                    ? `المشي إلى ${selectedPlace.name}`
                    : `Walking to ${selectedPlace.name}`}
                </span>
              </div>
              <span className="font-mono-tabular font-semibold text-stone-900 dark:text-stone-100">
                {(routeSummary.distanceMeters / 1000).toFixed(2)} km ·{' '}
                {Math.max(1, Math.round(routeSummary.durationMillis / 60000))}{' '}
                {locale === 'ar' ? 'دقيقة' : 'min'}
              </span>
            </>
          ) : routeError ? (
            <span className="text-red-600 dark:text-red-400">{routeError}</span>
          ) : (
            <>
              <span className="truncate">
                {selectedPlace ? selectedPlace.name : hotel?.name ?? 'New Midtown Cairo'}
              </span>
              <span className="font-mono-tabular text-stone-500 dark:text-stone-400">
                {selectedPlace?.address || hotel?.address || ''}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Search & Live Nearby Places Directory */}
      <div className="lg:col-span-5 flex flex-col gap-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute start-3 top-3 text-stone-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'ابحث عن معلم أو مقهى في وسط البلد...'
                  : 'Search Downtown Cairo landmarks or cafés...'
              }
              className="ps-9"
            />
          </div>
          <Button type="submit" disabled={isSearching || !hotel}>
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : locale === 'ar' ? 'بحث' : 'Search'}
          </Button>
        </form>

        {placeError && hotel && (
          <p className="text-xs text-amber-700 dark:text-amber-400 px-1">{placeError}</p>
        )}

        <div className="flex-1 space-y-2.5 max-h-[470px] overflow-y-auto pe-1">
          {isLoadingPlaces && nearby.length === 0 ? (
            <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-6 text-center text-sm text-stone-500">
              {locale === 'ar'
                ? 'جاري استكشاف المعالم القريبة من الفندق...'
                : 'Discovering nearby Downtown Cairo landmarks...'}
            </div>
          ) : (
            nearby.map((place) => {
              const isSelected = selectedPlace?.id === place.id;
              return (
                <div
                  key={place.id}
                  onClick={() => handleSelectPlace(place)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectPlace(place);
                    }
                  }}
                  className={cn(
                    'w-full text-start rounded-xl border p-4 transition-colors cursor-pointer space-y-2.5',
                    isSelected
                      ? 'border-[#0F3D3E] dark:border-[#D4A84F] bg-white dark:bg-[#121C20]'
                      : 'border-stone-200 dark:border-[#223238] bg-white/70 dark:bg-[#121C20]/60 hover:bg-white dark:hover:bg-[#121C20]'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-stone-900 dark:text-stone-100 truncate">
                        {place.name}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                        {[place.category, place.address].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {place.rating !== undefined && (
                      <div className="inline-flex items-center gap-1 shrink-0 text-xs font-mono-tabular text-amber-700 dark:text-[#D4A84F]">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        <span>{place.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleComputeWalkingRoute(place);
                      }}
                      disabled={isRouting}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F3D3E] dark:text-[#D4A84F] hover:underline cursor-pointer"
                    >
                      <Footprints className="h-3.5 w-3.5" />
                      <span>
                        {locale === 'ar' ? 'عرض مسار المشي' : 'Show Walking Route'}
                      </span>
                    </button>

                    <span className="inline-flex items-center gap-1 text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                      <MapPin className="h-3 w-3" />
                      <span>
                        {place.location.lat.toFixed(4)}, {place.location.lng.toFixed(4)}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function DowntownCairoMap() {
  const { locale, theme } = useAppStore();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="rounded-xl border border-stone-200 dark:border-[#223238] bg-white dark:bg-[#121C20] p-8 text-center space-y-3">
        <p className="font-semibold text-base">
          {locale === 'ar' ? '8 شارع جواد حسني · وسط البلد، القاهرة' : '8 Gawad Housny · Downtown Cairo'}
        </p>
        <p className="text-sm text-stone-500 dark:text-stone-400">
          {locale === 'ar'
            ? 'وسط البلد، على بعد دقائق من ميدان التحرير والمتحف المصري. اتصل بالاستقبال لأي مساعدة في الوصول.'
            : 'Downtown Cairo, minutes from Tahrir Square and the Egyptian Museum. Call reception for arrival help.'}
        </p>
        <a
          href="https://www.google.com/maps/search/?api=1&query=8+Gawad+Housny+Downtown+Cairo+Egypt"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D3E] dark:text-[#D4A84F] hover:underline"
        >
          <span>{locale === 'ar' ? 'افتح في خرائط جوجل' : 'Open in Google Maps'}</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        {import.meta.env.DEV && (
          <p className="text-[11px] text-stone-400">
            Dev: set VITE_GOOGLE_MAPS_API_KEY to render the interactive map here.
          </p>
        )}
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['places', 'marker', 'routes']}
      language={locale === 'ar' ? 'ar' : 'en'}
      region="EG"
    >
      <CairoMapCanvas locale={locale} theme={theme} />
    </APIProvider>
  );
}
