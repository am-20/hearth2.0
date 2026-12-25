import { expect, it } from 'vitest'
import { placeSideBySide } from './layout'

it('places overlapping blocks side by side', () => {
  const out = placeSideBySide([
    { item: 'a', from: 540, to: 600 },
    { item: 'b', from: 570, to: 630 },
    { item: 'c', from: 700, to: 760 },
  ])
  const by = Object.fromEntries(out.map((p) => [p.item, [p.col, p.cols]]))
  expect(by).toEqual({ a: [0, 2], b: [1, 2], c: [0, 1] })
})
