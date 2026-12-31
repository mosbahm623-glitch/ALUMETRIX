import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { allows, type Level, type Module, type Permissions, type Role } from '../lib/users/permissions'

export type Profile = {
  id: string
  full_name: string | null
  role: Role
  is_active: boolean
  /** the admin set a temporary password: the person must choose their own first */
  must_change_password: boolean
  sees_prices: boolean
  company: string | null
}

type AuthState = {
  loading: boolean
  session: Session | null
  profile: Profile | null
  /** loading the account failed (network, server): not the same as "account stopped" */
  loadFailed: boolean
  /** admin or owner: every page, and managing the factory's people */
  isStaff: boolean
  isAdmin: boolean
  /** materials with their prices; otherwise the database gives this person no money at all */
  seesPrices: boolean
  /** can the current user open (view) or change (edit) this page? */
  can: (module: Module, level?: Level) => boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  /** saves the person's own new password; returns an error message or null */
  setOwnPassword: (password: string) => Promise<string | null>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [permissions, setPermissions] = useState<Permissions>({})
  const [loadFailed, setLoadFailed] = useState(false)

  const loadProfile = useCallback(async (userId: string | null) => {
    if (!userId) {
      setProfile(null)
      setPermissions({})
      return
    }
    const [p, r] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, role, is_active, must_change_password, sees_prices, companies(name)')
        .eq('id', userId)
        .maybeSingle<{
          id: string
          full_name: string | null
          role: Role
          is_active: boolean
          must_change_password: boolean
          sees_prices: boolean
          companies: { name: string } | null
        }>(),
      supabase.from('user_permissions').select('module,level').eq('user_id', userId),
    ])
    if (p.error || r.error) {
      setLoadFailed(true)
      return
    }
    setLoadFailed(false)
    const row = p.data
    setProfile(
      row && {
        id: row.id,
        full_name: row.full_name,
        role: row.role,
        is_active: row.is_active,
        must_change_password: row.must_change_password,
        sees_prices: row.sees_prices,
        company: row.companies?.name ?? null,
      },
    )
    setPermissions(Object.fromEntries((r.data ?? []).map((x) => [x.module, x.level])) as Permissions)
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      await loadProfile(data.session?.user.id ?? null)
      if (active) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'INITIAL_SESSION') return
      setSession(next)
      // supabase-js must not be called inside this callback: defer the query
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => void loadProfile(next?.user.id ?? null), 0)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const isStaff = Boolean(profile?.is_active && (profile.role === 'admin' || profile.role === 'owner'))
  const seesPrices = isStaff || Boolean(profile?.sees_prices)
  const value = useMemo<AuthState>(
    () => ({
      loading,
      session,
      profile,
      loadFailed,
      isStaff,
      seesPrices,
      isAdmin: Boolean(profile?.is_active && profile.role === 'admin'),
      can: (module, level = 'view') =>
        allows(profile?.is_active ? profile.role : null, permissions, module, level, seesPrices),
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        return error ? translateAuthError(error.message) : null
      },
      signOut: async () => {
        await supabase.auth.signOut()
      },
      setOwnPassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) return translateAuthError(error.message)
        // the database clears must_change_password by itself once the new password is saved
        await loadProfile(session?.user.id ?? null)
        return null
      },
    }),
    [loading, session, profile, isStaff, seesPrices, loadFailed, permissions, loadProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'الإيميل أو كلمة السر غلط'
  if (m.includes('email not confirmed')) return 'لازم تأكد الإيميل الأول من الرسالة اللي وصلتك'
  if (m.includes('should be different')) return 'اختار كلمة سر غير القديمة'
  if (m.includes('password')) return 'كلمة السر ضعيفة، لازم 8 حروف أو أرقام على الأقل'
  if (m.includes('rate limit')) return 'محاولات كتير، استنى شوية وجرّب تاني'
  return 'حصلت مشكلة، جرّب تاني'
}
