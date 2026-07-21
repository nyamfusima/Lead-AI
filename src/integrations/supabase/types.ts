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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      affiliates: {
        Row: {
          approved_at: string | null
          audience_size: string | null
          code: string
          commission_rate: number
          created_at: string
          dashboard_token: string
          email: string
          flat_bonus: number
          id: string
          name: string | null
          platform: string | null
          promotion_plan: string | null
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          audience_size?: string | null
          code: string
          commission_rate?: number
          created_at?: string
          dashboard_token?: string
          email: string
          flat_bonus?: number
          id?: string
          name?: string | null
          platform?: string | null
          promotion_plan?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          audience_size?: string | null
          code?: string
          commission_rate?: number
          created_at?: string
          dashboard_token?: string
          email?: string
          flat_bonus?: number
          id?: string
          name?: string | null
          platform?: string | null
          promotion_plan?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      affiliate_clicks: {
        Row: {
          affiliate_id: string | null
          code: string
          created_at: string
          id: string
          referrer_url: string | null
          user_agent: string | null
          visitor_id: string | null
        }
        Insert: {
          affiliate_id?: string | null
          code: string
          created_at?: string
          id?: string
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id?: string | null
        }
        Update: {
          affiliate_id?: string | null
          code?: string
          created_at?: string
          id?: string
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_clicks_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          code: string
          converted_at: string | null
          created_at: string
          id: string
          referred_email: string | null
          referred_user_id: string
          signed_up_at: string
          status: string
          updated_at: string
        }
        Insert: {
          affiliate_id: string
          code: string
          converted_at?: string | null
          created_at?: string
          id?: string
          referred_email?: string | null
          referred_user_id: string
          signed_up_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          affiliate_id?: string
          code?: string
          converted_at?: string | null
          created_at?: string
          id?: string
          referred_email?: string | null
          referred_user_id?: string
          signed_up_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_referrals_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          affiliate_referral_id: string | null
          amount: number
          created_at: string
          id: string
          reason: string | null
          type: string
        }
        Insert: {
          affiliate_id: string
          affiliate_referral_id?: string | null
          amount: number
          created_at?: string
          id?: string
          reason?: string | null
          type?: string
        }
        Update: {
          affiliate_id?: string
          affiliate_referral_id?: string | null
          amount?: number
          created_at?: string
          id?: string
          reason?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_clicks: {
        Row: {
          code: string
          created_at: string
          id: string
          referrer_id: string | null
          referrer_url: string | null
          user_agent: string | null
          visitor_id: string | null
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          referrer_id?: string | null
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          referrer_id?: string | null
          referrer_url?: string | null
          user_agent?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          converted_at: string | null
          created_at: string
          credit_amount: number
          discount_percent: number
          id: string
          referred_email: string | null
          referred_user_id: string
          referrer_id: string
          signed_up_at: string
          status: string
          trial_extension_days: number
          updated_at: string
        }
        Insert: {
          code: string
          converted_at?: string | null
          created_at?: string
          credit_amount?: number
          discount_percent?: number
          id?: string
          referred_email?: string | null
          referred_user_id: string
          referrer_id: string
          signed_up_at?: string
          status?: string
          trial_extension_days?: number
          updated_at?: string
        }
        Update: {
          code?: string
          converted_at?: string | null
          created_at?: string
          credit_amount?: number
          discount_percent?: number
          id?: string
          referred_email?: string | null
          referred_user_id?: string
          referrer_id?: string
          signed_up_at?: string
          status?: string
          trial_extension_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      referral_credits: {
        Row: {
          amount: number
          created_at: string
          id: string
          reason: string
          referral_id: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          reason?: string
          referral_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          reason?: string
          referral_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_credits_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          address: string | null
          business_name: string
          created_at: string
          email: string | null
          has_website: boolean
          id: string
          phone: string
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          address?: string | null
          business_name: string
          created_at?: string
          email?: string | null
          has_website?: boolean
          id?: string
          phone: string
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          address?: string | null
          business_name?: string
          created_at?: string
          email?: string | null
          has_website?: boolean
          id?: string
          phone?: string
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          is_admin: boolean
          plan: string
          referred_by: string | null
          signup_discount_percent: number
          trial_extension_days: number
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          is_admin?: boolean
          plan?: string
          referred_by?: string | null
          signup_discount_percent?: number
          trial_extension_days?: number
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          is_admin?: boolean
          plan?: string
          referred_by?: string | null
          signup_discount_percent?: number
          trial_extension_days?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_affiliates: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_set_affiliate_status: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      affiliate_dashboard: {
        Args: { p_token: string }
        Returns: Json
      }
      apply_affiliate: {
        Args: {
          p_name: string
          p_email: string
          p_platform?: string | null
          p_audience_size?: string | null
          p_promotion_plan?: string | null
        }
        Returns: Json
      }
      attribute_affiliate: {
        Args: { p_code: string }
        Returns: undefined
      }
      attribute_referral: {
        Args: { p_code: string }
        Returns: undefined
      }
      get_referral_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      track_affiliate_click: {
        Args: {
          p_code: string
          p_visitor_id?: string | null
          p_user_agent?: string | null
          p_referrer_url?: string | null
        }
        Returns: undefined
      }
      track_referral_click: {
        Args: {
          p_code: string
          p_visitor_id?: string | null
          p_user_agent?: string | null
          p_referrer_url?: string | null
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
