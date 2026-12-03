import { useEffect, useRef, useState } from 'react'
import { assetUrl } from './assets'
import { sfx } from './retro-sfx'
import {
  coinsLeft, countOf, getGacha, pullFigure, resetGacha, subscribe,
  type GachaState,
} from './gacha-progress'
import './gacha-arcade.css'

const img = (name: string) => assetUrl(`/images/gacha/${name}.webp`)

type Phase = 'idle' | 'cranking' | 'drop' | 'floor' | 'big' | 'opening' | 'figure' | 'note'

const FIG_KEYS = ['caviar', 'anicat', 'eve', 'atb', 'clover', 'brine', 'rare'] as const

/** 有「文字解释」图的款（隐藏款暂时没有那张） */
const HAS_TEXT = new Set(['caviar', 'anicat', 'eve', 'atb', 'clover', 'brine'])

const NAMES: Record<string, string> = {
  caviar: '鱼子酱的奇妙夜', anicat: 'ANICAT', eve: '在崩溃前夕',
  atb: '兽华物语', clover: '请躺在这里', brine: '小小的物件', rare: '金色猫耳 · 隐藏款',
}

export default function GachaArcade() {
  const [state, setState] = useState<GachaState>(getGacha)
  const [phase, setPhase] = useState<Phase>('idle')
  const [prize, setPrize] = useState<string | null>(null)
  const [dialog, setDialog] = useState<string | null>(null)
  const [noteMoved, setNoteMoved] = useState(false)
  const [inserted, setInserted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(55)
  const [folderOpen, setFolderOpen] = useState(false)
  const [folderCheer, setFolderCheer] = useState(false)
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null)
  const tapped = useRef(0)
  const [cheeky, setCheeky] = useState(false)
  const [resetArmed, setResetArmed] = useState(false)

  const audio = useRef<HTMLAudioElement>(null)
  const world = useRef<HTMLDivElement>(null)
  const tape = useRef<HTMLButtonElement>(null)
  const timers = useRef<number[]>([])

  useEffect(() => subscribe(() => setState(getGacha())), [])
  useEffect(() => { if (audio.current) audio.current.volume = volume / 100 }, [volume])
  useEffect(() => () => { timers.current.forEach((id) => window.clearTimeout(id)) }, [])

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }
  const coins = coinsLeft(state)
  const say = (text: string, ms = 4200) => { setDialog(text); later(() => setDialog(null), ms) }

  /* 鼠标视差 */
  useEffect(() => {
    const el = world.current
    if (!el) return
    let raf = 0
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--mx', (((event.clientX - r.left) / r.width - 0.5) * 2).toFixed(3))
        el.style.setProperty('--my', (((event.clientY - r.top) / r.height - 0.5) * 2).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove)
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  /* 听音乐时偶尔露出笑脸（小彩蛋） */
  useEffect(() => {
    if (!playing) { setCheeky(false); return }
    const id = window.setInterval(() => {
      setCheeky(true)
      window.setTimeout(() => setCheeky(false), 2600)
    }, 7000)
    return () => window.clearInterval(id)
  }, [playing])

  /* ---------- 扭蛋流程 ---------- */
  const crank = () => {
    if (phase !== 'idle') return
    if (coins <= 0) {
      sfx.tick()
      say('硬币用完了，去门那边走一圈再回来')
      return
    }
    const result = pullFigure()
    if (!result) {
      sfx.tick()
      say('硬币用完了，去门那边走一圈再回来')
      return
    }
    // 扭蛋颜色 / 手办 / 收藏夹 全部用同一个结果，保证一一对应
    setPrize(result.key)
    setPhase('cranking')
    sfx.crank()
    later(() => sfx.crankTick(), 280)
    later(() => sfx.crankTick(), 520)
    later(() => sfx.crankTick(), 760)
    later(() => { setPhase('drop') }, 1000)
    later(() => sfx.drop(), 1000)
    later(() => sfx.drop(), 1380)
    later(() => sfx.drop(), 1620)
    later(() => sfx.drop(), 1800)
    later(() => setPhase('floor'), 2450)
  }

  const pickUp = () => {
    if (phase !== 'floor') return
    setPhase('big')
    sfx.tick()
  }

  const openIt = () => {
    if (phase === 'big') {
      setPhase('opening')
      sfx.pop()
      later(() => { setPhase('figure'); if (prize === 'rare') sfx.fanfare(true); else sfx.sparkle() }, 460)
    } else if (phase === 'figure') {
      if (prize && HAS_TEXT.has(prize)) {
        setPhase('note')
        sfx.tick()
      } else {
        sfx.sparkle()
      }
    }
  }

  const closeCapsule = () => {
    const wasRare = prize === 'rare'
    setPhase('idle')
    setPrize(null)
    setDialog(null)
    sfx.tick()
    if (wasRare) say('彩虹扭蛋！！隐藏款被我抽到了！！', 6000)
  }

  /* 拖着玩 + Q 弹 */
  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'figure' && phase !== 'note') return
    try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId) } catch { /* ignore */ }
    tapped.current = 0
    setDragging({ x: 0, y: 0 })
  }
  const moveFig = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    tapped.current += Math.abs(event.movementX) + Math.abs(event.movementY)
    setDragging({ x: dragging.x + event.movementX, y: dragging.y + event.movementY })
  }
  const upFig = () => setDragging(null)

  /* ---------- 磁带机 ---------- */
  const clickNote = () => {
    if (noteMoved) return
    setNoteMoved(true)
    sfx.tick()
    say('我感觉有点无聊，要不我们放点音乐听吧?')
  }

  const insertTape = () => {
    if (inserted) return
    setInserted(true)
    sfx.insert()
    later(() => {
      const el = audio.current
      if (!el) return
      el.volume = volume / 100
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }, 380)
  }

  const togglePlay = () => {
    const el = audio.current
    if (!el) return
    if (el.paused) void el.play().then(() => setPlaying(true)).catch(() => {})
    else { el.pause(); setPlaying(false) }
  }

  const talk = () => {
    sfx.tick()
    say(coins > 0 ? '要不要试试扭蛋机？我手心都痒了' : '想要这套扭蛋的话，得先把下面的门打开哦')
  }

  const onTapeDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* ignore */ }
    setTapeDrag({ x: 0, y: 0 })
  }
  const [tapeDrag, setTapeDrag] = useState<{ x: number; y: number } | null>(null)
  const onTapeMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!tapeDrag) return
    setTapeDrag({ x: tapeDrag.x + event.movementX, y: tapeDrag.y + event.movementY })
  }
  const onTapeUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!tapeDrag) return
    setTapeDrag(null)
    const el = world.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = (event.clientX - r.left) / r.width
    const y = (event.clientY - r.top) / r.height
    if (x > 0.1 && x < 0.36 && y > 0.42 && y < 0.84) insertTape()
  }

  /* 打开文件夹：如果又收集了新的，雀跃一下 */
  const openFolder = () => {
    setFolderOpen(true)
    sfx.tick()
    const seen = Number(localStorage.getItem('xixi-folder-seen') || 0)
    if (state.figures.length > seen) {
      later(() => { sfx.fanfare(true); setFolderCheer(true); later(() => setFolderCheer(false), 3600) }, 260)
      localStorage.setItem('xixi-folder-seen', String(state.figures.length))
    }
  }

  const showOverlay = phase === 'big' || phase === 'opening' || phase === 'figure' || phase === 'note'
  const girlSrc = cheeky ? 'girl-happy' : dialog ? 'girl-talk' : 'girl-idle'
  const capFile = prize
    ? (phase === 'opening' ? `cap-${prize}-open` : phase === 'figure' || phase === 'note' ? `cap-${prize}-figure` : `cap-${prize}-closed`)
    : ''

  return (
    <section className="arc" aria-label="扭蛋机电玩城">
      <audio ref={audio} src={assetUrl('/media/miaozi-jam.mp3')} loop preload="none" />

      <div className={`arc-world is-${phase} ${playing ? 'is-playing' : ''}`} ref={world}>
        <img className="layer bg" src={img('bg')} alt="" draggable={false} />

        <button type="button" className={`layer note hit-note ${noteMoved ? 'is-moved' : ''}`} onClick={clickNote}
          aria-label="提示纸条">
          <img src={img('note')} alt="" draggable={false} />
        </button>

        <img className="layer radio" src={img('radio')} alt="" draggable={false} />

        {!inserted && (
          <button type="button" ref={tape}
            className={`layer tape hit-tape ${tapeDrag ? 'is-dragging' : ''}`}
            style={tapeDrag ? { transform: `translate(${tapeDrag.x}px, ${tapeDrag.y}px)` } : undefined}
            onPointerDown={onTapeDown} onPointerMove={onTapeMove} onPointerUp={onTapeUp}
            onClick={insertTape} aria-label="磁带">
            <img src={img('cassette')} alt="" draggable={false} />
          </button>
        )}

        <button type="button" className={`layer machine hit-machine ${phase === 'cranking' ? 'is-cranking' : ''}`}
          onClick={crank} aria-label="扭蛋机">
          <img src={img('machine')} alt="" draggable={false} />
        </button>

        <button type="button" className={`layer girl hit-girl ${playing ? 'is-swaying' : ''}`}
          onClick={talk} aria-label="和她说话">
          <img src={img(girlSrc)} alt="" draggable={false} />
        </button>

        {/* 飘出来的音符 */}
        {playing && (
          <span className="arc-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♥</i><i>♪</i></span>
        )}

        {/* 磁带机控制条 */}
        {inserted && (
          <div className="arc-ctrl">
            <button type="button" onClick={togglePlay} aria-label={playing ? '暂停' : '播放'}>{playing ? '❚❚' : '▶'}</button>
            <button type="button" onClick={() => setVolume((v) => Math.max(0, v - 10))} aria-label="音量减">−</button>
            <span className="arc-vol"><i style={{ width: `${volume}%` }} /></span>
            <button type="button" onClick={() => setVolume((v) => Math.min(100, v + 10))} aria-label="音量加">＋</button>
          </div>
        )}

        {/* 掉在地上的扭蛋 */}
        {(phase === 'drop' || phase === 'floor') && prize && (
          <button type="button" className={`cap-live is-${phase}`} onClick={pickUp} aria-label="拿起扭蛋">
            <img src={img(`cap-${prize}-closed`)} alt="" draggable={false} />
          </button>
        )}

        {/* 硬币 */}
        <span className="arc-coins">◉ {coins}</span>

        <button type="button" className="layer folder-btn hit-folder" onClick={openFolder} aria-label="收藏文件夹">
          <img src={img('folder')} alt="" draggable={false} />
          <span>×{state.figures.length}</span>
        </button>

        {/* 对话 */}
        {dialog && !showOverlay && (
          <div className="layer dialog">
            <img src={img('dialog')} alt="" draggable={false} />
            <p className="dialog-text">{dialog}</p>
          </div>
        )}
      </div>

      {/* 放大的扭蛋窗口 */}
      {showOverlay && prize && (
        <div className="arc-veil">
          <div className="cap-stage">
            <div
              className={`cap-card is-${phase} ${dragging ? 'is-dragging' : ''}`}
              style={dragging ? { transform: `translate(${dragging.x}px, ${dragging.y}px)` } : undefined}
              onPointerDown={down} onPointerMove={moveFig} onPointerUp={upFig}
              onClick={() => { if (tapped.current < 10) openIt() }}
            >
              <img className="cap-img" src={img(capFile)} alt={NAMES[prize]} draggable={false} />
              {phase === 'note' && HAS_TEXT.has(prize) && <img className="cap-text" src={img(`cap-${prize}-text`)} alt="" draggable={false} />}
            </div>

            <button type="button" className="cap-close" onClick={closeCapsule} aria-label="关闭">×</button>

            {phase === 'big' && <p className="cap-tip">点一下，打开它</p>}
            {phase === 'figure' && <p className="cap-tip">{HAS_TEXT.has(prize) ? '点手办听故事 · 按住可以拖' : '彩虹扭蛋 · 按住可以拖着玩'}</p>}
            {phase === 'note' && <p className="cap-tip">{NAMES[prize]} · 收进文件夹了</p>}
          </div>
        </div>
      )}

      {/* 文件夹 */}
      {folderOpen && (
        <div className="arc-folder" onClick={() => setFolderOpen(false)}>
          <div className="arc-folder-inner" onClick={(e) => e.stopPropagation()}>
            <img className="layer" src={img('folder-page')} alt="" draggable={false} />
            {[...new Set(state.figures)].map((key) => (
              <img key={key} className="layer folder-fig" src={img(`folder-${key}`)} alt="" draggable={false} />
            ))}
            <button type="button" className="folder-close" onClick={() => setFolderOpen(false)} aria-label="关闭">×</button>
            <div className="folder-counts">
              <b>共收集 {state.figures.length} 只</b>
              <span>
                {FIG_KEYS.map((k) => {
                  const n = countOf(state, k)
                  return n > 0 ? <i key={k}>{NAMES[k]} ×{n}</i> : null
                })}
              </span>
            </div>
            <button
              type="button"
              className={`folder-reset ${resetArmed ? 'is-armed' : ''}`}
              onClick={() => {
                if (!resetArmed) { setResetArmed(true); sfx.tick(); return }
                resetGacha()
                sfx.fanfare(false)
                window.setTimeout(() => window.location.reload(), 260)
              }}
              onBlur={() => setResetArmed(false)}
            >
              {resetArmed ? '再点一次确认' : '重新开始'}
            </button>
          </div>
          {folderCheer && <p className="folder-cheer">恭喜！又收集到一只 ♥</p>}
        </div>
      )}
    </section>
  )
}
