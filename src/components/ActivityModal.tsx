import { useEffect, useState } from 'react'
import { Check, Compass, Edit3, Loader2, Map as MapIcon, MapPin, X } from 'lucide-react'
import { ACTIVITY_DRAFT_KEY } from '../App'
import {
  DEVICE_OBJECTS,
  JOB_TYPES,
  type ActivityItem,
  type DeviceObject,
  type JobType,
  type LocationMethod,
} from '../types/report'
import { formatActivityText, generateUuid } from '../utils/formatters'
import { reverseGeocode } from '../utils/geocoding'
import { MapLocationPicker } from './MapLocationPicker'

const CUSTOM_JOB_NAMES_KEY = 'pkl_daily_report_custom_job_names_v1'

interface ActivityModalProps {
  open: boolean
  initialActivity?: ActivityItem | null
  onSave: (activity: ActivityItem) => void
  onClose: () => void
}

interface ActivityDraft {
  jobType: JobType | ''
  customJob: string
  cleanedObject: string
  deviceObject: DeviceObject | DeviceObject[] | ''
  customObject: string
  locationMethod: LocationMethod
  locationName: string
  latitude?: number
  longitude?: number
}

function normalizeDeviceObjects(
  value: DeviceObject | DeviceObject[] | '' | undefined
): DeviceObject[] {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}

function loadActivityDraft(): ActivityDraft | null {
  try {
    const raw = localStorage.getItem(ACTIVITY_DRAFT_KEY)
    if (!raw) return null
    return JSON.parse(raw) as ActivityDraft
  } catch {
    return null
  }
}

function loadCustomJobNames(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_JOB_NAMES_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : []
  } catch {
    return []
  }
}

export function ActivityModal({ open, initialActivity, onSave, onClose }: ActivityModalProps) {
  const [savedDraft] = useState<ActivityDraft | null>(() =>
    initialActivity ? null : loadActivityDraft()
  )
  const [jobType, setJobType] = useState<JobType | ''>(
    initialActivity?.jobType ?? savedDraft?.jobType ?? ''
  )
  const [customJob, setCustomJob] = useState(
    initialActivity?.customJob ?? savedDraft?.customJob ?? ''
  )
  const [cleanedObject, setCleanedObject] = useState(
    initialActivity?.cleanedObject ?? savedDraft?.cleanedObject ?? ''
  )
  const [deviceObjects, setDeviceObjects] = useState<DeviceObject[]>(
    normalizeDeviceObjects(initialActivity?.deviceObject ?? savedDraft?.deviceObject)
  )
  const [customObject, setCustomObject] = useState(
    initialActivity?.customObject ?? savedDraft?.customObject ?? ''
  )
  const [locationMethod, setLocationMethod] = useState<LocationMethod>(
    initialActivity?.locationMethod ?? savedDraft?.locationMethod ?? 'manual'
  )
  const [locationName, setLocationName] = useState(
    initialActivity?.locationName ?? savedDraft?.locationName ?? ''
  )
  const [latitude, setLatitude] = useState<number | undefined>(
    initialActivity?.latitude ?? savedDraft?.latitude
  )
  const [longitude, setLongitude] = useState<number | undefined>(
    initialActivity?.longitude ?? savedDraft?.longitude
  )
  const [customJobNames, setCustomJobNames] = useState<string[]>(loadCustomJobNames)
  const [showCustomJobForm, setShowCustomJobForm] = useState(false)
  const [newCustomJobName, setNewCustomJobName] = useState('')

  useEffect(() => {
    if (initialActivity) return
    try {
      const draft: ActivityDraft = {
        jobType,
        customJob,
        cleanedObject,
        deviceObject: deviceObjects,
        customObject,
        locationMethod,
        locationName,
        latitude,
        longitude,
      }
      localStorage.setItem(ACTIVITY_DRAFT_KEY, JSON.stringify(draft))
    } catch {
      // Ignore storage errors
    }
  }, [
    initialActivity,
    jobType,
    customJob,
    cleanedObject,
    deviceObjects,
    customObject,
    locationMethod,
    locationName,
    latitude,
    longitude,
  ])

  const [isDetectingLoc, setIsDetectingLoc] = useState(false)
  const [geoError, setGeoError] = useState('')
  const [formError, setFormError] = useState('')

  if (!open) return null

  const isCleaning = jobType === 'Membersihkan'

  const handleSelectJob = (selected: JobType) => {
    setJobType(selected)
    setFormError('')
    if (selected === 'Membersihkan') {
      setDeviceObjects([])
      setCustomObject('')
    } else {
      setCleanedObject('')
    }
  }

  const handleAddCustomJobName = () => {
    const name = newCustomJobName.trim()
    if (!name) {
      setFormError('Nama kegiatan wajib diisi.')
      return
    }

    const duplicate = customJobNames.some(
      (item) => item.toLocaleLowerCase('id-ID') === name.toLocaleLowerCase('id-ID')
    )
    if (duplicate) {
      setFormError('Nama kegiatan tersebut sudah ada.')
      return
    }

    const nextNames = [...customJobNames, name]
    try {
      localStorage.setItem(CUSTOM_JOB_NAMES_KEY, JSON.stringify(nextNames))
    } catch {
      setFormError('Gagal menyimpan nama kegiatan ke penyimpanan lokal.')
      return
    }

    setCustomJobNames(nextNames)
    setJobType('Lainnya')
    setCustomJob(name)
    setNewCustomJobName('')
    setShowCustomJobForm(false)
    setFormError('')
  }

  const handleDetectLocation = () => {
    setGeoError('')
    setFormError('')

    if (!navigator.geolocation) {
      setGeoError('Perangkat atau browser ini tidak mendukung Geolocation. Gunakan Tulis Manual.')
      return
    }

    setIsDetectingLoc(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lon } = pos.coords
        setLatitude(lat)
        setLongitude(lon)
        try {
          const place = await reverseGeocode(lat, lon)
          setLocationName(place)
        } catch (err) {
          setLocationName(`Koordinat (${lat.toFixed(5)}, ${lon.toFixed(5)})`)
          setGeoError(
            err instanceof Error
              ? `${err.message} Anda dapat mengubah nama lokasi secara manual di bawah.`
              : 'Gagal mengubah koordinat ke nama tempat. Silakan ubah manual di bawah.'
          )
        } finally {
          setIsDetectingLoc(false)
        }
      },
      (err) => {
        setIsDetectingLoc(false)
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Izin lokasi ditolak. Silakan aktifkan izin lokasi atau gunakan metode Tulis Manual.'
          )
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError('Lokasi perangkat tidak tersedia saat ini. Gunakan metode Tulis Manual.')
        } else {
          setGeoError('Waktu deteksi lokasi habis. Silakan coba lagi atau gunakan Tulis Manual.')
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    )
  }

  const handleSubmit = () => {
    if (!jobType) {
      setFormError('Tahap 1 wajib dipilih: pilih jenis pekerjaan.')
      return
    }
    if (jobType === 'Lainnya' && !customJob.trim()) {
      setFormError('Jenis pekerjaan "Lainnya" wajib diisi.')
      return
    }
    if (isCleaning) {
      if (!cleanedObject.trim()) {
        setFormError('Benda atau bagian yang dibersihkan wajib diisi.')
        return
      }
    } else {
      if (deviceObjects.length === 0) {
        setFormError('Tahap 2 wajib dipilih: pilih objek atau perangkat.')
        return
      }
      if (deviceObjects.includes('Lainnya') && !customObject.trim()) {
        setFormError('Nama objek/perangkat "Lainnya" wajib diisi.')
        return
      }
    }

    if (!locationName.trim()) {
      setFormError('Tahap 3 wajib diisi: tentukan atau tulis lokasi kegiatan.')
      return
    }

    const item: ActivityItem = {
      id: initialActivity?.id ?? generateUuid(),
      jobType,
      customJob: jobType === 'Lainnya' ? customJob.trim() : undefined,
      cleanedObject: isCleaning ? cleanedObject.trim() : undefined,
      deviceObject: !isCleaning && deviceObjects.length > 0 ? deviceObjects : undefined,
      customObject:
        !isCleaning && deviceObjects.includes('Lainnya') ? customObject.trim() : undefined,
      locationMethod,
      locationName: locationName.trim(),
      latitude,
      longitude,
    }

    onSave(item)
  }

  const previewDraft: ActivityItem | null = jobType
    ? {
        id: 'preview',
        jobType,
        customJob: jobType === 'Lainnya' ? customJob : undefined,
        cleanedObject: isCleaning ? cleanedObject : undefined,
        deviceObject: !isCleaning && deviceObjects.length > 0 ? deviceObjects : undefined,
        customObject:
          !isCleaning && deviceObjects.includes('Lainnya') ? customObject : undefined,
        locationMethod,
        locationName,
      }
    : null

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="activity-modal-title" className="text-base font-bold text-[#0F294A]">
              {initialActivity ? 'Edit Kegiatan' : 'Tambah Kegiatan Baru'}
            </h2>
            <p className="text-xs text-slate-500">Lengkapi 3 tahap pencatatan kegiatan</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup form kegiatan"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* TAHAP 1 */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F294A] text-xs font-bold text-white">
                1
              </span>
              <h3 className="text-sm font-semibold text-slate-800">Jenis Pekerjaan</h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {JOB_TYPES.map((type) => {
                const active = jobType === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleSelectJob(type)}
                    className={`min-h-[44px] flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'border-[#0F294A] bg-[#0F294A] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    <span>{type}</span>
                    {active && <Check className="h-4 w-4 shrink-0 text-blue-300" />}
                  </button>
                )
              })}
            </div>

            {customJobNames.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {customJobNames.map((name) => {
                  const active = jobType === 'Lainnya' && customJob === name
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setJobType('Lainnya')
                        setCustomJob(name)
                        setFormError('')
                      }}
                      className={`min-h-[44px] flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'border-[#0F294A] bg-[#0F294A] text-white'
                          : 'border-blue-200 bg-blue-50 text-[#0F294A] hover:border-blue-400 hover:bg-blue-100'
                      }`}
                    >
                      <span className="break-words text-left">{name}</span>
                      {active && <Check className="h-4 w-4 shrink-0 text-blue-300" />}
                    </button>
                  )
                })}
              </div>
            )}

            {!showCustomJobForm ? (
              <button
                type="button"
                onClick={() => {
                  setShowCustomJobForm(true)
                  setFormError('')
                }}
                className="min-h-[44px] w-full rounded-xl border border-dashed border-[#1D4ED8] bg-blue-50 px-4 text-sm font-semibold text-[#1D4ED8] hover:bg-blue-100"
              >
                + Tambahkan Nama Kegiatan
              </button>
            ) : (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 space-y-2">
                <label
                  htmlFor="custom-job-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Nama kegiatan baru
                </label>
                <input
                  id="custom-job-name"
                  type="text"
                  value={newCustomJobName}
                  onChange={(e) => {
                    setNewCustomJobName(e.target.value)
                    setFormError('')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddCustomJobName()
                    }
                  }}
                  placeholder="Contoh: Menarik kabel"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomJobForm(false)
                      setNewCustomJobName('')
                      setFormError('')
                    }}
                    className="min-h-[40px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomJobName}
                    className="min-h-[40px] flex-1 rounded-xl bg-[#1D4ED8] px-3 text-xs font-semibold text-white"
                  >
                    Simpan Nama
                  </button>
                </div>
              </div>
            )}

            {jobType === 'Lainnya' && (
              <div className="pt-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Tuliskan jenis pekerjaan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={customJob}
                  onChange={(e) => {
                    setCustomJob(e.target.value)
                    setFormError('')
                  }}
                  placeholder="Contoh: Mengkonfigurasi, Menarik kabel..."
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
            )}
          </section>

          {/* TAHAP 2 */}
          {jobType && (
            <section className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F294A] text-xs font-bold text-white">
                  2
                </span>
                <h3 className="text-sm font-semibold text-slate-800">
                  {isCleaning ? 'Benda / Bagian yang Dibersihkan' : 'Objek atau Perangkat'}
                </h3>
              </div>

              {isCleaning ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tuliskan benda atau bagian yang dibersihkan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={cleanedObject}
                    onChange={(e) => {
                      setCleanedObject(e.target.value)
                      setFormError('')
                    }}
                    placeholder="Contoh: kaca, ruang server, lensa kamera..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DEVICE_OBJECTS.map((obj) => {
                      const active = deviceObjects.includes(obj)
                      return (
                        <button
                          key={obj}
                          type="button"
                          onClick={() => {
                            setDeviceObjects((current) =>
                              current.includes(obj)
                                ? current.filter((item) => item !== obj)
                                : [...current, obj]
                            )
                            setFormError('')
                          }}
                          className={`min-h-[44px] flex items-center justify-between rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                            active
                              ? 'border-[#1D4ED8] bg-blue-50 text-[#0F294A] ring-1 ring-[#1D4ED8]'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50'
                          }`}
                        >
                          <span>{obj}</span>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#1D4ED8]" />}
                        </button>
                      )
                    })}
                  </div>

                  {deviceObjects.includes('Lainnya') && (
                    <div className="pt-1">
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Tuliskan objek atau perangkat <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={customObject}
                        onChange={(e) => {
                          setCustomObject(e.target.value)
                          setFormError('')
                        }}
                        placeholder="Contoh: Switch PoE, Kabel LAN, Adaptor..."
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                      />
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* TAHAP 3 */}
          {jobType && (
            <section className="space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F294A] text-xs font-bold text-white">
                    3
                  </span>
                  <h3 className="text-sm font-semibold text-slate-800">Lokasi Kegiatan</h3>
                </div>
                <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-[#0F294A]">
                  Otomatis: &ldquo;di ...&rdquo;
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLocationMethod('maps')
                    setGeoError('')
                  }}
                  className={`min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                    locationMethod === 'maps'
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <MapIcon className="h-4 w-4" />
                  <span>Maps</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLocationMethod('auto')
                    setGeoError('')
                  }}
                  className={`min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                    locationMethod === 'auto'
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                  <span>Otomatis</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLocationMethod('manual')
                    setGeoError('')
                  }}
                  className={`min-h-[44px] flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                    locationMethod === 'manual'
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Tulis Manual</span>
                </button>
              </div>

              {locationMethod === 'maps' && (
                <MapLocationPicker
                  initialLat={latitude}
                  initialLon={longitude}
                  locationName={locationName}
                  onSelectLocation={(name, lat, lon) => {
                    setLocationName(name)
                    setLatitude(lat)
                    setLongitude(lon)
                    setFormError('')
                  }}
                />
              )}

              {locationMethod === 'auto' && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={isDetectingLoc}
                    className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
                  >
                    {isDetectingLoc ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Mendeteksi Lokasi Perangkat...</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="h-4 w-4" />
                        <span>Deteksi Lokasi Sekarang</span>
                      </>
                    )}
                  </button>

                  {geoError && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 space-y-2">
                      <p>{geoError}</p>
                      <button
                        type="button"
                        onClick={() => setLocationMethod('manual')}
                        className="font-semibold text-[#0F294A] underline"
                      >
                        Pindah ke Tulis Manual
                      </button>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Hasil Lokasi (dapat disesuaikan) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={locationName}
                      onChange={(e) => {
                        setLocationName(e.target.value)
                        setFormError('')
                      }}
                      placeholder="Tekan tombol deteksi di atas atau tulis manual..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>
              )}

              {locationMethod === 'manual' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nama tempat atau alamat <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => {
                      setLocationName(e.target.value)
                      setFormError('')
                    }}
                    placeholder="Contoh: Universitas Sebelas Maret Surakarta Fakultas Hukum"
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                </div>
              )}
            </section>
          )}

          {/* Live activity text preview */}
          {previewDraft && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1D4ED8]">
                Pratinjau Baris Kegiatan
              </p>
              <p className="mt-1 text-sm font-medium text-[#0F294A]">
                {formatActivityText(previewDraft) || '-'}
              </p>
            </div>
          )}

          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2.5 border-t border-slate-200 px-5 py-3.5 bg-slate-50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[44px] flex-1 rounded-xl bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#091B33]"
          >
            {initialActivity ? 'Simpan Perubahan' : 'Simpan Kegiatan'}
          </button>
        </div>
      </div>
    </div>
  )
}
