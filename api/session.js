import { createSessionToken } from './_heygen.js'

// Serverless-функция Vercel. Ключ HeyGen живёт только здесь и в браузер не уходит.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Метод не поддерживается' })
  }

  try {
    const { sessionToken } = await createSessionToken()
    res.status(200).json({ sessionToken })
  } catch (e) {
    console.error('[api/session]', e)
    res.status(e.status || 500).json({ error: e.human || 'Не удалось связаться с HeyGen' })
  }
}
