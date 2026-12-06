// supabase/functions/admin-invite/index.ts
//
// WHY THIS EXISTS
// --------------------------------------------------------------------------
// The old flow generated a random password in the browser and called
// supabase.auth.signUp() with the *anon* key. Two problems with that:
//   1. The temporary password was shown to the admin (and had to be
//      manually relayed to the user) instead of the user setting their own.
//   2. It relies on Supabase's built-in email sender for confirmation,
//      which on the free tier is rate-limited to a handful of emails per
//      hour — provisioning a class list would blow through that instantly.
//
// This function fixes both:
//   - It runs with the SERVICE ROLE key, which only ever lives in Supabase's
//     server-side function environment (set as a project secret), never in
//     client code or git.
//   - It uses `admin.generateLink()` instead of `inviteUserByEmail()`. This
//     creates the user AND returns a one-time action link directly in the
//     API response — WITHOUT sending an email itself, so it is not subject
//     to the auth-email rate limit at all. The admin can copy that link and
//     hand it to the user however is convenient (email, WhatsApp, in
//     person). If you later configure a custom SMTP provider (see
//     README → Email deliverability), you can switch this to
//     inviteUserByEmail so Supabase sends the email automatically.
//
// DEPLOY: supabase functions deploy admin-invite
// The SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars are injected
// automatically by the Supabase platform — do not set them yourself, and
// never add SUPABASE_SERVICE_ROLE_KEY to any client-side .env file.
// --------------------------------------------------------------------------

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

type Role = 'admin' | 'librarian' | 'patron'

interface InviteBody {
  action: 'invite' | 'reset' | 'delete'
  email: string
  full_name?: string
  role?: Role
  index_number?: string | null
  redirect_to?: string
  user_id?: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return json({ error: 'Missing Authorization header' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    // Client scoped to the CALLER's JWT — used only to verify who is asking.
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user: caller },
    } = await callerClient.auth.getUser()

    if (!caller) return json({ error: 'Not authenticated' }, 401)

    const { data: callerProfile, error: profileErr } = await callerClient
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single()

    if (profileErr || callerProfile?.role !== 'admin') {
      return json({ error: 'Only admins may perform this action' }, 403)
    }

    // Service-role client — privileged operations only, never returned to client.
    const admin = createClient(supabaseUrl, serviceKey)

    const body = (await req.json()) as InviteBody

    // 'delete' is keyed by user_id, not email — handle it before the
    // email-required validation below.
    if (body.action === 'delete') {
      if (!body.user_id) return json({ error: 'user_id is required' }, 400)
      if (body.user_id === caller.id) return json({ error: 'You cannot delete your own account' }, 400)

      const { error: delErr } = await admin.auth.admin.deleteUser(body.user_id)
      if (delErr) return json({ error: delErr.message }, 400)

      // profiles row is removed automatically via `on delete cascade` from
      // auth.users, but log the event with the service client since the
      // profile (and therefore circulation_events' actor FK target) still
      // exists at the moment of the call above.
      await admin.from('circulation_events').insert({
        event_type: 'user_deleted',
        actor_id: caller.id,
        entity_type: 'profile',
        entity_id: body.user_id,
        metadata: {},
      })

      return json({ deleted: true })
    }

    const email = (body.email || '').trim().toLowerCase()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'A valid email is required' }, 400)
    }

    const origin = req.headers.get('origin') || body.redirect_to || ''
    const redirectTo = body.redirect_to || (origin ? `${origin}/reset-password` : undefined)

    if (body.action === 'invite') {
      const full_name = (body.full_name || '').trim()
      const role = body.role || 'patron'
      if (!full_name) return json({ error: 'Full name is required' }, 400)
      if (!['admin', 'librarian', 'patron'].includes(role)) {
        return json({ error: 'Role must be admin, librarian, or patron' }, 400)
      }

      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: 'invite',
        email,
        options: {
          data: { full_name, role, index_number: body.index_number || null },
          redirectTo,
        },
      })

      if (linkErr) {
        const msg = /already been registered|already exists/i.test(linkErr.message)
          ? 'A user with this email already exists.'
          : linkErr.message
        return json({ error: msg }, 409)
      }

      const newUserId = linkData.user?.id
      if (newUserId) {
        // The signup trigger always defaults new profiles to 'patron' — set
        // the real role/name here, server-side, with the service key.
        await admin
          .from('profiles')
          .update({
            role,
            full_name,
            index_number: body.index_number || null,
            invited_at: new Date().toISOString(),
          })
          .eq('id', newUserId)
      }

      return json({
        email,
        role,
        action_link: linkData.properties?.action_link ?? null,
      })
    }

    if (body.action === 'reset') {
      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: 'recovery',
        email,
        options: { redirectTo },
      })
      if (linkErr) return json({ error: linkErr.message }, 400)
      return json({ email, action_link: linkData.properties?.action_link ?? null })
    }

    return json({ error: 'Unknown action' }, 400)
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Unexpected error' }, 500)
  }
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
