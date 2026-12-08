import { supabase } from '../supabase'
import type { Level, Module, Role } from './permissions'

export type Account = {
  id: string
  full_name: string | null
  role: Role
  is_active: boolean
  rights: { module: Module; level: Level }[]
}

/** Every person of the factory with their page rights, by name. */
export const fetchAccounts = () =>
  supabase
    .from('profiles')
    .select('id,full_name,role,is_active,rights:user_permissions(module,level)')
    .order('full_name')
    .returns<Account[]>()

export const saveAccount = (id: string, row: { full_name: string; role: Role; is_active: boolean }) =>
  supabase.from('profiles').update(row).eq('id', id)

/** Gives a page right, or (level null) takes it away. */
export const setRight = (userId: string, module: Module, level: Level | null) =>
  level
    ? supabase.from('user_permissions').upsert({ user_id: userId, module, level })
    : supabase.from('user_permissions').delete().eq('user_id', userId).eq('module', module)

export type NewAccount = { full_name: string; email: string; password: string; role: Role }

/** What is wrong with the new account form, or null when it can be sent. */
export function newAccountProblem(a: NewAccount): string | null {
  if (!a.full_name.trim()) return 'اكتب الاسم'
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email.trim())) return 'اكتب إيميل صحيح'
  if (a.password.length < 8) return 'كلمة السر لازم 8 حروف أو أرقام على الأقل'
  return null
}

const CREATE_ERRORS: Record<string, string> = {
  email_exists: 'الإيميل ده عنده حساب قبل كده',
  forbidden: 'مش مسموحلك تعمل الحساب ده',
  invalid_email: 'اكتب إيميل صحيح',
  weak_password: 'كلمة السر لازم 8 حروف أو أرقام على الأقل',
}

/** Makes the account through the create-user function. Returns an error message, or null when it worked. */
export async function createAccount(a: NewAccount): Promise<string | null> {
  const { error } = await supabase.functions.invoke('create-user', {
    body: { ...a, email: a.email.trim().toLowerCase(), full_name: a.full_name.trim() },
  })
  if (!error) return null
  let code = ''
  try {
    code = ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error ?? ''
  } catch {
    code = ''
  }
  return CREATE_ERRORS[code] ?? 'ما اتعملش الحساب، جرّب تاني'
}
