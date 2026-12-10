/* eslint-disable @typescript-eslint/explicit-function-return-type */
import fs from 'node:fs'
import path from 'node:path'
import Module from 'node:module'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const projectRoot = fileURLToPath(new URL('../../', import.meta.url))

// Keep module instances isolated per test fixture, including transitive imports.
// Electron and database dependencies can be supplied without starting the app.
export function loadTypeScript(relativePath, stubs = {}) {
  const cache = new Map()
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports
    const compiled = new Module(filename)
    cache.set(filename, compiled)
    compiled.filename = filename
    compiled.paths = Module._nodeModulePaths(path.dirname(filename))
    const normalRequire = compiled.require.bind(compiled)
    compiled.require = (id) => {
      if (Object.hasOwn(stubs, id)) return stubs[id]
      if (id.startsWith('.')) {
        const resolved = path.resolve(path.dirname(filename), id)
        for (const candidate of [resolved, `${resolved}.ts`, path.join(resolved, 'index.ts')]) {
          if (candidate.endsWith('.ts') && fs.existsSync(candidate)) return load(candidate)
        }
      }
      return normalRequire(id)
    }
    const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true
      },
      fileName: filename
    }).outputText
    compiled._compile(source, filename)
    return compiled.exports
  }
  return load(path.resolve(projectRoot, relativePath))
}
