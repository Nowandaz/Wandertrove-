import { resizeToWebp } from './avatar'
import { supabase } from './supabase'

export async function getProfile(userId: string) {
  const { data, error } = await supabase.from('profiles').select('id, username, display_name, avatar_url').eq('id', userId).single()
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

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const blob = await resizeToWebp(file)
  const path = `${userId}/avatar.webp`
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/webp' })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  // The file name never changes, so add a version to the link to make browsers fetch the new picture.
  const url = `${data.publicUrl}?v=${Date.now()}`
  const { error: updateError } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId)
  if (updateError) throw updateError
  return url
}

export async function removeAvatar(userId: string) {
  const { error } = await supabase.storage.from('avatars').remove([`${userId}/avatar.webp`])
  if (error) throw error
  const { error: updateError } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId)
  if (updateError) throw updateError
}
