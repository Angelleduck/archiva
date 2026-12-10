import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

export async function checksum(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

export function pathExists(file: string): boolean {
  try {
    fs.lstatSync(file)
    return true
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false
    throw error
  }
}

export function samePath(first: string, second: string): boolean {
  const a = path.resolve(first)
  const b = path.resolve(second)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}
