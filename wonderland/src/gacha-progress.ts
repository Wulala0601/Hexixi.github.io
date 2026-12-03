/** 扭蛋机进度：开门拿硬币、可重复抽、收藏夹记数量（存浏览器 localStorage） */

export type GachaState = {
  doors: string[]            // 已经打开过的门（本次浏览）
  about: boolean             // 是否读过个人简介
  coins: number              // 手上还有几枚硬币
  pendingDoor: string | null // 刚打开、还没抽的那扇门（决定下一颗扭蛋的颜色）
  figures: string[]          // 抽到的手办（可以重复，重复就是多只）
}

/** 门色 ↔ 扭蛋色 ↔ 手办，全部按颜色一一对应 */
export const DOOR_FIGURE: Record<string, string> = {
  d1: 'caviar',  // 墨绿门 → 墨绿扭蛋 → 鱼子酱的奇妙夜
  d2: 'clover',  // 玫瑰粉门 → 粉色扭蛋 → 请躺在这里
  d3: 'anicat',  // 天蓝门 → 天蓝扭蛋 → ANICAT
  d4: 'eve',     // 草莓红门 → 红色扭蛋 → 在崩溃前夕
  d5: 'atb',     // 琥珀棕门 → 棕色扭蛋 → 兽华物语
  d6: 'brine',   // 薄荷绿门 → 薄荷绿扭蛋 → 小小的物件
}

const KEY = 'xixi-gacha-v2'
const LEGACY = 'xixi-gacha-v1'
const EMPTY: GachaState = { doors: [], about: false, coins: 0, pendingDoor: null, figures: [] }

const listeners = new Set<() => void>()
let cache: GachaState | null = null

function readLegacy(): GachaState | null {
  try {
    const raw = localStorage.getItem(LEGACY)
    if (!raw) return null
    const old = JSON.parse(raw) as { doors?: string[]; about?: boolean; spent?: number; figures?: string[] }
    const doors = Array.isArray(old.doors) ? old.doors : []
    const about = Boolean(old.about)
    const spent = Number(old.spent) || 0
    return {
      doors,
      about,
      coins: Math.max(0, doors.length + (about ? 1 : 0) - spent),
      pendingDoor: null,
      figures: Array.isArray(old.figures) ? old.figures : [],
    }
  } catch {
    return null
  }
}

function read(): GachaState {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      cache = readLegacy() ?? { ...EMPTY, doors: [], figures: [] }
      return cache
    }
    const data = JSON.parse(raw) as Partial<GachaState>
    cache = {
      doors: Array.isArray(data.doors) ? data.doors.slice(0, 6) : [],
      about: Boolean(data.about),
      coins: Math.max(0, Number(data.coins) || 0),
      pendingDoor: typeof data.pendingDoor === 'string' ? data.pendingDoor : null,
      figures: Array.isArray(data.figures) ? data.figures : [],
    }
  } catch {
    cache = { ...EMPTY, doors: [], figures: [] }
  }
  return cache
}

function commit(next: GachaState) {
  cache = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* 隐私模式忽略 */ }
  listeners.forEach((fn) => fn())
}

export function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

export const getGacha = () => read()

/** 刚拿到硬币的时间戳（用来弹「获得 1 枚硬币」提示） */
let lastCoinAt = 0
export const coinPing = () => lastCoinAt
export const clearCoinPing = () => { lastCoinAt = 0 }

/** 加一枚硬币（开门、或每次走进项目都会加） */
export function addCoin(doorId?: string) {
  const s = read()
  lastCoinAt = Date.now()
  commit({
    ...s,
    coins: s.coins + 1,
    pendingDoor: doorId ?? s.pendingDoor,
    doors: doorId && !s.doors.includes(doorId) ? [...s.doors, doorId].slice(0, 6) : s.doors,
  })
}

/** 打开一扇门：给它对应的硬币 */
export function markDoorRead(doorId: string) {
  const s = read()
  if (s.doors.includes(doorId)) return false
  addCoin(doorId)
  return true
}

/** 读完个人简介 */
export function markAboutRead() {
  const s = read()
  if (s.about) return
  commit({ ...s, about: true })
  addCoin()
}

export const coinsLeft = (s: GachaState) => s.coins
export const coinsEarned = (s: GachaState) => s.doors.length + (s.about ? 1 : 0)

/** 某只手办抽到了几只 */
export const countOf = (s: GachaState, key: string) => s.figures.filter((f) => f === key).length

export type Figure = { key: string; name: string; note: string; file: string; rare?: boolean }

export const FIGURES: Figure[] = [
  { key: 'caviar', name: '鱼子酱的奇妙夜', note: '角色设计 / 数字艺术', file: 'figure-caviar' },
  { key: 'anicat', name: 'ANICAT', note: '品牌视觉 / 包装设计', file: 'figure-anicat' },
  { key: 'eve', name: '在崩溃前夕', note: '动效影像 / 混合媒介', file: 'figure-eve' },
  { key: 'atb', name: '兽华物语', note: '盲盒 IP / 品牌系统', file: 'figure-atb' },
  { key: 'clover', name: '请躺在这里', note: '空间叙事 / 材质实验', file: 'figure-clover' },
  { key: 'brine', name: '小小的物件，大大的性格', note: '原创周边 · 可购买', file: 'figure-brine' },
  { key: 'rare', name: '金色猫耳 · 隐藏款', note: '只存在于扭蛋机里', file: 'figure-rare', rare: true },
]

export const figureByKey = (key: string) => FIGURES.find((f) => f.key === key)

/**
 * 抽一次：花掉 1 枚硬币。
 * 刚开过门就吐那扇门对应的颜色；否则随机一颗。
 * 同一只可以重复抽到，收藏夹里记账。
 */
export function pullFigure(): Figure | null {
  const s = read()
  if (s.coins <= 0) return null

  const byKey = (key: string) => FIGURES.find((f) => f.key === key)!
  const normals = ['caviar', 'clover', 'anicat', 'eve', 'atb', 'brine']
  const ownsAll = normals.every((k) => s.figures.includes(k))
  const hasRare = s.figures.includes('rare')

  // 六只普通款都抽到过，且还没出过隐藏款 → 这一颗就是彩虹扭蛋
  let pick: Figure
  if (ownsAll && !hasRare) {
    pick = byKey('rare')
  } else {
    const wants = s.pendingDoor ? DOOR_FIGURE[s.pendingDoor] : null
    pick = wants ? byKey(wants) : byKey(normals[Math.floor(Math.random() * normals.length)])
  }

  commit({
    ...s,
    coins: s.coins - 1,
    figures: [...s.figures, pick.key],
    pendingDoor: null,
  })
  return pick
}

/** 本次浏览里开过的门（切页面还在，刷新就清空） */
export const openedDoors = new Set<string>()
export const clearOpenedDoors = () => openedDoors.clear()

export function resetGacha() {
  clearOpenedDoors()
  try { localStorage.removeItem('xixi-folder-seen') } catch { /* ignore */ }
  commit({ ...EMPTY, doors: [], figures: [] })
}
