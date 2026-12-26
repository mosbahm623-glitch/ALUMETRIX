import { DoorOpen, FileText, Home, Layers, Package, Settings, UserCog, Users, type LucideIcon } from 'lucide-react'
import type { Module } from '../lib/users/permissions'

export type NavItem = {
  path: string
  label: string
  icon: LucideIcon
  module?: Module
  /** admin and owner only */
  staffOnly?: boolean
}

/** The side menu. An item with a module shows only to people who may view that page; staffOnly to admin and owner. */
export const NAV: NavItem[] = [
  { path: 'home', label: 'الرئيسية', icon: Home },
  { path: 'customers', label: 'العملاء', icon: Users, module: 'customers' },
  { path: 'systems', label: 'القطاعات', icon: Layers, module: 'systems' },
  { path: 'models', label: 'الموديلات', icon: DoorOpen, module: 'systems' },
  { path: 'items', label: 'الأصناف والأسعار', icon: Package, module: 'systems' },
  { path: 'quotes', label: 'عروض الأسعار', icon: FileText, module: 'quotes' },
  { path: 'users', label: 'المستخدمين', icon: UserCog, staffOnly: true },
  { path: 'settings', label: 'الإعدادات', icon: Settings, staffOnly: true },
]

type Access = { can: (module: Module) => boolean; isStaff: boolean }

/** May this person open the menu item? */
export const canOpen = (item: NavItem, { can, isStaff }: Access) =>
  (!item.staffOnly || isStaff) && (!item.module || can(item.module))
