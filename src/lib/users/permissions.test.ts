import { describe, expect, it } from 'vitest'
import { allows } from './permissions'

describe('allows', () => {
  it('lets admin and owner do everything', () => {
    for (const role of ['admin', 'owner'] as const) {
      expect(allows(role, {}, 'systems', 'edit')).toBe(true)
    }
  })
  it('gives a user only what was granted', () => {
    const perms = { customers: 'view' } as const
    expect(allows('user', perms, 'customers')).toBe(true)
    expect(allows('user', perms, 'customers', 'edit')).toBe(false)
    expect(allows('user', perms, 'systems')).toBe(false)
  })
  it('lets edit include view', () => {
    expect(allows('user', { systems: 'edit' }, 'systems')).toBe(true)
  })
  it('lets nobody change quotes without seeing prices, except admin and owner', () => {
    expect(allows('user', { quotes: 'edit' }, 'quotes', 'edit', false)).toBe(false)
    expect(allows('user', { quotes: 'edit' }, 'quotes', 'view', false)).toBe(true)
    expect(allows('user', { systems: 'edit' }, 'systems', 'edit', false)).toBe(true)
    expect(allows('owner', {}, 'quotes', 'edit', false)).toBe(true)
  })
  it('gives nothing without a role', () => {
    expect(allows(null, { customers: 'edit' }, 'customers')).toBe(false)
  })
})
