import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { Loader2, MapPin, Search, WifiOff } from 'lucide-react'
import { reverseGeocode, searchPlaces, type PlaceSearchResult } from '../utils/geocoding'

interface MapLocationPickerProps {
  initialLat?: number
  initialLon?: number
  locationName: string
  onSelectLocation: (name: string, lat: number, lon: number) => void
}

// Default center: Indonesia (Surakarta / Central Java)
const DEFAULT_LAT = -7.5594
const DEFAULT_LON = 110.8565

function createPinIcon() {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0F294A;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(15,41,74,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#2563EB;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

export function MapLocationPicker({
  initialLat,
  initialLon,
  locationName,
  onSelectLocation,
}: MapLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const onSelectRef = useRef(onSelectLocation)

  useEffect(() => {
    onSelectRef.current = onSelectLocation
  }, [onSelectLocation])

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isResolving, setIsResolving] = useState(false)
  const [mapError, setMapError] = useState('')
  const [isOffline, setIsOffline] = useState(!navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const startLat = initialLat ?? DEFAULT_LAT
    const startLon = initialLon ?? DEFAULT_LON

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLon],
      zoom: initialLat && initialLon ? 16 : 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map)

    if (initialLat !== undefined && initialLon !== undefined) {
      markerRef.current = L.marker([initialLat, initialLon], { icon: createPinIcon() }).addTo(map)
    }

    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng
      setMapError('')

      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng])
      } else {
        markerRef.current = L.marker([lat, lng], { icon: createPinIcon() }).addTo(map)
      }

      setIsResolving(true)
      try {
        const placeName = await reverseGeocode(lat, lng)
        onSelectRef.current(placeName, lat, lng)
      } catch (err) {
        const coordFallback = `Koordinat (${lat.toFixed(5)}, ${lng.toFixed(5)})`
        onSelectRef.current(coordFallback, lat, lng)
        setMapError(
          err instanceof Error
            ? `${err.message} Koordinat tetap disimpan dan nama tempat dapat diedit manual.`
            : 'Gagal memuat nama tempat, koordinat tetap disimpan.'
        )
      } finally {
        setIsResolving(false)
      }
    })

    mapInstanceRef.current = map

    // Fix Leaflet tile sizing inside modal
    const timer = window.setTimeout(() => {
      map.invalidateSize()
    }, 150)

    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapInstanceRef.current = null
      markerRef.current = null
    }
  }, [initialLat, initialLon])

  const handleSearch = async () => {
    if (!searchQuery.trim()) return
    setMapError('')
    setIsSearching(true)
    try {
      const results = await searchPlaces(searchQuery)
      setSearchResults(results)
      if (results.length === 0) {
        setMapError('Tempat tidak ditemukan. Coba kata kunci lain atau ketuk langsung di peta.')
      }
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'Gagal mencari tempat.')
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const handlePickResult = (place: PlaceSearchResult) => {
    setSearchResults([])
    setMapError('')
    const map = mapInstanceRef.current
    if (map) {
      map.setView([place.lat, place.lon], 16)
      if (markerRef.current) {
        markerRef.current.setLatLng([place.lat, place.lon])
      } else {
        markerRef.current = L.marker([place.lat, place.lon], { icon: createPinIcon() }).addTo(map)
      }
    }
    onSelectLocation(place.shortName, place.lat, place.lon)
  }

  return (
    <div className="space-y-3">
      {isOffline && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Anda sedang offline. Peta mungkin tidak memuat ubin baru; gunakan tab Tulis Manual jika diperlukan.</span>
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleSearch()
              }
            }}
            placeholder="Cari nama tempat atau alamat..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleSearch()}
          disabled={isSearching || !searchQuery.trim()}
          className="min-h-[44px] rounded-xl bg-[#0F294A] px-4 text-sm font-medium text-white hover:bg-[#091B33] disabled:opacity-50"
        >
          {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Cari'}
        </button>
      </div>

      {searchResults.length > 0 && (
        <ul className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm">
          {searchResults.map((place) => (
            <li key={place.placeId}>
              <button
                type="button"
                onClick={() => handlePickResult(place)}
                className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left text-xs hover:bg-blue-50"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                <div>
                  <p className="font-semibold text-slate-800">{place.shortName}</p>
                  <p className="line-clamp-1 text-slate-500">{place.displayName}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative overflow-hidden rounded-xl border border-slate-300">
        <div ref={mapContainerRef} className="h-56 w-full bg-slate-100" />
        {isResolving && (
          <div className="absolute inset-x-0 bottom-2 mx-auto flex w-fit items-center gap-2 rounded-full bg-[#0F294A]/90 px-3 py-1.5 text-xs font-medium text-white shadow">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Mengambil nama lokasi...</span>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Ketuk titik pada peta atau cari tempat di atas. Anda juga dapat menyempurnakan nama lokasi di bawah:
      </p>

      {mapError && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 border border-amber-200">
          {mapError}
        </p>
      )}

      <input
        type="text"
        value={locationName}
        onChange={(e) =>
          onSelectLocation(e.target.value, initialLat ?? DEFAULT_LAT, initialLon ?? DEFAULT_LON)
        }
        placeholder="Nama tempat terpilih akan muncul di sini..."
        className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
      />
    </div>
  )
}
