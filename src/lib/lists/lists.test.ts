import { describe, expect, it } from 'vitest'
import { choices } from './lists'

const e = (id: string, is_active: boolean) => ({ id, name: id, sort: 0, is_active })

describe('choices', () => {
  it('offers active entries, and the chosen one even when stopped', () => {
    const list = [e('a', true), e('b', false), e('c', false)]
    expect(choices(list, 'b').map((x) => x.id)).toEqual(['a', 'b'])
    expect(choices(null)).toEqual([])
  })
})
