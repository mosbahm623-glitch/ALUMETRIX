/** The pages a user can be given rights on. The database accepts exactly these names. */
export const MODULES = [
  { id: 'customers', label: 'العملاء' },
  { id: 'materials', label: 'الخامات والأسعار' },
  { id: 'quotes', label: 'عروض الأسعار' },
] as const

export type Module = (typeof MODULES)[number]['id']
export type Level = 'view' | 'edit'
export type Permissions = Partial<Record<Module, Level>>
export type Role = 'admin' | 'owner' | 'user'

export const ROLE_LABEL: Record<Role, string> = { admin: 'أدمن', owner: 'مالك', user: 'مستخدم' }

/** May this person open (view) or change (edit) the page? Admin and owner may do both everywhere. */
export function allows(role: Role | null, permissions: Permissions, module: Module, level: Level = 'view') {
  if (role === 'admin' || role === 'owner') return true
  if (role !== 'user') return false
  const granted = permissions[module]
  return level === 'view' ? granted === 'view' || granted === 'edit' : granted === 'edit'
}
