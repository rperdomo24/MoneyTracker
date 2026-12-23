// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { translate } from './errors'

const ROOT = join(process.cwd(), '..')
const PROJECTS = ['MoneyTracker.Api', 'MoneyTracker.Application', 'MoneyTracker.Infrastructure']
// Literals handed to a result, a problem or a validator, and message constants.
const PATTERNS = [
  /(?:\.Fail|\.Ok|Results\.Problem|\.WithMessage|MessageResponse)\(\s*(?:[\w.]+,\s*)?(\$?)"((?:[^"\\\n]|\\.)*)"/g,
  /(?:\.Fail\([\w.]+ \?\? |\? )(\$?)"([A-Z][^"\n]* [^"\n]*\.)"/g,
  /const string \w+ = (\$?)"([A-Z][^"\n]* [^"\n]*)"/g,
]
// Already Spanish, or never sent to a client.
const SKIP = /[áéíóúñ¿¡]|^(Cuenta desconocida|Sin categoria|No hay |El reporte |Período |ID de |La fecha |Solicitud |Todas las )|^Plus Jakarta/

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? (['bin', 'obj', 'Migrations'].includes(e.name) ? [] : files(join(dir, e.name))) : e.name.endsWith('.cs') ? [join(dir, e.name)] : [])

describe.skipIf(!existsSync(join(ROOT, PROJECTS[0]!)))('API messages', () => {
  it('all have a Spanish translation', () => {
    const found = new Set<string>()
    for (const file of PROJECTS.flatMap(p => files(join(ROOT, p)))) {
      const code = readFileSync(file, 'utf8')
      for (const re of PATTERNS) {
        for (const [, interpolated, text] of code.matchAll(re)) {
          // A sample value stands in for each {placeholder}.
          const message = interpolated ? text!.replace(/\{[^}]*\}/g, '3') : text!.replace(/\{[01](:\w+)?\}/g, '3')
          if (message.includes(' ') && !SKIP.test(message)) found.add(message)
        }
      }
    }
    expect(found.size).toBeGreaterThan(100)
    expect([...found].filter(m => translate(m) === m)).toEqual([])
  })
})
