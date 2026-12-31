import { supabase } from '../supabase'
import type { Level, Module, Role } from './permissions'

export type Account = {
  id: string
  full_name: string | null
  role: Role
  is_active: boolean
  sees_prices: boolean
  rights: { module: Module; level: Level }[]
}

/** Every person of the factory with their page rights, by name. */
export const fetchAccounts = () =>
  supabase
    .from('profiles')
    .select('id,full_name,role,is_active,sees_prices,rights:user_permissions(module,level)')
    .order('full_name')
    .returns<Account[]>()

export const saveAccount = (
  id: string,
  row: { full_name: string; role: Role; is_active: boolean; sees_prices: boolean },
) => supabase.from('profiles').update(row).eq('id', id)

/** Gives a page right, or (level null) takes it away. */
export const setRight = (userId: string, module: Module, level: Level | null) =>
  level
    ? supabase.from('user_permissions').upsert({ user_id: userId, module, level })
    : supabase.from('user_permissions').delete().eq('user_id', userId).eq('module', module)

export type NewAccount = { full_name: string; email: string; password: string; role: Role }

/** What is wrong with a temporary password, or null when it can be used. */
export const passwordProblem = (password: string) =>
  password.length < 8 ? 'كلمة السر لازم 8 حروف أو أرقام على الأقل' : null

/** What is wrong with the new account form, or null when it can be sent. */
export function newAccountProblem(a: NewAccount): string | null {
  if (!a.full_name.trim()) return 'اكتب الاسم'
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a.email.trim())) return 'اكتب إيميل صحيح'
  return passwordProblem(a.password)
}

const CREATE_ERRORS: Record<string, string> = {
  email_exists: 'الإيميل ده عنده حساب قبل كده',
  forbidden: 'مش مسموحلك تعمل الحساب ده',
  invalid_email: 'اكتب إيميل صحيح',
  weak_password: 'كلمة السر لازم 8 حروف أو أرقام على الأقل',
}

const MANAGE_ERRORS: Record<string, string> = {
  forbidden: 'مش مسموحلك تعمل ده في الحساب ده',
  not_found: 'الحساب ده مش موجود',
  weak_password: 'كلمة السر لازم 8 حروف أو أرقام على الأقل',
  has_records: 'الحساب ده اتسجّل باسمه عروض أو عملاء أو تعديلات، فمينفعش يتمسح. عطّله بدل المسح.',
  sessions_failed: 'كلمة السر اتغيّرت، بس ما قدرناش نطرده من جلسته المفتوحة',
}

/** Calls an account function. Returns the reason's code, '' when it worked, or 'other' when it failed some other way. */
async function callFunction(name: string, body: object): Promise<string> {
  const { error } = await supabase.functions.invoke(name, { body })
  if (!error) return ''
  try {
    return ((await (error as { context?: Response }).context?.json()) as { error?: string })?.error ?? 'other'
  } catch {
    return 'other'
  }
}

/** Makes the account through the create-user function. Returns an error message, or null when it worked. */
export async function createAccount(a: NewAccount): Promise<string | null> {
  const code = await callFunction('create-user', {
    ...a,
    email: a.email.trim().toLowerCase(),
    full_name: a.full_name.trim(),
  })
  return code === '' ? null : (CREATE_ERRORS[code] ?? 'ما اتعملش الحساب، جرّب تاني')
}

/**
 * Sets a temporary password for another person: they must choose their own at next sign-in, and (signOut) any session
 * they have open is ended. Returns an error message, or null when it worked.
 */
export async function resetPassword(id: string, password: string, signOut: boolean): Promise<string | null> {
  const code = await callFunction('manage-user', { action: 'reset_password', id, password, sign_out: signOut })
  return code === '' ? null : (MANAGE_ERRORS[code] ?? 'ما اتغيّرتش كلمة السر، جرّب تاني')
}

/** Deletes another person's account for good. Refused (with the reason) if it is named on any record. */
export async function deleteAccount(id: string): Promise<string | null> {
  const code = await callFunction('manage-user', { action: 'delete', id })
  return code === '' ? null : (MANAGE_ERRORS[code] ?? 'ما اتمسحش الحساب، جرّب تاني')
}
