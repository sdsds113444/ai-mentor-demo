import narration from './narration.json'

/**
 * Трек курса — «линия метро» из модулей.
 * Модули не выдуманы: это реальные слайды-разделители дека (kind === 'section').
 */
export function getModules() {
  const mods = []
  narration.forEach((s) => {
    // intro — не модуль, а обложка; иначе трек начинался бы со станции «Знакомство»
    if (s.kind === 'section') {
      mods.push({ from: s.n, title: s.title, slides: 1 })
    } else if (mods.length) {
      mods[mods.length - 1].slides++
    }
  })
  // всё до первого разделителя — вводный модуль
  if (mods.length && mods[0].from > 1) {
    mods.unshift({ from: 1, title: 'Знакомство с продуктом', slides: mods[0].from - 1 })
  }
  // границы: до какого слайда идёт модуль
  mods.forEach((m, i) => {
    m.to = i + 1 < mods.length ? mods[i + 1].from - 1 : narration.length
  })
  return mods
}

/** На каком модуле стоит человек */
export function moduleOf(mods, slideN) {
  return Math.max(0, mods.findIndex((m) => slideN >= m.from && slideN <= m.to))
}

/** Грубая оценка: сколько минут осталось. ~25 сек на слайд по темпу реплик. */
export function minutesLeft(slideN) {
  const left = narration.length - slideN
  return Math.max(1, Math.round((left * 25) / 60))
}

/**
 * Поиск слайда по вопросу — для строки «Спроси ПУША».
 * Простое пересечение слов: индекс лежит в бандле, бэкенд не нужен.
 */
const STOP = new Set(['что', 'как', 'если', 'для', 'при', 'это', 'the', 'кто', 'где', 'когда', 'почему', 'зачем', 'какой', 'какая', 'какие', 'быть', 'есть'])

function words(s) {
  return (s.toLowerCase().match(/[а-яёa-z]{4,}/g) || []).filter((w) => !STOP.has(w))
}

// Служебные слайды: обложка, тайминг, оглавление, финал. Ответов там нет, а
// оглавление перечисляет все темы курса разом — и потому цеплялось к любому вопросу.
const FRONT_MATTER = new Set([1, 2, 3])

const INDEX = narration
  .filter((s) => !FRONT_MATTER.has(s.n) && s.kind !== 'outro')
  .map((s) => ({
    n: s.n,
    title: s.title,
    bag: new Set(words(s.title + ' ' + s.narration)),
  }))

// Вес слова = насколько оно редкое (IDF). Иначе слайд «План темы», где перечислены
// все темы курса сразу, цеплялся бы к любому вопросу.
const DF = new Map()
for (const item of INDEX) {
  for (const w of item.bag) DF.set(w, (DF.get(w) || 0) + 1)
}
const idf = (w) => Math.log(INDEX.length / (1 + (DF.get(w) || 0)))

// Падежи ловим общим префиксом. 5 букв — мало: «погода» и «погашение» дают «пога»
// и вопрос про погоду улетал в слайд про погашение. 6 достаточно.
const PREFIX = 6
const sameStem = (a, b) =>
  a.length >= PREFIX && b.length >= PREFIX && a.slice(0, PREFIX) === b.slice(0, PREFIX)

export function findSlide(question) {
  const q = words(question)
  if (!q.length) return null

  let best = null
  let bestScore = 0
  for (const item of INDEX) {
    let score = 0
    let matched = 0
    for (const w of q) {
      if (item.bag.has(w)) {
        score += idf(w) * 2
        matched++
      } else {
        for (const b of item.bag) {
          if (sameStem(w, b)) { score += idf(b); matched++; break }
        }
      }
    }
    // Нормализация по длине слайда. Без неё побеждает «План темы»: это оглавление,
    // где перечислены все темы курса разом, поэтому оно подходит под любой вопрос.
    score /= Math.sqrt(item.bag.size)
    // Одно случайное совпадение — не ответ. «Погода в москве» цеплялась за слайд,
    // где упомянуто время «по Москве».
    if (matched < 2) score = 0

    if (score > bestScore) { bestScore = score; best = item }
  }
  // Ниже порога — шум: честнее открыть курс с начала, чем увести не туда.
  return bestScore >= 0.35 ? best : null
}
