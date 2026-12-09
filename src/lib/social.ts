import { supabase } from './supabase'

/** Thrown when the database's slow-down guard refuses something done too often. */
export class TooFastError extends Error {
  constructor() {
    super('That is a lot in a short time. Wait a minute and try again.')
    this.name = 'TooFastError'
  }
}

/** Turns a database error into the one to show; the slow-down guard gets its own message. */
export function friendly(error: { code?: string; message: string }): Error {
  return error.code === 'WT429' ? new TooFastError() : new Error(error.message)
}

// ---------- Likes ----------

export async function getLikes(tripId: string, userId: string | undefined) {
  const total = supabase.from('trip_likes').select('trip_id', { count: 'exact', head: true }).eq('trip_id', tripId)
  const mine = userId ? supabase.from('trip_likes').select('trip_id', { count: 'exact', head: true }).eq('trip_id', tripId).eq('user_id', userId) : null
  const [t, m] = await Promise.all([total, mine])
  if (t.error) throw t.error
  if (m?.error) throw m.error
  return { count: t.count ?? 0, liked: (m?.count ?? 0) > 0 }
}

export async function setLiked(tripId: string, userId: string, liked: boolean): Promise<void> {
  if (liked) {
    const { error } = await supabase.from('trip_likes').insert({ trip_id: tripId })
    // 23505 = already liked (for example from another tab); that is the result we wanted anyway.
    if (error && error.code !== '23505') throw error
  } else {
    const { error } = await supabase.from('trip_likes').delete().eq('trip_id', tripId).eq('user_id', userId)
    if (error) throw error
  }
}

// ---------- Comments ----------

export const COMMENT_MAX = 1000

export async function listComments(tripId: string) {
  const { data, error } = await supabase
    .from('trip_comments')
    .select('id, body, created_at, user_id, profiles!trip_comments_user_id_fkey(username, display_name, avatar_updated_at)')
    .eq('trip_id', tripId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(200)
  if (error) throw error
  return data
}

export type TripComment = Awaited<ReturnType<typeof listComments>>[number]

export async function addComment(tripId: string, body: string): Promise<void> {
  const { error } = await supabase.from('trip_comments').insert({ trip_id: tripId, body: body.trim() })
  if (error) throw friendly(error)
}

export async function deleteComment(id: number): Promise<void> {
  const { error } = await supabase.from('trip_comments').delete().eq('id', id)
  if (error) throw error
}
