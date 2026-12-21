import { describe, expect, it } from 'vitest'
import { newAccountProblem, passwordProblem } from './users'

const ok = { full_name: 'سعيد', email: 'said@factory.com', password: '12345678', role: 'user' as const }

describe('newAccountProblem', () => {
  it('accepts a complete form', () => {
    expect(newAccountProblem(ok)).toBeNull()
  })
  it('needs a name, a real email and 8 characters of password', () => {
    expect(newAccountProblem({ ...ok, full_name: ' ' })).toBe('اكتب الاسم')
    expect(newAccountProblem({ ...ok, email: 'said' })).toBe('اكتب إيميل صحيح')
    expect(newAccountProblem({ ...ok, password: '1234567' })).toBe('كلمة السر لازم 8 حروف أو أرقام على الأقل')
  })
})

describe('passwordProblem', () => {
  it('wants 8 characters or more', () => {
    expect(passwordProblem('1234567')).toBe('كلمة السر لازم 8 حروف أو أرقام على الأقل')
    expect(passwordProblem('12345678')).toBeNull()
  })
})
