import { useRef, useState, type FormEvent, type ChangeEvent } from 'react'
import { Camera, User, KeyRound, Loader2, Check } from 'lucide-react'
import { AppShell, Card, Avatar } from '../components/AppShell'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { NavItem } from '../components/AppShell'

const roleTitle: Record<string, string> = { admin: 'Admin', librarian: 'Librarian', patron: 'Patron' }

export default function Profile({ nav }: { nav: NavItem[] }) {
  const { profile, refreshProfile } = useAuth()
  const { push } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)

  const [uploading, setUploading] = useState(false)
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [savingDetails, setSavingDetails] = useState(false)

  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [savingPw, setSavingPw] = useState(false)

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !profile) return
    if (!file.type.startsWith('image/')) {
      push('error', 'Please choose an image file')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      push('error', 'Image must be smaller than 3MB')
      return
    }
    setUploading(true)
    try {
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${profile.id}/avatar.${ext}`
      const { error: uploadErr } = await supabase.storage.from('avatars').upload(path, file, {
        upsert: true,
        cacheControl: '3600',
      })
      if (uploadErr) throw uploadErr

      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path)
      // Cache-bust so the new image shows immediately even though the path
      // (and therefore URL) is identical to any previous upload.
      const url = `${pub.publicUrl}?t=${Date.now()}`

      const { error: updateErr } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id)
      if (updateErr) throw updateErr

      await refreshProfile()
      push('success', 'Profile picture updated')
    } catch (err) {
      push('error', err instanceof Error ? err.message : 'Could not upload image')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const saveDetails = async (e: FormEvent) => {
    e.preventDefault()
    if (!profile) return
    if (!fullName.trim()) {
      push('error', 'Full name cannot be empty')
      return
    }
    setSavingDetails(true)
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', profile.id)
    setSavingDetails(false)
    if (error) push('error', error.message)
    else {
      push('success', 'Profile updated')
      refreshProfile()
    }
  }

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    if (!profile) return
    if (newPw.length < 8) {
      push('error', 'New password must be at least 8 characters')
      return
    }
    if (newPw !== confirmPw) {
      push('error', 'New passwords do not match')
      return
    }
    setSavingPw(true)
    // Re-authenticate with the current password first — supabase-js's
    // updateUser() doesn't require this on an active session, but skipping
    // it would let anyone with a stolen/open session change the password
    // without knowing it, locking the real owner out.
    const { error: reauthErr } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: currentPw,
    })
    if (reauthErr) {
      setSavingPw(false)
      push('error', 'Current password is incorrect')
      return
    }
    const { error } = await supabase.auth.updateUser({ password: newPw })
    setSavingPw(false)
    if (error) push('error', error.message)
    else {
      push('success', 'Password changed')
      setCurrentPw('')
      setNewPw('')
      setConfirmPw('')
    }
  }

  return (
    <AppShell nav={nav} title={roleTitle[profile?.role ?? ''] ?? ''}>
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-[var(--primary-soft)] w-10 h-10 flex items-center justify-center">
          <User size={18} className="text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold font-display">My Profile</h1>
          <p className="text-sm text-[var(--text-muted)]">Manage your picture, details, and password.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6 max-w-3xl">
        <Card>
          <div className="font-medium mb-4">Profile picture</div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar url={profile?.avatar_url} name={profile?.full_name} size={72} />
              {uploading && (
                <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
                  <Loader2 size={20} className="text-white animate-spin" />
                </div>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] text-sm font-medium px-3.5 py-2 hover:bg-[var(--surface-2)] transition-colors disabled:opacity-60"
              >
                <Camera size={14} /> {uploading ? 'Uploading...' : 'Change picture'}
              </button>
              <div className="text-xs text-[var(--text-muted)] mt-2">JPG or PNG, up to 3MB.</div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="font-medium mb-4">Account details</div>
          <form onSubmit={saveDetails} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Full name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Email</label>
              <input
                value={profile?.email ?? ''}
                disabled
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text-muted)] cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Index / Staff ID</label>
              <input
                value={profile?.index_number ?? '—'}
                disabled
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text-muted)] cursor-not-allowed"
              />
            </div>
            <button
              type="submit"
              disabled={savingDetails}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60"
            >
              {savingDetails ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              {savingDetails ? 'Saving...' : 'Save changes'}
            </button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center gap-2 font-medium mb-4">
            <KeyRound size={16} className="text-[var(--primary)]" /> Change password
          </div>
          <form onSubmit={changePassword} className="grid grid-cols-1 md:grid-cols-3 gap-3 max-w-2xl">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Current password</label>
              <input
                type="password"
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">New password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Confirm new password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="md:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--primary)] text-white text-sm font-medium px-4 py-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60 w-fit"
            >
              {savingPw ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
              {savingPw ? 'Updating...' : 'Update password'}
            </button>
          </form>
        </Card>
      </div>
    </AppShell>
  )
}
