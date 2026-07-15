import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams, Navigate } from 'react-router-dom'
import { startSession, speak, ask, interrupt, stopSession } from '../lib/avatar.js'
import Avatar from '../components/Avatar.jsx'
import MockBadge from '../components/MockBadge.jsx'
import { getCourse, getProgress, saveProgress, addQuestion } from '../data/courses.js'
import slidesData from '../data/narration.json'
import './course.css'

const TOTAL = slidesData.length

// Настроение ПУШа подбирается по смыслу происходящего
function moodFor({ slide, talking, thinking }) {
  if (thinking) return 'think'
  if (slide.kind === 'outro') return 'dance'
  if (slide.kind === 'quiz') return 'surprised'
  if (talking) return 'wildsmile'
  return 'excited'
}

export default function Course() {
  const { courseId } = useParams()
  const course = getCourse(courseId)
  const [params] = useSearchParams()

  // Пришли из строки «Спроси ПУША»: слайд по теме вопроса + сам вопрос
  const deepSlide = Number(params.get('slide')) || null
  const deepQuestion = params.get('q') || ''

  const videoRef = useRef(null)
  const sessionRef = useRef(null)
  const askedRef = useRef(false)
  const narrateTimer = useRef(0)
  const thinkTimer = useRef(0)
  const lastQRef = useRef('')
  const curItemRef = useRef(null)
  const counterRef = useRef(null)
  const searchRef = useRef(null)

  const [phase, setPhase] = useState('idle') // idle | connecting | live
  const [talking, setTalking] = useState(false)
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState(null) // { title, hint }
  const [index, setIndex] = useState(() => {
    if (deepSlide) return Math.min(Math.max(deepSlide - 1, 0), TOTAL - 1)
    const p = getProgress(courseId)
    return p?.slide ? Math.min(p.slide - 1, TOTAL - 1) : 0
  })
  const [dir, setDir] = useState(1) // направление листания: 1 вперёд, -1 назад
  const [autoplay, setAutoplay] = useState(true)
  const [subtitle, setSubtitle] = useState('')
  const [question, setQuestion] = useState('')
  const [showList, setShowList] = useState(false)
  const [filter, setFilter] = useState('')
  const [showText, setShowText] = useState(false)

  const slide = slidesData[index]
  const live = phase === 'live'

  const found = filter
    ? slidesData.filter((s) => s.title.toLowerCase().includes(filter.toLowerCase()))
    : slidesData

  // Прогресс пишем локально — вернёшься и продолжишь с того же места
  useEffect(() => {
    if (course?.ready) saveProgress(courseId, { slide: index + 1, total: TOTAL })
  }, [courseId, index, course])

  // Соседние слайды греем заранее: без этого при листании картинка исчезала
  // и оставалась пустая рамка, пока грузится новая.
  useEffect(() => {
    ;[index - 1, index + 1].forEach((i) => {
      const s = slidesData[i]
      if (!s) return
      const im = new Image()
      im.src = `/slides/slide-${String(s.n).padStart(2, '0')}.svg`
    })
  }, [index])

  const narrate = useCallback((i) => {
    const s = slidesData[i]
    if (!s || !sessionRef.current) return
    try {
      speak(sessionRef.current, s.narration)
    } catch (e) {
      console.error(e)
      setError({ title: 'Не получилось начать рассказ', hint: 'Попробуй нажать «Рассказать» ещё раз.' })
    }
  }, [])

  // Оборвать речь. clearTimeout обязателен: иначе глушим текущую реплику,
  // а отложенный narrate тут же запускает следующую.
  const stopTalk = useCallback(() => {
    clearTimeout(narrateTimer.current)
    try {
      interrupt(sessionRef.current)
    } catch {}
    setTalking(false)
  }, [])

  async function handleStart() {
    setError(null)
    setPhase('connecting')
    try {
      sessionRef.current = await startSession(videoRef.current, {
        onTalkingChange: (t) => {
          setTalking(t)
          if (t) {
            clearTimeout(thinkTimer.current)
            setThinking(false)
          }
        },
        onAnswer: (t) => t && setSubtitle(t),
      })
      setPhase('live')

      // Пришли с вопросом из главной — наставник отвечает на него ПЕРВЫМ,
      // до рассказа слайда: человек шёл сюда за ответом, а не за лекцией.
      if (deepQuestion && !askedRef.current) {
        askedRef.current = true
        setThinking(true)
        const s = slidesData[index]
        ask(sessionRef.current, `[Сейчас на экране слайд ${s.n}: «${s.title}»] ${deepQuestion}`)
        addQuestion(courseId, { text: deepQuestion, slide: s.n, slideTitle: s.title })
      } else if (autoplay) {
        narrate(index)
      }
    } catch (e) {
      // Наружу — человеческая причина, код статуса остаётся в консоли
      console.error(e)
      setError({
        title: 'Наставник не подключился',
        hint: 'Так бывает, если занято много сессий разом. Попробуй ещё раз через минуту.',
      })
      setPhase('idle')
    }
  }

  const go = useCallback(
    (next) => {
      if (next < 0 || next >= TOTAL) return
      // Без отмены прошлого таймера листание пятью стрелками ставило в очередь
      // пять реплик — HeyGen зачитывал их подряд, и это были живые деньги.
      clearTimeout(narrateTimer.current)
      setDir(next > index ? 1 : -1)
      setIndex(next)
      setSubtitle('')
      setThinking(false)
      if (live && autoplay) {
        try {
          interrupt(sessionRef.current)
        } catch {}
        // 400 мс: рассказ стартует, только когда человек ОСТАНОВИЛСЯ на слайде,
        // а не на каждом промежуточном при быстром листании.
        narrateTimer.current = setTimeout(() => narrate(next), 400)
      }
    },
    [live, autoplay, narrate, index],
  )

  function handleAsk(e) {
    e.preventDefault()
    const q = question.trim()
    if (!q || !live) return
    setError(null)
    setSubtitle('')
    setThinking(true)
    try {
      // Даём мозгу контекст: на каком слайде сейчас находимся
      ask(sessionRef.current, `[Сейчас на экране слайд ${slide.n}: «${slide.title}»] ${q}`)
      setQuestion('')
      addQuestion(courseId, { text: q, slide: slide.n, slideTitle: slide.title })

      // Сторож: если HeyGen не ответил (сеть моргнула, событие потерялось),
      // ПУШ думал бы вечно, а сессия тикала за деньги. Возвращаем вопрос в поле.
      lastQRef.current = q
      clearTimeout(thinkTimer.current)
      thinkTimer.current = setTimeout(() => {
        setThinking(false)
        setQuestion(lastQRef.current)
        setError({ title: 'Наставник не ответил', hint: 'Нажми «Спросить» ещё раз — вопрос сохранён.' })
      }, 20000)
    } catch (err) {
      console.error(err)
      setThinking(false)
      setError({ title: 'Вопрос не ушёл', hint: 'Проверь, что наставник на связи, и попробуй снова.' })
    }
  }

  async function handleStop() {
    try {
      await stopSession(sessionRef.current)
    } finally {
      sessionRef.current = null
      setPhase('idle')
      setTalking(false)
      setThinking(false)
      setSubtitle('')
    }
  }

  // Шторка открывается там, где ты стоишь. Специально без smooth: шторка уже
  // едет своей анимацией, два движения одновременно читаются как глитч.
  useEffect(() => {
    if (!showList) return
    curItemRef.current?.scrollIntoView({ block: 'center' })
    searchRef.current?.focus()
  }, [showList])

  function closeList() {
    setShowList(false)
    setFilter('')
    counterRef.current?.focus() // фокус обратно на кнопку, откуда пришли
  }

  useEffect(() => {
    function onKey(e) {
      if (e.target.tagName === 'INPUT') {
        // Из поля поиска Escape тоже должен закрывать
        if (e.key === 'Escape' && showList) closeList()
        return
      }

      // Шторка открыта — стрелки листали слайды под ней (и жгли кредиты),
      // а Escape её не закрывал.
      if (showList) {
        if (e.key === 'Escape') closeList()
        return
      }

      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
      // Пробел = пауза: единственная клавиатурная конвенция, которую знают все
      if (e.code === 'Space' && live) {
        e.preventDefault()
        talking ? stopTalk() : narrate(index)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, go, showList, live, talking, stopTalk, narrate])

  useEffect(
    () => () => {
      clearTimeout(narrateTimer.current)
      clearTimeout(thinkTimer.current)
      if (sessionRef.current) stopSession(sessionRef.current)
    },
    [],
  )

  if (!course || !course.ready) return <Navigate to="/" replace />

  return (
    <>
      <div className="pastel-bg" />
      <MockBadge />

      <div className="shell">
        <header className="topbar">
          <div className="brand">
            <Link to="/" className="back-btn" title="К курсам" aria-label="Вернуться к курсам">←</Link>
            <img className="brand-logo" src="/logo-demo.svg" alt="AI Ментор" />
            <div className="brand-divider" />
            <div className="brand-text">
              <strong>{course.title}</strong>
              <span>наставник {course.mentor.name} · {course.duration}</span>
            </div>
          </div>

          <div className="topbar-right">
            {/* Тумблер виден всегда: решение «пусть рассказывает сам» человек
                принимает ДО запуска, а не когда аватар уже заговорил. */}
            <label className="switch">
              <input
                type="checkbox"
                checked={autoplay}
                onChange={(e) => {
                  setAutoplay(e.target.checked)
                  if (!e.target.checked && talking) stopTalk()
                }}
              />
              <span>Рассказывать сам</span>
            </label>
            {phase === 'idle' && <button className="btn" onClick={handleStart}>Запустить наставника</button>}
            {phase === 'connecting' && <button className="btn" disabled>Подключаюсь…</button>}
            {live && <button className="btn btn-ghost" onClick={handleStop}>Завершить</button>}
          </div>
        </header>

        <main className="stage-grid">
          <section className="slide-pane">
            {/* Заголовок слайда — текстом, а не только пикселями внутри картинки */}
            <h1 className="sr-only">{slide.title}</h1>

            {/* .pane вместо .glass: под непрозрачной заливкой размытие не видно —
                платили бы за невидимое поверх WebGL-хромакея.
                key на img убран: иначе React перемонтирует его и слайд моргает
                пустой рамкой, пока грузится новый. */}
            <div className={`slide-frame pane ${dir < 0 ? 'back' : ''}`} key={`f${slide.n}`}>
              <img
                src={`/slides/slide-${String(slide.n).padStart(2, '0')}.svg`}
                alt=""
                width="1280"
                height="720"
                decoding="async"
              />
            </div>

            {/* Содержимое слайда лежит текстом в бандле — грех не отдать его тем,
                у кого выключен звук или кто читает с экрана. */}
            <p className="slide-text pane" key={slide.n} hidden={!showText}>
              {slide.narration}
            </p>

            <div className="nav">
              <button
                className="nav-btn"
                onClick={() => go(index - 1)}
                disabled={index === 0}
                aria-label="Предыдущий слайд"
              >
                ←
              </button>

              <button
                ref={counterRef}
                className="counter pane"
                onClick={() => (showList ? closeList() : setShowList(true))}
                aria-label={`Слайд ${slide.n} из ${TOTAL}: ${slide.title}. Открыть список слайдов`}
                aria-expanded={showList}
              >
                <strong>{slide.n}</strong> / {TOTAL}
                <span className="counter-title">{slide.title}</span>
              </button>

              <button
                className="nav-btn"
                onClick={() => go(index + 1)}
                disabled={index === TOTAL - 1}
                aria-label="Следующий слайд"
              >
                →
              </button>

              {/* Рендерим всегда: раньше кнопка появлялась при запуске и дёргала
                  всю панель. И она была disabled ровно тогда, когда нужна, —
                  прервать речь было нечем. Теперь это тумблер. */}
              <button
                className="btn btn-sm nav-speak"
                disabled={!live}
                onClick={() => (talking ? stopTalk() : narrate(index))}
                title={live ? 'Пробел' : undefined}
              >
                {talking ? '■ Стоп' : '▶ Рассказать'}
              </button>

              <button
                className="nav-btn nav-text"
                onClick={() => setShowText((v) => !v)}
                aria-pressed={showText}
                title="Показать текст слайда"
              >
                Т
              </button>
            </div>

            <div className="progress">
              {/* transform вместо width: браузер не пересчитывает раскладку каждый кадр */}
              <div
                className="progress-fill"
                style={{ transform: `scaleX(${(index + 1) / TOTAL})` }}
              />
            </div>
          </section>

          <aside className="side-pane">
            <Avatar
              videoRef={videoRef}
              active={live}
              talking={talking}
              mood={moodFor({ slide, talking, thinking })}
            />

            {deepQuestion && !subtitle && !thinking && (
              <div className="deep-q pane">
                <span>Твой вопрос</span>
                «{deepQuestion}»
                {/* Раньше тут было пассивное «ответит, как только подключится» —
                    но подключение НЕ стартует само. Человек ждал, а ничего не шло. */}
                {!live && phase === 'idle' && (
                  <button className="btn btn-sm deep-q-btn" onClick={handleStart}>
                    Запустить — начнёт с этого вопроса
                  </button>
                )}
              </div>
            )}

            {/* Пилюля «думает»: между «Спросить» и ответом 2-5 секунд, в которые
                интерфейс не показывал ничего, кроме морды ПУШа 58×58 в углу. */}
            {thinking && !subtitle && (
              <div className="subtitle pane thinking-pill">
                <i /><i /><i /> {course.mentor.name} думает…
              </div>
            )}

            {/* Контейнер рендерится всегда: aria-live не срабатывает на элементе,
                который только что появился в DOM. */}
            <div className="subtitle pane" role="status" aria-live="polite" hidden={!subtitle}>
              {subtitle}
            </div>

            <form className="ask-form" onSubmit={handleAsk}>
              <input
                className="ask-input"
                aria-label="Вопрос наставнику"
                placeholder={live ? 'Спроси наставника…' : 'Сначала запусти наставника'}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={!live}
              />
              <button className="btn btn-sm" type="submit" disabled={!live || !question.trim()}>
                Спросить
              </button>
            </form>

            {error && (
              <div className="status error" role="alert">
                <strong>{error.title}</strong>
                <span>{error.hint}</span>
                {phase === 'idle' && (
                  <button className="btn btn-sm" onClick={handleStart}>Попробовать снова</button>
                )}
              </div>
            )}
          </aside>
        </main>
      </div>

      {showList && (
        <div className="sheet-backdrop" onClick={closeList}>
          <div
            className="sheet glass-strong"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Слайды курса"
          >
            <div className="sheet-head">
              <img src="/push/push-think.webp" alt="" />
              Слайды курса
              {/* Поиск по 87 пунктам: фильтр на 87 записях мгновенен даже на
                  слабой машине — ни дебаунса, ни мемо не нужно. */}
              <input
                ref={searchRef}
                className="sheet-search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Найти слайд…"
                aria-label="Поиск по слайдам"
              />
            </div>
            <div className="sheet-list">
              {found.map((s) => {
                const i = s.n - 1
                const current = i === index
                return (
                  <button
                    key={s.n}
                    ref={current ? curItemRef : null}
                    className={`sheet-item ${current ? 'current' : ''} ${s.kind === 'section' ? 'is-section' : ''}`}
                    onClick={() => { go(i); closeList() }}
                    aria-current={current ? 'true' : undefined}
                  >
                    <span className="sheet-n">{s.n}</span>
                    <span>{s.title}</span>
                    {current && <span className="sr-only">— ты здесь</span>}
                    {s.kind === 'quiz' && <span className="tag">вопросы</span>}
                  </button>
                )
              })}
              {!found.length && <p className="sheet-empty">Ничего не нашлось — попробуй другое слово.</p>}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
