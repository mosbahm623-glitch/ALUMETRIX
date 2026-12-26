import { supabase } from '../supabase'
import { textOrNull } from '../core/format'
import type { Item } from '../items/items'

export type System = {
  id: string
  family_id: string
  family_name: string
  name: string
  maker: string | null
  notes: string | null
  is_active: boolean
  item_count: number
}
export type SystemForm = { familyId: string; name: string; maker: string; notes: string; isActive: boolean }
type SystemRow = { family_id: string; name: string; maker: string | null; notes: string | null; is_active: boolean }

export const fetchSystems = () =>
  supabase
    .from('system_list')
    .select('id,family_id,family_name,name,maker,notes,is_active,item_count')
    .order('family_name')
    .order('name')
    .returns<System[]>()

/** The companies named on the systems, each once, for the filter. */
export const makersOf = (systems: Pick<System, 'maker'>[]) =>
  [...new Set(systems.flatMap((s) => s.maker ?? []))].sort((a, b) => a.localeCompare(b, 'ar'))

export const emptySystemForm = (s?: System): SystemForm => ({
  familyId: s?.family_id ?? '',
  name: s?.name ?? '',
  maker: s?.maker ?? '',
  notes: s?.notes ?? '',
  isActive: s?.is_active ?? true,
})

export function systemRow(form: SystemForm): { error: string } | { row: SystemRow } {
  const name = form.name.trim()
  if (!form.familyId) return { error: 'اختار نوع الخامة' }
  if (!name) return { error: 'اكتب اسم القطاع' }
  return {
    row: {
      family_id: form.familyId,
      name,
      maker: textOrNull(form.maker),
      notes: textOrNull(form.notes),
      is_active: form.isActive,
    },
  }
}

/** A new system (its id comes back), or (with id) a change to an existing one. */
export const saveSystem = (row: SystemRow, id?: string) =>
  id
    ? supabase.from('profile_systems').update(row).eq('id', id).select('id').single()
    : supabase.from('profile_systems').insert(row).select('id').single()

export type SystemItem = Item & { link_id: string; system_id: string; note: string | null }

/** The items of one system, with the price in force today. */
export const fetchSystemItems = (systemId: string) =>
  supabase
    .from('system_item_list')
    .select('*')
    .eq('system_id', systemId)
    .order('category_sort')
    .order('code')
    .returns<SystemItem[]>()

export const linkItem = (systemId: string, itemId: string) =>
  supabase.from('system_items').insert({ system_id: systemId, material_id: itemId })

export const unlinkItem = (linkId: string) => supabase.from('system_items').delete().eq('id', linkId)

/** Adds every item of the source system to the target (items already there stay); returns how many were added. */
export const copyItems = (targetId: string, sourceId: string) =>
  supabase.rpc('copy_system_items', { p_target: targetId, p_source: sourceId })
