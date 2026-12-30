/**
 * Frontend static hygiene & security linter (runs alongside `tsc -b --noEmit`).
 * Verifies:
 *  - No leaked API keys/secrets in frontend source
 *  - No leftover debugger statements or console.log debug noise
 *  - No direct client-side LLM provider calls (AI must live on FastAPI server)
 */
import fs from 'node:fs'
import path from 'node:path'

const SRC_DIR = path.resolve(import.meta.dirname, '..', 'src')

const FORBIDDEN_PATTERNS = [
  { name: 'debugger statement', regex: /\bdebugger\b/ },
  { name: 'console.log statement', regex: /\bconsole\.log\s*\(/ },
  { name: 'hardcoded Cerebras API key', regex: /\bcsk-[A-Za-z0-9]{16,}\b/ },
  { name: 'hardcoded OpenAI API key', regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: 'direct client-side Cerebras call', regex: /api\.cerebras\.ai/ },
]

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...walk(full))
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

const files = walk(SRC_DIR)
const failures = []

for (const file of files) {
  const content = fs.readFileSync(file, 'utf8')
  const rel = path.relative(path.resolve(SRC_DIR, '..'), file)
  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.regex.test(content)) {
      failures.push(`${rel}: forbidden ${rule.name}`)
    }
  }
}

if (failures.length > 0) {
  console.error('Frontend lint failed:')
  for (const msg of failures) console.error(`  - ${msg}`)
  process.exit(1)
}

console.log(`Frontend lint passed (${files.length} source files checked).`)
