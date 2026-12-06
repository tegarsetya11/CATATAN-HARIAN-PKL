import { useRef, useState } from 'react'
import { X } from 'lucide-react'

interface ClockTimePickerModalProps {
  open: boolean
  title: string
  initialTime: string // HH:mm or ''
  onConfirm: (time: string) => void
  onClose: () => void
}

const OUTER_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const INNER_HOURS = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

function parseInitialTime(initialTime: string): { hour: number; minute: number } {
  if (/^\d{2}:\d{2}$/.test(initialTime)) {
    const [h, m] = initialTime.split(':').map(Number)
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { hour: h, minute: m }
    }
  }
  const now = new Date()
  return { hour: now.getHours(), minute: now.getMinutes() }
}

export function ClockTimePickerModal({
  open,
  title,
  initialTime,
  onConfirm,
  onClose,
}: ClockTimePickerModalProps) {
  const parsed = parseInitialTime(initialTime)
  const [hour, setHour] = useState<number>(parsed.hour)
  const [minute, setMinute] = useState<number>(parsed.minute)
  const [mode, setMode] = useState<'hour' | 'minute'>('hour')
  const [isDragging, setIsDragging] = useState(false)
  const clockRef = useRef<HTMLDivElement | null>(null)

  if (!open) return null

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = clockRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = clientX - cx
    const dy = clientY - cy
    const radius = rect.width / 2
    const dist = Math.hypot(dx, dy)

    // Angle in degrees where 12 o'clock is 0 deg, clockwise
    let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90
    if (angleDeg < 0) angleDeg += 360

    if (mode === 'hour') {
      const step = Math.round(angleDeg / 30) % 12
      const isInner = dist < radius * 0.64
      const selected = isInner ? INNER_HOURS[step] : OUTER_HOURS[step]
      setHour(selected)
    } else {
      const selectedMin = Math.round(angleDeg / 6) % 60
      setMinute(selectedMin)
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setIsDragging(true)
    updateFromPointer(e.clientX, e.clientY)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    updateFromPointer(e.clientX, e.clientY)
  }

  const handlePointerUp = () => {
    if (!isDragging) return
    setIsDragging(false)
    if (mode === 'hour') {
      setMode('minute')
    }
  }

  const isInnerHour = hour === 0 || hour >= 13
  const isInBetweenMinute = mode === 'minute' && minute % 5 !== 0
  const handAngle = mode === 'hour' ? (hour % 12) * 30 : minute * 6
  const handRadiusPercent =
    mode === 'hour'
      ? isInnerHour
        ? 26
        : 39
      : isInBetweenMinute
        ? 45.5
        : 37.5

  const handleConfirm = () => {
    const hh = String(hour).padStart(2, '0')
    const mm = String(minute).padStart(2, '0')
    onConfirm(`${hh}:${mm}`)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clock-picker-title"
    >
      <div className="w-full max-w-[360px] rounded-2xl bg-white p-5 shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="clock-picker-title" className="text-lg font-bold text-[#0F294A]">
              {title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih jam lalu menit pada tampilan jam.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup pemilih waktu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Digital Display Banner */}
        <div className="mt-4 flex items-center justify-center gap-1 rounded-2xl bg-[#1D4ED8] py-4 text-5xl font-bold tracking-tight text-white shadow-inner select-none">
          <button
            type="button"
            onClick={() => setMode('hour')}
            className={`rounded-xl px-2.5 py-1 transition-colors ${
              mode === 'hour' ? 'text-white bg-white/15' : 'text-white/60 hover:text-white/90'
            }`}
          >
            {String(hour).padStart(2, '0')}
          </button>
          <span className="pb-1 text-white/80">:</span>
          <button
            type="button"
            onClick={() => setMode('minute')}
            className={`rounded-xl px-2.5 py-1 transition-colors ${
              mode === 'minute' ? 'text-white bg-white/15' : 'text-white/60 hover:text-white/90'
            }`}
          >
            {String(minute).padStart(2, '0')}
          </button>
        </div>

        {/* Analog Clock Face */}
        <div className="my-5 flex justify-center">
          <div
            ref={clockRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => setIsDragging(false)}
            className="relative h-64 w-64 rounded-full bg-slate-100 touch-none select-none cursor-pointer border border-slate-200"
          >
            {/* Center Dot */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1D4ED8] z-10" />

            {/* Clock Hand */}
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 origin-bottom bg-[#1D4ED8]"
              style={{
                width: '2px',
                height: `${handRadiusPercent}%`,
                transform: `translate(-50%, -100%) rotate(${handAngle}deg)`,
              }}
            >
              <div
                className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-[#1D4ED8] shadow-sm flex items-center justify-center ${
                  isInBetweenMinute ? '-top-2.5 h-5 w-5' : '-top-4 h-8 w-8'
                }`}
              >
                {isInBetweenMinute && <div className="h-1.5 w-1.5 rounded-full bg-white" />}
              </div>
            </div>

            {/* Numbers */}
            {mode === 'hour' ? (
              <>
                {OUTER_HOURS.map((h, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180
                  const x = 50 + 39 * Math.cos(rad)
                  const y = 50 + 39 * Math.sin(rad)
                  const selected = hour === h
                  return (
                    <span
                      key={`outer-${h}`}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-sm font-semibold transition-colors ${
                        selected ? 'text-white z-20' : 'text-slate-800'
                      }`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      {h}
                    </span>
                  )
                })}
                {INNER_HOURS.map((h, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180
                  const x = 50 + 26 * Math.cos(rad)
                  const y = 50 + 26 * Math.sin(rad)
                  const selected = hour === h
                  return (
                    <span
                      key={`inner-${h}`}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-xs font-medium transition-colors ${
                        selected ? 'text-white z-20' : 'text-slate-500'
                      }`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      {String(h).padStart(2, '0')}
                    </span>
                  )
                })}
              </>
            ) : (
              <>
                {/* 60-minute tick dots around outer perimeter */}
                {Array.from({ length: 60 }, (_, m) => {
                  const rad = ((m * 6 - 90) * Math.PI) / 180
                  const x = 50 + 45.5 * Math.cos(rad)
                  const y = 50 + 45.5 * Math.sin(rad)
                  const isMajor = m % 5 === 0
                  const isSelected = minute === m
                  return (
                    <span
                      key={`tick-${m}`}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                        isSelected
                          ? 'h-1.5 w-1.5 bg-[#1D4ED8]'
                          : isMajor
                            ? 'h-1 w-1 bg-slate-400'
                            : 'h-[3px] w-[3px] bg-slate-300'
                      }`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    />
                  )
                })}

                {MINUTE_MARKS.map((m, idx) => {
                  const rad = ((idx * 30 - 90) * Math.PI) / 180
                  const x = 50 + 37.5 * Math.cos(rad)
                  const y = 50 + 37.5 * Math.sin(rad)
                  const selected = minute === m
                  return (
                    <span
                      key={`min-${m}`}
                      className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-sm font-semibold transition-colors ${
                        selected ? 'text-white z-20' : 'text-slate-800'
                      }`}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      {String(m).padStart(2, '0')}
                    </span>
                  )
                })}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[40px] rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
          >
            Oke
          </button>
        </div>
      </div>
    </div>
  )
}
