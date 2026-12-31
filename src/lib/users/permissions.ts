/** The pages a user can be given rights on. The database accepts exactly these names. */
export const MODULES = [
  { id: 'customers', label: 'العملاء' },
  { id: 'systems', label: 'الأنظمة والأصناف' },
  { id: 'quotes', label: 'عروض الأسعار' },
] as const

export type Module = (typeof MODULES)[number]['id']
export type Level = 'view' | 'edit'
export type Permissions = Partial<Record<Module, Level>>
export type Role = 'admin' | 'owner' | 'user'

export const ROLE_LABEL: Record<Role, string> = { admin: 'أدمن', owner: 'مالك', user: 'مستخدم' }

/** What a person sees of the materials: with their prices, or without any money. */
export const PRICES_LABEL = { with: 'الخامات بالأسعار', without: 'الخامات بس' } as const

/**
 * May this person open (view) or change (edit) the page? Admin and owner may do both everywhere. Changing a quote
 * needs seeing its prices.
 */
export function allows(
  role: Role | null,
  permissions: Permissions,
  module: Module,
  level: Level = 'view',
  seesPrices = true,
) {
  if (role === 'admin' || role === 'owner') return true
  if (role !== 'user') return false
  if (module === 'quotes' && level === 'edit' && !seesPrices) return false
  const granted = permissions[module]
  return level === 'view' ? granted === 'view' || granted === 'edit' : granted === 'edit'
}
