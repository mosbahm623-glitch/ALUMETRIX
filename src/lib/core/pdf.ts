const A4 = { width: 210, height: 297 }
/** The width the sheet is drawn at: A4 at 96 dpi, so a phone's narrow screen still gives the full A4 layout. */
const SHEET_PX = 794
/** A sheet longer than a page by up to this much is made a little smaller, not given a second page for its last lines. */
const FITS = 1.15

/**
 * Makes an element (the A4 sheet) a PDF file. The page is drawn as a picture and cut into
 * A4 pages, so it looks the same on every phone. The two libraries load only when someone asks for a file.
 */
export async function makePdf(el: HTMLElement, fileName: string): Promise<File> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')])
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    windowWidth: SHEET_PX,
    onclone: (_doc, sheet) => {
      // the page around the sheet may have a margin: the sheet itself is always drawn exactly A4 wide, no border
      sheet.style.width = `${SHEET_PX}px`
      sheet.style.border = '0'
      sheet.style.borderRadius = '0'
    },
  })
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true })
  const picture = canvas.toDataURL('image/jpeg', 0.92)
  const full = (canvas.height * A4.width) / canvas.width
  const shrink = full > A4.height && full <= A4.height * FITS ? A4.height / full : 1
  const width = A4.width * shrink
  const height = full * shrink
  for (let page = 0; page * A4.height < height - 1; page++) {
    if (page > 0) pdf.addPage()
    pdf.addImage(picture, 'JPEG', (A4.width - width) / 2, -page * A4.height, width, height)
  }
  return new File([pdf.output('blob')], fileName, { type: 'application/pdf' })
}

/** Whether this is a phone or tablet that can hand a file to its own share window. */
export const sharesFiles = (file: File) =>
  window.matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }))

/** Opens the phone's share window. False when the phone wants a new press first; closing the window is fine. */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] })
  } catch (e) {
    const reason = e instanceof DOMException ? e.name : ''
    if (reason === 'NotAllowedError') return false
    if (reason !== 'AbortError') throw e
  }
  return true
}

export function downloadFile(file: File) {
  // saved by hand, so the file keeps its name (the library's own save drops non-English letters from it)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** An iPhone app opened from the home screen ignores the print command, without a word. */
export const canPrint = () => !('standalone' in navigator && navigator.standalone === true)
