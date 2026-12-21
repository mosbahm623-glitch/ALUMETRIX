import { createClient } from 'npm:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
export const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export type Staff = { id: string; role: 'admin' | 'owner'; company_id: string }

/**
 * Who is calling: an active admin or owner who has already chosen their own password. The caller's own rights decide
 * (read through their token, so the database rules apply). Returns the person, or the reply to send back instead.
 */
export async function staffCaller(req: Request): Promise<Staff | Response> {
  const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: auth } = await caller.auth.getUser()
  if (!auth.user) return reply({ error: 'unauthorized' }, 401)
  const { data: me } = await caller
    .from('profiles')
    .select('role,is_active,must_change_password,company_id')
    .eq('id', auth.user.id)
    .maybeSingle()
  if (!me || !me.is_active || me.must_change_password || (me.role !== 'admin' && me.role !== 'owner')) {
    return reply({ error: 'forbidden' }, 403)
  }
  return { id: auth.user.id, role: me.role, company_id: me.company_id }
}

/** The client that can do what the app itself never may (service role). Only after staffCaller said yes. */
export const serviceClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
