/** Places overlapping blocks side by side, like Apple's day view. */
export interface Placed<T> {
  item: T
  from: number
  to: number
  col: number
  cols: number
}

export function placeSideBySide<T>(blocks: { item: T; from: number; to: number }[]): Placed<T>[] {
  const sorted = [...blocks].sort((a, b) => a.from - b.from || b.to - a.to)
  const out: Placed<T>[] = []
  let group: Placed<T>[] = []
  let groupEnd = -1
  const close = () => {
    const cols = Math.max(1, ...group.map((p) => p.col + 1))
    group.forEach((p) => (p.cols = cols))
    out.push(...group)
    group = []
  }
  for (const b of sorted) {
    if (group.length && b.from >= groupEnd) close()
    const taken = new Set(group.filter((p) => p.to > b.from).map((p) => p.col))
    let col = 0
    while (taken.has(col)) col++
    group.push({ ...b, col, cols: 1 })
    groupEnd = Math.max(groupEnd, b.to)
  }
  if (group.length) close()
  return out
}
