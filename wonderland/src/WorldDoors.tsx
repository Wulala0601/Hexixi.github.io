import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { assetUrl } from './assets'
import { markDoorRead } from './gacha-progress'
import './worlds-doors.css'

const img = (name: string) => assetUrl(`/images/doors2/${name}.webp`)

/** 六扇门：名字、去处、钥匙颜色（顺序和美术一致） */
const DOORS = [
  { id: 'd1', slug: 'caviar', name: '鱼子酱的奇妙夜', color: '#4a6b46' },
  { id: 'd2', slug: 'on-the-eve', name: '在崩溃前夕', color: '#c98a9c' },
  { id: 'd3', slug: 'anicat', name: 'ANICAT', color: '#8fb6c8' },
  { id: 'd4', slug: 'please-lie-here', name: '请躺在这里', color: '#b2434f' },
  { id: 'd5', slug: 'atb505', name: '兽华物语', color: '#a9743f' },
  { id: 'd6', slug: 'shop', name: '小小商店', color: '#7fc4b4' },
]

/** 画布 3508×6000 上的实际位置（百分比），用来做点击热区 */
const DOOR_BOX = [
  { top: '19.25%', left: '7.95%', width: '26.85%', height: '29.2%' },
  { top: '20.1%', left: '33.6%', width: '25.5%', height: '28.3%' },
  { top: '20.8%', left: '57.2%', width: '34.7%', height: '27.7%' },
  { top: '67.8%', left: '8.6%', width: '30.4%', height: '29.1%' },
  { top: '67.8%', left: '37.9%', width: '29.3%', height: '28.9%' },
  { top: '66.6%', left: '66.2%', width: '25.3%', height: '30.1%' },
]

const KEY_BOX = [
  { top: '50.95%', left: '51.3%', width: '10.9%', height: '8.3%' },
  { top: '58.0%', left: '60.9%', width: '12.3%', height: '6.8%' },
  { top: '58.6%', left: '53.1%', width: '11.5%', height: '8.2%' },
  { top: '51.6%', left: '66.4%', width: '10.6%', height: '8.8%' },
  { top: '50.2%', left: '60.7%', width: '8.4%', height: '8.5%' },
  { top: '52.5%', left: '45.8%', width: '10.1%', height: '8.7%' },
]

export default function WorldDoors() {
  const [picked, setPicked] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  const [hint, setHint] = useState('拿起一把钥匙，放到同色的门上')
  const navigate = useNavigate()

  useEffect(() => {
    if (!opened) return
    const door = DOORS.find((d) => d.id === opened)
    if (!door) return
    const id = window.setTimeout(() => navigate(`/${door.slug === 'shop' ? 'shop' : `work/${door.slug}`}`), 620)
    return () => window.clearTimeout(id)
  }, [opened, navigate])

  const pickKey = (id: string) => {
    setPicked((cur) => (cur === id ? null : id))
    setHint('选好钥匙了，点同色的门')
  }

  const openDoor = (id: string) => {
    const door = DOORS.find((d) => d.id === id)
    if (!door) return
    if (picked !== id) {
      setHint(picked ? '钥匙不对，再换一把试试' : '先从盘子里拿一把钥匙')
      return
    }
    setOpened(id)
    setHint('门开了，进去看看吧')
    markDoorRead(id)
  }

  return (
    <section className="dw chapter" id="worlds" data-chapter="1" aria-label="六个世界">
      <div className="dw-stage">
        <img className="dw-layer" src={img('bg')} alt="" draggable={false} />

        {/* 顶部文字区（红色框那块） */}
        <div className="dw-text">
          <p className="dw-eyebrow">02 / SIX DOORS, SIX WORLDS</p>
          <h2>
            六个世界，<em>各有一把钥匙。</em>
          </h2>
          <p className="dw-sub">打开下面六扇门，每扇门都会给你一枚扭蛋硬币。</p>
          <p className="dw-hint" role="status">{hint}</p>
        </div>

        {DOORS.map((door, i) => (
          <button
            key={door.id}
            type="button"
            className={`dw-door ${picked === door.id ? 'is-armed' : ''} ${opened === door.id ? 'is-open' : ''}`}
            style={DOOR_BOX[i]}
            onClick={() => openDoor(door.id)}
            aria-label={door.name}
          >
            <img src={img(`door-${i + 1}`)} alt="" draggable={false} />
            {opened === door.id && <span className="dw-door-flash" aria-hidden="true" />}
          </button>
        ))}

        <img className="dw-layer" src={img('plate')} alt="" draggable={false} />

        {DOORS.map((door, i) => (
          <button
            key={door.id}
            type="button"
            className={`dw-key ${picked === door.id ? 'is-picked' : ''}`}
            style={KEY_BOX[i]}
            onClick={() => pickKey(door.id)}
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
