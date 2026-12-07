import { Home, Package, Users, type LucideIcon } from 'lucide-react'
import type { Module } from '../lib/users/permissions'

export type NavItem = { path: string; label: string; icon: LucideIcon; module?: Module }

/** The side menu. An item with a module shows only to people who may view that page. */
export const NAV: NavItem[] = [
  { path: 'home', label: 'الرئيسية', icon: Home },
  { path: 'customers', label: 'العملاء', icon: Users, module: 'customers' },
  { path: 'materials', label: 'الخامات والأسعار', icon: Package, module: 'materials' },
]
