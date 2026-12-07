import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, Download, History, Wifi, WifiOff } from 'lucide-react'
import { createReport, updateReport } from './db/database'
import type { ActiveTab, ActivityItem, DailyReport } from './types/report'
import { getCurrentTimeString, getTodayDateString } from './utils/formatters'
import { HistoryPage } from './components/HistoryPage'
import { RecordPage } from './components/RecordPage'

export const REPORT_DRAFT_KEY = 'pkl_daily_report_draft_v1'
export const ACTIVITY_DRAFT_KEY = 'pkl_daily_report_activity_draft_v1'
export const ACTIVITY_MODAL_OPEN_KEY = 'pkl_daily_report_activity_modal_open_v1'

interface SavedReportDraft {
  date: string
  arrivalTime: string
  departureTime: string
  activities: ActivityItem[]
  editingReportId: number | null
  hasUnsavedChanges: boolean
}

function loadInitialDraft(): SavedReportDraft {
  try {
    const raw = localStorage.getItem(REPORT_DRAFT_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedReportDraft>
      if (typeof parsed.date === 'string' && Array.isArray(parsed.activities)) {
        return {
          date: parsed.date || getTodayDateString(),
          arrivalTime: typeof parsed.arrivalTime === 'string' ? parsed.arrivalTime : getCurrentTimeString(),
          departureTime: typeof parsed.departureTime === 'string' ? parsed.departureTime : '',
          activities: parsed.activities,
          editingReportId: typeof parsed.editingReportId === 'number' ? parsed.editingReportId : null,
          hasUnsavedChanges: Boolean(parsed.hasUnsavedChanges),
        }
      }
    }
  } catch {
    // Ignore corrupted storage
  }
  return {
    date: getTodayDateString(),
    arrivalTime: getCurrentTimeString(),
    departureTime: '',
    activities: [],
    editingReportId: null,
    hasUnsavedChanges: false,
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('record')
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)

  // Form State (auto-restored from localStorage draft)
  const [initialDraft] = useState<SavedReportDraft>(() => loadInitialDraft())
  const [date, setDate] = useState<string>(initialDraft.date)
  const [arrivalTime, setArrivalTime] = useState<string>(initialDraft.arrivalTime)
  const [departureTime, setDepartureTime] = useState<string>(initialDraft.departureTime)
  const [activities, setActivities] = useState<ActivityItem[]>(initialDraft.activities)
  const [editingReportId, setEditingReportId] = useState<number | null>(initialDraft.editingReportId)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(initialDraft.hasUnsavedChanges)

  const persistDraft = useCallback(() => {
    try {
      const payload: SavedReportDraft = {
        date,
        arrivalTime,
        departureTime,
        activities,
        editingReportId,
        hasUnsavedChanges,
      }
      localStorage.setItem(REPORT_DRAFT_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota errors
    }
  }, [date, arrivalTime, departureTime, activities, editingReportId, hasUnsavedChanges])

  useEffect(() => {
    persistDraft()
  }, [persistDraft])

  useEffect(() => {
    const onHide = () => persistDraft()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
    }
  }, [persistDraft])

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)

    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
    }
  }, [])

  const handleInstallPwa = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const handleSaveReport = async (): Promise<boolean> => {
    if (editingReportId !== null) {
      await updateReport(editingReportId, {
        date,
        arrivalTime,
        departureTime,
        activities,
      })
    } else {
      const newId = await createReport({
        date,
        arrivalTime,
        departureTime,
        activities,
      })
      setEditingReportId(newId)
    }
    setHasUnsavedChanges(false)
    return true
  }

  const handleResetForm = () => {
    try {
      localStorage.removeItem(REPORT_DRAFT_KEY)
      localStorage.removeItem(ACTIVITY_DRAFT_KEY)
      localStorage.removeItem(ACTIVITY_MODAL_OPEN_KEY)
    } catch {
      // Ignore storage errors
    }
    setDate(getTodayDateString())
    setArrivalTime(getCurrentTimeString())
    setDepartureTime('')
    setActivities([])
    setEditingReportId(null)
    setHasUnsavedChanges(false)
  }

  const handleEditFromHistory = (report: DailyReport) => {
    setDate(report.date)
    setArrivalTime(report.arrivalTime)
    setDepartureTime(report.departureTime)
    setActivities(report.activities)
    setEditingReportId(report.id ?? null)
    setHasUnsavedChanges(false)
    setActiveTab('record')
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#091B33] bg-[#0F294A] text-white shadow-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Logo PKL Daily Report"
              className="h-9 w-9 object-contain"
            />
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">PKL Daily Report</h1>
              <p className="text-[11px] text-blue-200">
                {activeTab === 'record' ? 'Catat Kegiatan Harian' : 'Riwayat Catatan Lokal'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={() => void handleInstallPwa()}
                className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1D4ED8]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install</span>
              </button>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isOnline
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'bg-amber-500/25 text-amber-200'
              }`}
              title={isOnline ? 'Perangkat terhubung ke internet' : 'Mode Offline aktif'}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-2xl px-4 pt-4">
        {activeTab === 'record' ? (
          <RecordPage
            date={date}
            arrivalTime={arrivalTime}
            departureTime={departureTime}
            activities={activities}
            editingReportId={editingReportId}
            hasUnsavedChanges={hasUnsavedChanges}
            onChangeDate={(val) => {
              setDate(val)
              setHasUnsavedChanges(true)
            }}
            onChangeArrivalTime={(val) => {
              setArrivalTime(val)
              setHasUnsavedChanges(true)
            }}
            onChangeDepartureTime={(val) => {
              setDepartureTime(val)
              setHasUnsavedChanges(true)
            }}
            onAddActivity={(item) => {
              setActivities((prev) => [...prev, item])
              setHasUnsavedChanges(true)
            }}
            onUpdateActivity={(item) => {
              setActivities((prev) => prev.map((a) => (a.id === item.id ? item : a)))
              setHasUnsavedChanges(true)
            }}
            onDeleteActivity={(id) => {
              setActivities((prev) => prev.filter((a) => a.id !== id))
              setHasUnsavedChanges(true)
            }}
            onSaveReport={handleSaveReport}
            onResetForm={handleResetForm}
            onCancelEditMode={handleResetForm}
          />
        ) : (
          <HistoryPage onEditReport={handleEditFromHistory} />
        )}
      </main>

      {/* Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs shadow-[0_-4px_16px_rgba(15,41,74,0.06)]"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTab('record')}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'record'
                ? 'text-[#0F294A] border-t-2 border-[#1D4ED8] bg-blue-50/70'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <ClipboardList
              className={`h-5 w-5 ${activeTab === 'record' ? 'text-[#1D4ED8]' : 'text-slate-400'}`}
            />
            <span>Catat Kegiatan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-1 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'history'
                ? 'text-[#0F294A] border-t-2 border-[#1D4ED8] bg-blue-50/70'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <History
              className={`h-5 w-5 ${activeTab === 'history' ? 'text-[#1D4ED8]' : 'text-slate-400'}`}
            />
            <span>Riwayat Catatan</span>
          </button>
        </div>
      </nav>
    </div>
  )
}

export default App
