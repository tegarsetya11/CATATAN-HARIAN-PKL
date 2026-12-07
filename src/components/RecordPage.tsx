import { useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
  AlertCircle,
} from 'lucide-react'
import { ACTIVITY_DRAFT_KEY, ACTIVITY_MODAL_OPEN_KEY } from '../App'
import type { ActivityItem } from '../types/report'
import {
  copyToClipboard,
  formatActivityText,
  formatIndonesianDate,
  generateReportText,
  isValidDateString,
  isValidTimeString,
} from '../utils/formatters'
import { ActivityModal } from './ActivityModal'
import { ClockTimePickerModal } from './ClockTimePickerModal'
import { ConfirmDialog } from './ConfirmDialog'
import { WhatsAppTargetModal } from './WhatsAppTargetModal'

interface RecordPageProps {
  date: string
  arrivalTime: string
  departureTime: string
  activities: ActivityItem[]
  editingReportId: number | null
  hasUnsavedChanges: boolean
  onChangeDate: (val: string) => void
  onChangeArrivalTime: (val: string) => void
  onChangeDepartureTime: (val: string, manual?: boolean) => void
  onAddActivity: (item: ActivityItem) => void
  onUpdateActivity: (item: ActivityItem) => void
  onDeleteActivity: (id: string) => void
  onSaveReport: () => Promise<boolean>
  onResetForm: () => void
  onCancelEditMode: () => void
}

export function RecordPage({
  date,
  arrivalTime,
  departureTime,
  activities,
  editingReportId,
  hasUnsavedChanges,
  onChangeDate,
  onChangeArrivalTime,
  onChangeDepartureTime,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onSaveReport,
  onResetForm,
  onCancelEditMode,
}: RecordPageProps) {
  const [activityModalOpen, setActivityModalOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ACTIVITY_MODAL_OPEN_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(null)
  const [deleteActivityTarget, setDeleteActivityTarget] = useState<ActivityItem | null>(null)
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [timePickerTarget, setTimePickerTarget] = useState<'arrival' | 'departure' | null>(null)
  const [waModalOpen, setWaModalOpen] = useState(false)

  useEffect(() => {
    try {
      if (activityModalOpen && !editingActivity) {
        localStorage.setItem(ACTIVITY_MODAL_OPEN_KEY, 'true')
      } else {
        localStorage.removeItem(ACTIVITY_MODAL_OPEN_KEY)
      }
    } catch {
      // Ignore storage errors
    }
  }, [activityModalOpen, editingActivity])

  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info'
    text: string
  } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showWaFallback, setShowWaFallback] = useState(false)

  const reportText = useMemo(
    () => generateReportText(date, arrivalTime, departureTime, activities),
    [date, arrivalTime, departureTime, activities]
  )

  const handleOpenNewActivity = () => {
    setEditingActivity(null)
    setActivityModalOpen(true)
  }

  const handleOpenEditActivity = (item: ActivityItem) => {
    setEditingActivity(item)
    setActivityModalOpen(true)
  }

  const clearActivityDraftStorage = () => {
    try {
      localStorage.removeItem(ACTIVITY_DRAFT_KEY)
      localStorage.removeItem(ACTIVITY_MODAL_OPEN_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const handleSaveActivityModal = (item: ActivityItem) => {
    if (editingActivity) {
      onUpdateActivity(item)
    } else {
      onAddActivity(item)
      clearActivityDraftStorage()
    }
    setActivityModalOpen(false)
    setEditingActivity(null)
    setStatusBanner(null)
  }

  const validateReport = (): string | null => {
    if (!isValidDateString(date)) {
      return 'Tanggal kegiatan tidak valid.'
    }
    if (!isValidTimeString(arrivalTime)) {
      return 'Waktu kedatangan tidak valid (format HH:mm).'
    }
    if (departureTime && !isValidTimeString(departureTime)) {
      return 'Waktu kepulangan tidak valid (format HH:mm).'
    }
    if (activities.length === 0) {
      return 'Tambahkan minimal 1 kegiatan sebelum menyimpan laporan.'
    }
    return null
  }

  const handleSave = async () => {
    const err = validateReport()
    if (err) {
      setStatusBanner({ type: 'error', text: err })
      return
    }
    setIsSaving(true)
    try {
      const ok = await onSaveReport()
      if (ok) {
        setStatusBanner({
          type: 'success',
          text: editingReportId
            ? 'Perubahan catatan berhasil diperbarui di penyimpanan lokal.'
            : 'Catatan harian berhasil disimpan ke perangkat.',
        })
      }
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Gagal menyimpan catatan ke IndexedDB.',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleCopyPreview = async () => {
    const ok = await copyToClipboard(reportText)
    setStatusBanner(
      ok
        ? { type: 'success', text: 'Teks laporan berhasil disalin ke clipboard.' }
        : { type: 'error', text: 'Gagal menyalin teks. Salin secara manual dari kotak preview.' }
    )
  }

  const handleSendWhatsApp = () => {
    const err = validateReport()
    if (err) {
      setStatusBanner({ type: 'error', text: err })
      return
    }
    setWaModalOpen(true)
  }

  return (
    <div className="space-y-4">
      {editingReportId !== null && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0F294A]">
              Mode Edit Catatan
            </p>
            <p className="text-xs text-slate-600">
              Mengubah catatan tersimpan ({formatIndonesianDate(date)})
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelEditMode}
            className="min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Buat Baru
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm ${
            statusBanner.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : statusBanner.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-blue-200 bg-blue-50 text-[#0F294A]'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1 text-xs sm:text-sm font-medium">{statusBanner.text}</span>
        </div>
      )}

      {/* Tanggal & Waktu */}
      <section className="rounded-2xl border border-blue-400 bg-blue-100 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-blue-300 pb-3">
          <Calendar className="h-5 w-5 text-[#1D4ED8]" />
          <h2 className="text-base font-bold text-[#0F294A]">Tanggal & Waktu</h2>
        </div>

        {/* Tanggal */}
        <div className="space-y-1.5">
          <label htmlFor="report-date" className="block text-xs font-semibold text-[#0F294A]">
            Tanggal Kegiatan
          </label>
          <div className="grid grid-cols-2 gap-3 items-stretch">
            <input
              id="report-date"
              type="date"
              value={date}
              onChange={(e) => onChangeDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-blue-300 bg-white px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
            <div className="flex min-h-[44px] items-center rounded-xl border border-blue-300 bg-blue-200/80 px-2.5 sm:px-3.5 text-xs sm:text-sm font-bold text-[#0F294A] truncate">
              <span className="truncate">{formatIndonesianDate(date)}</span>
            </div>
          </div>
        </div>

        {/* Waktu Kedatangan & Kepulangan */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F294A]">
              Waktu Kedatangan
            </label>
            <button
              type="button"
              onClick={() => setTimePickerTarget('arrival')}
              className="min-h-[44px] flex w-full items-center justify-between rounded-xl border border-blue-300 bg-white px-3 text-sm font-semibold text-slate-900 hover:border-[#1D4ED8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <span>{arrivalTime || '--:--'}</span>
              <Clock className="h-4 w-4 text-[#1D4ED8]" />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#0F294A]">
              Waktu Kepulangan
            </label>
            <button
              type="button"
              onClick={() => setTimePickerTarget('departure')}
              className="min-h-[44px] flex w-full items-center justify-between rounded-xl border border-blue-300 bg-white px-3 text-sm font-semibold text-slate-900 hover:border-[#1D4ED8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <span className={departureTime ? 'text-slate-900' : 'text-slate-400 font-normal'}>
                {departureTime || 'Pilih waktu'}
              </span>
              <Clock className="h-4 w-4 text-[#1D4ED8]" />
            </button>
          </div>
        </div>
      </section>

      {/* Daftar Kegiatan */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#0F294A]">Daftar Kegiatan</h2>
            <p className="text-xs text-slate-500">
              {activities.length} kegiatan tercatat hari ini
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenNewActivity}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF] shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Tambahkan Kegiatan</span>
          </button>
        </div>

        {activities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-600">Belum ada kegiatan ditambahkan.</p>
            <p className="mt-1 text-xs text-slate-400">
              Tekan tombol &ldquo;+ Tambahkan Kegiatan&rdquo; untuk mulai mencatat.
            </p>
          </div>
        ) : (
          <ol className="space-y-2.5">
            {activities.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F294A] text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 break-words">
                      {formatActivityText(item)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Metode lokasi:{' '}
                      {item.locationMethod === 'maps'
                        ? 'Peta Maps'
                        : item.locationMethod === 'auto'
                          ? 'Deteksi Otomatis'
                          : 'Tulis Manual'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEditActivity(item)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-blue-100 hover:text-[#0F294A]"
                    aria-label={`Edit kegiatan ${idx + 1}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteActivityTarget(item)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-red-500 hover:bg-red-50 hover:text-red-700"
                    aria-label={`Hapus kegiatan ${idx + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Preview Catatan */}
      <section className="rounded-2xl border border-yellow-400 bg-yellow-200/80 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F294A]">Preview Catatan</h2>
          <button
            type="button"
            onClick={() => void handleCopyPreview()}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-yellow-400 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-yellow-50"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Salin Teks</span>
          </button>
        </div>

        <pre className="whitespace-pre-wrap break-words rounded-xl border border-yellow-400 bg-white p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-900">
          {reportText}
        </pre>
      </section>

      {/* Tombol Aksi Utama */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pb-4">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#091B33] disabled:opacity-60 shadow-xs"
        >
          <Save className="h-4 w-4 text-blue-300" />
          <span>{editingReportId ? 'Perbarui Catatan' : 'Simpan Catatan'}</span>
        </button>

        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-sm font-semibold text-white hover:bg-green-700 shadow-xs"
        >
          <Send className="h-4 w-4" />
          <span>Kirim ke WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset Form</span>
        </button>
      </section>

      {showWaFallback && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-slate-600">
            Jika WhatsApp tidak terbuka otomatis, salin teks laporan lalu tempel di chat WhatsApp.
          </p>
          <button
            type="button"
            onClick={() => void handleCopyPreview()}
            className="min-h-[40px] shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-200"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Salin Teks Laporan</span>
          </button>
        </div>
      )}

      {/* Modals */}
      {activityModalOpen && (
        <ActivityModal
          open={activityModalOpen}
          initialActivity={editingActivity}
          onSave={handleSaveActivityModal}
          onClose={() => {
            if (!editingActivity) {
              clearActivityDraftStorage()
            }
            setActivityModalOpen(false)
            setEditingActivity(null)
          }}
        />
      )}

      <ConfirmDialog
        open={deleteActivityTarget !== null}
        title="Hapus Kegiatan?"
        message={
          deleteActivityTarget
            ? `Kegiatan "${formatActivityText(deleteActivityTarget)}" akan dihapus dan nomor urut diperbarui otomatis.`
            : ''
        }
        confirmLabel="Hapus"
        variant="danger"
        onConfirm={() => {
          if (deleteActivityTarget) {
            onDeleteActivity(deleteActivityTarget.id)
          }
          setDeleteActivityTarget(null)
        }}
        onCancel={() => setDeleteActivityTarget(null)}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Formulir?"
        message={
          hasUnsavedChanges
            ? 'Anda memiliki perubahan yang belum disimpan! Mengosongkan formulir akan menghapus data yang belum disimpan.'
            : 'Formulir akan dikosongkan ke pengaturan awal hari ini.'
        }
        confirmLabel="Ya, Reset"
        variant={hasUnsavedChanges ? 'warning' : 'primary'}
        onConfirm={() => {
          onResetForm()
          setStatusBanner(null)
          setShowWaFallback(false)
          setConfirmResetOpen(false)
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />

      {timePickerTarget !== null && (
        <ClockTimePickerModal
          open={timePickerTarget !== null}
          title={timePickerTarget === 'arrival' ? 'Pilih Waktu Kedatangan' : 'Pilih Waktu Kepulangan'}
          initialTime={timePickerTarget === 'arrival' ? arrivalTime : departureTime}
          onConfirm={(selected) => {
            if (timePickerTarget === 'arrival') {
              onChangeArrivalTime(selected)
            } else {
              onChangeDepartureTime(selected, true)
            }
            setTimePickerTarget(null)
          }}
          onClose={() => setTimePickerTarget(null)}
        />
      )}

      <WhatsAppTargetModal
        open={waModalOpen}
        reportText={reportText}
        onSentAttempt={(appLabel, opened) => {
          setShowWaFallback(true)
          if (!opened) {
            setStatusBanner({
              type: 'error',
              text: `Browser memblokir pembukaan ${appLabel}. Gunakan tombol "Salin Teks Laporan" di bawah.`,
            })
          } else {
            setStatusBanner({
              type: 'info',
              text: `${appLabel} dibuka. Pastikan Anda menekan tombol Kirim di aplikasi ${appLabel}.`,
            })
          }
        }}
        onCopied={(ok) => {
          setStatusBanner(
            ok
              ? { type: 'success', text: 'Teks laporan berhasil disalin ke clipboard.' }
              : { type: 'error', text: 'Gagal menyalin teks laporan.' }
          )
        }}
        onClose={() => setWaModalOpen(false)}
      />
    </div>
  )
}
