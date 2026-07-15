import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Tilt from '../components/Tilt.jsx'
import MockBadge from '../components/MockBadge.jsx'
import { COURSES, getProgress, getNotes } from '../data/courses.js'
import { getModules, moduleOf, minutesLeft, findSlide } from '../data/track.js'
import './home.css'

const MAIN = COURSES[0]
const MODULES = getModules()

// Заготовки вопросов — статичный список от методиста, а не «популярное за неделю»
// (это требовало бы бэкенда и умирало бы на маленькой аудитории).
const CHIPS = [
  'Что будет, если внести только минимальный платёж?',
  'Почему снятие наличных так дорого?',
  'Что такое Balance transfer?',
]

export default function Home() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const curStation = useRef(null)

  const progress = useMemo(() => getProgress(MAIN.id), [])
  const notes = useMemo(() => getNotes(MAIN.id), [])
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const slide = progress?.slide || 0
  // По maxSlide, а не по текущему слайду: вернулся на 5-й освежить — курс
  // всё равно пройден, статус слетать не должен.
  const done = (progress?.maxSlide || 0) >= MAIN.slides
  const state = !progress ? 'new' : done ? 'done' : 'active'

  const modIdx = moduleOf(MODULES, slide || 1)
  const percent = Math.round((slide / MAIN.slides) * 100)

  // Трек шире экрана всегда (11 модулей не влезают ни в один монитор) и стартовал
  // в нуле: на 8-м модуле человек видел ленту с начала и не находил себя.
  useEffect(() => {
    if (!curStation.current) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    curStation.current.scrollIntoView({
      behavior: reduce ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest', // без этого scrollIntoView утащит вниз всю страницу
    })
  }, [])

  function send(text) {
    const hit = findSlide(text)
    const params = new URLSearchParams({ q: text })
    if (hit) params.set('slide', hit.n)
    navigate(`/course/${MAIN.id}?${params}`)
  }

  function askPush(e) {
    e?.preventDefault()
    const text = q.trim()
    if (text) send(text)
  }

  const hero = {
    new: {
      eyebrow: `${MAIN.title} · ${MAIN.slides} слайдов · ${MAIN.duration}`,
      h1: 'Кредитная карта. За 3,5 часа, а не за две недели',
      // «на любой вопрос» — обещание, которое product не держит: база знаний
      // только по этому курсу, и сноска ниже сама это признаёт.
      sub: `${MAIN.mentor.name} расскажет всё голосом, покажет слайды и ответит на вопросы по курсу прямо посреди урока. Как наставник, только не занят и ему не надоест.`,
      // Без падежа: «Познакомиться с ${name}ом» ломалось на любом другом имени
      // («с Катяом»), а имя аватара пользователь ещё поменяет.
      cta: 'Познакомиться с наставником',
      push: 'heart-anim',
    },
    active: {
      eyebrow: `${MAIN.title} · модуль ${modIdx + 1} из ${MODULES.length} · ${MODULES[modIdx]?.title}`,
      h1: `Ты остановился на слайде ${slide}`,
      sub: `${MAIN.mentor.name} доскажет про «${MODULES[modIdx]?.title.toLowerCase()}» — впереди ещё ${MAIN.slides - slide} ${plural(MAIN.slides - slide, 'слайдов', 'слайд', 'слайда')}, это примерно ${minutesLeft(slide)} ${plural(minutesLeft(slide), 'минут', 'минута', 'минуты')}.`,
      cta: `Продолжить с ${slide}-го слайда`,
      push: 'heart-anim',
    },
    done: {
      eyebrow: `${MAIN.title} · курс пройден`,
      h1: 'Ты дошёл до конца',
      // «больше, чем половина линии» — мы этого не мерили, врать не будем
      sub: `Весь курс позади. ${MAIN.mentor.name} на месте — спроси, если что забылось перед сменой.`,
      cta: 'Освежить перед сменой',
      push: 'dance-anim',
    },
  }[state]

  return (
    <>
      <div className="pastel-bg" />
      <MockBadge />
      <a href="#main" className="skip-link">Перейти к содержимому</a>

      <div className="home">
        {/* ---- топбар ---- */}
        <header className="pill glass">
          <div className="pill-brand">
            <img src="/logo-demo.svg" alt="AI Ментор" className="pill-logo" />
            <span className="pill-name">AI Ментор</span>
          </div>
          {state !== 'new' && (
            <div className="pill-stats">
              <span><strong>{slide}</strong> из {MAIN.slides}</span>
              {progress?.questions > 0 && (
                <span className="pill-dim">{progress.questions} {plural(progress.questions, 'вопросов', 'вопрос', 'вопроса')}</span>
              )}
            </div>
          )}
        </header>

        {/* ---- герой ---- */}
        <main id="main">
        <section className="hero glass">
          <div className="hero-left">
            <p className="eyebrow">{hero.eyebrow}</p>
            <h1 className="text-gradient hero-h1">{hero.h1}</h1>
            <p className="hero-sub">{hero.sub}</p>

            <div className="hero-actions">
              {/* У пройденного курса прогресс = 87, и без ?slide открылся бы
                  финальный слайд «курс завершили» — освежать там нечего.
                  Слайд 4: первый содержательный (1-3 — обложка, тайминг, план). */}
              <Link
                to={`/course/${MAIN.id}${state === 'done' ? '?slide=4' : ''}`}
                className="btn btn-lg"
              >
                {hero.cta}
              </Link>
              {state === 'active' && (
                <button className="link-btn" onClick={() => navigate(`/course/${MAIN.id}?slide=1`)}>
                  Начать сначала
                </button>
              )}
            </div>

            {/* Чип про наставника — рядом с кнопкой, а не под ПУШем: иначе он читался
                как подпись к маскоту, и выходило, что красный шарик зовут Максимильян. */}
            {/* Без зелёной точки: она означает «в эфире», а на главной живой
                сессии нет и быть не должно — каждая секунда аватара стоит денег. */}
            <div className="mentor-line">
              Урок ведёт <strong>{MAIN.mentor.name}</strong> — AI-аватар: говорит голосом
              и отвечает на вопросы
            </div>

            {state !== 'new' && (
              <>
                <div className="hero-progress">
                  <div className="hero-progress-fill" style={{ '--p': slide / MAIN.slides }} />
                </div>
                <div className="hero-facts">
                  <span><strong>{percent}%</strong> курса</span>
                  <span className="dot">·</span>
                  <span>осталось ≈ {minutesLeft(slide)} мин</span>
                  {progress?.questions > 0 && (
                    <>
                      <span className="dot">·</span>
                      <span><strong>{progress.questions}</strong> {plural(progress.questions, 'вопросов', 'вопрос', 'вопроса')} наставнику</span>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="hero-right">
            <div className="push-halo" />
            {/* Анимированный WebP не умеет замирать сам по prefers-reduced-motion —
                подменяем статичным кадром той же эмоции. */}
            <img
              className="hero-push"
              src={`/push/push-${reduced ? hero.push.replace('-anim', '') : hero.push}.webp`}
              alt="ПУШ, маскот платформы"
            />
          </div>
        </section>

        {/* ---- спроси ПУША ---- */}
        <section className="ask-block">
          <form className="ask-bar glass" onSubmit={askPush}>
            <img src="/push/push-wildsmile.webp" alt="" className="ask-push" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Вопрос наставнику по курсу «Кредитная карта»"
              placeholder="Спроси про кредитку — например, «что с грейсом, если снял наличные?»"
            />
            <button className="btn btn-sm" type="submit" disabled={!q.trim()}>Спросить</button>
          </form>
          {/* Чип оформлен кнопкой и читается как «спросить это». Раньше он молча
              ронял текст в поле — клик без видимого результата читается как поломка.
              Вопрос заготовлен целиком, дописывать нечего: отправляем сразу. */}
          <div className="chips">
            {CHIPS.map((c) => (
              <button key={c} className="chip" onClick={() => send(c)}>{c}</button>
            ))}
          </div>
          <p className="ask-note">
            Отвечает по регламентам банка, а не по интернету. Не найдёт — так и скажет.
          </p>
        </section>

        {/* ---- трек ---- */}
        <section className="track-block">
          <h2 className="section-h2">Твой трек</h2>
          {/* tabIndex на скроллируемой ленте: внутри одни div, клавиатурой
              доскроллить до последних модулей было нечем. */}
          <ul className="track" tabIndex={0} aria-label="Модули курса">
            {MODULES.map((m, i) => {
              const passed = slide > m.to
              const current = !passed && slide >= m.from && slide <= m.to
              return (
                <li
                  key={m.from}
                  ref={current ? curStation : null}
                  className={`station ${passed ? 'passed' : ''} ${current ? 'current' : ''}`}
                  aria-current={current ? 'step' : undefined}
                >
                  <div className="station-dot">
                    {passed ? '✓' : i + 1}
                    {passed && <span className="sr-only">Пройдено</span>}
                    {current && <span className="sr-only">Ты здесь</span>}
                    {current && <img className="station-push" src="/push/push-think.webp" alt="" />}
                  </div>
                  <div className="station-label">
                    <strong>{m.title}</strong>
                    <span>{m.slides} {plural(m.slides, 'слайдов', 'слайд', 'слайда')}</span>
                  </div>
                </li>
              )
            })}
            <li className="station future">
              <div className="station-dot">→</div>
              <div className="station-label">
                <strong>Дальше</strong>
                <span>трек не кончается</span>
              </div>
            </li>
          </ul>
        </section>

        {/* ---- каталог ---- */}
        <section className="courses-block">
          <h2 className="section-h2">Курсы</h2>
          <div className="courses">
            {COURSES.map((c) =>
              c.ready ? (
                <Tilt key={c.id} max={5}>
                  <Link to={`/course/${c.id}`} className={`course pane lift accent-${c.accent}`}>
                    <div className="course-badge">Первый курс платформы</div>
                    <img className="course-push" src="/push/push-money.webp" alt="" />
                    <h3>{c.title}</h3>
                    <p>{c.description}</p>
                    <div className="course-meta">
                      <span>{c.duration}</span>
                      <span className="dot">·</span>
                      <span>{c.slides} слайдов</span>
                      <span className="dot">·</span>
                      <span>наставник {c.mentor.name}</span>
                    </div>
                  </Link>
                </Tilt>
              ) : (
                <div key={c.id} className={`course course-soon accent-${c.accent}`}>
                  <div className="course-badge soon">Скоро</div>
                  <h3>{c.title}</h3>
                  <p>{c.description}</p>
                </div>
              ),
            )}
          </div>
        </section>

        {/* ---- конспект ---- */}
        {state !== 'new' && (
          <section className="notes-block">
            <h2 className="section-h2">Твой конспект</h2>
            <div className="notes pane">
              {notes.length > 0 ? (
                <>
                  <ul className="notes-list">
                    {notes.slice(0, 6).map((n, i) => (
                      <li key={i}>
                        <button className="note" onClick={() => send(n.text)}>
                          <span className="note-q">{n.text}</span>
                          <span className="note-meta">слайд {n.slide} · {n.slideTitle}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="notes-note">
                    Вопросы, которые ты задавал наставнику. Нажми — вернёшься к тому же
                    слайду и спросишь ещё раз. Живёт в этом браузере.
                  </p>
                </>
              ) : (
                <div className="notes-empty">
                  <img src="/push/push-confused.webp" alt="" />
                  <p>Пока пусто. Задай наставнику вопрос прямо во время урока — он попадёт сюда.</p>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ---- как это устроено (только новичкам) ---- */}
        {state === 'new' && (
          <section className="how-block">
            <h2 className="section-h2">Как это устроено</h2>
            <div className="how">
              <div className="how-step pane">
                <span className="how-n">1</span>
                <strong>Наставник рассказывает</strong>
                <p>Живой AI-аватар говорит голосом и ведёт тебя по слайдам — не текст на экране, а разговор.</p>
              </div>
              <div className="how-step pane">
                <span className="how-n">2</span>
                <img className="how-push" src="/push/push-surprised.webp" alt="" />
                <strong>Спрашиваешь по ходу</strong>
                <p>Непонятно — перебивай. Ответит по регламентам банка и вернётся к теме.</p>
              </div>
              <div className="how-step pane">
                <span className="how-n">3</span>
                <strong>Возвращаешься когда удобно</strong>
                <p>Место сохраняется. Закрыл на 34-м слайде — откроешь на 34-м.</p>
              </div>
            </div>
          </section>
        )}
        </main>

        {/* ---- футер ---- */}
        <footer className="foot">
          <img src="/push/push-heart.webp" alt="" className="foot-push" />
          <div>
            <strong>AI Ментор</strong>
            <p>Обучение с живыми AI-наставниками. Сервис и Взыскание · Альфа-Банк</p>
          </div>
        </footer>
      </div>
    </>
  )
}

// «1 вопрос», «2 вопроса», «5 вопросов»
function plural(n, many, one, few) {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b > 1 && b < 5) return few
  if (b === 1) return one
  return many
}
