import { resizeToWebp } from './avatar'
import { escapeLike } from './search'
import { supabase } from './supabase'

const avatarPath = (userId: string) => `${userId}/avatar.webp`

/**
 * The link to someone's profile picture, or null if they have none. Pictures always live in our own
 * storage at a fixed place, so a profile can never make other people's browsers load an outside site.
 */
export function avatarUrl(userId: string, updatedAt: string | null | undefined): string | null {
  if (!updatedAt) return null
  const { data } = supabase.storage.from('avatars').getPublicUrl(avatarPath(userId))
  // The file name never changes, so add a version to make browsers fetch a new picture.
  return `${data.publicUrl}?v=${new Date(updatedAt).getTime() || 1}`
}

export async function getProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('id, username, display_name, avatar_updated_at').eq('id', userId).single()
  if (error) throw error
  return data
}

/** Looks a person up by username, ignoring case. Null if there is nobody by that name. */
export async function getProfileByUsername(username: string) {
  if (!/^[A-Za-z0-9_]{3,30}$/.test(username)) return null
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_updated_at, created_at')
    .ilike('username', escapeLike(username))
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function updateProfile(userId: string, values: { username: string; displayName: string }) {
  const { error } = await supabase
    .from('profiles')
    .update({ username: values.username, display_name: values.displayName.trim() })
    .eq('id', userId)
  if (error) {
    if (error.code === '23505') throw new Error('That username is taken')
    throw error
  }
}

export async function uploadAvatar(userId: string, file: File): Promise<void> {
  const blob = await resizeToWebp(file)
  const { error } = await supabase.storage.from('avatars').upload(avatarPath(userId), blob, { upsert: true, contentType: 'image/webp' })
  if (error) throw error
  const { error: updateError } = await supabase.from('profiles').update({ avatar_updated_at: new Date().toISOString() }).eq('id', userId)
  if (updateError) throw updateError
}

export async function removeAvatar(userId: string) {
  const { error } = await supabase.storage.from('avatars').remove([avatarPath(userId)])
  if (error) throw error
  const { error: updateError } = await supabase.from('profiles').update({ avatar_updated_at: null }).eq('id', userId)
  if (updateError) throw updateError
}

/** Permanently deletes the signed-in user's account and everything they made, then signs out. */
export async function deleteAccount(userId: string) {
  // Best effort: the picture is removed first because it cannot be reached once the account is gone.
  await supabase.storage.from('avatars').remove([avatarPath(userId)])
  const { error } = await supabase.rpc('delete_account')
  if (error) throw error
  // The account no longer exists, so only this browser's copy of the session needs clearing.
  await supabase.auth.signOut({ scope: 'local' })
}
