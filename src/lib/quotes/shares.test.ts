import { describe, expect, it } from 'vitest'
import { shareEndDay, shareState, shareUrl } from './shares'

const now = new Date('2026-12-21T10:00:00Z')

describe('shareUrl', () => {
  it('keeps the app base path and uses the hash route', () => {
    expect(shareUrl('https://x.github.io', '/ALUMETRIX/', 'abc')).toBe('https://x.github.io/ALUMETRIX/#/share/abc')
  })
})

describe('shareState', () => {
  it('has no link', () => {
    expect(shareState(null, now)).toBe('none')
  })
  it('is live with no end date', () => {
    expect(shareState({ expires_at: null }, now)).toBe('live')
  })
  it('is live before its end and ended at it', () => {
    expect(shareState({ expires_at: '2026-12-21T10:00:01Z' }, now)).toBe('live')
    expect(shareState({ expires_at: '2026-12-21T10:00:00Z' }, now)).toBe('ended')
    expect(shareState({ expires_at: '2026-12-01T00:00:00Z' }, now)).toBe('ended')
  })
})

describe('shareEndDay', () => {
  it('is empty when the link does not end by itself', () => {
    expect(shareEndDay({ expires_at: null })).toBe('')
  })
  it('reads day-month-year', () => {
    expect(shareEndDay({ expires_at: '2026-12-31T12:00:00Z' })).toBe('31-12-2026')
  })
})
