import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { assetUrl } from './assets'
import { projects, imageUrl } from './content'
import { markDoorRead } from './gacha-progress'
import { sfx } from './retro-sfx'
import './worlds-doors.css'

const img = (name: string) => assetUrl(`/images/doors2/${name}.webp`)

const DOORS = [
  { id: 'd1', slug: 'caviar', name: '鱼子酱的奇妙夜', color: '#4a6b46' },
  { id: 'd2', slug: 'on-the-eve', name: '在崩溃前夕', color: '#c98a9c' },
  { id: 'd3', slug: 'anicat', name: 'ANICAT', color: '#8fb6c8' },
  { id: 'd4', slug: 'please-lie-here', name: '请躺在这里', color: '#b2434f' },
  { id: 'd5', slug: 'atb505', name: '兽华物语', color: '#a9743f' },
  { id: 'd6', slug: 'shop', name: '小小商店', color: '#7fc4b4' },
]

/** 门在画布上的位置（%） */
const DOOR_BOX = [
  { top: 19.25, left: 7.95, width: 26.85, height: 29.2 },
  { top: 20.1, left: 33.6, width: 25.5, height: 28.3 },
  { top: 20.8, left: 57.2, width: 34.7, height: 27.7 },
  { top: 67.8, left: 8.6, width: 30.4, height: 29.1 },
  { top: 67.8, left: 37.9, width: 29.3, height: 28.9 },
  { top: 66.6, left: 66.2, width: 25.3, height: 30.1 },
]

/** 钥匙在盘子里的位置（%） */
const KEY_BOX = [
  { top: 50.95, left: 51.3, width: 10.9, height: 8.3 },
  { top: 58.0, left: 60.9, width: 12.3, height: 6.8 },
  { top: 58.6, left: 53.1, width: 11.5, height: 8.2 },
  { top: 51.6, left: 66.4, width: 10.6, height: 8.8 },
  { top: 50.2, left: 60.7, width: 8.4, height: 8.5 },
  { top: 52.5, left: 45.8, width: 10.1, height: 8.7 },
]

const REVEAL_OVERRIDE: Record<string, string> = {
  anicat: 'doors/reveal-anicat',
  atb505: 'doors/reveal-atb',
  shop: 'doors/reveal-shop',
}

const metaFor = (slug: string) => {
  const found = projects.find((p) => p.slug === slug)
  const image = REVEAL_OVERRIDE[slug] ?? found?.image ?? 'caviar-hero'
  const title = slug === 'shop' ? '小小商店' : (found?.title.zh ?? slug)
  return { title, image }
}

const hrefFor = (slug: string) => (slug === 'shop' ? '/shop' : `/work/${slug}`)

/** 门和钥匙都比原图缩小一点 */
const DOOR_SCALE = 0.86
const KEY_SCALE = 0.78

export default function WorldDoors() {
  const [picked, setPicked] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [hint, setHint] = useState('拿一把钥匙，拖到同色的门上')
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const moved = useRef(0)

  const pick = (id: string) => {
    setPicked((cur) => (cur === id ? null : id))
    setHint('拖到同色的门上试试')
    sfx.tick()
  }

  const openDoor = (id: string) => {
    const door = DOORS.find((d) => d.id === id)
    if (!door || open) return
    setOpen(id)
    setHint('门开了，走进去看看')
    sfx.fanfare(false)
    markDoorRead(id)
  }

  const down = (event: React.PointerEvent<HTMLButtonElement>, id: string) => {
    if (open) return
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* ignore */ }
    moved.current = 0
    setDrag({ id, x: 0, y: 0 })
    setPicked(id)
  }

  const move = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag) return
    const el = stage.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const keyBox = KEY_BOX[DOORS.findIndex((d) => d.id === drag.id)]
    const cx = r.left + ((keyBox.left + keyBox.width / 2) / 100) * r.width
    const cy = r.top + ((keyBox.top + keyBox.height / 2) / 100) * r.height
    const dx = event.clientX - cx
    const dy = event.clientY - cy
    moved.current = Math.max(moved.current, Math.hypot(dx, dy))
    setDrag({ ...drag, x: dx, y: dy })
  }

  const up = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag) return
    const el = stage.current
    const ended = drag
    setDrag(null)
    if (!el) return
    if (moved.current < 12) { setHint('拖到同色的门上试试'); return }

    const r = el.getBoundingClientRect()
    const px = ((event.clientX - r.left) / r.width) * 100
    const py = ((event.clientY - r.top) / r.height) * 100
    const hit = DOORS.findIndex((_, i) => {
      const b = DOOR_BOX[i]
      return px >= b.left - 2 && px <= b.left + b.width + 2 && py >= b.top - 2 && py <= b.top + b.height + 2
    })

    if (hit < 0) { setHint('再靠近门一点'); sfx.tick(); return }
    if (DOORS[hit].id === ended.id) openDoor(ended.id)
    else { setHint('这把钥匙打不开这扇门'); sfx.tick() }
  }

  return (
    <section className="dw chapter" id="worlds" data-chapter="1" aria-label="六个世界">
      <div className="dw-stage" ref={stage}>
        <img className="dw-layer" src={img('bg')} alt="" draggable={false} />

        <div className="dw-text">
          <p className="dw-eyebrow">02 / SIX DOORS, SIX WORLDS</p>
          <h2>六个世界，<em>各有一把钥匙。</em></h2>
          <p className="dw-sub">把钥匙拖到同色的门上，门后面是一个世界，也是一枚扭蛋硬币。</p>
          <p className="dw-hint" role="status">{hint}</p>
        </div>

        {DOORS.map((door, i) => {
          const meta = metaFor(door.slug)
          const isOpen = open === door.id
          return (
            <div
              key={door.id}
              className={`dw-door ${isOpen ? 'is-open' : ''} ${picked === door.id && !open ? 'is-armed' : ''}`}
              style={{
                top: `${DOOR_BOX[i].top}%`,
                left: `${DOOR_BOX[i].left}%`,
                width: `${DOOR_BOX[i].width}%`,
                height: `${DOOR_BOX[i].height}%`,
                ['--door-scale' as string]: DOOR_SCALE,
              }}
            >
              {/* 门后面的世界：门一开就在原位撑开 */}
              {isOpen && (
                <div className="dw-behind is-open">
                  <img src={imageUrl(meta.image)} alt="" draggable={false} />
                  <Link className="dw-behind-link" to={hrefFor(door.slug)}>
                    <small>你找到一个世界</small>
                    <strong>{meta.title}</strong>
                    <span>走进去 ↗</span>
                  </Link>
                </div>
              )}

              {!isOpen && (
                <button
                  type="button"
                  className="dw-leaf"
                  onClick={() => (picked === door.id ? openDoor(door.id) : setHint(picked ? '钥匙不对哦' : '先从盘子里拿一把钥匙'))}
                  aria-label={door.name}
                >
                  <img src={img(`door-${i + 1}`)} alt="" draggable={false} />
                </button>
              )}
            </div>
          )
        })}

        <img className="dw-layer" src={img('plate')} alt="" draggable={false} />

        {DOORS.map((door, i) => (
          <button
            key={door.id}
            type="button"
            className={`dw-key ${picked === door.id ? 'is-picked' : ''} ${drag?.id === door.id ? 'is-dragging' : ''}`}
            style={{
              top: `${KEY_BOX[i].top}%`,
              left: `${KEY_BOX[i].left}%`,
              width: `${KEY_BOX[i].width}%`,
              height: `${KEY_BOX[i].height}%`,
              ['--key-scale' as string]: KEY_SCALE,
              ...(drag?.id === door.id ? { ['--dx' as string]: `${drag.x}px`, ['--dy' as string]: `${drag.y}px` } : {}),
            }}
            onPointerDown={(e) => down(e, door.id)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onClick={() => { if (moved.current < 12) pick(door.id) }}
            aria-pressed={picked === door.id}
            aria-label={`${door.name}的钥匙`}
          >
            <img src={img(`key-${i + 1}`)} alt="" draggable={false} />
          </button>
        ))}

        <img className="dw-layer dw-note" src={img('note')} alt="" draggable={false} />
      </div>
    </section>
  )
}
