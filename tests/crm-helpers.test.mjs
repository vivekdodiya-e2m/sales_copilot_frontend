import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const SRC_ROOT = path.resolve(import.meta.dirname, '..', 'src')

test('frontend removes client-side AI extractor and mock seed data', () => {
  assert.equal(fs.existsSync(path.join(SRC_ROOT, 'services', 'aiExtractor.ts')), false)
  assert.equal(fs.existsSync(path.join(SRC_ROOT, 'services', 'mcpService.ts')), false)
  assert.equal(fs.existsSync(path.join(SRC_ROOT, 'data', 'seedData.ts')), false)
})

test('frontend API client targets FastAPI backend endpoints via VITE_API_BASE_URL', () => {
  const apiFile = fs.readFileSync(path.join(SRC_ROOT, 'services', 'api.ts'), 'utf8')
  assert.match(apiFile, /VITE_API_BASE_URL/)
  assert.match(apiFile, /\/v1\/auth\/login/)
  assert.match(apiFile, /\/v1\/deals/)
  assert.match(apiFile, /\/v1\/mcp\/tools\/test/)
  assert.match(apiFile, /AbortController/)
})

test('LoginPage includes accessible demo credentials flow', () => {
  const loginFile = fs.readFileSync(path.join(SRC_ROOT, 'pages', 'LoginPage.tsx'), 'utf8')
  assert.match(loginFile, /ananya@salespilot\.io/)
  assert.match(loginFile, /Sign in with demo account/)
  assert.match(loginFile, /role="alert"/)
})

test('AppLayout handles loading and error states with retry action', () => {
  const layoutFile = fs.readFileSync(
    path.join(SRC_ROOT, 'components', 'layout', 'AppLayout.tsx'),
    'utf8'
  )
  assert.match(layoutFile, /Retry/)
  assert.match(layoutFile, /Syncing deals/)
  assert.match(layoutFile, /role="alert"/)
})
