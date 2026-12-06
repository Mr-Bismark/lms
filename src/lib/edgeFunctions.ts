import { supabase } from './supabase'

export interface AdminInviteResponse {
  email?: string
  role?: string
  action_link?: string | null
  deleted?: boolean
  error?: string
}

// Wraps supabase.functions.invoke('admin-invite', ...) with error messages
// that actually point at the fix. The raw SDK error for an undeployed (or
// misconfigured) function is just "Failed to send a request to the Edge
// Function" — that's a transport-level failure, not something the function's
// own code produced, so no amount of fixing index.ts changes it. It means
// one of:
//   1. The function has never been deployed to this project
//      → supabase functions deploy admin-invite
//   2. It's deployed but SUPABASE_SERVICE_ROLE_KEY isn't set as a secret
//      (Supabase sets this automatically, but double check via
//      `supabase secrets list`)
//   3. VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in the deployed frontend
//      point at a different project than the one the function is deployed to
export async function invokeAdminInvite(body: Record<string, unknown>): Promise<AdminInviteResponse> {
  try {
    const { data, error } = await supabase.functions.invoke('admin-invite', { body })
    if (error) {
      const serverMessage = (data as { error?: string } | null)?.error
      if (serverMessage) throw new Error(serverMessage)
      const raw = error.message || ''
      if (/failed to send a request|failed to fetch|networkerror/i.test(raw)) {
        throw new Error(
          "Couldn't reach the admin-invite function. It likely hasn't been deployed yet — run " +
            '"supabase functions deploy admin-invite" from the project, then try again.'
        )
      }
      throw new Error(raw || 'Request to admin-invite failed')
    }
    if (data?.error) throw new Error(data.error)
    return data as AdminInviteResponse
  } catch (err) {
    if (err instanceof Error) throw err
    throw new Error('Unexpected error contacting admin-invite')
  }
}
