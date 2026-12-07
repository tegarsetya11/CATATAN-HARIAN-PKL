import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit2,
  Eye,
  FileJson,
  Filter,
  Search,
  Send,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react'
import {
  db,
  deleteReport,
  exportDatabaseJson,
  restoreBackupRecords,
  validateBackupJson,
  type BackupValidationResult,
} from '../db/database'
import type { DailyReport } from '../types/report'
import {
  copyToClipboard,
  formatActivityText,
  formatIndonesianDate,
  formatTimeWithDot,
  generateReportText,
  getMonthName,
  getTodayDateString,
} from '../utils/formatters'
import { ConfirmDialog } from './ConfirmDialog'
import { WhatsAppTargetModal } from './WhatsAppTargetModal'

interface HistoryPageProps {
  onEditReport: (report: DailyReport) => void
}

export function HistoryPage({ onEditReport }: HistoryPageProps) {
  const reports = useLiveQuery(() => db.reports.toArray(), [], [])

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMonth, setSelectedMonth] = useState<string>('all')
  const [selectedYear, setSelectedYear] = useState<string>('all')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')

  const [detailReport, setDetailReport] = useState<DailyReport | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DailyReport | null>(null)
  const [waTargetText, setWaTargetText] = useState<string | null>(null)
  const [pendingRestore, setPendingRestore] = useState<BackupValidationResult | null>(null)
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  )

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const availableYears = useMemo(() => {
    const years = new Set<string>()
    for (const r of reports) {
      if (r.date.length >= 4) years.add(r.date.slice(0, 4))
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a))
  }, [reports])

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const filtered = reports.filter((r) => {
      if (selectedYear !== 'all' && !r.date.startsWith(selectedYear)) {
        return false
      }
      if (selectedMonth !== 'all') {
        const monthPart = r.date.slice(5, 7)
        if (monthPart !== selectedMonth) return false
      }
      if (q) {
        const indonesianDate = formatIndonesianDate(r.date).toLowerCase()
        const activityMatch = r.activities.some((a) =>
          formatActivityText(a).toLowerCase().includes(q)
        )
        const dateMatch = r.date.toLowerCase().includes(q) || indonesianDate.includes(q)
        if (!dateMatch && !activityMatch) return false
      }
      return true
    })

    return filtered.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date) || a.arrivalTime.localeCompare(b.arrivalTime)
      return sortOrder === 'newest' ? -cmp : cmp
    })
  }, [reports, searchQuery, selectedMonth, selectedYear, sortOrder])

  const handleCopyReport = async (report: DailyReport) => {
    const text = generateReportText(
      report.date,
      report.arrivalTime,
      report.departureTime,
      report.activities
    )
    const ok = await copyToClipboard(text)
    setBanner(
      ok
        ? { type: 'success', text: 'Teks laporan berhasil disalin ke clipboard.' }
        : { type: 'error', text: 'Gagal menyalin teks laporan.' }
    )
  }

  const handleSendWhatsApp = (report: DailyReport) => {
    const text = generateReportText(
      report.date,
      report.arrivalTime,
      report.departureTime,
      report.activities
    )
    setWaTargetText(text)
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return
    await deleteReport(deleteTarget.id)
    setDeleteTarget(null)
    setBanner({ type: 'success', text: 'Catatan berhasil dihapus dari perangkat.' })
  }

  const handleExportJson = async () => {
    try {
      const json = await exportDatabaseJson()
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `pkl-daily-report-backup-${getTodayDateString()}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setBanner({ type: 'success', text: 'File backup JSON berhasil diunduh.' })
    } catch {
      setBanner({ type: 'error', text: 'Gagal mengekspor database ke JSON.' })
    }
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      const validation = await validateBackupJson(text)
      if (!validation.valid) {
        setBanner({ type: 'error', text: validation.error || 'File backup tidak valid.' })
        return
      }

      if (validation.duplicateCount > 0) {
        setPendingRestore(validation)
      } else {
        const res = await restoreBackupRecords(validation.records, 'import-all')
        setBanner({
          type: 'success',
          text: `Restore berhasil: ${res.imported} catatan diimpor.`,
        })
      }
    } catch {
      setBanner({ type: 'error', text: 'Gagal membaca file backup JSON.' })
    }
  }

  const handleConfirmRestore = async (mode: 'skip-duplicates' | 'import-all') => {
    if (!pendingRestore) return
    const res = await restoreBackupRecords(pendingRestore.records, mode)
    setPendingRestore(null)
    setBanner({
      type: 'success',
      text: `Restore selesai: ${res.imported} catatan diimpor, ${res.skipped} duplikat dilewati.`,
    })
  }

  return (
    <div className="space-y-4 pb-4">
      {banner && (
        <div
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
            banner.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-800'
              : banner.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-blue-200 bg-blue-50 text-[#0F294A]'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span className="flex-1 font-medium">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-slate-400 hover:text-slate-600"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filter */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tanggal atau kata kunci kegiatan..."
            className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="relative">
            <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter bulan"
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50 pl-8 pr-2 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="all">Semua Bulan</option>
              {Array.from({ length: 12 }, (_, idx) => {
                const val = String(idx + 1).padStart(2, '0')
                return (
                  <option key={val} value={val}>
                    {getMonthName(idx)}
                  </option>
                )
              })}
            </select>
          </div>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            aria-label="Filter tahun"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-100"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <span>{sortOrder === 'newest' ? 'Terbaru' : 'Terlama'}</span>
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#0F294A]">
              <FileJson className="h-5 w-5 text-[#1D4ED8]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#0F294A]">Backup & Restore Data</h2>
              <p className="text-xs text-slate-500">
                Simpan atau pulihkan seluruh catatan lokal dalam format JSON
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleExportJson()}
              disabled={reports.length === 0}
              className="min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-[#0F294A] hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#1D4ED8]" />
              <span>Backup JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F294A] px-3.5 text-xs font-semibold text-white hover:bg-[#091B33]"
            >
              <Upload className="h-4 w-4 text-blue-300" />
              <span>Restore JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />
          </div>
        </div>
      </section>

      {/* List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[#0F294A]">
            Riwayat Catatan ({filteredReports.length})
          </h2>
        </div>

        {filteredReports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {reports.length === 0
                ? 'Belum ada catatan tersimpan.'
                : 'Tidak ada catatan yang sesuai dengan pencarian/filter.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {reports.length === 0
                ? 'Catat kegiatan harian Anda pada halaman Catat Kegiatan.'
                : 'Coba ubah kata kunci pencarian atau pilih filter bulan/tahun lain.'}
            </p>
          </div>
        ) : (
          filteredReports.map((report) => {
            const summaryItems = report.activities.slice(0, 2).map(formatActivityText)
            const remaining = report.activities.length - summaryItems.length

            return (
              <article
                key={report.id ?? report.uuid}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[#0F294A]">
                      <Calendar className="h-4 w-4 text-[#1D4ED8]" />
                      <h3 className="text-sm sm:text-base font-bold">
                        {formatIndonesianDate(report.date)}
                      </h3>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        Datang: <strong className="text-slate-800">{formatTimeWithDot(report.arrivalTime)}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        Pulang:{' '}
                        <strong className="text-slate-800">
                          {report.departureTime ? formatTimeWithDot(report.departureTime) : '-'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <span className="shrink-0 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-semibold text-[#0F294A]">
                    {report.activities.length} Kegiatan
                  </span>
                </div>

                {/* Ringkasan kegiatan */}
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
                  {summaryItems.map((line, i) => (
                    <p key={i} className="line-clamp-1">
                      <span className="font-semibold text-[#0F294A]">{i + 1}.</span> {line}
                    </p>
                  ))}
                  {remaining > 0 && (
                    <p className="text-[11px] font-medium text-slate-500">
                      + {remaining} kegiatan lainnya...
                    </p>
                  )}
                </div>

                {/* Action buttons */}
                <div className="grid grid-cols-5 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setDetailReport(report)}
                    className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    title="Detail"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#0F294A]" />
                    <span className="hidden sm:inline">Detail</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditReport(report)}
                    className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#0F294A]"
                    title="Edit"
                  >
                    <Edit2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span className="hidden sm:inline">Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyReport(report)}
                    className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    title="Salin Teks"
                  >
                    <Copy className="h-3.5 w-3.5 text-slate-600" />
                    <span className="hidden sm:inline">Salin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSendWhatsApp(report)}
                    className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl bg-[#16A34A] px-2 text-[11px] font-semibold text-white hover:bg-green-700"
                    title="Kirim ke WhatsApp"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">WA</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(report)}
                    className="min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2 text-[11px] font-semibold text-red-600 hover:bg-red-100"
                    title="Hapus"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Hapus</span>
                  </button>
                </div>
              </article>
            )
          })
        )}
      </section>

      {/* Detail Modal */}
      {detailReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">Detail Catatan PKL</h3>
                <p className="text-xs text-slate-500">{formatIndonesianDate(detailReport.date)}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailReport(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Tutup detail"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-800">
              {generateReportText(
                detailReport.date,
                detailReport.arrivalTime,
                detailReport.departureTime,
                detailReport.activities
              )}
            </pre>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleCopyReport(detailReport)}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                <span>Salin Teks</span>
              </button>
              <button
                type="button"
                onClick={() => handleSendWhatsApp(detailReport)}
                className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 text-sm font-semibold text-white hover:bg-green-700"
              >
                <Send className="h-4 w-4" />
                <span>Kirim WA</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus Catatan?"
        message={
          deleteTarget
            ? `Catatan tanggal ${formatIndonesianDate(deleteTarget.date)} akan dihapus permanen dari penyimpanan lokal.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        variant="danger"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Duplicate Restore Confirmation */}
      {pendingRestore && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-[#0F294A]">Potensi Data Duplikat Terdeteksi</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Ditemukan <strong>{pendingRestore.records.length}</strong> catatan di file backup, dan{' '}
              <strong>{pendingRestore.duplicateCount}</strong> di antaranya sudah ada di perangkat.
              Pilih cara impor:
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmRestore('skip-duplicates')}
                className="min-h-[44px] w-full rounded-xl bg-[#0F294A] px-4 text-sm font-semibold text-white hover:bg-[#091B33]"
              >
                Lewati Duplikat (Disarankan)
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRestore('import-all')}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Impor Semua Tetap
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-[44px] w-full rounded-xl px-4 text-sm font-medium text-slate-500 hover:bg-slate-100"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      <WhatsAppTargetModal
        open={waTargetText !== null}
        reportText={waTargetText ?? ''}
        onSentAttempt={(appLabel, opened) => {
          if (!opened) {
            setBanner({
              type: 'error',
              text: `Browser memblokir pembukaan ${appLabel}. Gunakan tombol Salin Teks pada kartu catatan.`,
            })
          } else {
            setBanner({
              type: 'info',
              text: `${appLabel} dibuka. Pastikan Anda menekan tombol Kirim di aplikasi ${appLabel}.`,
            })
          }
        }}
        onCopied={(ok) => {
          setBanner(
            ok
              ? { type: 'success', text: 'Teks laporan berhasil disalin ke clipboard.' }
              : { type: 'error', text: 'Gagal menyalin teks laporan.' }
          )
        }}
        onClose={() => setWaTargetText(null)}
      />
    </div>
  )
}
