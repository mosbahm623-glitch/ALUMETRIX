import { supabase } from '../supabase'
import { textOrNull } from '../core/format'

export type Customer = { id: string; name: string; phone: string | null; address: string | null; notes: string | null }
export type CustomerForm = { name: string; phone: string; address: string; notes: string }
type CustomerRow = { name: string; phone: string | null; address: string | null; notes: string | null }

export const fetchCustomers = () =>
  supabase.from('customers').select('id,name,phone,address,notes').order('name').returns<Customer[]>()

export const fetchCustomer = (id: string) =>
  supabase.from('customers').select('id,name,phone,address,notes').eq('id', id).returns<Customer[]>().maybeSingle()

/** The form as the database row, or an error message to show. */
export function customerRow(form: CustomerForm): { error: string } | { row: CustomerRow } {
  const name = form.name.trim()
  if (!name) return { error: 'اكتب اسم العميل' }
  return {
    row: { name, phone: textOrNull(form.phone), address: textOrNull(form.address), notes: textOrNull(form.notes) },
  }
}

/** A new customer, or (with id) a change to an existing one. */
export const saveCustomer = (row: CustomerRow, id?: string) =>
  id
    ? supabase.from('customers').update(row).eq('id', id).select('id').single()
    : supabase.from('customers').insert(row).select('id').single()

/** Fails (foreign key, code 23503) when the customer has quotes. */
export const deleteCustomer = (id: string) => supabase.from('customers').delete().eq('id', id).select('id').single()
