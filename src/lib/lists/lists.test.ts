import { describe, expect, it } from 'vitest'
import { categoryRow, choices } from './lists'

const e = (id: string, is_active: boolean) => ({ id, name: id, sort: 0, is_active })

describe('choices', () => {
  it('offers active entries, and the chosen one even when stopped', () => {
    const list = [e('a', true), e('b', false), e('c', false)]
    expect(choices(list, 'b').map((x) => x.id)).toEqual(['a', 'b'])
    expect(choices(null)).toEqual([])
  })
})

describe('categoryRow', () => {
  it('keeps the prefix in capital letters', () => {
    expect(categoryRow({ name: ' قطاع ', prefix: ' p ', hasBar: true })).toEqual({
      row: { name: 'قطاع', code_prefix: 'P', has_bar: true },
    })
  })
  it('refuses an empty name and a prefix that is not 1 to 4 English letters', () => {
    expect(categoryRow({ name: ' ', prefix: 'P', hasBar: false })).toEqual({ error: 'اكتب الاسم' })
    for (const prefix of ['', 'P1', 'ق', 'ABCDE'])
      expect(categoryRow({ name: 'س', prefix, hasBar: false }).error).toContain('بادئة')
  })
})
