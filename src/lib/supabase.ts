import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

if (!url || !key) {
  // eslint-disable-next-line no-console
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env')
}

// Single client for the current logged-in user's session.
//
// NOTE: user provisioning no longer calls auth.signUp() from the browser
// (that used to force a client-side session switch, which is why an
// isolated `supabaseProvisioning` client used to exist here). Provisioning
// now goes through the `admin-invite` Supabase Edge Function, which runs
// server-side with the service-role key and never touches this client's
// session. See supabase/functions/admin-invite/index.ts.
export const supabase = createClient(url, key, {
  auth: {
    storageKey: 'lms-main-auth',
    persistSession: true,
    autoRefreshToken: true,
  },
})
