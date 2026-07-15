import { config } from './_heygen.js'

// Диагностика: что реально настроено на сервере. Значений ключей не отдаём.
export default function handler(req, res) {
  const c = config()
  res.status(200).json({
    ok: true,
    heygenKey: Boolean(c.apiKey),
    avatar: c.customAvatar ? 'свой' : 'Katya (дефолт)',
    voice: c.customVoice ? 'свой' : c.customAvatar ? 'голос аватара' : 'Katya (дефолт)',
    context: c.contextId ? 'подключён' : 'нет',
  })
}
