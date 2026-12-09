import { PDFDataRangeTransport } from 'pdfjs-dist'

// PDF.js can combine multiple chunks into one request. Keep each IPC read
// below the main process's 512 KiB limit, even for large image streams.
export const PDF_RANGE_CHUNK_BYTES = 256 * 1024

export interface PdfRangeSource {
  length: number
  readRange: (begin: number, end: number) => Promise<Uint8Array>
  close: () => Promise<void>
}

export class IpcPdfRangeTransport extends PDFDataRangeTransport {
  private aborted = false
  private pending = Promise.resolve()

  constructor(
    private readonly source: PdfRangeSource,
    private readonly onFailure: (error: Error) => void
  ) {
    super(source.length, null)
  }

  requestDataRange(begin: number, end: number): void {
    // Serialize requests so PDF.js cannot exhaust the IPC concurrent-read limit.
    this.pending = this.pending
      .then(async () => {
        if (this.aborted) return
        const data = new Uint8Array(end - begin)
        for (let offset = begin; offset < end; offset += PDF_RANGE_CHUNK_BYTES) {
          const chunkEnd = Math.min(end, offset + PDF_RANGE_CHUNK_BYTES)
          const chunk = await this.source.readRange(offset, chunkEnd)
          if (this.aborted) return
          if (chunk.length !== chunkEnd - offset) throw new Error('Lecture PDF incomplète.')
          data.set(chunk, offset - begin)
        }
        this.onDataRange(begin, data)
      })
      .catch((reason: unknown) => {
        if (!this.aborted) {
          this.aborted = true
          this.onFailure(reason instanceof Error ? reason : new Error(String(reason)))
        }
      })
  }

  abort(): void {
    this.aborted = true
  }
}
