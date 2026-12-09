import { isUuid } from './ids'
import { supabase } from './supabase'
import { escapeLike, pageRange } from './search'
import type { TripFormValues } from './schemas'

const TRIP_SELECT = '*, locations(name), profiles(username, display_name), stop_points(id, position, name, type, lat, lng)'

export async function listMyTrips(userId: string) {
  const { data, error } = await supabase
    .from('trips')
    .select('id, name, start_date, end_date, is_public, locations(name)')
    .eq('user_id', userId)
    .order('start_date', { ascending: false })
  if (error) throw error
  return data
}

export async function getTrip(id: string) {
  // A malformed id in the address bar is simply "not found", not a database error.
  if (!isUuid(id)) return null
  const { data, error } = await supabase.from('trips').select(TRIP_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  return { ...data, stop_points: [...data.stop_points].sort((a, b) => a.position - b.position) }
}

export type TripDetail = NonNullable<Awaited<ReturnType<typeof getTrip>>>

function toRpcArgs(v: TripFormValues) {
  return {
    p_name: v.name.trim(),
    p_location: v.location.trim(),
    p_start: v.startDate,
    p_end: v.endDate,
    p_notes: v.notes.trim() || null,
    p_is_public: v.isPublic,
    p_stops: v.stops.map((s) => ({ name: s.name.trim(), type: s.type, lat: s.lat, lng: s.lng })),
  }
}

export async function createTrip(values: TripFormValues): Promise<string> {
  const { data, error } = await supabase.rpc('create_trip', toRpcArgs(values))
  if (error) throw error
  return data
}

export async function updateTrip(id: string, values: TripFormValues): Promise<void> {
  const { error } = await supabase.rpc('update_trip', { p_trip_id: id, ...toRpcArgs(values) })
  if (error) throw error
}

export async function deleteTrip(id: string): Promise<void> {
  const { error } = await supabase.from('trips').delete().eq('id', id)
  if (error) throw error
}

export function tripToFormValues(t: TripDetail): TripFormValues {
  return {
    name: t.name,
    location: t.locations?.name ?? '',
    startDate: t.start_date,
    endDate: t.end_date,
    notes: t.notes ?? '',
    isPublic: t.is_public,
    stops: t.stop_points.map((s) => ({ name: s.name, type: s.type, lat: s.lat, lng: s.lng })),
  }
}

export async function setTripPublic(id: string, isPublic: boolean): Promise<void> {
  const { error } = await supabase.from('trips').update({ is_public: isPublic }).eq('id', id)
  if (error) throw error
}

export async function listPublicTrips({ query, page }: { query: string; page: number }) {
  const [from, to] = pageRange(page)
  let q = supabase
    .from('trips')
    .select('id, name, start_date, end_date, locations!inner(name), profiles(username, display_name, avatar_url)', { count: 'exact' })
    .eq('is_public', true) // without this, a logged-in user would also see their own private trips
  const term = query.trim()
  if (term) q = q.ilike('locations.name', `%${escapeLike(term)}%`)
  const { data, error, count } = await q.order('created_at', { ascending: false }).range(from, to)
  if (error) throw error
  return { trips: data, count: count ?? 0 }
}
