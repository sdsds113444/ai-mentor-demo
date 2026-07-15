import { useRef } from 'react'

/**
 * 3D-наклон «открытки»: карточка слегка поворачивается вслед за курсором.
 * Приём взят из «Мастеров игры», но написан без framer-motion — здесь хватает
 * CSS-трансформа, а лишняя зависимость проекту не нужна.
 * Уважает prefers-reduced-motion: там наклон выключен.
 */
export default function Tilt({ children, max = 7, className = '', ...rest }) {
  const ref = useRef(null)
  const raf = useRef(0)

  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function onMove(e) {
    if (reduced || !ref.current) return
    const el = ref.current
    const r = el.getBoundingClientRect()
    // положение курсора внутри карточки: -0.5..0.5 по каждой оси
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5

    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(() => {
      el.style.transform =
        `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg)`
    })
  }

  function onLeave() {
    cancelAnimationFrame(raf.current)
    if (ref.current) ref.current.style.transform = ''
  }

  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      {...rest}
    >
      {children}
    </div>
  )
}
