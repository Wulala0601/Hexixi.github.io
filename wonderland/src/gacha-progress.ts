/** 扭蛋机进度：读门拿硬币、抽蛋、收集手办（存浏览器 localStorage） */

export type GachaState = {
  doors: string[]        // 已经读完的门
  about: boolean         // 是否读过个人简介
  spent: number          // 已经抽了几次
  figures: string[]      // 已经拿到的手办
  pendingDoor: string | null // 刚打开、还没抽的那扇门（决定下一颗扭蛋的颜色）
}

/** 门色 ↔ 扭蛋色 ↔ 手办，全部按颜色一一对应 */
export const DOOR_FIGURE: Record<string, string> = {
  d1: 'caviar',  // 墨绿门 → 墨绿扭蛋 → 鱼子酱的奇幻夜
  d2: 'clover',  // 玫瑰粉门 → 粉色扭蛋 → 请躺在这里
  d3: 'anicat',  // 天蓝门 → 天蓝扭蛋 → ANICAT
  d4: 'eve',     // 草莓红门 → 红色扭蛋 → 在崩溃前夕
  d5: 'atb',     // 琥珀棕门 → 棕色扭蛋 → 兽华物语
  d6: 'brine',   // 薄荷绿门 → 薄荷绿扭蛋 → 小小的物件
}

const KEY = 'xixi-gacha-v1'
const EMPTY: GachaState = { doors: [], about: false, spent: 0, figures: [], pendingDoor: null }

const listeners = new Set<() => void>()
let cache: GachaState | null = null

function read(): GachaState {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) { cache = { ...EMPTY }; return cache }
    const data = JSON.parse(raw) as Partial<GachaState>
    cache = {
      doors: Array.isArray(data.doors) ? data.doors.slice(0, 6) : [],
      about: Boolean(data.about),
      spent: Math.max(0, Math.min(7, Number(data.spent) || 0)),
      figures: Array.isArray(data.figures) ? data.figures : [],
      pendingDoor: typeof data.pendingDoor === 'string' ? data.pendingDoor : null,
    }
  } catch {
    cache = { ...EMPTY }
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

/** 打开一扇门就算得到一枚硬币 */
export function markDoorRead(doorId: string) {
  const s = read()
  if (s.doors.includes(doorId)) return false
  lastCoinAt = Date.now()
  // 打开哪扇门，下一次就吐哪颗颜色的扭蛋
  commit({ ...s, doors: [...s.doors, doorId].slice(0, 6), pendingDoor: doorId })
  return true
}

/** 读完个人简介 */
export function markAboutRead() {
  const s = read()
  if (s.about) return
  lastCoinAt = Date.now()
  commit({ ...s, about: true })
}

/** 一共赚到几枚硬币 */
export const coinsEarned = (s: GachaState) => s.doors.length + (s.about ? 1 : 0)

/** 手上还有几枚没抽 */
export const coinsLeft = (s: GachaState) => Math.max(0, coinsEarned(s) - s.spent)

export type Figure = { key: string; name: string; note: string; file: string; rare?: boolean }

export const FIGURES: Figure[] = [
  { key: 'caviar', name: '鱼子酱的奇妙夜', note: '角色设计 / 数字艺术', file: 'figure-caviar' },
  { key: 'anicat', name: 'ANICAT', note: '品牌视觉 / 包装设计', file: 'figure-anicat' },
  { key: 'eve', name: '在崩溃前夕', note: '动效影像 / 混合媒介', file: 'figure-eve' },
  { key: 'atb', name: '兽华物语', note: '盲盒 IP / 品牌系统', file: 'figure-atb' },
  { key: 'clover', name: '请躺在这里', note: '空间叙事 / 材质实验', file: 'figure-clover' },
  { key: 'brine', name: '小小的物件，大大的性格', note: '原创周边 · 可购买', file: 'figure-brine' },
  { key: 'rare', name: '金色猫耳 · 隐藏款', note: '只存在于扭蛋机里 · 读完简介才有', file: 'figure-rare', rare: true },
]

export const figureByKey = (key: string) => FIGURES.find((f) => f.key === key)

/**
 * 抽一次：扭蛋颜色跟着「刚打开的那扇门」走，
 * 出来的手办和扭蛋、和收藏夹里的记录始终是同一只
 */
export function pullFigure(): Figure | null {
  const s = read()
  if (coinsLeft(s) <= 0) return null

  const owned = new Set(s.figures)
  const order = ['caviar', 'clover', 'anicat', 'eve', 'atb', 'brine']
  const byKey = (key: string) => FIGURES.find((f) => f.key === key)!

  // 1) 优先出「刚开的门」对应的那只
  let pick: Figure | null = null
  const wants = s.pendingDoor ? DOOR_FIGURE[s.pendingDoor] : null
  if (wants && !owned.has(wants)) pick = byKey(wants)

  // 2) 否则按门的顺序补齐还没拿到的
  if (!pick) {
    const next = order.find((key) => !owned.has(key))
    if (next) pick = byKey(next)
  }

  // 3) 六只都齐了 + 读过简介 → 隐藏款
  if (!pick) {
    const rare = FIGURES.find((f) => f.rare)!
    if (s.about && !owned.has(rare.key)) pick = rare
  }

  if (!pick) return null

  commit({
    ...s,
    spent: s.spent + 1,
    figures: owned.has(pick.key) ? s.figures : [...s.figures, pick.key],
    pendingDoor: null,
  })
  return pick
}
export function resetGacha() {
  commit({ ...EMPTY })
}
