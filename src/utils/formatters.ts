import type { ActivityItem } from '../types/report'

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export function getMonthName(monthIndexZeroBased: number): string {
  return INDONESIAN_MONTHS[monthIndexZeroBased] ?? ''
}

export function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getCurrentTimeString(): string {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  )
}

export function isValidTimeString(timeStr: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return false
  const [hh, mm] = timeStr.split(':').map(Number)
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59
}

/**
 * Format YYYY-MM-DD -> "Rabu, 02 - 12 - 2026"
 */
export function formatIndonesianDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dayName = INDONESIAN_DAYS[dt.getDay()]
  const dd = String(d).padStart(2, '0')
  const mm = String(m).padStart(2, '0')
  return `${dayName}, ${dd} - ${mm} - ${y}`
}

export function formatTimeWithDot(timeStr: string): string {
  if (!timeStr) return '-'
  return timeStr.replace(':', '.')
}

export function formatActivityText(activity: ActivityItem): string {
  const location = activity.locationName.trim()

  if (activity.jobType === 'Membersihkan') {
    const cleaned = (activity.cleanedObject ?? '').trim()
    const startsWithMembersihkan = /^membersihkan\b/i.test(cleaned)
    const actionPart = startsWithMembersihkan ? cleaned : `Membersihkan ${cleaned}`
    return location ? `${actionPart} di ${location}` : actionPart
  }

  const jobPart =
    activity.jobType === 'Lainnya'
      ? (activity.customJob ?? '').trim()
      : activity.jobType

  const selectedObjects = Array.isArray(activity.deviceObject)
    ? activity.deviceObject
    : activity.deviceObject
      ? [activity.deviceObject]
      : []
  const objectNames: string[] = [
    ...selectedObjects.filter((item) => item !== 'Lainnya'),
    ...(selectedObjects.includes('Lainnya') ? [(activity.customObject ?? '').trim()] : []),
  ].filter(Boolean)
  const objectPart =
    objectNames.length <= 1
      ? objectNames[0] ?? ''
      : objectNames.length === 2
        ? `${objectNames[0]} dan ${objectNames[1]}`
        : `${objectNames.slice(0, -1).join(', ')} dan ${objectNames.at(-1)}`

  const base = [jobPart, objectPart].filter(Boolean).join(' ')
  return location ? `${base} di ${location}` : base
}

export function generateReportText(
  date: string,
  arrivalTime: string,
  departureTime: string,
  activities: ActivityItem[]
): string {
  const formattedDate = formatIndonesianDate(date)
  const datang = formatTimeWithDot(arrivalTime)
  const pulang = departureTime ? formatTimeWithDot(departureTime) : '-'

  const lines = [
    formattedDate,
    `Datang : ${datang}`,
    `Pulang : ${pulang}`,
    'Kegiatan :',
  ]

  if (activities.length === 0) {
    lines.push('1. -')
  } else {
    activities.forEach((act, idx) => {
      lines.push(`${idx + 1}. ${formatActivityText(act)}`)
    })
  }

  return lines.join('\n')
}

export type WhatsAppAppType = 'whatsapp' | 'whatsapp-business'

export function buildWhatsAppUrl(
  reportText: string,
  appType: WhatsAppAppType = 'whatsapp'
): string {
  const encoded = encodeURIComponent(reportText)
  const fallbackWaMe = `https://wa.me/?text=${encoded}`
  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)

  if (appType === 'whatsapp-business') {
    if (isAndroid) {
      return `intent://send?text=${encoded}#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(
        fallbackWaMe
      )};end`
    }
    return `whatsapp-smb://send?text=${encoded}`
  }

  if (isAndroid) {
    return `intent://send?text=${encoded}#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(
      fallbackWaMe
    )};end`
  }

  return fallbackWaMe
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fallback below
    }
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `pkl-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
