/* eslint-disable @typescript-eslint/explicit-function-return-type */
export function createPdf(pageCount = 500, unusedStreamBytes = 0, largeImage = false) {
  // Every page has selectable text and an internal link to the next page.
  const pageId = (index) => 4 + index * 3
  const imageId = 4 + pageCount * 3
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, i) => `${pageId(i)} 0 R`).join(' ')}] /Count ${pageCount} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ]
  for (let index = 0; index < pageCount; index++) {
    const id = pageId(index)
    let content = `0.15 0.35 0.75 rg\n60 600 240 80 re f\n0 0 0 rg\nBT /F1 20 Tf 60 720 Td (Page ${index + 1} of ${pageCount}) Tj ET\nBT /F1 12 Tf 60 570 Td (Next page) Tj ET\n`
    if (largeImage && index === 0) content += 'q 100 0 0 100 60 400 cm /Im1 Do Q\n'
    const imageResource = largeImage && index === 0 ? ` /XObject << /Im1 ${imageId} 0 R >>` : ''
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >>${imageResource} >> /Contents ${id + 1} 0 R /Annots [${id + 2} 0 R] >>`
    )
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}endstream`)
    objects.push(
      `<< /Type /Annot /Subtype /Link /Rect [60 565 150 590] /Border [0 0 0] /Dest [${pageId(Math.min(index + 1, pageCount - 1))} 0 R /Fit] >>`
    )
  }
  if (largeImage) {
    const pixels = 'a'.repeat(1024 * 1024 * 3)
    objects.push(
      `<< /Type /XObject /Subtype /Image /Width 1024 /Height 1024 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Length ${pixels.length} >>\nstream\n${pixels}\nendstream`
    )
  }
  if (unusedStreamBytes) {
    objects.push(
      `<< /Length ${unusedStreamBytes} >>\nstream\n${'x'.repeat(unusedStreamBytes)}\nendstream`
    )
  }
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}
