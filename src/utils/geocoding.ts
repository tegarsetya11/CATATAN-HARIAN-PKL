export interface PlaceSearchResult {
  placeId: string
  displayName: string
  shortName: string
  lat: number
  lon: number
}

interface NominatimAddress {
  amenity?: string
  building?: string
  university?: string
  school?: string
  office?: string
  road?: string
  neighbourhood?: string
  suburb?: string
  village?: string
  town?: string
  city?: string
  county?: string
  state?: string
}

interface NominatimResponseItem {
  place_id?: number
  lat: string
  lon: string
  name?: string
  display_name?: string
  address?: NominatimAddress
}

function formatReadablePlace(item: NominatimResponseItem): string {
  if (item.name && item.address) {
    const parts = [
      item.name,
      item.address.road,
      item.address.suburb || item.address.village,
      item.address.city || item.address.town || item.address.county,
    ].filter(Boolean)
    const uniqueParts = Array.from(new Set(parts))
    if (uniqueParts.length > 0) {
      return uniqueParts.join(', ')
    }
  }
  if (item.display_name) {
    return item.display_name
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .join(', ')
  }
  return `${Number(item.lat).toFixed(5)}, ${Number(item.lon).toFixed(5)}`
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  if (!navigator.onLine) {
    throw new Error('Perangkat sedang offline. Gunakan input manual atau koordinat.')
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat
  )}&lon=${encodeURIComponent(lon)}&accept-language=id`

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error('Gagal mengambil nama lokasi dari peta.')
  }

  const data = (await res.json()) as NominatimResponseItem
  return formatReadablePlace(data)
}

export async function searchPlaces(query: string): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  if (!navigator.onLine) {
    throw new Error('Pencarian lokasi membutuhkan koneksi internet.')
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    trimmed
  )}&limit=6&addressdetails=1&accept-language=id`

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    throw new Error('Gagal mencari nama tempat.')
  }

  const items = (await res.json()) as NominatimResponseItem[]
  return items.map((item, idx) => ({
    placeId: String(item.place_id ?? idx),
    displayName: item.display_name ?? formatReadablePlace(item),
    shortName: formatReadablePlace(item),
    lat: Number(item.lat),
    lon: Number(item.lon),
  }))
}
