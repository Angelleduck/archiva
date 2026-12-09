import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const filename = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/renderer/src/lib/pdf-range-transport.ts'
)
const compiled = new Module(filename)
compiled.filename = filename
compiled.require = () => ({ PDFDataRangeTransport: class {} })
compiled._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText,
  filename
)
const { IpcPdfRangeTransport } = compiled.exports

test('large PDF requests return exact bytes using bounded reads', async () => {
  const bytes = Uint8Array.from({ length: 3 * 1024 * 1024 + 71 }, (_, i) => i % 251)
  const calls = []
  const delivered = Promise.withResolvers()
  const transport = new IpcPdfRangeTransport(
    {
      length: bytes.length,
      readRange: async (begin, end) => {
        assert.ok(end - begin <= 512 * 1024, 'IPC read exceeds the main process limit')
        calls.push([begin, end])
        return bytes.slice(begin, end)
      }
    },
    delivered.reject
  )
  transport.onDataRange = (begin, data) => delivered.resolve({ begin, data })
  transport.requestDataRange(123, bytes.length - 17)
  const result = await delivered.promise
  assert.ok(calls.length > 1)
  assert.equal(result.begin, 123)
  assert.deepEqual(result.data, bytes.slice(123, bytes.length - 17))
})

test('concurrent PDF requests stay below the IPC concurrency limit', async () => {
  let active = 0
  let maximum = 0
  const deliveries = []
  const finished = Promise.withResolvers()
  const transport = new IpcPdfRangeTransport(
    {
      length: 64,
      readRange: async (begin, end) => {
        maximum = Math.max(maximum, ++active)
        await nextTurn()
        active--
        return new Uint8Array(end - begin).fill(begin)
      }
    },
    finished.reject
  )
  transport.onDataRange = (begin, data) => {
    deliveries.push([begin, data[0]])
    if (deliveries.length === 32) finished.resolve()
  }
  for (let i = 0; i < 32; i++) transport.requestDataRange(i, i + 1)
  await finished.promise
  assert.ok(maximum < 16)
  assert.deepEqual(
    deliveries,
    Array.from({ length: 32 }, (_, i) => [i, i])
  )
})

test('closing a PDF cancels unread chunks and queued requests', async () => {
  const started = Promise.withResolvers()
  const release = Promise.withResolvers()
  let reads = 0
  let deliveries = 0
  const errors = []
  const transport = new IpcPdfRangeTransport(
    {
      length: 2 * 1024 * 1024,
      readRange: async (begin, end) => {
        reads++
        started.resolve()
        await release.promise
        return new Uint8Array(end - begin)
      }
    },
    (error) => errors.push(error)
  )
  transport.onDataRange = () => deliveries++
  transport.requestDataRange(0, 1024 * 1024)
  transport.requestDataRange(1024 * 1024, 2 * 1024 * 1024)
  await started.promise
  transport.abort()
  release.resolve()
  await nextTurn()
  assert.equal(reads, 1)
  assert.equal(deliveries, 0)
  assert.deepEqual(errors, [])
})

for (const failure of ['short read', 'read error']) {
  test(`${failure} reports one failure and stops queued reads`, async () => {
    const errors = []
    let reads = 0
    const transport = new IpcPdfRangeTransport(
      {
        length: 100,
        readRange: async () => {
          reads++
          if (failure === 'read error') throw new Error('Read failed')
          return new Uint8Array(0)
        }
      },
      (error) => errors.push(error)
    )
    transport.onDataRange = () => assert.fail('Partial data must not reach PDF.js')
    transport.requestDataRange(0, 50)
    transport.requestDataRange(50, 100)
    await nextTurn()
    assert.equal(reads, 1)
    assert.equal(errors.length, 1)
    assert.match(errors[0].message, /incomplète|Read failed/)
  })
}
