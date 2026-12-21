import { cors, reply, serviceClient, staffCaller } from '../_shared/staff.ts'

// Admin and owner manage another person of their own factory:
//   reset_password: sets a temporary password, makes the person choose their own at next sign-in, and (sign_out) ends
//                   every session they have open;
//   delete:         removes the account for good, unless it is named on a record (then it can only be stopped).
// An owner never touches an admin, and nobody touches their own account here.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)
  const me = await staffCaller(req)
  if (me instanceof Response) return me

  let body: { action?: string; id?: string; password?: string; sign_out?: boolean }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  if (body.action !== 'reset_password' && body.action !== 'delete') return reply({ error: 'bad_request' }, 400)

  const admin = serviceClient()
  const { data: target } = await admin
    .from('profiles')
    .select('id,role,company_id')
    .eq('id', body.id ?? '')
    .maybeSingle()
  if (!target || target.company_id !== me.company_id) return reply({ error: 'not_found' }, 404)
  if (target.id === me.id || (target.role === 'admin' && me.role !== 'admin')) return reply({ error: 'forbidden' }, 403)

  if (body.action === 'delete') {
    const { error } = await admin.rpc('delete_account', { p_user: target.id })
    if (!error) return reply({ ok: true })
    return /has records/.test(error.message)
      ? reply({ error: 'has_records' }, 409)
      : reply({ error: 'delete_failed' }, 500)
  }

  const password = body.password ?? ''
  if (password.length < 8) return reply({ error: 'weak_password' }, 400)
  // the flag first: if the password step fails, the person is only asked to choose a new password, never left with a
  // temporary one that works without that
  const flagged = await admin.from('profiles').update({ must_change_password: true }).eq('id', target.id)
  if (flagged.error) return reply({ error: 'reset_failed' }, 500)
  const changed = await admin.auth.admin.updateUserById(target.id, { password })
  if (changed.error) return reply({ error: 'reset_failed' }, 500)
  if (body.sign_out === true) {
    const ended = await admin.rpc('end_user_sessions', { p_user: target.id })
    if (ended.error) return reply({ error: 'sessions_failed' }, 500)
  }
  return reply({ ok: true })
})
