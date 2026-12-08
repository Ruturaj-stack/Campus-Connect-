export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          institution_id: string | null
          target_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          institution_id?: string | null
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          institution_id?: string | null
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
        }
        Update: {
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      institutions: {
        Row: {
          approved_domains: string[]
          created_at: string
          id: string
          latitude: number | null
          longitude: number | null
          name: string
        }
        ComputedFields: never
        Insert: {
          approved_domains?: string[]
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
        }
        Update: {
          approved_domains?: string[]
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_profiles: {
        Row: {
          bio: string
          business_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          business_name?: string
          user_id: string
        }
        Update: {
          bio?: string
          business_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "owner_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          academic_year: string | null
          avatar_url: string | null
          calculator_preferences: NonNullable<Json>
          course: string | null
          created_at: string
          enrollment_number: string | null
          full_name: string
          id: string
          institution_id: string | null
          suspended: boolean
          updated_at: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          avatar_url?: string | null
          calculator_preferences?: NonNullable<Json>
          course?: string | null
          created_at?: string
          enrollment_number?: string | null
          full_name?: string
          id: string
          institution_id?: string | null
          suspended?: boolean
          updated_at?: string
          verification_status?: string
        }
        Update: {
          academic_year?: string | null
          avatar_url?: string | null
          calculator_preferences?: NonNullable<Json>
          course?: string | null
          created_at?: string
          enrollment_number?: string | null
          full_name?: string
          id?: string
          institution_id?: string | null
          suspended?: boolean
          updated_at?: string
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          ac: boolean
          amenities: string[]
          available_beds: number
          available_from: string | null
          created_at: string
          deposit: number
          description: string
          food: boolean
          furnished: boolean
          id: string
          institution_id: string | null
          latitude: number | null
          location: string
          longitude: number | null
          name: string
          owner_id: string
          rent: number
          rules: string
          status: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ac?: boolean
          amenities?: string[]
          available_beds?: number
          available_from?: string | null
          created_at?: string
          deposit?: number
          description?: string
          food?: boolean
          furnished?: boolean
          id?: string
          institution_id?: string | null
          latitude?: number | null
          location: string
          longitude?: number | null
          name: string
          owner_id: string
          rent: number
          rules?: string
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          ac?: boolean
          amenities?: string[]
          available_beds?: number
          available_from?: string | null
          created_at?: string
          deposit?: number
          description?: string
          food?: boolean
          furnished?: boolean
          id?: string
          institution_id?: string | null
          latitude?: number | null
          location?: string
          longitude?: number | null
          name?: string
          owner_id?: string
          rent?: number
          rules?: string
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      property_costs: {
        Row: {
          ac_extra_monthly: number
          brokerage_fee: number
          cleaning_monthly: number
          deposit_refundable: boolean
          distance_to_campus_km: number
          electricity_fixed_monthly: number
          electricity_mode: Database["public"]["Enums"]["electricity_mode"]
          electricity_rate_per_unit: number
          food_mode: Database["public"]["Enums"]["food_mode"]
          food_plans: NonNullable<Json>
          id: string
          laundry_mode: Database["public"]["Enums"]["laundry_mode"]
          laundry_monthly: number
          maintenance_monthly: number
          monthly_rent: number
          other_charges: NonNullable<Json>
          parking_monthly: number
          property_id: string
          security_deposit: number
          sharing_options: NonNullable<Json>
          updated_at: string
          water_mode: Database["public"]["Enums"]["water_mode"]
          water_monthly: number
          wifi_mode: Database["public"]["Enums"]["wifi_mode"]
          wifi_monthly: number
        }
        ComputedFields: never
        Insert: {
          ac_extra_monthly?: number
          brokerage_fee?: number
          cleaning_monthly?: number
          deposit_refundable?: boolean
          distance_to_campus_km?: number
          electricity_fixed_monthly?: number
          electricity_mode?: Database["public"]["Enums"]["electricity_mode"]
          electricity_rate_per_unit?: number
          food_mode?: Database["public"]["Enums"]["food_mode"]
          food_plans?: NonNullable<Json>
          id?: string
          laundry_mode?: Database["public"]["Enums"]["laundry_mode"]
          laundry_monthly?: number
          maintenance_monthly?: number
          monthly_rent?: number
          other_charges?: NonNullable<Json>
          parking_monthly?: number
          property_id: string
          security_deposit?: number
          sharing_options?: NonNullable<Json>
          updated_at?: string
          water_mode?: Database["public"]["Enums"]["water_mode"]
          water_monthly?: number
          wifi_mode?: Database["public"]["Enums"]["wifi_mode"]
          wifi_monthly?: number
        }
        Update: {
          ac_extra_monthly?: number
          brokerage_fee?: number
          cleaning_monthly?: number
          deposit_refundable?: boolean
          distance_to_campus_km?: number
          electricity_fixed_monthly?: number
          electricity_mode?: Database["public"]["Enums"]["electricity_mode"]
          electricity_rate_per_unit?: number
          food_mode?: Database["public"]["Enums"]["food_mode"]
          food_plans?: NonNullable<Json>
          id?: string
          laundry_mode?: Database["public"]["Enums"]["laundry_mode"]
          laundry_monthly?: number
          maintenance_monthly?: number
          monthly_rent?: number
          other_charges?: NonNullable<Json>
          parking_monthly?: number
          property_id?: string
          security_deposit?: number
          sharing_options?: NonNullable<Json>
          updated_at?: string
          water_mode?: Database["public"]["Enums"]["water_mode"]
          water_monthly?: number
          wifi_mode?: Database["public"]["Enums"]["wifi_mode"]
          wifi_monthly?: number
        }
        Relationships: [
          {
            foreignKeyName: "property_costs_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: true
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      property_enquiries: {
        Row: {
          created_at: string
          id: string
          message: string
          property_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string
          property_id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          property_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_enquiries_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_enquiries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      property_images: {
        Row: {
          id: string
          position: number
          property_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          position?: number
          property_id: string
          url: string
        }
        Update: {
          id?: string
          position?: number
          property_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_images_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          institution_id: string | null
          post_id: string | null
          property_id: string | null
          reason: string
          reported_user_id: string | null
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          institution_id?: string | null
          post_id?: string | null
          property_id?: string | null
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          institution_id?: string | null
          post_id?: string | null
          property_id?: string | null
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "room_sharing_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      room_sharing_posts: {
        Row: {
          available_from: string | null
          capacity: number
          created_at: string
          deposit: number
          description: string
          facilities: string[]
          id: string
          image_urls: string[]
          institution_id: string | null
          location: string
          preferences: string
          rent: number
          status: string
          total_rent: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_from?: string | null
          capacity?: number
          created_at?: string
          deposit?: number
          description?: string
          facilities?: string[]
          id?: string
          image_urls?: string[]
          institution_id?: string | null
          location: string
          preferences?: string
          rent: number
          status?: string
          total_rent?: number
          user_id: string
        }
        Update: {
          available_from?: string | null
          capacity?: number
          created_at?: string
          deposit?: number
          description?: string
          facilities?: string[]
          id?: string
          image_urls?: string[]
          institution_id?: string | null
          location?: string
          preferences?: string
          rent?: number
          status?: string
          total_rent?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_sharing_posts_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_sharing_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      roommate_requests: {
        Row: {
          created_at: string
          id: string
          post_id: string | null
          recipient_id: string
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id?: string | null
          recipient_id: string
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string | null
          recipient_id?: string
          sender_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "roommate_requests_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "room_sharing_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roommate_requests_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roommate_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          available_beds: number
          capacity: number
          id: string
          name: string
          property_id: string
          rent: number
        }
        ComputedFields: never
        Insert: {
          available_beds: number
          capacity: number
          id?: string
          name: string
          property_id: string
          rent: number
        }
        Update: {
          available_beds?: number
          capacity?: number
          id?: string
          name?: string
          property_id?: string
          rent?: number
        }
        Relationships: [
          {
            foreignKeyName: "rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_properties: {
        Row: {
          created_at: string
          property_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          property_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          property_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_properties_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_properties_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_profiles: {
        Row: {
          accommodation_type: string
          bio: string
          budget_max: number
          budget_min: number
          cleanliness: string
          discoverable: boolean
          food: string
          lifestyle: string
          move_in: string | null
          preferred_location: string
          sharing: string
          sleep_schedule: string
          smoking: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accommodation_type?: string
          bio?: string
          budget_max?: number
          budget_min?: number
          cleanliness?: string
          discoverable?: boolean
          food?: string
          lifestyle?: string
          move_in?: string | null
          preferred_location?: string
          sharing?: string
          sleep_schedule?: string
          smoking?: string
          user_id: string
        }
        Update: {
          accommodation_type?: string
          bio?: string
          budget_max?: number
          budget_min?: number
          cleanliness?: string
          discoverable?: boolean
          food?: string
          lifestyle?: string
          move_in?: string | null
          preferred_location?: string
          sharing?: string
          sleep_schedule?: string
          smoking?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_requests: {
        Row: {
          created_at: string
          document_path: string | null
          enrollment_number: string | null
          id: string
          institution_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_path?: string | null
          enrollment_number?: string | null
          id?: string
          institution_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_path?: string | null
          enrollment_number?: string | null
          id?: string
          institution_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      can_request_student: {
        Args: { post: string; target: string }
        Returns: boolean
      }
      choose_account: {
        Args: { account: Database["public"]["Enums"]["app_role"] }
        Returns: undefined
      }
      connection_blocked: { Args: { other_user: string }; Returns: boolean }
      connection_name: { Args: { cid: string }; Returns: string }
      discover_students: {
        Args: Record<PropertyKey, never>
        Returns: {
          academic_year: string
          avatar_url: string
          bio: string
          budget_max: number
          budget_min: number
          course: string
          food: string
          full_name: string
          lifestyle: string
          preferred_location: string
          sharing: string
          sleep_schedule: string
          user_id: string
        }[]
      }
      in_conversation: { Args: { cid: string }; Returns: boolean }
      is_admin: { Args: { inst: string }; Returns: boolean }
      moderate: {
        Args: { decision: string; target_id: string; target_table: string }
        Returns: undefined
      }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          conversation_id: string
          last_read_at: string
          name: string
        }[]
      }
      owner_name: { Args: { owner: string }; Returns: string }
      remove_listing: { Args: { property: string }; Returns: undefined }
      report_target_institution: { Args: { target: string }; Returns: string }
      resolve_report: { Args: { report_id: string }; Returns: undefined }
      respond_request: {
        Args: { decision: string; request_id: string }
        Returns: undefined
      }
      start_enquiry_chat: { Args: { enquiry_id: string }; Returns: string }
      submit_verification: { Args: { document?: string }; Returns: string }
      suspend_user: {
        Args: { suspend: boolean; target_user: string }
        Returns: undefined
      }
      update_institution: {
        Args: { inst: string; new_name: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "owner" | "college_admin" | "super_admin"
      electricity_mode: "included" | "fixed" | "per_unit" | "split_actual"
      food_mode: "not_available" | "included" | "optional"
      laundry_mode: "included" | "paid" | "self"
      water_mode: "included" | "fixed"
      wifi_mode: "included" | "fixed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "owner", "college_admin", "super_admin"],
      electricity_mode: ["included", "fixed", "per_unit", "split_actual"],
      food_mode: ["not_available", "included", "optional"],
      laundry_mode: ["included", "paid", "self"],
      water_mode: ["included", "fixed"],
      wifi_mode: ["included", "fixed"],
    },
  },
} as const
