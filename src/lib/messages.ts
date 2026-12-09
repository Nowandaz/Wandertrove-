import { friendly } from './social'
import { supabase } from './supabase'

export const MESSAGE_MAX = 2000
export const THREAD_PAGE = 50

export async function listConversations() {
  const { data, error } = await supabase.rpc('list_conversations')
  if (error) throw error
  return data
}

export type Conversation = Awaited<ReturnType<typeof listConversations>>[number]

/** The latest messages between me and one other person, oldest first. hasMore says whether earlier ones exist. */
export async function listMessages(me: string, other: string, limit = THREAD_PAGE) {
  const { data, error } = await supabase
    .from('messages')
    .select('id, sender_id, recipient_id, body, trip_id, created_at, read_at, trips!messages_trip_id_fkey(id, name, start_date, end_date, is_public, locations!trips_location_id_fkey(name))')
    .or(`and(sender_id.eq.${me},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me})`)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit + 1)
  if (error) throw error
  return { messages: data.slice(0, limit).reverse(), hasMore: data.length > limit }
}

export type Message = Awaited<ReturnType<typeof listMessages>>['messages'][number]

export async function sendMessage(recipient: string, body: string, tripId?: string | null): Promise<void> {
  const { error } = await supabase.from('messages').insert({ recipient_id: recipient, body: body.trim(), trip_id: tripId ?? null })
  if (error) {
    // 42501 = the database refused: we are not connected (any more).
    if (error.code === '42501') throw new Error('You can only message people you are connected with.')
    throw friendly(error)
  }
}

/** Unsend one of my own messages. If it carried a private trip, the other person can no longer open that trip. */
export async function deleteMessage(id: number): Promise<void> {
  const { error } = await supabase.from('messages').delete().eq('id', id)
  if (error) throw error
}

export async function markConversationRead(other: string): Promise<void> {
  const { error } = await supabase.rpc('mark_conversation_read', { p_other: other })
  if (error) throw error
}

export async function countUnread(me: string): Promise<number> {
  const { count, error } = await supabase.from('messages').select('id', { count: 'exact', head: true }).eq('recipient_id', me).is('read_at', null)
  if (error) throw error
  return count ?? 0
}
