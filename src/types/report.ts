export type JobType =
  | 'Mengecek'
  | 'Memasang'
  | 'Memindahkan'
  | 'Mencopot'
  | 'Mengganti'
  | 'Mengantarkan'
  | 'Mengambil'
  | 'Membersihkan'
  | 'Lainnya'

export type DeviceObject =
  | 'Kamera CCTV'
  | 'DVR'
  | 'NVR'
  | 'Micro SD'
  | 'Hardisk'
  | 'Barang Pesanan'
  | 'Power Adaptor'
  | 'Power Suplay'
  | 'Power Suplay CCTV'
  | 'Lainnya'

export type LocationMethod = 'maps' | 'auto' | 'manual'

export const JOB_TYPES: JobType[] = [
  'Mengecek',
  'Memasang',
  'Memindahkan',
  'Mencopot',
  'Mengganti',
  'Mengantarkan',
  'Mengambil',
  'Membersihkan',
  'Lainnya',
]

export const DEVICE_OBJECTS: DeviceObject[] = [
  'Kamera CCTV',
  'DVR',
  'NVR',
  'Micro SD',
  'Hardisk',
  'Barang Pesanan',
  'Power Adaptor',
  'Power Suplay',
  'Power Suplay CCTV',
  'Lainnya',
]

export interface ActivityItem {
  id: string
  jobType: JobType
  customJob?: string
  cleanedObject?: string
  deviceObject?: DeviceObject | DeviceObject[]
  customObject?: string
  locationMethod: LocationMethod
  locationName: string
  latitude?: number
  longitude?: number
}

export interface DailyReport {
  id?: number
  uuid: string
  date: string // YYYY-MM-DD
  arrivalTime: string // HH:mm
  departureTime: string // HH:mm or ''
  activities: ActivityItem[]
  createdAt: number
  updatedAt: number
}

export type ActiveTab = 'record' | 'history'
