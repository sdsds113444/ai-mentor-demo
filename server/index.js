import 'dotenv/config'
import express from 'express'
import { config, createSessionToken } from '../api/_heygen.js'

// Локальный дев-сервер. На Vercel этого файла нет — там те же функции живут
// в api/*.js как serverless. Логика общая (api/_heygen.js), чтобы не разъезжалась.

const app = express()
app.use(express.json())

const PORT = 3001

app.get('/api/health', (req, res) => {
  const c = config()
  res.json({
    ok: true,
    heygenKey: Boolean(c.apiKey),
    avatar: c.customAvatar ? 'свой' : 'Katya (дефолт)',
    voice: c.customVoice ? 'свой' : c.customAvatar ? 'голос аватара' : 'Katya (дефолт)',
    context: c.contextId ? 'подключён' : 'нет',
  })
})

app.post('/api/session', async (req, res) => {
  try {
    const { sessionToken } = await createSessionToken()
    res.json({ sessionToken })
  } catch (e) {
    console.error('[api/session]', e.message)
    res.status(e.status || 500).json({ error: e.human || 'Не удалось связаться с HeyGen' })
  }
})

app.listen(PORT, () => {
  console.log(`[server] http://localhost:${PORT}`)
})
