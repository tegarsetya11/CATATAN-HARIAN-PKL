import { Copy, X } from 'lucide-react'
import { buildWhatsAppUrl, copyToClipboard, type WhatsAppAppType } from '../utils/formatters'

interface WhatsAppTargetModalProps {
  open: boolean
  reportText: string
  onSentAttempt: (appLabel: string, opened: boolean) => void
  onCopied: (ok: boolean) => void
  onClose: () => void
}

export function WhatsAppTargetModal({
  open,
  reportText,
  onSentAttempt,
  onCopied,
  onClose,
}: WhatsAppTargetModalProps) {
  if (!open) return null

  const handleChoose = (type: WhatsAppAppType, label: string) => {
    const url = buildWhatsAppUrl(reportText, type)
    let opened = false
    if (url.startsWith('intent://') || url.startsWith('whatsapp-smb://')) {
      window.location.href = url
      opened = true
    } else {
      opened = window.open(url, '_blank', 'noopener,noreferrer') !== null
    }
    onClose()
    onSentAttempt(label, opened)
  }

  const handleCopy = async () => {
    const ok = await copyToClipboard(reportText)
    onClose()
    onCopied(ok)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-target-title"
    >
      <div className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="wa-target-title" className="text-base font-bold text-[#0F294A]">
              Kirim Laporan via WhatsApp
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih aplikasi WhatsApp yang ingin digunakan:
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup pilihan WhatsApp"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => handleChoose('whatsapp', 'WhatsApp')}
            className="min-h-[52px] flex w-full items-center gap-3 rounded-xl bg-[#16A34A] px-4 py-3 text-left text-white hover:bg-green-700 transition-colors shadow-xs"
          >
            <img
              src="/whatsapp.png"
              alt=""
              width="36"
              height="36"
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-bold">WhatsApp</p>
              <p className="text-[11px] text-green-100">Buka aplikasi WhatsApp reguler</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleChoose('whatsapp-business', 'WhatsApp Business')}
            className="min-h-[52px] flex w-full items-center gap-3 rounded-xl bg-[#0F294A] px-4 py-3 text-left text-white hover:bg-[#091B33] transition-colors shadow-xs"
          >
            <img
              src="/whatsapp-business.webp"
              alt=""
              width="36"
              height="36"
              className="h-9 w-9 shrink-0 rounded-lg object-cover"
            />
            <div>
              <p className="text-sm font-bold">WhatsApp Business</p>
              <p className="text-[11px] text-blue-200">Buka aplikasi WhatsApp Business</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[44px] flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Copy className="h-4 w-4" />
            <span>Salin Teks Laporan Saja</span>
          </button>
        </div>
      </div>
    </div>
  )
}
