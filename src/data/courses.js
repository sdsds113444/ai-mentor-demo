// Каталог курсов платформы. Пока реально готов один — остальные честно помечены.
import narration from './narration.json'

export const COURSES = [
  {
    id: 'demo-course',
    title: 'Демо-курс: Тарифный план Про',
    subtitle: 'Учебный пример продукта',
    description:
      'Короткий вымышленный курс на 6 слайдов — показывает, как работает связка «слайд + живой видео-наставник + голосовые ответы на вопросы».',
    mentor: { name: 'Макс', role: 'AI-наставник' },
    duration: '5 минут',
    slides: narration.length,
    topics: [
      'Что за продукт',
      'Основные параметры',
      'Как оформить',
    ],
    accent: 'peach',
    ready: true,
  },
  // Тем пока нет — конкретику не выдумываем, чтобы не обещать лишнего на демо.
  {
    id: 'soon-1',
    title: 'Следующий курс',
    description: 'Тему выбираем. Платформа готова принять любой курс — нужна только презентация.',
    accent: 'sky',
    ready: false,
  },
  {
    id: 'soon-2',
    title: 'И ещё один',
    description: 'Наставника и базу знаний соберём под тему за пару дней.',
    accent: 'mint',
    ready: false,
  },
]

export const getCourse = (id) => COURSES.find((c) => c.id === id)

// --- Прогресс. Бэкенда нет, поэтому храним локально в браузере. ---
const KEY = 'academy-progress'

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {}
  } catch {
    return {}
  }
}

export function getProgress(courseId) {
  return readAll()[courseId] || null
}

export function saveProgress(courseId, { slide, total }) {
  const all = readAll()
  const prev = all[courseId] || {}
  all[courseId] = {
    ...prev,
    slide,
    total,
    maxSlide: Math.max(prev.maxSlide || 0, slide),
    updatedAt: Date.now(),
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {}
}

/**
 * Конспект: сам вопрос, слайд и время. Раньше копился только счётчик —
 * а человеку на линии нужен не «17», а «что я тогда спрашивал про грейс».
 */
export function addQuestion(courseId, { text, slide, slideTitle }) {
  const all = readAll()
  const prev = all[courseId] || {}
  const log = prev.log || []
  log.push({ text, slide, slideTitle, at: Date.now() })
  all[courseId] = {
    ...prev,
    questions: (prev.questions || 0) + 1,
    // держим последние 50: localStorage не резиновый, а старое всё равно не читают
    log: log.slice(-50),
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {}
}

export function getNotes(courseId) {
  return (readAll()[courseId]?.log || []).slice().reverse()
}
