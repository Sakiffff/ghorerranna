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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_finance_config: {
        Row: {
          commission_pct: number
          id: boolean
          platform_bkash_number: string
          platform_fee: number
          updated_at: string
        }
        Insert: {
          commission_pct?: number
          id?: boolean
          platform_bkash_number?: string
          platform_fee?: number
          updated_at?: string
        }
        Update: {
          commission_pct?: number
          id?: boolean
          platform_bkash_number?: string
          platform_fee?: number
          updated_at?: string
        }
        Relationships: []
      }
      catering_requests: {
        Row: {
          admin_notes: string | null
          assigned_chef_id: string | null
          budget_per_person: number | null
          contact_phone: string | null
          created_at: string
          cuisine: string | null
          customer_id: string
          event_date: string
          event_type: string
          guests_bucket: string
          id: string
          location: string
          notes: string | null
          status: Database["public"]["Enums"]["catering_request_status"]
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          assigned_chef_id?: string | null
          budget_per_person?: number | null
          contact_phone?: string | null
          created_at?: string
          cuisine?: string | null
          customer_id: string
          event_date: string
          event_type: string
          guests_bucket: string
          id?: string
          location: string
          notes?: string | null
          status?: Database["public"]["Enums"]["catering_request_status"]
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          assigned_chef_id?: string | null
          budget_per_person?: number | null
          contact_phone?: string | null
          created_at?: string
          cuisine?: string | null
          customer_id?: string
          event_date?: string
          event_type?: string
          guests_bucket?: string
          id?: string
          location?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["catering_request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catering_requests_assigned_chef_id_fkey"
            columns: ["assigned_chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catering_requests_assigned_chef_id_fkey"
            columns: ["assigned_chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      chef_catering_config: {
        Row: {
          chef_id: string
          created_at: string
          description: string | null
          dish_id: string
          enabled: boolean
          id: string
          max_guests: number | null
          min_guests: number | null
          notice_hours: number | null
          price_per_person: number | null
          updated_at: string
        }
        Insert: {
          chef_id: string
          created_at?: string
          description?: string | null
          dish_id: string
          enabled?: boolean
          id?: string
          max_guests?: number | null
          min_guests?: number | null
          notice_hours?: number | null
          price_per_person?: number | null
          updated_at?: string
        }
        Update: {
          chef_id?: string
          created_at?: string
          description?: string | null
          dish_id?: string
          enabled?: boolean
          id?: string
          max_guests?: number | null
          min_guests?: number | null
          notice_hours?: number | null
          price_per_person?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chef_catering_config_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_catering_config_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_catering_config_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: true
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      chef_catering_items: {
        Row: {
          active: boolean
          chef_id: string
          created_at: string
          description: string | null
          dish_id: string | null
          id: string
          min_days_notice: number
          min_people: number
          photo_url: string | null
          price_per_person: number | null
          side_items: Json
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          chef_id: string
          created_at?: string
          description?: string | null
          dish_id?: string | null
          id?: string
          min_days_notice?: number
          min_people?: number
          photo_url?: string | null
          price_per_person?: number | null
          side_items?: Json
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          chef_id?: string
          created_at?: string
          description?: string | null
          dish_id?: string | null
          id?: string
          min_days_notice?: number
          min_people?: number
          photo_url?: string | null
          price_per_person?: number | null
          side_items?: Json
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chef_catering_items_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_catering_items_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_catering_items_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      chef_meal_plan_config: {
        Row: {
          chef_id: string
          created_at: string
          daily_capacity: number | null
          days_of_week: number[]
          delivery_areas: string[]
          delivery_times: string[]
          dish_id: string
          enabled: boolean
          id: string
          max_subscribers: number | null
          meal_types: string[]
          min_duration_days: number | null
          notes: string | null
          price_per_meal: number | null
          updated_at: string
        }
        Insert: {
          chef_id: string
          created_at?: string
          daily_capacity?: number | null
          days_of_week?: number[]
          delivery_areas?: string[]
          delivery_times?: string[]
          dish_id: string
          enabled?: boolean
          id?: string
          max_subscribers?: number | null
          meal_types?: string[]
          min_duration_days?: number | null
          notes?: string | null
          price_per_meal?: number | null
          updated_at?: string
        }
        Update: {
          chef_id?: string
          created_at?: string
          daily_capacity?: number | null
          days_of_week?: number[]
          delivery_areas?: string[]
          delivery_times?: string[]
          dish_id?: string
          enabled?: boolean
          id?: string
          max_subscribers?: number | null
          meal_types?: string[]
          min_duration_days?: number | null
          notes?: string | null
          price_per_meal?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chef_meal_plan_config_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_meal_plan_config_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_meal_plan_config_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: true
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      chef_meal_plans: {
        Row: {
          active: boolean
          chef_id: string
          created_at: string
          cuisine: string | null
          description: string
          duration_days: number
          id: string
          items: Json
          photo_url: string | null
          price_total: number
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          chef_id: string
          created_at?: string
          cuisine?: string | null
          description: string
          duration_days?: number
          id?: string
          items?: Json
          photo_url?: string | null
          price_total: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          chef_id?: string
          created_at?: string
          cuisine?: string | null
          description?: string
          duration_days?: number
          id?: string
          items?: Json
          photo_url?: string | null
          price_total?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chef_meal_plans_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chef_meal_plans_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      chef_payout_requests: {
        Row: {
          admin_notes: string | null
          amount: number
          bkash_number: string
          bkash_trx_id: string | null
          chef_id: string
          id: string
          paid_at: string | null
          paid_by: string | null
          requested_at: string
          status: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          bkash_number: string
          bkash_trx_id?: string | null
          chef_id: string
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          requested_at?: string
          status?: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          bkash_number?: string
          bkash_trx_id?: string | null
          chef_id?: string
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      chef_payouts: {
        Row: {
          bkash_trx_id: string | null
          chef_id: string
          gross_amount: number
          group_id: string
          id: string
          net_amount: number
          notes: string | null
          paid_at: string
          paid_by: string
          platform_fee: number
        }
        Insert: {
          bkash_trx_id?: string | null
          chef_id: string
          gross_amount: number
          group_id: string
          id?: string
          net_amount: number
          notes?: string | null
          paid_at?: string
          paid_by: string
          platform_fee: number
        }
        Update: {
          bkash_trx_id?: string | null
          chef_id?: string
          gross_amount?: number
          group_id?: string
          id?: string
          net_amount?: number
          notes?: string | null
          paid_at?: string
          paid_by?: string
          platform_fee?: number
        }
        Relationships: []
      }
      chefs: {
        Row: {
          address: string | null
          area: string
          banner_url: string | null
          bio: string | null
          bkash_number: string | null
          categories: string[]
          chef_type: string
          close_time: string | null
          contact_facebook: string | null
          contact_phone: string | null
          created_at: string
          created_by: string | null
          delivery_mode: string
          disabled: boolean
          founding_rank: number | null
          founding_share_code: string | null
          founding_shared_at: string | null
          founding_unlocked: boolean
          founding_unlocked_at: string | null
          id: string
          lat: number | null
          lng: number | null
          name: string
          open_time: string | null
          order_cutoff_time: string | null
          own_delivery_fee: number
          own_free_delivery_above: number | null
          photo_url: string | null
          rating: number
          rating_count: number
          referral_code: string | null
          referral_code_used: string | null
          referred_by: string | null
          reward_marked_at: string | null
          reward_marked_by: string | null
          reward_status: string
          updated_at: string
          user_id: string | null
          valid_referral_count: number
          verified: boolean
        }
        Insert: {
          address?: string | null
          area: string
          banner_url?: string | null
          bio?: string | null
          bkash_number?: string | null
          categories?: string[]
          chef_type?: string
          close_time?: string | null
          contact_facebook?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          delivery_mode?: string
          disabled?: boolean
          founding_rank?: number | null
          founding_share_code?: string | null
          founding_shared_at?: string | null
          founding_unlocked?: boolean
          founding_unlocked_at?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          open_time?: string | null
          order_cutoff_time?: string | null
          own_delivery_fee?: number
          own_free_delivery_above?: number | null
          photo_url?: string | null
          rating?: number
          rating_count?: number
          referral_code?: string | null
          referral_code_used?: string | null
          referred_by?: string | null
          reward_marked_at?: string | null
          reward_marked_by?: string | null
          reward_status?: string
          updated_at?: string
          user_id?: string | null
          valid_referral_count?: number
          verified?: boolean
        }
        Update: {
          address?: string | null
          area?: string
          banner_url?: string | null
          bio?: string | null
          bkash_number?: string | null
          categories?: string[]
          chef_type?: string
          close_time?: string | null
          contact_facebook?: string | null
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          delivery_mode?: string
          disabled?: boolean
          founding_rank?: number | null
          founding_share_code?: string | null
          founding_shared_at?: string | null
          founding_unlocked?: boolean
          founding_unlocked_at?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          open_time?: string | null
          order_cutoff_time?: string | null
          own_delivery_fee?: number
          own_free_delivery_above?: number | null
          photo_url?: string | null
          rating?: number
          rating_count?: number
          referral_code?: string | null
          referral_code_used?: string | null
          referred_by?: string | null
          reward_marked_at?: string | null
          reward_marked_by?: string | null
          reward_status?: string
          updated_at?: string
          user_id?: string | null
          valid_referral_count?: number
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "chefs_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chefs_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_avatars: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          id: string
          image_url: string
          label: string
          min_orders: number
          requires_chef: boolean
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          image_url: string
          label?: string
          min_orders?: number
          requires_chef?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string
          label?: string
          min_orders?: number
          requires_chef?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      customer_addresses: {
        Row: {
          area: string
          created_at: string
          house: string | null
          id: string
          is_default: boolean
          label: string
          landmark: string | null
          lat: number | null
          lng: number | null
          phone: string | null
          road: string | null
          user_id: string
        }
        Insert: {
          area: string
          created_at?: string
          house?: string | null
          id?: string
          is_default?: boolean
          label?: string
          landmark?: string | null
          lat?: number | null
          lng?: number | null
          phone?: string | null
          road?: string | null
          user_id: string
        }
        Update: {
          area?: string
          created_at?: string
          house?: string | null
          id?: string
          is_default?: boolean
          label?: string
          landmark?: string | null
          lat?: number | null
          lng?: number | null
          phone?: string | null
          road?: string | null
          user_id?: string
        }
        Relationships: []
      }
      customer_promos: {
        Row: {
          code: string
          id: string
          issued_at: string
          used_at: string | null
          used_order_id: string | null
          user_id: string
        }
        Insert: {
          code: string
          id?: string
          issued_at?: string
          used_at?: string | null
          used_order_id?: string | null
          user_id: string
        }
        Update: {
          code?: string
          id?: string
          issued_at?: string
          used_at?: string | null
          used_order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_promos_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "promo_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      daily_meal_orders: {
        Row: {
          address_lat: number | null
          address_lng: number | null
          auto_renew: boolean
          bkash_sender_number: string | null
          bkash_trx_id: string | null
          chef_id: string
          contact_bkash: string | null
          contact_phone: string
          created_at: string
          customer_id: string
          delivery_address: string
          duration_days: number
          end_date: string
          id: string
          notes: string | null
          payment_status: string
          payment_submitted_at: string | null
          payment_verified_at: string | null
          payment_verified_by: string | null
          plan_description: string
          plan_id: string | null
          plan_title: string
          preferred_days: string[]
          preferred_time: string | null
          price_total: number
          released_at: string | null
          renew_notified_at: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          address_lat?: number | null
          address_lng?: number | null
          auto_renew?: boolean
          bkash_sender_number?: string | null
          bkash_trx_id?: string | null
          chef_id: string
          contact_bkash?: string | null
          contact_phone: string
          created_at?: string
          customer_id: string
          delivery_address: string
          duration_days?: number
          end_date: string
          id?: string
          notes?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          plan_description: string
          plan_id?: string | null
          plan_title: string
          preferred_days?: string[]
          preferred_time?: string | null
          price_total: number
          released_at?: string | null
          renew_notified_at?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          address_lat?: number | null
          address_lng?: number | null
          auto_renew?: boolean
          bkash_sender_number?: string | null
          bkash_trx_id?: string | null
          chef_id?: string
          contact_bkash?: string | null
          contact_phone?: string
          created_at?: string
          customer_id?: string
          delivery_address?: string
          duration_days?: number
          end_date?: string
          id?: string
          notes?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          plan_description?: string
          plan_id?: string | null
          plan_title?: string
          preferred_days?: string[]
          preferred_time?: string | null
          price_total?: number
          released_at?: string | null
          renew_notified_at?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_meal_orders_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_meal_orders_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_meal_orders_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "chef_meal_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_pricing_config: {
        Row: {
          base_bands: Json
          batch_bonus_per_extra: number
          effort_bonus_long: number
          effort_bonus_mid: number
          id: string
          max_service_min: number
          nearby_radius_km: number
          singleton: boolean
          speed_bonus_max: number
          surge_busy: number
          surge_cap: number
          surge_very_busy: number
          updated_at: string
          weather_heavy: number
          weather_light: number
          weather_medium: number
        }
        Insert: {
          base_bands?: Json
          batch_bonus_per_extra?: number
          effort_bonus_long?: number
          effort_bonus_mid?: number
          id?: string
          max_service_min?: number
          nearby_radius_km?: number
          singleton?: boolean
          speed_bonus_max?: number
          surge_busy?: number
          surge_cap?: number
          surge_very_busy?: number
          updated_at?: string
          weather_heavy?: number
          weather_light?: number
          weather_medium?: number
        }
        Update: {
          base_bands?: Json
          batch_bonus_per_extra?: number
          effort_bonus_long?: number
          effort_bonus_mid?: number
          id?: string
          max_service_min?: number
          nearby_radius_km?: number
          singleton?: boolean
          speed_bonus_max?: number
          surge_busy?: number
          surge_cap?: number
          surge_very_busy?: number
          updated_at?: string
          weather_heavy?: number
          weather_light?: number
          weather_medium?: number
        }
        Relationships: []
      }
      discover_claims: {
        Row: {
          admin_notes: string | null
          chef_id: string
          created_at: string
          email: string
          id: string
          name: string
          phone: string
          proof_note: string | null
          proof_url: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          admin_notes?: string | null
          chef_id: string
          created_at?: string
          email: string
          id?: string
          name: string
          phone: string
          proof_note?: string | null
          proof_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          chef_id?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          proof_note?: string | null
          proof_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discover_claims_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discover_claims_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      discover_events: {
        Row: {
          chef_id: string | null
          created_at: string
          dish_id: string | null
          event: string
          id: string
          user_id: string | null
        }
        Insert: {
          chef_id?: string | null
          created_at?: string
          dish_id?: string | null
          event: string
          id?: string
          user_id?: string | null
        }
        Update: {
          chef_id?: string | null
          created_at?: string
          dish_id?: string | null
          event?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discover_events_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discover_events_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discover_events_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      discover_orders: {
        Row: {
          address: string
          admin_note: string | null
          cancelled_at: string | null
          chef_id: string
          confirmed_at: string | null
          created_at: string
          customer_id: string
          customer_name: string
          delivered_at: string | null
          delivery_charge: number | null
          dish_id: string | null
          dish_name: string
          eta_text: string | null
          food_total: number | null
          id: string
          notes: string | null
          phone: string
          photo_url: string | null
          preferred_time: string | null
          qty: number
          request_group_id: string | null
          status: string
          unit_price: number | null
          updated_at: string
        }
        Insert: {
          address: string
          admin_note?: string | null
          cancelled_at?: string | null
          chef_id: string
          confirmed_at?: string | null
          created_at?: string
          customer_id: string
          customer_name: string
          delivered_at?: string | null
          delivery_charge?: number | null
          dish_id?: string | null
          dish_name: string
          eta_text?: string | null
          food_total?: number | null
          id?: string
          notes?: string | null
          phone: string
          photo_url?: string | null
          preferred_time?: string | null
          qty?: number
          request_group_id?: string | null
          status?: string
          unit_price?: number | null
          updated_at?: string
        }
        Update: {
          address?: string
          admin_note?: string | null
          cancelled_at?: string | null
          chef_id?: string
          confirmed_at?: string | null
          created_at?: string
          customer_id?: string
          customer_name?: string
          delivered_at?: string | null
          delivery_charge?: number | null
          dish_id?: string | null
          dish_name?: string
          eta_text?: string | null
          food_total?: number | null
          id?: string
          notes?: string | null
          phone?: string
          photo_url?: string | null
          preferred_time?: string | null
          qty?: number
          request_group_id?: string | null
          status?: string
          unit_price?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discover_orders_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discover_orders_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discover_orders_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_messages: {
        Row: {
          body: string
          chef_id: string
          created_at: string
          customer_id: string
          dish_id: string
          id: string
          sender_id: string
          sender_role: string
        }
        Insert: {
          body: string
          chef_id: string
          created_at?: string
          customer_id: string
          dish_id: string
          id?: string
          sender_id: string
          sender_role: string
        }
        Update: {
          body?: string
          chef_id?: string
          created_at?: string
          customer_id?: string
          dish_id?: string
          id?: string
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "dish_messages_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dish_messages_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dish_messages_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      dish_offers: {
        Row: {
          active: boolean
          chef_id: string
          created_at: string
          dish_id: string
          expires_at: string
          id: string
          offer_price: number
          original_price: number
          starts_at: string
        }
        Insert: {
          active?: boolean
          chef_id: string
          created_at?: string
          dish_id: string
          expires_at: string
          id?: string
          offer_price: number
          original_price: number
          starts_at?: string
        }
        Update: {
          active?: boolean
          chef_id?: string
          created_at?: string
          dish_id?: string
          expires_at?: string
          id?: string
          offer_price?: number
          original_price?: number
          starts_at?: string
        }
        Relationships: []
      }
      dishes: {
        Row: {
          allergens: string[]
          chef_id: string
          created_at: string
          cuisine: string | null
          daily_stock: number | null
          description: string | null
          dietary_tags: string[]
          id: string
          is_available: boolean
          meal_collection: string | null
          meal_collection_confidence: number | null
          meal_collection_source: string | null
          meal_type: string | null
          name: string
          photo_url: string | null
          prep_time_minutes: number | null
          price: number
          serving_size: string | null
        }
        Insert: {
          allergens?: string[]
          chef_id: string
          created_at?: string
          cuisine?: string | null
          daily_stock?: number | null
          description?: string | null
          dietary_tags?: string[]
          id?: string
          is_available?: boolean
          meal_collection?: string | null
          meal_collection_confidence?: number | null
          meal_collection_source?: string | null
          meal_type?: string | null
          name: string
          photo_url?: string | null
          prep_time_minutes?: number | null
          price: number
          serving_size?: string | null
        }
        Update: {
          allergens?: string[]
          chef_id?: string
          created_at?: string
          cuisine?: string | null
          daily_stock?: number | null
          description?: string | null
          dietary_tags?: string[]
          id?: string
          is_available?: boolean
          meal_collection?: string | null
          meal_collection_confidence?: number | null
          meal_collection_source?: string | null
          meal_type?: string | null
          name?: string
          photo_url?: string | null
          prep_time_minutes?: number | null
          price?: number
          serving_size?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dishes_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dishes_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          admin_notes: string | null
          admin_replied_at: string | null
          admin_reply: string | null
          contact_phone: string | null
          created_at: string
          customer_id: string
          description: string
          id: string
          order_id: string | null
          status: string
          subject: string
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          admin_replied_at?: string | null
          admin_reply?: string | null
          contact_phone?: string | null
          created_at?: string
          customer_id: string
          description: string
          id?: string
          order_id?: string | null
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          admin_replied_at?: string | null
          admin_reply?: string | null
          contact_phone?: string | null
          created_at?: string
          customer_id?: string
          description?: string
          id?: string
          order_id?: string | null
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      favorites: {
        Row: {
          created_at: string
          dish_id: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dish_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dish_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      founding_share_visits: {
        Row: {
          chef_id: string
          created_at: string
          fingerprint: string
          id: string
          ip_hash: string | null
          user_agent: string | null
        }
        Insert: {
          chef_id: string
          created_at?: string
          fingerprint: string
          id?: string
          ip_hash?: string | null
          user_agent?: string | null
        }
        Update: {
          chef_id?: string
          created_at?: string
          fingerprint?: string
          id?: string
          ip_hash?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "founding_share_visits_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "founding_share_visits_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_deliveries: {
        Row: {
          created_at: string
          delivery_time: string
          id: string
          notes: string | null
          order_id: string | null
          scheduled_for: string
          status: Database["public"]["Enums"]["meal_plan_delivery_status"]
          subscription_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          delivery_time: string
          id?: string
          notes?: string | null
          order_id?: string | null
          scheduled_for: string
          status?: Database["public"]["Enums"]["meal_plan_delivery_status"]
          subscription_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_time?: string
          id?: string
          notes?: string | null
          order_id?: string | null
          scheduled_for?: string
          status?: Database["public"]["Enums"]["meal_plan_delivery_status"]
          subscription_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_deliveries_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "meal_plan_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_requests: {
        Row: {
          admin_notes: string | null
          assigned_chef_id: string | null
          contact_phone: string | null
          created_at: string
          cuisine: string | null
          customer_id: string
          days_per_week: number
          delivery_address: string
          id: string
          meal_type: string
          monthly_budget: number | null
          notes: string | null
          people: number
          start_date: string
          status: Database["public"]["Enums"]["meal_plan_request_status"]
          updated_at: string
        }
        Insert: {
          admin_notes?: string | null
          assigned_chef_id?: string | null
          contact_phone?: string | null
          created_at?: string
          cuisine?: string | null
          customer_id: string
          days_per_week: number
          delivery_address: string
          id?: string
          meal_type: string
          monthly_budget?: number | null
          notes?: string | null
          people: number
          start_date: string
          status?: Database["public"]["Enums"]["meal_plan_request_status"]
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          assigned_chef_id?: string | null
          contact_phone?: string | null
          created_at?: string
          cuisine?: string | null
          customer_id?: string
          days_per_week?: number
          delivery_address?: string
          id?: string
          meal_type?: string
          monthly_budget?: number | null
          notes?: string | null
          people?: number
          start_date?: string
          status?: Database["public"]["Enums"]["meal_plan_request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_requests_assigned_chef_id_fkey"
            columns: ["assigned_chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_requests_assigned_chef_id_fkey"
            columns: ["assigned_chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plan_subscriptions: {
        Row: {
          cancelled_at: string | null
          chef_id: string
          created_at: string
          customer_id: string
          days_of_week: number[]
          delivery_address: string
          delivery_lat: number | null
          delivery_lng: number | null
          delivery_time: string
          dish_id: string | null
          end_date: string
          id: string
          meal_types: string[]
          notes: string | null
          paused_at: string | null
          people: number
          price_per_day: number
          resumed_at: string | null
          start_date: string
          status: Database["public"]["Enums"]["meal_plan_subscription_status"]
          updated_at: string
        }
        Insert: {
          cancelled_at?: string | null
          chef_id: string
          created_at?: string
          customer_id: string
          days_of_week?: number[]
          delivery_address: string
          delivery_lat?: number | null
          delivery_lng?: number | null
          delivery_time: string
          dish_id?: string | null
          end_date: string
          id?: string
          meal_types?: string[]
          notes?: string | null
          paused_at?: string | null
          people?: number
          price_per_day?: number
          resumed_at?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["meal_plan_subscription_status"]
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          chef_id?: string
          created_at?: string
          customer_id?: string
          days_of_week?: number[]
          delivery_address?: string
          delivery_lat?: number | null
          delivery_lng?: number | null
          delivery_time?: string
          dish_id?: string | null
          end_date?: string
          id?: string
          meal_types?: string[]
          notes?: string | null
          paused_at?: string | null
          people?: number
          price_per_day?: number
          resumed_at?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["meal_plan_subscription_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plan_subscriptions_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_subscriptions_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plan_subscriptions_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_preferences: {
        Row: {
          breakfast_end: string | null
          breakfast_last_sent_date: string | null
          breakfast_lead_minutes: number
          breakfast_start: string | null
          created_at: string
          dinner_end: string | null
          dinner_last_sent_date: string | null
          dinner_lead_minutes: number
          dinner_start: string | null
          enabled: boolean
          lunch_end: string | null
          lunch_last_sent_date: string | null
          lunch_lead_minutes: number
          lunch_start: string | null
          timezone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          breakfast_end?: string | null
          breakfast_last_sent_date?: string | null
          breakfast_lead_minutes?: number
          breakfast_start?: string | null
          created_at?: string
          dinner_end?: string | null
          dinner_last_sent_date?: string | null
          dinner_lead_minutes?: number
          dinner_start?: string | null
          enabled?: boolean
          lunch_end?: string | null
          lunch_last_sent_date?: string | null
          lunch_lead_minutes?: number
          lunch_start?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          breakfast_end?: string | null
          breakfast_last_sent_date?: string | null
          breakfast_lead_minutes?: number
          breakfast_start?: string | null
          created_at?: string
          dinner_end?: string | null
          dinner_last_sent_date?: string | null
          dinner_lead_minutes?: number
          dinner_start?: string | null
          enabled?: boolean
          lunch_end?: string | null
          lunch_last_sent_date?: string | null
          lunch_lead_minutes?: number
          lunch_start?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          link: string | null
          read: boolean
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          link?: string | null
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      order_groups: {
        Row: {
          batch_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          chef_earning: number
          chef_id: string
          courier_lat: number | null
          courier_lng: number | null
          courier_name: string | null
          courier_phone: string | null
          courier_updated_at: string | null
          courier_vehicle: string | null
          delivered_at: string | null
          delivery_otp: string
          id: string
          offer_expires_at: string | null
          offer_round: number
          offered_to: string[]
          order_id: string
          pandago_order_id: string | null
          pandago_status: string | null
          pandago_tracking_link: string | null
          picked_up_at: string | null
          rider_earning: number
          rider_hidden_at: string | null
          rider_id: string | null
          selected_rider_type: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          updated_at: string
        }
        Insert: {
          batch_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          chef_earning?: number
          chef_id: string
          courier_lat?: number | null
          courier_lng?: number | null
          courier_name?: string | null
          courier_phone?: string | null
          courier_updated_at?: string | null
          courier_vehicle?: string | null
          delivered_at?: string | null
          delivery_otp?: string
          id?: string
          offer_expires_at?: string | null
          offer_round?: number
          offered_to?: string[]
          order_id: string
          pandago_order_id?: string | null
          pandago_status?: string | null
          pandago_tracking_link?: string | null
          picked_up_at?: string | null
          rider_earning?: number
          rider_hidden_at?: string | null
          rider_id?: string | null
          selected_rider_type?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          updated_at?: string
        }
        Update: {
          batch_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          chef_earning?: number
          chef_id?: string
          courier_lat?: number | null
          courier_lng?: number | null
          courier_name?: string | null
          courier_phone?: string | null
          courier_updated_at?: string | null
          courier_vehicle?: string | null
          delivered_at?: string | null
          delivery_otp?: string
          id?: string
          offer_expires_at?: string | null
          offer_round?: number
          offered_to?: string[]
          order_id?: string
          pandago_order_id?: string | null
          pandago_status?: string | null
          pandago_tracking_link?: string | null
          picked_up_at?: string | null
          rider_earning?: number
          rider_hidden_at?: string | null
          rider_id?: string | null
          selected_rider_type?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_groups_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_groups_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_groups_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_groups_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "assigned_rider_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_groups_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          dish_id: string | null
          dish_name: string
          group_id: string
          id: string
          price: number
          qty: number
        }
        Insert: {
          dish_id?: string | null
          dish_name: string
          group_id: string
          id?: string
          price: number
          qty: number
        }
        Update: {
          dish_id?: string | null
          dish_name?: string
          group_id?: string
          id?: string
          price?: number
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_dish_id_fkey"
            columns: ["dish_id"]
            isOneToOne: false
            referencedRelation: "dishes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      order_messages: {
        Row: {
          body: string
          created_at: string
          group_id: string
          id: string
          sender_id: string
          sender_role: string
        }
        Insert: {
          body: string
          created_at?: string
          group_id: string
          id?: string
          sender_id: string
          sender_role: string
        }
        Update: {
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          sender_id?: string
          sender_role?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          address_area: string | null
          address_house: string | null
          address_landmark: string | null
          address_lat: number | null
          address_lng: number | null
          address_road: string | null
          bkash_sender_number: string | null
          bkash_trx_id: string | null
          created_at: string
          customer_id: string
          customer_name: string
          delivery_fee: number
          delivery_method: string
          delivery_mode: string | null
          discount: number
          expected_distance_km: number | null
          expected_duration_min: number | null
          id: string
          location: string
          payment_status: string
          payment_submitted_at: string | null
          payment_verified_at: string | null
          payment_verified_by: string | null
          phone: string | null
          platform_fee: number
          promo_code: string | null
          surge_multiplier: number
          total: number
          trx_id: string
          weather_fee: number
        }
        Insert: {
          address_area?: string | null
          address_house?: string | null
          address_landmark?: string | null
          address_lat?: number | null
          address_lng?: number | null
          address_road?: string | null
          bkash_sender_number?: string | null
          bkash_trx_id?: string | null
          created_at?: string
          customer_id: string
          customer_name: string
          delivery_fee?: number
          delivery_method?: string
          delivery_mode?: string | null
          discount?: number
          expected_distance_km?: number | null
          expected_duration_min?: number | null
          id?: string
          location: string
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          phone?: string | null
          platform_fee?: number
          promo_code?: string | null
          surge_multiplier?: number
          total: number
          trx_id: string
          weather_fee?: number
        }
        Update: {
          address_area?: string | null
          address_house?: string | null
          address_landmark?: string | null
          address_lat?: number | null
          address_lng?: number | null
          address_road?: string | null
          bkash_sender_number?: string | null
          bkash_trx_id?: string | null
          created_at?: string
          customer_id?: string
          customer_name?: string
          delivery_fee?: number
          delivery_method?: string
          delivery_mode?: string | null
          discount?: number
          expected_distance_km?: number | null
          expected_duration_min?: number | null
          id?: string
          location?: string
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          phone?: string | null
          platform_fee?: number
          promo_code?: string | null
          surge_multiplier?: number
          total?: number
          trx_id?: string
          weather_fee?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          phone: string | null
          referral_code: string | null
          referred_by: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          phone?: string | null
          referral_code?: string | null
          referred_by?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          referral_code?: string | null
          referred_by?: string | null
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          active: boolean
          amount: number
          code: string
          created_at: string
          description: string | null
          expires_at: string | null
          min_order: number
        }
        Insert: {
          active?: boolean
          amount: number
          code: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          min_order?: number
        }
        Update: {
          active?: boolean
          amount?: number
          code?: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          min_order?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          role: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          role?: string
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          role?: string
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          chef_id: string
          comment: string | null
          created_at: string
          customer_id: string
          group_id: string
          id: string
          rating: number
        }
        Insert: {
          chef_id: string
          comment?: string | null
          created_at?: string
          customer_id: string
          group_id: string
          id?: string
          rating: number
        }
        Update: {
          chef_id?: string
          comment?: string | null
          created_at?: string
          customer_id?: string
          group_id?: string
          id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_chef_id_fkey"
            columns: ["chef_id"]
            isOneToOne: false
            referencedRelation: "chefs_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_payouts: {
        Row: {
          admin_notes: string | null
          amount: number
          bkash_number: string
          bkash_trx_id: string | null
          id: string
          paid_at: string | null
          paid_by: string | null
          requested_at: string
          rider_id: string
          status: string
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          bkash_number: string
          bkash_trx_id?: string | null
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          requested_at?: string
          rider_id: string
          status?: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          bkash_number?: string
          bkash_trx_id?: string | null
          id?: string
          paid_at?: string | null
          paid_by?: string | null
          requested_at?: string
          rider_id?: string
          status?: string
        }
        Relationships: []
      }
      rider_reviews: {
        Row: {
          comment: string | null
          created_at: string
          customer_id: string
          group_id: string
          id: string
          rating: number
          rider_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          customer_id: string
          group_id: string
          id?: string
          rating: number
          rider_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          customer_id?: string
          group_id?: string
          id?: string
          rating?: number
          rider_id?: string
        }
        Relationships: []
      }
      rider_shifts: {
        Row: {
          created_at: string
          end_at: string
          id: string
          rider_id: string
          start_at: string
          status: string
          zone: string
        }
        Insert: {
          created_at?: string
          end_at: string
          id?: string
          rider_id: string
          start_at: string
          status?: string
          zone: string
        }
        Update: {
          created_at?: string
          end_at?: string
          id?: string
          rider_id?: string
          start_at?: string
          status?: string
          zone?: string
        }
        Relationships: []
      }
      riders: {
        Row: {
          bike_type: string | null
          created_at: string
          current_area: string | null
          current_lat: number | null
          current_lng: number | null
          deliveries_done: number
          gear_fund_collected: number
          gear_unlocked: boolean
          id: string
          is_online: boolean
          license_expiry: string | null
          name: string
          nid_back_url: string | null
          nid_expiry: string | null
          nid_front_url: string | null
          nid_number: string | null
          phone: string
          photo_url: string | null
          rating: number
          selfie_url: string | null
          service_zones: string[]
          tier: string
          updated_at: string
          user_id: string
          vehicle: string
          verified: boolean
          verified_at: string | null
          zone: string | null
        }
        Insert: {
          bike_type?: string | null
          created_at?: string
          current_area?: string | null
          current_lat?: number | null
          current_lng?: number | null
          deliveries_done?: number
          gear_fund_collected?: number
          gear_unlocked?: boolean
          id?: string
          is_online?: boolean
          license_expiry?: string | null
          name: string
          nid_back_url?: string | null
          nid_expiry?: string | null
          nid_front_url?: string | null
          nid_number?: string | null
          phone: string
          photo_url?: string | null
          rating?: number
          selfie_url?: string | null
          service_zones?: string[]
          tier?: string
          updated_at?: string
          user_id: string
          vehicle?: string
          verified?: boolean
          verified_at?: string | null
          zone?: string | null
        }
        Update: {
          bike_type?: string | null
          created_at?: string
          current_area?: string | null
          current_lat?: number | null
          current_lng?: number | null
          deliveries_done?: number
          gear_fund_collected?: number
          gear_unlocked?: boolean
          id?: string
          is_online?: boolean
          license_expiry?: string | null
          name?: string
          nid_back_url?: string | null
          nid_expiry?: string | null
          nid_front_url?: string | null
          nid_number?: string | null
          phone?: string
          photo_url?: string | null
          rating?: number
          selfie_url?: string | null
          service_zones?: string[]
          tier?: string
          updated_at?: string
          user_id?: string
          vehicle?: string
          verified?: boolean
          verified_at?: string | null
          zone?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      assigned_rider_public: {
        Row: {
          bike_type: string | null
          current_lat: number | null
          current_lng: number | null
          deliveries_done: number | null
          id: string | null
          is_online: boolean | null
          name: string | null
          phone: string | null
          photo_url: string | null
          rating: number | null
          tier: string | null
          user_id: string | null
          vehicle: string | null
          zone: string | null
        }
        Insert: {
          bike_type?: string | null
          current_lat?: number | null
          current_lng?: number | null
          deliveries_done?: number | null
          id?: string | null
          is_online?: boolean | null
          name?: string | null
          phone?: string | null
          photo_url?: string | null
          rating?: number | null
          tier?: string | null
          user_id?: string | null
          vehicle?: string | null
          zone?: string | null
        }
        Update: {
          bike_type?: string | null
          current_lat?: number | null
          current_lng?: number | null
          deliveries_done?: number | null
          id?: string | null
          is_online?: boolean | null
          name?: string | null
          phone?: string | null
          photo_url?: string | null
          rating?: number | null
          tier?: string | null
          user_id?: string | null
          vehicle?: string | null
          zone?: string | null
        }
        Relationships: []
      }
      chefs_public: {
        Row: {
          address: string | null
          area: string | null
          banner_url: string | null
          bio: string | null
          bkash_number: string | null
          categories: string[] | null
          chef_type: string | null
          close_time: string | null
          created_at: string | null
          delivery_mode: string | null
          disabled: boolean | null
          founding_rank: number | null
          founding_shared_at: string | null
          founding_unlocked: boolean | null
          founding_unlocked_at: string | null
          id: string | null
          lat: number | null
          lng: number | null
          name: string | null
          open_time: string | null
          order_cutoff_time: string | null
          own_delivery_fee: number | null
          own_free_delivery_above: number | null
          photo_url: string | null
          rating: number | null
          rating_count: number | null
          updated_at: string | null
          user_id: string | null
          verified: boolean | null
        }
        Insert: {
          address?: string | null
          area?: string | null
          banner_url?: string | null
          bio?: string | null
          bkash_number?: string | null
          categories?: string[] | null
          chef_type?: string | null
          close_time?: string | null
          created_at?: string | null
          delivery_mode?: string | null
          disabled?: boolean | null
          founding_rank?: number | null
          founding_shared_at?: string | null
          founding_unlocked?: boolean | null
          founding_unlocked_at?: string | null
          id?: string | null
          lat?: number | null
          lng?: number | null
          name?: string | null
          open_time?: string | null
          order_cutoff_time?: string | null
          own_delivery_fee?: number | null
          own_free_delivery_above?: number | null
          photo_url?: string | null
          rating?: number | null
          rating_count?: number | null
          updated_at?: string | null
          user_id?: string | null
          verified?: boolean | null
        }
        Update: {
          address?: string | null
          area?: string | null
          banner_url?: string | null
          bio?: string | null
          bkash_number?: string | null
          categories?: string[] | null
          chef_type?: string | null
          close_time?: string | null
          created_at?: string | null
          delivery_mode?: string | null
          disabled?: boolean | null
          founding_rank?: number | null
          founding_shared_at?: string | null
          founding_unlocked?: boolean | null
          founding_unlocked_at?: string | null
          id?: string | null
          lat?: number | null
          lng?: number | null
          name?: string | null
          open_time?: string | null
          order_cutoff_time?: string | null
          own_delivery_fee?: number | null
          own_free_delivery_above?: number | null
          photo_url?: string | null
          rating?: number | null
          rating_count?: number | null
          updated_at?: string | null
          user_id?: string | null
          verified?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_delete_user: { Args: { _user_id: string }; Returns: undefined }
      auth_email_status: {
        Args: { _email: string }
        Returns: {
          confirmed: boolean
          user_exists: boolean
        }[]
      }
      claim_founding_rank: {
        Args: { _chef_id: string }
        Returns: {
          message: string
          rank: number
          share_count: number
          unlocked: boolean
        }[]
      }
      complete_delivery: {
        Args: { _group_id: string; _otp: string }
        Returns: undefined
      }
      customer_mark_received: {
        Args: { _group_id: string }
        Returns: undefined
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      gen_founding_share_code: { Args: never; Returns: string }
      generate_chef_referral_code: { Args: { _name: string }; Returns: string }
      get_public_profiles: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          id: string
        }[]
      }
      get_reviews_for_chef: {
        Args: { _chef_id: string }
        Returns: {
          avatar_url: string
          chef_id: string
          comment: string
          created_at: string
          display_name: string
          id: string
          rating: number
        }[]
      }
      get_rider_reviews_for_rider: {
        Args: { _rider_id: string }
        Returns: {
          comment: string
          created_at: string
          display_name: string
          id: string
          rating: number
          rider_id: string
        }[]
      }
      guess_meal_collection: {
        Args: {
          _cuisine?: string
          _description?: string
          _meal_type?: string
          _name: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_chef_for_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
      is_customer_of_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
      mark_founding_shared: { Args: { _chef_id: string }; Returns: undefined }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      owns_chef: {
        Args: { _chef_id: string; _user_id: string }
        Returns: boolean
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      recompute_referrer_counts: {
        Args: { _referrer_id: string }
        Returns: undefined
      }
      rider_available_jobs: { Args: { _rider_id: string }; Returns: Json }
      rider_can_access_group: {
        Args: { _group_id: string; _user_id: string }
        Returns: boolean
      }
      rider_can_access_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
      user_can_see_rider: {
        Args: { _rider_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "customer" | "chef" | "admin" | "rider"
      catering_request_status:
        | "pending"
        | "reviewing"
        | "matched"
        | "completed"
        | "cancelled"
      ledger_entry_type: "credit" | "debit"
      meal_plan_delivery_status:
        | "scheduled"
        | "delivered"
        | "skipped"
        | "cancelled"
      meal_plan_request_status:
        | "pending"
        | "reviewing"
        | "matched"
        | "active"
        | "completed"
        | "cancelled"
      meal_plan_subscription_status:
        | "pending"
        | "active"
        | "paused"
        | "completed"
        | "cancelled"
      order_status:
        | "Placed"
        | "Cooking"
        | "On the way"
        | "Delivered"
        | "Cancelled"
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
    Enums: {
      app_role: ["customer", "chef", "admin", "rider"],
      catering_request_status: [
        "pending",
        "reviewing",
        "matched",
        "completed",
        "cancelled",
      ],
      ledger_entry_type: ["credit", "debit"],
      meal_plan_delivery_status: [
        "scheduled",
        "delivered",
        "skipped",
        "cancelled",
      ],
      meal_plan_request_status: [
        "pending",
        "reviewing",
        "matched",
        "active",
        "completed",
        "cancelled",
      ],
      meal_plan_subscription_status: [
        "pending",
        "active",
        "paused",
        "completed",
        "cancelled",
      ],
      order_status: [
        "Placed",
        "Cooking",
        "On the way",
        "Delivered",
        "Cancelled",
      ],
    },
  },
} as const
