import { useEffect, useState } from 'react'
import { clearCoinPing, coinPing, subscribe } from './gacha-progress'
import './coin-toast.css'

/** 打开一扇门时，右下角弹出「获得 1 枚硬币」 */
export default function CoinToast() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const refresh = () => {
      const at = coinPing()
      if (at && Date.now() - at < 1500) {
        setShow(true)
        clearCoinPing()
        window.setTimeout(() => setShow(false), 3200)
      }
    }
    refresh()
    return subscribe(refresh)
  }, [])

  if (!show) return null

  return (
    <div className="coin-toast" role="status" aria-live="polite">
      <span className="coin-toast-icon" aria-hidden="true">◉</span>
      <span className="coin-toast-text">获得 1 枚硬币</span>
    </div>
  )
}
