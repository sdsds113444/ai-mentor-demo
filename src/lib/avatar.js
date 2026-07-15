import { LiveAvatarSession, SessionEvent } from '@heygen/liveavatar-web-sdk'

// Обёртка над официальным HeyGen LiveAvatar Web SDK.
// Мозг — встроенный в HeyGen (GPT-4o-mini, режим FULL). Свой LLM не нужен:
// вся переписка идёт через серверы HeyGen, которые не блокируются в РФ.

// Режим макета (?mock=1): имитирует наставника локально, БЕЗ обращения к HeyGen.
// Нужен, чтобы дорабатывать и проверять интерфейс, не тратя кредиты.
//
// Флаг липнет к вкладке: иначе при переходе главная -> курс он терялся бы вместе
// с query-строкой, и следующий «Запустить» молча спалил бы реальные кредиты.
const MOCK_KEY = 'academy-mock'

export function isMock() {
  try {
    if (new URLSearchParams(location.search).has('mock')) {
      sessionStorage.setItem(MOCK_KEY, '1')
      return true
    }
    return sessionStorage.getItem(MOCK_KEY) === '1'
  } catch {
    return new URLSearchParams(location.search).has('mock')
  }
}

function createMockSession({ onTalkingChange, onAnswer }) {
  let startT = null
  let endT = null

  // lag — имитация реальной задержки HeyGen: текст успевает "подумать" перед речью.
  // Без неё макет врёт: состояние "думает" мелькало бы 0 мс и его нельзя было бы проверить.
  const say = (text, lag) => {
    clearTimeout(startT)
    clearTimeout(endT)
    startT = setTimeout(() => {
      onAnswer?.(text)
      onTalkingChange?.(true)
      // грубая оценка темпа речи: ~14 знаков в секунду
      const ms = Math.min(Math.max(text.length * 70, 1200), 12000)
      endT = setTimeout(() => onTalkingChange?.(false), ms)
    }, lag)
  }

  const clear = () => {
    clearTimeout(startT)
    clearTimeout(endT)
    onTalkingChange?.(false)
  }

  return {
    __mock: true,
    // рассказ слайда — готовый текст, HeyGen начинает почти сразу
    repeat: (text) => say(text, 700),
    // вопрос — сначала думает мозг, потом синтез речи (замеряли ~2-4 с)
    message: (q) =>
      say(`[макет] Отвечаю на вопрос: «${q}». Настоящий ответ придёт от HeyGen, когда выключишь режим макета.`, 2500),
    interrupt: clear,
    stop: async () => clear(),
  }
}

export async function startSession(videoEl, { onTalkingChange, onAnswer } = {}) {
  if (isMock()) return createMockSession({ onTalkingChange, onAnswer })

  const res = await fetch('/api/session', { method: 'POST' })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Сервер ответил ${res.status}`)
  }
  const { sessionToken } = await res.json()

  const session = new LiveAvatarSession(sessionToken, { voiceChat: false })

  session.on(SessionEvent.SESSION_STREAM_READY, () => {
    session.attach(videoEl)
  })

  session.on('avatar.speak_started', () => onTalkingChange?.(true))
  session.on('avatar.speak_ended', () => onTalkingChange?.(false))
  session.on('avatar.transcription', (payload) => onAnswer?.(payload?.text))

  await session.start()

  return session
}

// Фраза говорится дословно — без обращения к мозгу (рассказ слайда).
export function speak(session, text) {
  if (!session) throw new Error('Сессия ещё не запущена')
  session.repeat(text)
}

// Вопрос уходит через встроенный мозг HeyGen — он сам придумывает ответ и озвучивает его.
export function ask(session, question) {
  if (!session) throw new Error('Сессия ещё не запущена')
  session.message(question)
}

// Оборвать текущую речь (например, когда листаем слайд).
export function interrupt(session) {
  if (!session) return
  session.interrupt()
}

export async function stopSession(session) {
  if (!session) return
  await session.stop()
}
