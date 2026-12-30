import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CircleF,
  GoogleMap,
  InfoWindowF,
  MarkerF,
  useJsApiLoader,
} from "@react-google-maps/api";
import {
  IconExternalLink,
  IconLayersSubtract,
  IconMapPin,
  IconRefresh,
} from "@tabler/icons-react";
import StatusBadge, { getStatusTone } from "@components/ui/StatusBadge";
import { formatText } from "@utils/text.utils";

// Must match LocationPicker.jsx loader id & libraries so @react-google-maps/api never throws.
const LOADER_ID = "google-map-script";
const LIBRARIES = ["places"];
const DEFAULT_ZOOM = 5;

const MAP_CONTAINER_STYLE = {
  width: "100%",
  height: "520px",
};

const toValidCoord = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export default function SitesMapView({ sites = [], onSelectSite }) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: LOADER_ID,
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES,
  });

  const mapRef = useRef(null);
  const [selectedSite, setSelectedSite] = useState(null);
  const [isSatellite, setIsSatellite] = useState(false);

  const mappedSites = useMemo(() => {
    return sites
      .map((s) => {
        const lat = toValidCoord(s.geoLatitude);
        const lng = toValidCoord(s.geoLongitude);
        if (lat === null || lng === null) return null;
        return {
          ...s,
          _lat: lat,
          _lng: lng,
          _radius: toValidCoord(s.geoFenceRadiusM) ?? 0,
        };
      })
      .filter(Boolean);
  }, [sites]);

  const fitAllSites = useCallback(() => {
    const map = mapRef.current;
    if (!map || !window.google?.maps || mappedSites.length === 0) return;

    if (mappedSites.length === 1) {
      map.panTo({ lat: mappedSites[0]._lat, lng: mappedSites[0]._lng });
      map.setZoom(15);
      return;
    }

    const bounds = new window.google.maps.LatLngBounds();
    mappedSites.forEach((s) => bounds.extend({ lat: s._lat, lng: s._lng }));
    map.fitBounds(bounds, 56);
  }, [mappedSites]);

  useEffect(() => {
    if (isLoaded) fitAllSites();
  }, [isLoaded, fitAllSites]);

  const handleLoad = useCallback(
    (map) => {
      mapRef.current = map;
      fitAllSites();
    },
    [fitAllSites]
  );

  const handleUnmount = useCallback(() => {
    mapRef.current = null;
  }, []);

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
        Unable to load Google Maps. Please check your internet connection or API key configuration.
      </div>
    );
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white dark:border-slate-700/60 dark:bg-[#1C2536]">
      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-700/60">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <IconMapPin size={15} className="text-primary-500" />
          <span>
            <strong className="text-slate-800 dark:text-white tabular-nums">
              {mappedSites.length}
            </strong>{" "}
            of{" "}
            <strong className="text-slate-800 dark:text-white tabular-nums">
              {sites.length}
            </strong>{" "}
            sites mapped with geofences
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSatellite((v) => !v)}
            className="btn btn-outline btn-xs inline-flex items-center gap-1"
          >
            <IconLayersSubtract size={13} />
            <span>{isSatellite ? "Map" : "Satellite"}</span>
          </button>
          <button
            type="button"
            onClick={fitAllSites}
            disabled={mappedSites.length === 0}
            className="btn btn-outline btn-xs inline-flex items-center gap-1"
          >
            <IconRefresh size={13} />
            <span>Fit All</span>
          </button>
        </div>
      </div>

      {/* Map Canvas */}
      {!isLoaded ? (
        <div className="flex h-[520px] items-center justify-center bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
          Loading map...
        </div>
      ) : mappedSites.length === 0 ? (
        <div className="flex h-[320px] flex-col items-center justify-center gap-2 bg-slate-50/70 text-center text-xs text-slate-500 dark:bg-slate-800/30 dark:text-slate-400">
          <IconMapPin size={28} className="text-slate-300 dark:text-slate-600" />
          <p className="font-semibold text-slate-700 dark:text-slate-200">
            No site coordinates available
          </p>
          <p className="max-w-xs text-[11px]">
            Add latitude and longitude to your sites to visualize pins and geofence boundaries here.
          </p>
        </div>
      ) : (
        <GoogleMap
          mapContainerStyle={MAP_CONTAINER_STYLE}
          center={{ lat: mappedSites[0]._lat, lng: mappedSites[0]._lng }}
          zoom={DEFAULT_ZOOM}
          onLoad={handleLoad}
          onUnmount={handleUnmount}
          onClick={() => setSelectedSite(null)}
          options={{
            mapTypeId: isSatellite ? "hybrid" : "roadmap",
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: true,
          }}
        >
          {mappedSites.map((site) => {
            const isActive = site.status === "ACTIVE";
            const circleColor = isActive ? "#10b981" : "#64748b";
            return (
              <Fragment key={site.id}>
                {site._radius > 0 && (
                  <CircleF
                    center={{ lat: site._lat, lng: site._lng }}
                    radius={site._radius}
                    options={{
                      fillColor: circleColor,
                      fillOpacity: 0.16,
                      strokeColor: circleColor,
                      strokeOpacity: 0.85,
                      strokeWeight: 2,
                      clickable: false,
                    }}
                  />
                )}
                <MarkerF
                  position={{ lat: site._lat, lng: site._lng }}
                  title={site.name}
                  onClick={() => setSelectedSite(site)}
                />
              </Fragment>
            );
          })}

          {selectedSite && (
            <InfoWindowF
              position={{ lat: selectedSite._lat, lng: selectedSite._lng }}
              onCloseClick={() => setSelectedSite(null)}
            >
              <div className="min-w-[200px] space-y-2 p-1 text-slate-800">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold leading-tight text-slate-900">
                      {selectedSite.name}
                    </h4>
                    <StatusBadge
                      label={formatText(selectedSite.status || "ACTIVE")}
                      tone={getStatusTone(selectedSite.status || "ACTIVE")}
                      size="xs"
                    />
                  </div>
                  <p className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                    {selectedSite.code}
                  </p>
                </div>

                <div className="space-y-0.5 text-[11.5px] text-slate-600">
                  {selectedSite.project?.name && (
                    <p>
                      <span className="font-medium text-slate-500">Project:</span>{" "}
                      {selectedSite.project.name}
                    </p>
                  )}
                  {(selectedSite.city || selectedSite.state) && (
                    <p>
                      <span className="font-medium text-slate-500">Location:</span>{" "}
                      {[selectedSite.city, selectedSite.state].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {selectedSite._radius > 0 && (
                    <p>
                      <span className="font-medium text-slate-500">Geofence:</span>{" "}
                      {selectedSite._radius} m
                    </p>
                  )}
                </div>

                {onSelectSite && (
                  <button
                    type="button"
                    onClick={() => onSelectSite(selectedSite)}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-primary-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-600"
                  >
                    <span>Open Site</span>
                    <IconExternalLink size={12} />
                  </button>
                )}
              </div>
            </InfoWindowF>
          )}
        </GoogleMap>
      )}
    </section>
  );
}
