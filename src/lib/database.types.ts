// Matches supabase/migrations/ (0001 to 0005).
// Once your Supabase project exists, replace this file with the generated version:
//   npx supabase gen types typescript --project-id <your-ref> > src/lib/database.types.ts

export type StopType = 'fuel' | 'food' | 'sleep' | 'sight' | 'other'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; username: string; display_name: string; avatar_url: string | null; created_at: string }
        Insert: { id: string; username: string; display_name: string; avatar_url?: string | null; created_at?: string }
        Update: { username?: string; display_name?: string; avatar_url?: string | null }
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
        Row: { id: number; trip_id: string; position: number; name: string; type: StopType; lat: number | null; lng: number | null }
        Insert: { trip_id: string; position: number; name: string; type: StopType; lat?: number | null; lng?: number | null }
        Update: { position?: number; name?: string; type?: StopType; lat?: number | null; lng?: number | null }
        Relationships: [
          { foreignKeyName: 'stop_points_trip_id_fkey'; columns: ['trip_id']; referencedRelation: 'trips'; referencedColumns: ['id'] },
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
          p_stops?: { name: string; type: StopType; lat?: number | null; lng?: number | null }[]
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
          p_stops?: { name: string; type: StopType; lat?: number | null; lng?: number | null }[]
        }
        Returns: undefined
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
