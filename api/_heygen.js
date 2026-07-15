// Общая логика выдачи токена сессии.
// Используется и serverless-функцией на Vercel (api/session.js), и локальным
// Express-сервером (server/index.js) — чтобы не разъезжались две копии.

const LIVEAVATAR_API = 'https://api.liveavatar.com'

// Дефолт — публичная Katya из офиц. демо HeyGen, пока нет своего аватара.
const KATYA_AVATAR_ID = '26393b8e-e944-4367-98ef-e2bc75c4b792'
const KATYA_VOICE_ID = '864a26b8-bfba-4435-9cc5-1dd593de5ca7'

const env = (k) => (process.env[k] || '').trim() || null

export function config() {
  const customAvatar = env('HEYGEN_AVATAR_ID')
  const customVoice = env('HEYGEN_VOICE_ID')
  return {
    apiKey: env('HEYGEN_API_KEY'),
    avatarId: customAvatar || KATYA_AVATAR_ID,
    // Голос Кати навязываем только самой Кате: со своим аватаром без своего голоса
    // берём голос этого аватара по умолчанию, а не чужой.
    voiceId: customVoice || (customAvatar ? null : KATYA_VOICE_ID),
    contextId: env('HEYGEN_CONTEXT_ID'),
    customAvatar,
    customVoice,
  }
}

/** Создаёт сессию в режиме FULL. Возвращает { sessionToken } либо бросает ошибку. */
export async function createSessionToken() {
  const c = config()
  if (!c.apiKey) {
    const e = new Error('HEYGEN_API_KEY не задан')
    e.status = 400
    e.human = 'Ключ HeyGen не настроен на сервере'
    throw e
  }

  const r = await fetch(`${LIVEAVATAR_API}/v1/sessions/token`, {
    method: 'POST',
    headers: { 'X-API-KEY': c.apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'FULL',
      avatar_id: c.avatarId,
      is_sandbox: false,
      interactivity_type: 'CONVERSATIONAL',
      avatar_persona: {
        language: 'ru',
        ...(c.voiceId ? { voice_id: c.voiceId } : {}),
        ...(c.contextId ? { context_id: c.contextId } : {}),
      },
    }),
  })

  const json = await r.json().catch(() => ({}))

  if (!r.ok || !json.data?.session_token) {
    console.error('[HeyGen token error]', r.status, JSON.stringify(json))
    const e = new Error(json.message || 'HeyGen отклонил запрос сессии')
    e.status = 502
    e.human = 'Наставник не подключился. Попробуй ещё раз через минуту.'
    throw e
  }

  return { sessionToken: json.data.session_token }
}
