import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const ROLES = ['admin', 'owner', 'user']

// Makes an account in the caller's own factory. Only an active admin or owner may call it, and only an admin may
// make another admin. The password typed here is temporary: the person must choose their own at first sign-in.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  // the caller's own rights decide what they may do: read through their token, so the database rules apply
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: auth } = await caller.auth.getUser()
  if (!auth.user) return reply({ error: 'unauthorized' }, 401)
  const { data: me } = await caller
    .from('profiles')
    .select('role,is_active,must_change_password,company_id')
    .eq('id', auth.user.id)
    .maybeSingle()
  if (!me || !me.is_active || me.must_change_password || (me.role !== 'admin' && me.role !== 'owner')) return reply({ error: 'forbidden' }, 403)

  let body: { email?: string; password?: string; full_name?: string; role?: string }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  const email = (body.email ?? '').trim().toLowerCase()
  const password = body.password ?? ''
  const fullName = (body.full_name ?? '').trim()
  const role = body.role ?? 'user'
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply({ error: 'invalid_email' }, 400)
  if (password.length < 8) return reply({ error: 'weak_password' }, 400)
  if (!fullName) return reply({ error: 'name_required' }, 400)
  if (!ROLES.includes(role) || (role === 'admin' && me.role !== 'admin')) return reply({ error: 'forbidden' }, 403)

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const allow = await admin.rpc('allow_email', { p_email: email, p_company: me.company_id, p_role: role })
  if (allow.error) return reply({ error: 'email_exists' }, 409)

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })
  if (created.error || !created.data.user) {
    const exists = /already|registered|exists/i.test(created.error?.message ?? '')
    return reply({ error: exists ? 'email_exists' : 'create_failed' }, exists ? 409 : 500)
  }
  const saved = await admin.from('profiles').update({ must_change_password: true }).eq('id', created.data.user.id)
  if (saved.error) return reply({ error: 'create_failed' }, 500)
  return reply({ id: created.data.user.id })
})
