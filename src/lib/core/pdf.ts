const A4 = { width: 210, height: 297 }
/** The width the sheet is drawn at: A4 at 96 dpi, so a phone's narrow screen still gives the full A4 layout. */
const SHEET_PX = 794

/**
 * Saves an element (the A4 sheet) as a PDF file that downloads at once. The page is drawn as a picture and cut into
 * A4 pages, so it looks the same on every phone. The two libraries load only when someone asks for a file.
 */
export async function savePdf(el: HTMLElement, fileName: string) {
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
  const height = (canvas.height * A4.width) / canvas.width
  for (let page = 0; page * A4.height < height - 1; page++) {
    if (page > 0) pdf.addPage()
    pdf.addImage(picture, 'JPEG', 0, -page * A4.height, A4.width, height)
  }
  // saved by hand, so the file keeps its name (the library's own save drops non-English letters from it)
  const link = document.createElement('a')
  link.href = URL.createObjectURL(pdf.output('blob'))
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
