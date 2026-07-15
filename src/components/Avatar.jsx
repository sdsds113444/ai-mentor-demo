import { useEffect, useRef } from 'react'
import { startChromaKey } from '../lib/chromaKey.js'
import { isMock } from '../lib/avatar.js'

// Видео с аватаром скрыто, на экран идёт canvas с вырезанным зелёным фоном.
// ПУШ — маскот: ждёт вместо аватара до старта и реагирует в углу во время урока.
export default function Avatar({ videoRef, active, talking, mood }) {
  const canvasRef = useRef(null)
  const mock = isMock()

  useEffect(() => {
    const canvas = canvasRef.current
    if (mock || !active || !videoRef.current || !canvas) return

    const stop = startChromaKey(videoRef.current, canvas)
    return () => {
      stop()
      // иначе на экране навсегда застынет последний кадр аватара
      const gl = canvas.getContext('webgl')
      if (gl) {
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
    }
  }, [mock, active, videoRef])

  return (
    <div className={`avatar ${talking ? 'talking' : ''} ${active ? 'active' : ''}`}>
      <div className="avatar-glow" />
      <video ref={videoRef} autoPlay playsInline className="avatar-video-src" />
      {!mock && active && <canvas ref={canvasRef} className="avatar-canvas" />}

      {!active && (
        <div className="avatar-idle">
          <img src="/push/push-money-anim.webp" alt="ПУШ" />
          <span>Наставник ждёт — жми «Запустить»</span>
        </div>
      )}

      {/* В макете ПУШ подменяет аватара — и показывает то же настроение, что и в бою */}
      {mock && active && (
        <div className="avatar-idle">
          <img key={mood} src={`/push/push-${mood}.webp`} alt="ПУШ" />
          <span>режим макета · кредиты не тратятся</span>
        </div>
      )}

      {active && !mock && mood && (
        <div className="push-badge" key={mood}>
          <img src={`/push/push-${mood}.webp`} alt="" />
        </div>
      )}
    </div>
  )
}
