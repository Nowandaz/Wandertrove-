import { friendly } from './social'
import { supabase } from './supabase'

/** How the signed-in person stands with someone else. */
export type ConnectionState =
  | { kind: 'none' }
  | { kind: 'requested'; id: number } // I asked, they have not answered
  | { kind: 'incoming'; id: number } // they asked, I have not answered
  | { kind: 'connected'; id: number }

export async function getConnectionWith(me: string, other: string): Promise<ConnectionState> {
  const { data, error } = await supabase
    .from('connections')
    .select('id, requester_id, status')
    .or(`and(requester_id.eq.${me},addressee_id.eq.${other}),and(requester_id.eq.${other},addressee_id.eq.${me})`)
    .maybeSingle()
  if (error) throw error
  if (!data) return { kind: 'none' }
  if (data.status === 'accepted') return { kind: 'connected', id: data.id }
  return { kind: data.requester_id === me ? 'requested' : 'incoming', id: data.id }
}

export async function requestConnection(other: string): Promise<void> {
  const { error } = await supabase.from('connections').insert({ addressee_id: other })
  // 23505 = a connection or request between us already exists; the page reloads and shows it.
  if (error && error.code !== '23505') throw friendly(error)
}

export async function acceptConnection(id: number): Promise<void> {
  const { error } = await supabase.from('connections').update({ status: 'accepted' }).eq('id', id)
  if (error) throw error
}

/** Declines a request, cancels one I sent, or ends a connection. */
export async function removeConnection(id: number): Promise<void> {
  const { error } = await supabase.from('connections').delete().eq('id', id)
  if (error) throw error
}

export async function listConnections() {
  const { data, error } = await supabase.rpc('list_connections')
  if (error) throw error
  return data
}

export type Connection = Awaited<ReturnType<typeof listConnections>>[number]

/** How many people are waiting for me to answer their request. */
export async function countIncomingRequests(me: string): Promise<number> {
  const { count, error } = await supabase.from('connections').select('id', { count: 'exact', head: true }).eq('addressee_id', me).eq('status', 'pending')
  if (error) throw error
  return count ?? 0
}
