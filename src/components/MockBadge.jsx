import { isMock } from '../lib/avatar.js'

/**
 * Видимая метка режима макета. Без неё легко забыть, что макет выключен,
 * и случайно поджечь реальные кредиты HeyGen (2 кредита/мин).
 */
export default function MockBadge() {
  if (!isMock()) return null
  return (
    <div className="mock-badge" title="HeyGen не вызывается, кредиты не тратятся">
      режим макета
    </div>
  )
}
