// Matches supabase/migrations/ (0001 to 0007).
// Once your Supabase project exists, replace this file with the generated version:
//   npx supabase gen types typescript --project-id <your-ref> > src/lib/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type StopType = 'fuel' | 'food' | 'sleep' | 'sight' | 'other'

/** One stop as sent to create_trip / update_trip. */
export type StopInput = {
  name: string
  type: StopType
  lat?: number | null
  lng?: number | null
  stop_date?: string | null
  notes?: string | null
  url?: string | null
}

type StopRow = {
  id: number
  trip_id: string
  position: number
  name: string
  type: StopType
  lat: number | null
  lng: number | null
  stop_date: string | null
  notes: string | null
  url: string | null
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; username: string; display_name: string; avatar_updated_at: string | null; created_at: string }
        Insert: { id: string; username: string; display_name: string; avatar_updated_at?: string | null; created_at?: string }
        Update: { username?: string; display_name?: string; avatar_updated_at?: string | null }
        Relationships: []
      }
      locations: {
        Row: { id: number; name: string; created_at: string }
        Insert: { name: string }
        Update: never
        Relationships: []
      }
      trips: {
        Row: {
          id: string
          user_id: string
          location_id: number
          name: string
          start_date: string
          end_date: string
          notes: string | null
          is_public: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          user_id?: string
          location_id: number
          name: string
          start_date: string
          end_date: string
          notes?: string | null
          is_public?: boolean
        }
        Update: {
          location_id?: number
          name?: string
          start_date?: string
          end_date?: string
          notes?: string | null
          is_public?: boolean
        }
        Relationships: [
          { foreignKeyName: 'trips_location_id_fkey'; columns: ['location_id']; referencedRelation: 'locations'; referencedColumns: ['id'] },
          { foreignKeyName: 'trips_user_id_fkey'; columns: ['user_id']; referencedRelation: 'profiles'; referencedColumns: ['id'] },
        ]
      }
      stop_points: {
        Row: StopRow
        Insert: {
          trip_id: string
          position: number
          name: string
          type: StopType
          lat?: number | null
          lng?: number | null
          stop_date?: string | null
          notes?: string | null
          url?: string | null
        }
        Update: {
          position?: number
          name?: string
          type?: StopType
          lat?: number | null
          lng?: number | null
          stop_date?: string | null
          notes?: string | null
          url?: string | null
        }
        Relationships: [
          { foreignKeyName: 'stop_points_trip_id_fkey'; columns: ['trip_id']; referencedRelation: 'trips'; referencedColumns: ['id'] },
        ]
      }
      trip_shares: {
        Row: { trip_id: string; token: string; created_at: string }
        Insert: { trip_id: string }
        Update: never
        Relationships: [
          { foreignKeyName: 'trip_shares_trip_id_fkey'; columns: ['trip_id']; referencedRelation: 'trips'; referencedColumns: ['id'] },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      create_trip: {
        Args: {
          p_name: string
          p_location: string
          p_start: string
          p_end: string
          p_notes?: string | null
          p_is_public?: boolean
          p_stops?: StopInput[]
        }
        Returns: string
      }
      update_trip: {
        Args: {
          p_trip_id: string
          p_name: string
          p_location: string
          p_start: string
          p_end: string
          p_notes?: string | null
          p_is_public?: boolean
          p_stops?: StopInput[]
          p_expected_updated_at?: string | null
        }
        Returns: undefined
      }
      copy_trip: { Args: { p_trip_id: string; p_share_token?: string | null }; Returns: string }
      get_shared_trip: { Args: { p_token: string }; Returns: Json }
      delete_account: { Args: never; Returns: undefined }
      search_public_trips: {
        Args: {
          p_query?: string
          p_sort?: string
          p_from?: string | null
          p_to?: string | null
          p_username?: string | null
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          id: string
          name: string
          start_date: string
          end_date: string
          location_name: string
          user_id: string
          username: string
          display_name: string
          avatar_updated_at: string | null
          total_count: number
        }[]
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
