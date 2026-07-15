// Заливает базу знаний (context-knowledge-base.md) в аккаунт LiveAvatar.
// Это НЕ сессия аватара — кредиты не тратятся.
//
//   node scripts/push-context.js          — создать новый Context
//   node scripts/push-context.js <id>     — обновить существующий
//   node scripts/push-context.js --list   — показать свои Context'ы

import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const API = 'https://api.liveavatar.com'

const KEY = (process.env.HEYGEN_API_KEY || '').trim()
if (!KEY) {
  console.error('Нет HEYGEN_API_KEY в .env')
  process.exit(1)
}

const NAME = 'Макс · Демо-курс'
const OPENING =
  'Привет! Я Макс, твой AI-наставник. Пойдём по слайдам — а если что-то непонятно, спрашивай в любой момент.'

async function call(method, path, body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { 'X-API-KEY': KEY, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await r.json().catch(() => ({}))
  if (!r.ok) {
    console.error(`HTTP ${r.status}`, JSON.stringify(json, null, 1))
    process.exit(1)
  }
  return json
}

const arg = process.argv[2]

if (arg === '--list') {
  const res = await call('GET', '/v1/contexts')
  const items = res.data?.results || res.data || []
  if (!items.length) console.log('Context\'ов пока нет.')
  for (const c of items) console.log(`${c.id}  ${c.name}`)
  process.exit(0)
}

const prompt = readFileSync(join(__dirname, '..', 'context-knowledge-base.md'), 'utf-8')
console.log(`База знаний: ${prompt.length} знаков`)

const payload = { name: NAME, prompt, opening_text: OPENING }

if (arg) {
  await call('PATCH', `/v1/contexts/${arg}`, payload)
  console.log(`Обновлён Context ${arg}`)
} else {
  const res = await call('POST', '/v1/contexts', payload)
  const id = res.data?.id || res.data?.context_id
  console.log('\nСоздан Context:', id)
  console.log('\nВпиши это в .env:')
  console.log(`HEYGEN_CONTEXT_ID=${id}`)
}
