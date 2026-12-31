import { useState, type RefObject } from 'react'
import { Download } from 'lucide-react'
import { downloadFile, makePdf, shareFile, sharesFiles } from '../lib/core/pdf'

type Props = { sheet: RefObject<HTMLElement | null>; fileName: string; disabled?: boolean }

/**
 * Makes the sheet a PDF file and hands it over: a phone opens its own share window (save to files, WhatsApp, print),
 * a computer downloads it. A phone opens that window only right after a press: when making the file took too long for
 * that, the button says the file is ready and the next press opens it.
 */
export default function SavePdfButton({ sheet, fileName, disabled }: Props) {
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState<File | null>(null)
  const [error, setError] = useState(false)

  async function onPress() {
    if (!sheet.current) return
    setBusy(true)
    setError(false)
    try {
      const file = ready ?? (await makePdf(sheet.current, fileName))
      if (!sharesFiles(file)) downloadFile(file)
      else setReady((await shareFile(file)) ? null : file)
    } catch {
      setReady(null)
      setError(true)
    }
    setBusy(false)
  }

  return (
    <>
      <button className="btn btn-primary" onClick={() => void onPress()} disabled={busy || disabled}>
        <Download size={16} aria-hidden="true" />
        {busy ? 'لحظة...' : ready ? 'الملف جاهز، دوس عشان تحفظه' : 'تحميل PDF'}
      </button>
      {error && (
        <p className="msg msg-error" role="alert">
          ما قدرناش نعمل الملف، جرّب تاني
        </p>
      )}
    </>
  )
}
