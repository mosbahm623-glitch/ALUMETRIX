import { describe, expect, it } from 'vitest'
import { allows } from './permissions'

describe('allows', () => {
  it('lets admin and owner do everything', () => {
    for (const role of ['admin', 'owner'] as const) {
      expect(allows(role, {}, 'materials', 'edit')).toBe(true)
    }
  })
  it('gives a user only what was granted', () => {
    const perms = { customers: 'view' } as const
    expect(allows('user', perms, 'customers')).toBe(true)
    expect(allows('user', perms, 'customers', 'edit')).toBe(false)
    expect(allows('user', perms, 'materials')).toBe(false)
  })
  it('lets edit include view', () => {
    expect(allows('user', { materials: 'edit' }, 'materials')).toBe(true)
  })
  it('gives nothing without a role', () => {
    expect(allows(null, { customers: 'edit' }, 'customers')).toBe(false)
  })
})
