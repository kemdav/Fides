export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type DatabaseCore = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      appointment_services: {
        Row: {
          addon_id: string | null;
          appointment_id: string;
          duration_minutes: number;
          id: string;
          item_name: string | null;
          line_type: string;
          package_id: string | null;
          price_cents: number;
          service_id: string | null;
          staff_id: string | null;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          addon_id?: string | null;
          appointment_id: string;
          duration_minutes: number;
          id?: string;
          item_name?: string | null;
          line_type?: string;
          package_id?: string | null;
          price_cents: number;
          service_id?: string | null;
          staff_id?: string | null;
          tenant_id: string;
        };
        Update: {
          addon_id?: string | null;
          appointment_id?: string;
          duration_minutes?: number;
          id?: string;
          item_name?: string | null;
          line_type?: string;
          package_id?: string | null;
          price_cents?: number;
          service_id?: string | null;
          staff_id?: string | null;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "appointment_services_addon_fkey";
            columns: ["tenant_id", "addon_id"];
            isOneToOne: false;
            referencedRelation: "service_addons";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_services_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_services_package_fkey";
            columns: ["tenant_id", "package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_services_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_services_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_services_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      appointment_status_history: {
        Row: {
          appointment_id: string;
          changed_at: string;
          changed_by: string | null;
          from_status: Database["public"]["Enums"]["appointment_status"];
          id: string;
          note: string | null;
          tenant_id: string;
          to_status: Database["public"]["Enums"]["appointment_status"];
        };
        ComputedFields: never;
        Insert: {
          appointment_id: string;
          changed_at?: string;
          changed_by?: string | null;
          from_status: Database["public"]["Enums"]["appointment_status"];
          id?: string;
          note?: string | null;
          tenant_id: string;
          to_status: Database["public"]["Enums"]["appointment_status"];
        };
        Update: {
          appointment_id?: string;
          changed_at?: string;
          changed_by?: string | null;
          from_status?: Database["public"]["Enums"]["appointment_status"];
          id?: string;
          note?: string | null;
          tenant_id?: string;
          to_status?: Database["public"]["Enums"]["appointment_status"];
        };
        Relationships: [
          {
            foreignKeyName: "appointment_status_history_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointment_status_history_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointment_status_history_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      appointments: {
        Row: {
          cancellation_reason: string | null;
          cancelled_at: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          ends_at: string;
          id: string;
          notes: string | null;
          paid_cents: number;
          payment_status: "unpaid" | "partial" | "paid";
          source: Database["public"]["Enums"]["booking_source"];
          staff_id: string;
          starts_at: string;
          status: Database["public"]["Enums"]["appointment_status"];
          tenant_id: string;
          timezone: string | null;
          total_cents: number;
          updated_at: string;
          waitlist_entry_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          ends_at: string;
          id?: string;
          notes?: string | null;
          paid_cents?: number;
          payment_status?: "unpaid" | "partial" | "paid";
          source?: Database["public"]["Enums"]["booking_source"];
          staff_id: string;
          starts_at: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          tenant_id: string;
          timezone?: string | null;
          total_cents?: number;
          updated_at?: string;
          waitlist_entry_id?: string | null;
        };
        Update: {
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          ends_at?: string;
          id?: string;
          notes?: string | null;
          paid_cents?: number;
          payment_status?: "unpaid" | "partial" | "paid";
          source?: Database["public"]["Enums"]["booking_source"];
          staff_id?: string;
          starts_at?: string;
          status?: Database["public"]["Enums"]["appointment_status"];
          tenant_id?: string;
          timezone?: string | null;
          total_cents?: number;
          updated_at?: string;
          waitlist_entry_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "appointments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_customer_id_fkey";
            columns: ["tenant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointments_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "appointments_tenant_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "appointments_waitlist_entry_fkey";
            columns: ["tenant_id", "waitlist_entry_id"];
            isOneToOne: false;
            referencedRelation: "waitlist_entries";
            referencedColumns: ["tenant_id", "id"];
          },
        ];
      };
      breaks: {
        Row: {
          ends_at: string;
          id: string;
          shift_id: string;
          starts_at: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          ends_at: string;
          id?: string;
          shift_id: string;
          starts_at: string;
          tenant_id: string;
        };
        Update: {
          ends_at?: string;
          id?: string;
          shift_id?: string;
          starts_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "breaks_shift_fkey";
            columns: ["tenant_id", "shift_id"];
            isOneToOne: false;
            referencedRelation: "shifts";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "breaks_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      business_closures: {
        Row: {
          ends_at: string;
          id: string;
          reason: string | null;
          starts_at: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          ends_at: string;
          id?: string;
          reason?: string | null;
          starts_at: string;
          tenant_id: string;
        };
        Update: {
          ends_at?: string;
          id?: string;
          reason?: string | null;
          starts_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_closures_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      business_hours: {
        Row: {
          closes_at: string;
          day_of_week: number;
          id: string;
          is_closed: boolean;
          opens_at: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          closes_at: string;
          day_of_week: number;
          id?: string;
          is_closed?: boolean;
          opens_at: string;
          tenant_id: string;
        };
        Update: {
          closes_at?: string;
          day_of_week?: number;
          id?: string;
          is_closed?: boolean;
          opens_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_hours_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_notes: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          customer_id: string;
          id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          customer_id: string;
          id?: string;
          tenant_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          customer_id?: string;
          id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_notes_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_notes_customer_fkey";
            columns: ["tenant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "customer_notes_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_tutorial_progress: {
        Row: {
          finished_at: string | null;
          profile_id: string;
          started_at: string;
          status: "in_progress" | "completed" | "dismissed";
          step: number;
          tenant_id: string;
          tour_key: "booking" | "storefront";
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          finished_at?: string | null;
          profile_id: string;
          started_at?: string;
          status: "in_progress" | "completed" | "dismissed";
          step?: number;
          tenant_id: string;
          tour_key: "booking" | "storefront";
          updated_at?: string;
        };
        Update: {
          finished_at?: string | null;
          profile_id?: string;
          started_at?: string;
          status?: "in_progress" | "completed" | "dismissed";
          step?: number;
          tenant_id?: string;
          tour_key?: "booking" | "storefront";
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customer_tutorial_progress_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_tutorial_progress_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          address: string | null;
          birthday: string | null;
          created_at: string;
          email: string | null;
          full_name: string;
          id: string;
          marketing_opt_in: boolean;
          phone: string | null;
          profile_id: string | null;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          birthday?: string | null;
          created_at?: string;
          email?: string | null;
          full_name: string;
          id?: string;
          marketing_opt_in?: boolean;
          phone?: string | null;
          profile_id?: string | null;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          birthday?: string | null;
          created_at?: string;
          email?: string | null;
          full_name?: string;
          id?: string;
          marketing_opt_in?: boolean;
          phone?: string | null;
          profile_id?: string | null;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customers_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      inquiries: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          internal_note: string;
          message: string;
          name: string;
          phone: string | null;
          read_at: string | null;
          resolved_at: string | null;
          status: string;
          tenant_id: string | null;
          topic: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          internal_note?: string;
          message: string;
          name: string;
          phone?: string | null;
          read_at?: string | null;
          resolved_at?: string | null;
          status?: string;
          tenant_id?: string | null;
          topic: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          internal_note?: string;
          message?: string;
          name?: string;
          phone?: string | null;
          read_at?: string | null;
          resolved_at?: string | null;
          status?: string;
          tenant_id?: string | null;
          topic?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inquiries_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      leaves: {
        Row: {
          approved: boolean;
          ends_on: string;
          id: string;
          reason: string | null;
          staff_id: string;
          starts_on: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          approved?: boolean;
          ends_on: string;
          id?: string;
          reason?: string | null;
          staff_id: string;
          starts_on: string;
          tenant_id: string;
        };
        Update: {
          approved?: boolean;
          ends_on?: string;
          id?: string;
          reason?: string | null;
          staff_id?: string;
          starts_on?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leaves_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "leaves_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      appointment_manage_links: {
        Row: { appointment_id: string; created_at: string; token: string };
        ComputedFields: never;
        Insert: { appointment_id: string; created_at?: string; token?: string };
        Update: { appointment_id?: string; created_at?: string; token?: string };
        Relationships: [];
      };
      merchant_tutorial_progress: {
        Row: {
          finished_at: string | null;
          profile_id: string;
          started_at: string;
          status: "in_progress" | "completed" | "dismissed";
          step: number;
          tenant_id: string;
          tour_key: "branding";
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          finished_at?: string | null;
          profile_id: string;
          started_at?: string;
          status: "in_progress" | "completed" | "dismissed";
          step?: number;
          tenant_id: string;
          tour_key: "branding";
          updated_at?: string;
        };
        Update: {
          finished_at?: string | null;
          profile_id?: string;
          started_at?: string;
          status?: "in_progress" | "completed" | "dismissed";
          step?: number;
          tenant_id?: string;
          tour_key?: "branding";
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "merchant_tutorial_progress_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "merchant_tutorial_progress_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          audience: string;
          created_at: string;
          customer_id: string | null;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          payload: NonNullable<Json>;
          recipient_id: string | null;
          sent_at: string | null;
          status: string;
          tenant_id: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          audience: string;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          recipient_id?: string | null;
          sent_at?: string | null;
          status?: string;
          tenant_id: string;
          type: string;
        };
        Update: {
          attempts?: number;
          audience?: string;
          created_at?: string;
          customer_id?: string | null;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          payload?: NonNullable<Json>;
          recipient_id?: string | null;
          sent_at?: string | null;
          status?: string;
          tenant_id?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_outbox_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_outbox_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_unsubscribe_links: {
        Row: {
          audience: string;
          created_at: string;
          profile_id: string;
          tenant_id: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          created_at?: string;
          profile_id: string;
          tenant_id: string;
          token?: string;
        };
        Update: {
          audience?: string;
          created_at?: string;
          profile_id?: string;
          tenant_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_unsubscribe_links_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_unsubscribe_links_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          audience: string;
          created_at: string;
          email: boolean;
          in_app: boolean;
          profile_id: string;
          tenant_id: string;
          topic: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          audience: string;
          created_at?: string;
          email: boolean;
          in_app: boolean;
          profile_id: string;
          tenant_id: string;
          topic: string;
          updated_at?: string;
        };
        Update: {
          audience?: string;
          created_at?: string;
          email?: boolean;
          in_app?: boolean;
          profile_id?: string;
          tenant_id?: string;
          topic?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_preferences_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          audience: string;
          channel: Database["public"]["Enums"]["notification_channel"];
          created_at: string;
          customer_recipient_id: string | null;
          id: string;
          merchant_recipient_id: string | null;
          payload: NonNullable<Json>;
          read_at: string | null;
          recipient_id: string;
          tenant_id: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          channel?: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          customer_recipient_id?: never;
          id?: string;
          merchant_recipient_id?: never;
          payload?: NonNullable<Json>;
          read_at?: string | null;
          recipient_id: string;
          tenant_id: string;
          type: string;
        };
        Update: {
          audience?: string;
          channel?: Database["public"]["Enums"]["notification_channel"];
          created_at?: string;
          customer_recipient_id?: never;
          id?: string;
          merchant_recipient_id?: never;
          payload?: NonNullable<Json>;
          read_at?: string | null;
          recipient_id?: string;
          tenant_id?: string;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey";
            columns: ["recipient_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      package_items: {
        Row: {
          package_id: string;
          quantity: number;
          service_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          package_id: string;
          quantity?: number;
          service_id: string;
          tenant_id: string;
        };
        Update: {
          package_id?: string;
          quantity?: number;
          service_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "package_items_package_fkey";
            columns: ["tenant_id", "package_id"];
            isOneToOne: false;
            referencedRelation: "packages";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "package_items_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "package_items_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      packages: {
        Row: {
          active: boolean;
          created_at: string;
          description: string | null;
          duration_minutes: number;
          id: string;
          is_archived: boolean;
          name: string;
          price_cents: number;
          slug: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          duration_minutes?: number;
          id?: string;
          is_archived?: boolean;
          name: string;
          price_cents?: number;
          slug: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          duration_minutes?: number;
          id?: string;
          is_archived?: boolean;
          name?: string;
          price_cents?: number;
          slug?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "packages_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          appointment_id: string | null;
          created_at: string;
          created_by: string | null;
          currency: string;
          customer_id: string | null;
          id: string;
          method: Database["public"]["Enums"]["payment_method"];
          net_cents: number;
          notes: string | null;
          paid_at: string | null;
          recorded_by: string | null;
          reference: string | null;
          reference_number: string | null;
          refund_reason: string | null;
          refunded_at: string | null;
          refunded_by: string | null;
          status: Database["public"]["Enums"]["payment_status"];
          tenant_id: string;
          updated_at: string;
          vat_cents: number;
          void_reason: string | null;
          voided_at: string | null;
          voided_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount_cents?: number;
          appointment_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          customer_id?: string | null;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          net_cents?: number;
          notes?: string | null;
          paid_at?: string | null;
          recorded_by?: string | null;
          reference?: string | null;
          reference_number?: string | null;
          refund_reason?: string | null;
          refunded_at?: string | null;
          refunded_by?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          tenant_id: string;
          updated_at?: string;
          vat_cents?: number;
          void_reason?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
        };
        Update: {
          amount_cents?: number;
          appointment_id?: string | null;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          customer_id?: string | null;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          net_cents?: number;
          notes?: string | null;
          paid_at?: string | null;
          recorded_by?: string | null;
          reference?: string | null;
          reference_number?: string | null;
          refund_reason?: string | null;
          refunded_at?: string | null;
          refunded_by?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          tenant_id?: string;
          updated_at?: string;
          vat_cents?: number;
          void_reason?: string | null;
          voided_at?: string | null;
          voided_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payments_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "payments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_customer_fkey";
            columns: ["tenant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "payments_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string | null;
          full_name: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          tenant_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          role?: Database["public"]["Enums"]["app_role"];
          tenant_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          tenant_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      qr_passes: {
        Row: {
          appointment_id: string;
          expires_at: string;
          id: string;
          issued_at: string;
          tenant_id: string;
          token: string;
          used_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          appointment_id: string;
          expires_at: string;
          id?: string;
          issued_at?: string;
          tenant_id: string;
          token?: string;
          used_at?: string | null;
        };
        Update: {
          appointment_id?: string;
          expires_at?: string;
          id?: string;
          issued_at?: string;
          tenant_id?: string;
          token?: string;
          used_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "qr_passes_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "qr_passes_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      resource_allocations: {
        Row: {
          appointment_id: string | null;
          created_at: string;
          ends_at: string;
          id: string;
          resource_id: string;
          starts_at: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          created_at?: string;
          ends_at: string;
          id?: string;
          resource_id: string;
          starts_at: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          appointment_id?: string | null;
          created_at?: string;
          ends_at?: string;
          id?: string;
          resource_id?: string;
          starts_at?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resource_allocations_appointment_id_fkey";
            columns: ["appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "resource_allocations_resource_fkey";
            columns: ["tenant_id", "resource_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "resource_allocations_tenant_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "resource_allocations_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      resources: {
        Row: {
          active: boolean;
          capacity: number;
          created_at: string;
          id: string;
          name: string;
          tenant_id: string;
          type: Database["public"]["Enums"]["resource_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          capacity?: number;
          created_at?: string;
          id?: string;
          name: string;
          tenant_id: string;
          type?: Database["public"]["Enums"]["resource_type"];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          capacity?: number;
          created_at?: string;
          id?: string;
          name?: string;
          tenant_id?: string;
          type?: Database["public"]["Enums"]["resource_type"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resources_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          appointment_id: string | null;
          comment: string | null;
          created_at: string;
          customer_id: string;
          id: string;
          merchant_reply: string | null;
          published_at: string | null;
          rating: number;
          replied_at: string | null;
          replied_by: string | null;
          staff_id: string | null;
          status: Database["public"]["Enums"]["review_status"];
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          appointment_id?: string | null;
          comment?: string | null;
          created_at?: string;
          customer_id: string;
          id?: string;
          merchant_reply?: string | null;
          published_at?: string | null;
          rating: number;
          replied_at?: string | null;
          replied_by?: string | null;
          staff_id?: string | null;
          status?: Database["public"]["Enums"]["review_status"];
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          appointment_id?: string | null;
          comment?: string | null;
          created_at?: string;
          customer_id?: string;
          id?: string;
          merchant_reply?: string | null;
          published_at?: string | null;
          rating?: number;
          replied_at?: string | null;
          replied_by?: string | null;
          staff_id?: string | null;
          status?: Database["public"]["Enums"]["review_status"];
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_appointment_fkey";
            columns: ["tenant_id", "appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "reviews_customer_fkey";
            columns: ["tenant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "reviews_replied_by_fkey";
            columns: ["replied_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      service_addon_links: {
        Row: {
          addon_id: string;
          service_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          addon_id: string;
          service_id: string;
          tenant_id: string;
        };
        Update: {
          addon_id?: string;
          service_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_addon_links_addon_fkey";
            columns: ["tenant_id", "addon_id"];
            isOneToOne: false;
            referencedRelation: "service_addons";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "service_addon_links_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "service_addon_links_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      service_addons: {
        Row: {
          active: boolean;
          created_at: string;
          description: string | null;
          duration_minutes: number;
          id: string;
          is_archived: boolean;
          name: string;
          price_cents: number;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          duration_minutes?: number;
          id?: string;
          is_archived?: boolean;
          name: string;
          price_cents?: number;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          description?: string | null;
          duration_minutes?: number;
          id?: string;
          is_archived?: boolean;
          name?: string;
          price_cents?: number;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_addons_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      service_categories: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          slug: string;
          sort_order: number;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          slug: string;
          sort_order?: number;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          slug?: string;
          sort_order?: number;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_categories_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      service_resources: {
        Row: {
          resource_id: string;
          service_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          resource_id: string;
          service_id: string;
          tenant_id: string;
        };
        Update: {
          resource_id?: string;
          service_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_resources_resource_fkey";
            columns: ["tenant_id", "resource_id"];
            isOneToOne: false;
            referencedRelation: "resources";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "service_resources_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "service_resources_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      services: {
        Row: {
          active: boolean;
          buffer_minutes: number;
          category_id: string | null;
          created_at: string;
          description: string | null;
          duration_minutes: number;
          embedding: string | null;
          featured: boolean;
          id: string;
          image_url: string | null;
          is_archived: boolean;
          name: string;
          price_cents: number;
          slug: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          buffer_minutes?: number;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          duration_minutes: number;
          embedding?: string | null;
          featured?: boolean;
          id?: string;
          image_url?: string | null;
          is_archived?: boolean;
          name: string;
          price_cents?: number;
          slug: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          buffer_minutes?: number;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          duration_minutes?: number;
          embedding?: string | null;
          featured?: boolean;
          id?: string;
          image_url?: string | null;
          is_archived?: boolean;
          name?: string;
          price_cents?: number;
          slug?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "services_tenant_category_fkey";
            columns: ["tenant_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "service_categories";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "services_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      shifts: {
        Row: {
          ends_at: string;
          id: string;
          staff_id: string;
          starts_at: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          ends_at: string;
          id?: string;
          staff_id: string;
          starts_at: string;
          tenant_id: string;
        };
        Update: {
          ends_at?: string;
          id?: string;
          staff_id?: string;
          starts_at?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shifts_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "shifts_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_email_change_requests: {
        Row: {
          profile_id: string;
          tenant_id: string;
          current_email: string;
          new_email: string;
          token_hash: string;
          expires_at: string;
          claimed_at: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["staff_email_change_requests"]["Row"], "claimed_at"> & {
          claimed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_email_change_requests"]["Insert"]>;
        Relationships: [{
          foreignKeyName: "staff_email_change_requests_tenant_id_fkey";
          columns: ["tenant_id"];
          isOneToOne: false;
          referencedRelation: "tenants";
          referencedColumns: ["id"];
        }];
      };
      staff_invitations: {
        Row: {
          last_resent_at: string | null;
          token_hash: string | null;
          service_ids: string[];
          commission_type: Database["public"]["Enums"]["commission_type"];
          commission_value: number;
          id: string;
          tenant_id: string;
          full_name: string;
          email: string;
          role: Database["public"]["Enums"]["app_role"];
          title: string | null;
          created_at: string;
          expires_at: string;
          accepted_at: string | null;
          cancelled_at: string | null;
        };
        Insert: {
          last_resent_at?: string | null;
          token_hash?: string | null;
          service_ids?: string[];
          commission_type?: Database["public"]["Enums"]["commission_type"];
          commission_value?: number;
          id?: string;
          tenant_id: string;
          full_name: string;
          email: string;
          role: Database["public"]["Enums"]["app_role"];
          title?: string | null;
          created_at?: string;
          expires_at: string;
          accepted_at?: string | null;
          cancelled_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_invitations"]["Insert"]>;
        Relationships: [{
          foreignKeyName: "staff_invitations_tenant_id_fkey";
          columns: ["tenant_id"];
          isOneToOne: false;
          referencedRelation: "tenants";
          referencedColumns: ["id"];
        }];
      };
      staff_members: {
        Row: {
          active: boolean;
          bio: string | null;
          commission_type: Database["public"]["Enums"]["commission_type"];
          commission_value: number;
          created_at: string;
          full_name: string;
          id: string;
          image_url: string | null;
          phone: string | null;
          profile_id: string | null;
          sort_order: number;
          tenant_id: string;
          title: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          bio?: string | null;
          commission_type?: Database["public"]["Enums"]["commission_type"];
          commission_value?: number;
          created_at?: string;
          full_name: string;
          id?: string;
          image_url?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          sort_order?: number;
          tenant_id: string;
          title?: string | null;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          bio?: string | null;
          commission_type?: Database["public"]["Enums"]["commission_type"];
          commission_value?: number;
          created_at?: string;
          full_name?: string;
          id?: string;
          image_url?: string | null;
          phone?: string | null;
          profile_id?: string | null;
          sort_order?: number;
          tenant_id?: string;
          title?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_members_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_members_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_service_skills: {
        Row: {
          service_id: string;
          staff_id: string;
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          service_id: string;
          staff_id: string;
          tenant_id: string;
        };
        Update: {
          service_id?: string;
          staff_id?: string;
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_service_skills_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "staff_service_skills_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "staff_service_skills_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      subscription_tiers: {
        Row: {
          active: boolean;
          billing_interval: string;
          code: string;
          created_at: string;
          description: string;
          eyebrow: string;
          features: string[];
          updated_at: string;
          id: string;
          name: string;
          price_cents: number;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          billing_interval?: string;
          code: string;
          created_at?: string;
          id?: string;
          name: string;
          price_cents?: number;
          sort_order?: number;
          description?: string;
          eyebrow?: string;
          features?: string[];
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          billing_interval?: string;
          code?: string;
          created_at?: string;
          id?: string;
          name?: string;
          price_cents?: number;
          sort_order?: number;
          description?: string;
          eyebrow?: string;
          features?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      subscriptions: {
        Row: {
          add_on_branches: number;
          created_at: string;
          current_period_end: string | null;
          current_period_start: string | null;
          id: string;
          status: Database["public"]["Enums"]["subscription_status"];
          tenant_id: string;
          tier_id: string;
          trial_ends_at: string | null;
          updated_at: string;
          scheduled_tier_id: string | null;
          scheduled_change_effective_at: string | null;
          admin_scheduled_tier_id: string | null;
          admin_scheduled_at: string | null;
          cancel_at_period_end: boolean;
          cancellation_reason: string | null;
          cancelled_at: string | null;
          reactivation_requested_at: string | null;
          renewal_reminder_days: number[];
          renewal_reminders_enabled: boolean;
          trial_conversion_scheduled: boolean;
        };
        ComputedFields: never;
        Insert: {
          add_on_branches?: number;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          tenant_id: string;
          tier_id: string;
          trial_ends_at?: string | null;
          updated_at?: string;
          scheduled_tier_id?: string | null;
          scheduled_change_effective_at?: string | null;
          admin_scheduled_tier_id?: string | null;
          admin_scheduled_at?: string | null;
          cancel_at_period_end?: boolean;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          reactivation_requested_at?: string | null;
          renewal_reminder_days?: number[];
          renewal_reminders_enabled?: boolean;
          trial_conversion_scheduled?: boolean;
        };
        Update: {
          add_on_branches?: number;
          created_at?: string;
          current_period_end?: string | null;
          current_period_start?: string | null;
          id?: string;
          status?: Database["public"]["Enums"]["subscription_status"];
          tenant_id?: string;
          tier_id?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
          scheduled_tier_id?: string | null;
          scheduled_change_effective_at?: string | null;
          admin_scheduled_tier_id?: string | null;
          admin_scheduled_at?: string | null;
          cancel_at_period_end?: boolean;
          cancellation_reason?: string | null;
          cancelled_at?: string | null;
          reactivation_requested_at?: string | null;
          renewal_reminder_days?: number[];
          renewal_reminders_enabled?: boolean;
          trial_conversion_scheduled?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_tier_id_fkey";
            columns: ["tier_id"];
            isOneToOne: false;
            referencedRelation: "subscription_tiers";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_memberships: {
        Row: {
          created_at: string;
          profile_id: string;
          role: Database["public"]["Enums"]["app_role"];
          tenant_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          profile_id: string;
          role?: Database["public"]["Enums"]["app_role"];
          tenant_id: string;
        };
        Update: {
          created_at?: string;
          profile_id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          tenant_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_memberships_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tenant_memberships_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenant_settings: {
        Row: {
          about: string | null;
          about_page: NonNullable<Json>;
          contact_page: NonNullable<Json>;
          ai_concierge_enabled: boolean;
          allow_indexing: boolean;
          auto_confirm: boolean;
          booking_lead_time_minutes: number;
          booking_settings_updated_at: string | null;
          booking_settings_updated_by: string | null;
          business_category: string;
          business_email: string | null;
          cancellation_policy_notes: string | null;
          cancellation_window_hours: number;
          city_province: string | null;
          cover_photo_name: string | null;
          cover_photo_url: string | null;
          created_at: string;
          currency: string;
          custom_domain: string | null;
          custom_domain_last_checked_at: string | null;
          custom_domain_status: string;
          custom_domain_token: string | null;
          default_buffer_minutes: number;
          deposit_percent: number;
          display_name: string | null;
          draft_settings: Json | null;
          headline: string;
          homepage_about_photo_url: string | null;
          hours_mon_fri: string;
          hours_sat: string;
          hours_sun: string;
          instagram: string | null;
          is_published: boolean;
          locale: string;
          logo_initials: string | null;
          max_advance_days: number;
          meta_description: string | null;
          page_title: string | null;
          phone_number: string | null;
          postal_code: string | null;
          published_at: string;
          require_deposit: boolean;
          reschedule_window_hours: number;
          review_display: NonNullable<Json>;
          setup_completed_at: string | null;
          setup_dismissed_at: string | null;
          show_contact_details: boolean;
          show_featured_services: boolean;
          show_opening_hours: boolean;
          slot_interval_minutes: number;
          social_description: string | null;
          social_image_name: string | null;
          social_image_url: string | null;
          social_title: string | null;
          staff_assignment_mode: string;
          street_address: string | null;
          supporting_message: string | null;
          tagline: string | null;
          tenant_id: string;
          time_zone: string;
          typography: string;
          updated_at: string;
          vat_rate_percent: number;
        };
        ComputedFields: never;
        Insert: {
          about?: string | null;
          about_page?: NonNullable<Json>;
          contact_page?: NonNullable<Json>;
          ai_concierge_enabled?: boolean;
          allow_indexing?: boolean;
          auto_confirm?: boolean;
          booking_lead_time_minutes?: number;
          booking_settings_updated_at?: string | null;
          booking_settings_updated_by?: string | null;
          business_category?: string;
          business_email?: string | null;
          cancellation_policy_notes?: string | null;
          cancellation_window_hours?: number;
          city_province?: string | null;
          cover_photo_name?: string | null;
          cover_photo_url?: string | null;
          created_at?: string;
          currency?: string;
          custom_domain?: string | null;
          custom_domain_last_checked_at?: string | null;
          custom_domain_status?: string;
          custom_domain_token?: string | null;
          default_buffer_minutes?: number;
          deposit_percent?: number;
          display_name?: string | null;
          draft_settings?: Json | null;
          headline?: string;
          homepage_about_photo_url?: string | null;
          hours_mon_fri?: string;
          hours_sat?: string;
          hours_sun?: string;
          instagram?: string | null;
          is_published?: boolean;
          locale?: string;
          logo_initials?: string | null;
          max_advance_days?: number;
          meta_description?: string | null;
          page_title?: string | null;
          phone_number?: string | null;
          postal_code?: string | null;
          published_at?: string;
          require_deposit?: boolean;
          reschedule_window_hours?: number;
          review_display?: NonNullable<Json>;
          setup_completed_at?: string | null;
          setup_dismissed_at?: string | null;
          show_contact_details?: boolean;
          show_featured_services?: boolean;
          show_opening_hours?: boolean;
          slot_interval_minutes?: number;
          social_description?: string | null;
          social_image_name?: string | null;
          social_image_url?: string | null;
          social_title?: string | null;
          staff_assignment_mode?: string;
          street_address?: string | null;
          supporting_message?: string | null;
          tagline?: string | null;
          tenant_id: string;
          time_zone?: string;
          typography?: string;
          updated_at?: string;
          vat_rate_percent?: number;
        };
        Update: {
          about?: string | null;
          about_page?: NonNullable<Json>;
          contact_page?: NonNullable<Json>;
          ai_concierge_enabled?: boolean;
          allow_indexing?: boolean;
          auto_confirm?: boolean;
          booking_lead_time_minutes?: number;
          booking_settings_updated_at?: string | null;
          booking_settings_updated_by?: string | null;
          business_category?: string;
          business_email?: string | null;
          cancellation_policy_notes?: string | null;
          cancellation_window_hours?: number;
          city_province?: string | null;
          cover_photo_name?: string | null;
          cover_photo_url?: string | null;
          created_at?: string;
          currency?: string;
          custom_domain?: string | null;
          custom_domain_last_checked_at?: string | null;
          custom_domain_status?: string;
          custom_domain_token?: string | null;
          default_buffer_minutes?: number;
          deposit_percent?: number;
          display_name?: string | null;
          draft_settings?: Json | null;
          headline?: string;
          homepage_about_photo_url?: string | null;
          hours_mon_fri?: string;
          hours_sat?: string;
          hours_sun?: string;
          instagram?: string | null;
          is_published?: boolean;
          locale?: string;
          logo_initials?: string | null;
          max_advance_days?: number;
          meta_description?: string | null;
          page_title?: string | null;
          phone_number?: string | null;
          postal_code?: string | null;
          published_at?: string;
          require_deposit?: boolean;
          reschedule_window_hours?: number;
          review_display?: NonNullable<Json>;
          setup_completed_at?: string | null;
          setup_dismissed_at?: string | null;
          show_contact_details?: boolean;
          show_featured_services?: boolean;
          show_opening_hours?: boolean;
          slot_interval_minutes?: number;
          social_description?: string | null;
          social_image_name?: string | null;
          social_image_url?: string | null;
          social_title?: string | null;
          staff_assignment_mode?: string;
          street_address?: string | null;
          supporting_message?: string | null;
          tagline?: string | null;
          tenant_id?: string;
          time_zone?: string;
          typography?: string;
          updated_at?: string;
          vat_rate_percent?: number;
        };
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: true;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      tenants: {
        Row: {
          accent_color: string | null;
          address: string | null;
          brand_color: string | null;
          created_at: string;
          id: string;
          logo_url: string | null;
          name: string;
          phone: string | null;
          secondary_color: string | null;
          slug: string;
          status: Database["public"]["Enums"]["tenant_status"];
          timezone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          address?: string | null;
          brand_color?: string | null;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name: string;
          phone?: string | null;
          secondary_color?: string | null;
          slug: string;
          status?: Database["public"]["Enums"]["tenant_status"];
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          accent_color?: string | null;
          address?: string | null;
          brand_color?: string | null;
          created_at?: string;
          id?: string;
          logo_url?: string | null;
          name?: string;
          phone?: string | null;
          secondary_color?: string | null;
          slug?: string;
          status?: Database["public"]["Enums"]["tenant_status"];
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tier_features: {
        Row: {
          enabled: boolean;
          feature_key: string;
          id: string;
          limit_value: number | null;
          tier_id: string;
        };
        ComputedFields: never;
        Insert: {
          enabled?: boolean;
          feature_key: string;
          id?: string;
          limit_value?: number | null;
          tier_id: string;
        };
        Update: {
          enabled?: boolean;
          feature_key?: string;
          id?: string;
          limit_value?: number | null;
          tier_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tier_features_tier_id_fkey";
            columns: ["tier_id"];
            isOneToOne: false;
            referencedRelation: "subscription_tiers";
            referencedColumns: ["id"];
          },
        ];
      };
      verification_documents: {
        Row: {
          created_at: string;
          doc_type: string;
          id: string;
          rejection_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["verification_status"];
          storage_path: string;
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          doc_type: string;
          id?: string;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          storage_path: string;
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          doc_type?: string;
          id?: string;
          rejection_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["verification_status"];
          storage_path?: string;
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "verification_documents_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "verification_documents_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      waitlist_entries: {
        Row: {
          converted_appointment_id: string | null;
          created_at: string;
          customer_id: string | null;
          guest_name: string | null;
          guest_phone: string | null;
          id: string;
          joined_at: string;
          notes: string | null;
          notified_at: string | null;
          service_id: string | null;
          staff_id: string | null;
          status: Database["public"]["Enums"]["waitlist_status"];
          tenant_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          converted_appointment_id?: string | null;
          created_at?: string;
          customer_id?: string | null;
          guest_name?: string | null;
          guest_phone?: string | null;
          id?: string;
          joined_at?: string;
          notes?: string | null;
          notified_at?: string | null;
          service_id?: string | null;
          staff_id?: string | null;
          status?: Database["public"]["Enums"]["waitlist_status"];
          tenant_id: string;
          updated_at?: string;
        };
        Update: {
          converted_appointment_id?: string | null;
          created_at?: string;
          customer_id?: string | null;
          guest_name?: string | null;
          guest_phone?: string | null;
          id?: string;
          joined_at?: string;
          notes?: string | null;
          notified_at?: string | null;
          service_id?: string | null;
          staff_id?: string | null;
          status?: Database["public"]["Enums"]["waitlist_status"];
          tenant_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "waitlist_entries_converted_appointment_fkey";
            columns: ["tenant_id", "converted_appointment_id"];
            isOneToOne: false;
            referencedRelation: "appointments";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "waitlist_entries_customer_fkey";
            columns: ["tenant_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "waitlist_entries_service_fkey";
            columns: ["tenant_id", "service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "waitlist_entries_staff_fkey";
            columns: ["tenant_id", "staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_members";
            referencedColumns: ["tenant_id", "id"];
          },
          {
            foreignKeyName: "waitlist_entries_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      appointment_list: {
        Row: {
          id: string | null;
          tenant_id: string | null;
          starts_at: string | null;
          status: string | null;
          source: string | null;
          staff_id: string | null;
          customer_name: string | null;
          noted_name: string | null;
          staff_name: string | null;
          first_service: string | null;
          service_names: string | null;
          assigned_staff_ids: string[] | null;
        };
        Relationships: [];
      };
      customer_registry: {
        Row: {
          id: string | null;
          tenant_id: string | null;
          full_name: string | null;
          email: string | null;
          phone: string | null;
          birthday: string | null;
          archived_at: string | null;
          created_at: string | null;
          invite_status: string | null;
          last_visit_at: string | null;
          sort_at: string | null;
          marketing_opt_in: boolean | null;
          registered: boolean | null;
          total_visits: number | null;
          lifetime_spend_cents: number | null;
          notes_count: number | null;
        };
        Relationships: [];
      };
      admin_review_list: {
        Row: {
          id: string | null;
          erased: boolean | null;
          tab: string | null;
          business_name: string | null;
          reference_code: string | null;
          owner_name: string | null;
          email: string | null;
          waiting_since: string | null;
          sort_at: string | null;
        };
        Relationships: [];
      };
      admin_tenant_list: {
        Row: {
          application_id: string | null;
          status: string | null;
          approved_at: string | null;
          business_name: string | null;
          reference_code: string | null;
          owner_name: string | null;
          email: string | null;
          plan_code: string | null;
          billing_status: string | null;
          next_billing: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      abandoned_uploads: { Args: { p_limit?: number }; Returns: string[] }
      notification_unsubscribe_link: {
        Args: { p_delivery_id: string };
        Returns: Json;
      };
      unsubscribe_notification_email: {
        Args: { p_token: string; p_topic: string };
        Returns: boolean;
      };
      appointment_manage_link: {
        Args: { p_appointment_id: string };
        Returns: string;
      };
      cancel_booking_for_customer: {
        Args: { p_tenant_id: string; p_appointment_id: string; p_reason?: string | null };
        Returns: { appointment_id: string; status: Database["public"]["Enums"]["appointment_status"] }[];
      };
      reschedule_booking_for_customer: {
        Args: { p_tenant_id: string; p_appointment_id: string; p_starts_at: string; p_expected_start: string };
        Returns: { appointment_id: string; status: Database["public"]["Enums"]["appointment_status"]; starts_at: string; ends_at: string }[];
      };
      claim_notification_deliveries: {
        Args: { p_limit: number };
        Returns: Json;
      };
      save_shared_resource: {
        Args: {
          p_capacity: number;
          p_name: string;
          p_resource_id?: string;
          p_service_ids: string[];
          p_tenant_id: string;
          p_type: Database["public"]["Enums"]["resource_type"];
        };
        Returns: string;
      };
      save_staff_shift: {
        Args: {
          p_breaks: Json;
          p_ends_at: string;
          p_shift_id?: string;
          p_staff_id: string;
          p_starts_at: string;
          p_tenant_id: string;
        };
        Returns: string;
      };
      save_weekly_staff_shifts: {
        Args: { p_staff_id: string; p_tenant_id: string; p_shifts: Json };
        Returns: string;
      };
      missing_required_documents: {
        Args: { _application_id: string }
        Returns: { code: string; label: string }[]
      }
      renew_staff_invitation: {
        Args: { p_expected_expiry: string; p_invitation_id: string; p_tenant_id: string; p_token_hash: string }
        Returns: boolean
      }
      reschedule_appointment: {
        Args: { p_tenant_id: string; p_appointment_id: string; p_date: string; p_time: string; p_expected_start: string }
        Returns: undefined
      }
      cancel_customer_appointment: {
        Args: { p_tenant_id: string; p_appointment_id: string; p_reason?: string | null }
        Returns: {
          appointment_id: string;
          status: Database["public"]["Enums"]["appointment_status"];
        }[];
      }
      customer_payments: {
        Args: { p_tenant_id: string }
        Returns: {
          id: string;
          appointment_id: string | null;
          customer_id: string | null;
          amount_cents: number;
          net_cents: number;
          vat_cents: number;
          method: Database["public"]["Enums"]["payment_method"];
          status: Database["public"]["Enums"]["payment_status"];
          reference: string | null;
          reference_number: string | null;
          paid_at: string | null;
          created_at: string;
          refunded_at: string | null;
          voided_at: string | null;
        }[];
      }
      reschedule_customer_appointment: {
        Args: { p_tenant_id: string; p_appointment_id: string; p_starts_at: string; p_expected_start: string }
        Returns: {
          appointment_id: string;
          status: Database["public"]["Enums"]["appointment_status"];
          starts_at: string;
          ends_at: string;
        }[];
      }
      create_public_booking: {
        Args: {
          p_tenant_id: string;
          p_service_id?: string | null;
          p_extra_service_ids?: string[];
          p_package_ids?: string[];
          p_addon_ids?: string[];
          p_staff_id?: string | null;
          p_starts_at?: string;
          p_customer_name?: string;
          p_customer_email?: string;
          p_customer_phone?: string;
          p_notes?: string | null;
          p_customer_profile_id?: string | null;
        }
        Returns: {
          appointment_id: string;
          status: Database["public"]["Enums"]["appointment_status"];
          starts_at: string;
          ends_at: string;
          staff_id: string;
          staff_name: string;
          total_cents: number;
          total_duration_minutes: number;
          buffer_minutes: number;
          timezone: string;
        }[];
      }
      create_walkin_appointment_safe: {
        Args: {
          p_tenant_id: string;
          p_customer_id: string | null;
          p_staff_id: string;
          p_service_id?: string | null;
          p_starts_at?: string;
          p_ends_at?: string | null;
          p_total_cents?: number;
          p_duration_minutes?: number;
          p_notes?: string | null;
          p_timezone?: string;
          p_extra_service_ids?: string[];
          p_package_ids?: string[];
          p_addon_ids?: string[];
        }
        Returns: {
          appointment_id: string;
          starts_at: string;
        }[];
      }
      reserve_staff_invitation: {
        Args: {
          p_actor_id: string; p_tenant_id: string; p_full_name: string; p_email: string;
          p_role: Database["public"]["Enums"]["app_role"]; p_title: string; p_service_ids: string[];
          p_commission_type: Database["public"]["Enums"]["commission_type"]; p_commission_value: number; p_token_hash: string;
        };
        Returns: string;
      };
      accept_staff_invitation: {
        Args: { p_token_hash: string; p_profile_id: string };
        Returns: undefined;
      };
      get_staff_commission_totals: {
        Args: { p_tenant_id: string; p_period_start: string; p_period_end: string; p_staff_id?: string };
        Returns: { staff_id: string; commission_cents: number }[];
      };
      manage_staff_profile: {
        Args: {
          p_actor_id: string;
          p_tenant_id: string;
          p_staff_id: string;
          p_full_name: string;
          p_title: string;
          p_phone: string | null;
          p_bio: string;
          p_role: Database["public"]["Enums"]["app_role"];
          p_service_ids: string[];
          p_commission_type: Database["public"]["Enums"]["commission_type"];
          p_commission_value: number;
          p_image_url: string | null;
        };
        Returns: undefined;
      };
      reserve_staff_email_change: {
        Args: { p_profile_id: string };
        Returns: boolean;
      };
      current_profile_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["app_role"];
      };
      get_merchant_overview_metrics: {
        Args: {
          p_current_end: string;
          p_current_start: string;
          p_previous_end: string;
          p_previous_start: string;
          p_tenant_id: string;
        };
        Returns: {
          active_customer_count: number;
          average_order_value_cents: number;
          booking_count: number;
          customer_growth_percent: number;
          revenue_change_percent: number;
          revenue_cents: number;
        }[];
      };
      get_my_tenant_id: { Args: Record<PropertyKey, never>; Returns: string };
      list_own_sessions: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; created_at: string; updated_at: string; user_agent: string | null; is_current: boolean }[];
      };
      revoke_own_session: { Args: { p_session_id: string }; Returns: boolean };
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      approve_application: {
        Args: { p_application_id: string; p_actor_id: string; p_actor_name: string; p_slug_base: string; p_trial_days: number }
        Returns: string
      }
      request_application_changes: {
        Args: { p_application_id: string; p_actor_id: string; p_actor_name: string; p_document_types: string[]; p_business_fields: string[]; p_note: string | null; p_token_hash: string; p_expires_at: string; p_other_label?: string }
        Returns: undefined
      }
      renew_change_link: {
        Args: { p_application_id: string; p_token_hash: string; p_expires_at: string }
        Returns: boolean
      }
      submit_application_changes: {
        Args: { p_token_hash: string; p_documents: Json; p_business: Json }
        Returns: string
      }
      change_tenant_plan: {
        Args: { p_application_id: string; p_tier_code: string; p_actor_id: string; p_actor_name: string; p_reason: string }
        Returns: string
      }
      apply_due_plan_changes: { Args: Record<PropertyKey, never>; Returns: number }
      reject_application: {
        Args: { p_application_id: string; p_actor_id: string; p_actor_name: string; p_reason: string }
        Returns: boolean
      }
      set_account_access: {
        Args: { p_application_ids: string[]; p_suspend: boolean; p_actor_id: string; p_actor_name: string; p_reason: string }
        Returns: number
      }
      tenant_staff_seat_limit: { Args: { p_tenant_id: string }; Returns: number | null };
      manage_service_category: {
        Args: { p_tenant_id: string; p_operation: string; p_id?: string; p_name?: string };
        Returns: undefined;
      };
      delete_service_category: {
        Args: { p_id: string; p_tenant_id: string };
        Returns: undefined;
      };
      move_service_category: {
        Args: { p_before: boolean; p_id: string; p_target_id: string; p_tenant_id: string };
        Returns: undefined;
      };
      reorder_service_categories: {
        Args: { p_category_ids: string[]; p_tenant_id: string };
        Returns: undefined;
      };
      save_service_category_changes: {
        Args: { p_category_ids?: string[]; p_renames: Json; p_tenant_id: string };
        Returns: undefined;
      };
      save_service_category_draft: {
        Args: { p_category_ids?: string[] | null; p_deleted_ids: string[]; p_renames: Json; p_tenant_id: string };
        Returns: undefined;
      };
      save_catalog_service: {
        Args: {
          p_tenant_id: string;
          p_id: string | null;
          p_name: string;
          p_description: string | null;
          p_duration_minutes: number;
          p_buffer_minutes: number;
          p_price_cents: number;
          p_category_id: string | null;
          p_active: boolean;
          p_staff_ids: string[];
          p_replace_image: boolean;
          p_image_url: string | null;
          p_featured?: boolean | null;
        };
        Returns: { id: string; slug: string; image_url: string | null; previous_image_url: string | null }[];
      };
      match_services: {
        Args: { match_count: number; p_tenant_id: string; query_embedding: string };
        Returns: {
          description: string;
          duration_minutes: number;
          id: string;
          name: string;
          price_cents: number;
          similarity: number;
        }[];
      };
      ensure_tenant_subscription_workspace: {
        Args: { p_tenant_id: string };
        Returns: undefined;
      };
      save_plan: {
        Args: {
          p_actor_id: string;
          p_actor_name: string;
          p_appointment_limit: number | null;
          p_branch_limit: number | null;
          p_code: string | null;
          p_commissions: boolean;
          p_custom_domain: boolean;
          p_description: string;
          p_eyebrow: string;
          p_features: string[];
          p_name: string;
          p_new_code: string | null;
          p_price_cents: number;
          p_staff_limit: number | null;
        };
        Returns: Json;
      };
      set_plan_active: {
        Args: { p_active: boolean; p_actor_id: string; p_actor_name: string; p_code: string };
        Returns: undefined;
      };
      tenant_appointments_in_month: {
        Args: { p_at?: string; p_tenant_id: string };
        Returns: number;
      };
      tenant_can_book_online: {
        Args: { p_at?: string; p_tenant_id: string };
        Returns: boolean;
      };
      tenant_has_feature: {
        Args: { p_feature: string; p_tenant_id: string };
        Returns: boolean;
      };
      tenant_plan_id: {
        Args: { p_tenant_id: string };
        Returns: string | null;
      };
      tenant_plan_limit: {
        Args: { p_feature: string; p_tenant_id: string };
        Returns: number | null;
      };
    };
    Enums: {
      app_role: "admin" | "owner" | "receptionist" | "staff" | "customer";
      appointment_status:
        | "pending_approval"
        | "confirmed"
        | "checked_in"
        | "in_service"
        | "completed"
        | "cancelled"
        | "rejected"
        | "expired"
        | "no_show";
      booking_source: "online" | "walk_in" | "phone";
      commission_type: "fixed" | "percentage";
      notification_channel: "in_app" | "email" | "sms";
      payment_method: "cash" | "gcash" | "maya" | "card" | "bank_transfer" | "other" | "ewallet";
      payment_status: "pending" | "paid" | "refunded" | "voided" | "failed" | "partial" | "unpaid";
      resource_type: "room" | "chair" | "equipment" | "vehicle" | "other";
      review_status: "pending" | "published" | "hidden";
      subscription_status: "trialing" | "active" | "past_due" | "cancelled" | "expired";
      tenant_status: "pending" | "active" | "suspended" | "archived";
      verification_status: "pending" | "approved" | "rejected";
      waitlist_status: "waiting" | "notified" | "converted" | "expired" | "cancelled";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type AppRole = DatabaseCore["public"]["Enums"]["app_role"];
export type TenantStatus = DatabaseCore["public"]["Enums"]["tenant_status"];
export type ApplicationStatus = "pending" | "changes_requested" | "approved" | "rejected" | "suspended";
export type PlanCode = "starter" | "professional" | "business";
export type ActivityCategory = "verification" | "account" | "pricing" | "billing" | "security";

export type TenantRow = DatabaseCore["public"]["Tables"]["tenants"]["Row"];
export type ProfileRow = DatabaseCore["public"]["Tables"]["profiles"]["Row"];
export type TenantMembershipRow = DatabaseCore["public"]["Tables"]["tenant_memberships"]["Row"];
export type TenantSettingsRow = DatabaseCore["public"]["Tables"]["tenant_settings"]["Row"];

export type AccountApplicationRow = {
  id: string;
  reference_code: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  status: ApplicationStatus;
  plan_code: string;
  terms_accepted_at: string;
  consent_accepted_at: string;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_notes: string | null;
  approved_at: string | null;
  decided_at: string | null;
  resubmitted_at: string | null;
  tenant_id: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationChangeRequestRow = {
  id: string;
  application_id: string;
  document_types: string[];
  business_fields: string[];
  note: string | null;
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  requested_by: string;
  created_at: string;
  /** the name of a requested document that is not in the catalog */
  other_label: string | null;
};

export type SubscriptionInvoiceRow = {
  id: string;
  tenant_id: string;
  invoice_number: string;
  tier_name: string;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
  total_cents: number;
  amount_paid_cents: number;
  status: string;
};

export type SubscriptionPaymentRow = {
  id: string;
  tenant_id: string;
  status: string;
  submitted_at: string;
};

export type RejectedAccountRow = {
  id: string;
  application_id: string | null;
  reference_code: string | null;
  email: string;
  full_name: string;
  owner_legal_name: string | null;
  phone: string | null;
  business_name: string | null;
  business_type: string | null;
  location: string | null;
  plan_code: string | null;
  rejection_reason: string;
  submitted_at: string | null;
  rejected_at: string;
  rejected_by: string;
  email_sent: boolean;
  created_at: string;
};

export type ApplicationIdentityRow = {
  application_id: string;
  owner_legal_name: string;
  date_of_birth: string;
  id_type: string;
  id_document_path: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationBusinessRow = {
  requested_slug: string | null;
  application_id: string;
  business_name: string;
  business_type: string;
  established_year: number;
  street_address: string;
  city: string;
  province: string;
  zip_code: string;
  logo_path: string | null;
  logo_url: string | null;
  created_at: string;
  updated_at: string;
};

export type PasswordResetCodeRow = {
  id: string;
  user_id: string;
  email: string;
  code_hash: string;
  attempts: number;
  expires_at: string;
  verified_at: string | null;
  reset_token_hash: string | null;
  consumed_at: string | null;
  created_at: string;
};

export type DocumentTypeRow = {
  code: string;
  label: string;
  description: string;
  category: "identity" | "business";
  is_required: boolean;
  sort_order: number;
  created_at: string;
};

export type ApplicationDocumentRow = {
  id: string;
  application_id: string;
  user_id: string | null;
  document_type: string;
  file_name: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
  updated_at: string;
  label: string | null;
};

export type PlatformAdminRow = {
  user_id: string;
  display_name: string;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type AdminActivityRow = {
  id: string;
  application_id: string | null;
  business_name: string;
  actor: string;
  actor_id: string | null;
  action: string;
  category: ActivityCategory;
  before_value: string;
  after_value: string;
  reason: string;
  created_at: string;
};

type AccountTable<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type RegistrationEmailCodeRow = {
  email: string;
  id: string;
  code_hash: string;
  attempts: number;
  sent_at: string;
  expires_at: string;
  used_at: string | null;
  window_started_at: string;
  send_count: number;
};

type AccountTables = {
  account_applications: AccountTable<AccountApplicationRow>;
  rejected_accounts: AccountTable<RejectedAccountRow>;
  application_identities: AccountTable<ApplicationIdentityRow>;
  application_businesses: AccountTable<ApplicationBusinessRow>;
  password_reset_codes: AccountTable<PasswordResetCodeRow>;
  registration_email_codes: AccountTable<RegistrationEmailCodeRow>;
  document_types: AccountTable<DocumentTypeRow>;
  application_documents: AccountTable<ApplicationDocumentRow>;
  application_change_requests: AccountTable<ApplicationChangeRequestRow>;
  subscription_invoices: AccountTable<SubscriptionInvoiceRow>;
  subscription_payment_submissions: AccountTable<SubscriptionPaymentRow>;
  admin_activity_log: AccountTable<AdminActivityRow>;
  platform_admins: AccountTable<PlatformAdminRow>;
};

type WithBranchId<Table> = Table extends {
  Row: infer Row;
  Insert: infer Insert;
  Update: infer Update;
  Relationships: infer Relationships;
}
  ? {
      Row: Row & { branch_id: string };
      Insert: Insert & { branch_id?: string };
      Update: Update & { branch_id?: string };
      Relationships: Relationships;
    }
  : never;

type BranchTables = {
  branches: {
    Row: {
      id: string;
      tenant_id: string;
      name: string;
      address: string | null;
      phone: string | null;
      email: string | null;
      active: boolean;
      is_default: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      name: string;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      active?: boolean;
      is_default?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      name?: string;
      address?: string | null;
      phone?: string | null;
      email?: string | null;
      active?: boolean;
      is_default?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "branches_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "tenants";
        referencedColumns: ["id"];
      },
    ];
  };
  merchant_verification_documents: {
    Row: {
      id: string;
      tenant_id: string;
      document_type: string;
      group_code: string;
      file_name: string;
      storage_path: string;
      mime_type: string;
      size_bytes: number;
      status: string;
      rejection_reason: string | null;
      uploaded_by: string | null;
      reviewed_by: string | null;
      reviewed_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      document_type: string;
      group_code: string;
      file_name: string;
      storage_path: string;
      mime_type: string;
      size_bytes: number;
      status?: string;
      rejection_reason?: string | null;
      uploaded_by?: string | null;
      reviewed_by?: string | null;
      reviewed_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      document_type?: string;
      group_code?: string;
      file_name?: string;
      storage_path?: string;
      mime_type?: string;
      size_bytes?: number;
      status?: string;
      rejection_reason?: string | null;
      uploaded_by?: string | null;
      reviewed_by?: string | null;
      reviewed_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "merchant_verification_documents_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "tenants";
        referencedColumns: ["id"];
      },
    ];
  };
  tenant_capabilities: {
    Row: {
      tenant_id: string;
      capability: string;
      enabled_by: string | null;
      enabled_at: string;
    };
    Insert: {
      tenant_id: string;
      capability: string;
      enabled_by?: string | null;
      enabled_at?: string;
    };
    Update: {
      tenant_id?: string;
      capability?: string;
      enabled_by?: string | null;
      enabled_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "tenant_capabilities_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "tenants";
        referencedColumns: ["id"];
      },
    ];
  };
  verification_document_types: {
    Row: {
      document_type: string;
      group_code: string;
      sort_order: number;
    };
    Insert: {
      document_type: string;
      group_code: string;
      sort_order?: number;
    };
    Update: {
      document_type?: string;
      group_code?: string;
      sort_order?: number;
    };
    Relationships: [];
  };
};

type BranchViews = {
  appointment_list: {
    Row: DatabaseCore["public"]["Views"]["appointment_list"]["Row"] & {
      branch_id: string | null;
    };
    Relationships: DatabaseCore["public"]["Views"]["appointment_list"]["Relationships"];
  };
};

type BranchFunctions = {
  tenant_branch_limit: {
    Args: { p_tenant_id: string };
    Returns: number | null;
  };
  tenant_add_on_branches: {
    Args: { p_tenant_id: string };
    Returns: number;
  };
};

type BranchTableColumns = {
  appointments: WithBranchId<DatabaseCore["public"]["Tables"]["appointments"]>;
  business_hours: WithBranchId<DatabaseCore["public"]["Tables"]["business_hours"]>;
  resources: WithBranchId<DatabaseCore["public"]["Tables"]["resources"]>;
  staff_members: WithBranchId<DatabaseCore["public"]["Tables"]["staff_members"]>;
};

export type Database = Omit<DatabaseCore, "public"> & {
  public: Omit<DatabaseCore["public"], "Tables" | "Views" | "Functions" | "Enums"> & {
    Tables: DatabaseCore["public"]["Tables"] & AccountTables & BranchTables & BranchTableColumns;
    Views: DatabaseCore["public"]["Views"] & BranchViews;
    Functions: DatabaseCore["public"]["Functions"] & BranchFunctions;
    Enums: DatabaseCore["public"]["Enums"] & {
      application_status: ApplicationStatus;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "owner", "receptionist", "staff", "customer"],
      application_status: ["pending", "approved", "rejected", "suspended", "changes_requested"],
      appointment_status: [
        "pending_approval",
        "confirmed",
        "checked_in",
        "in_service",
        "completed",
        "cancelled",
        "rejected",
        "expired",
        "no_show",
      ],
      booking_source: ["online", "walk_in", "phone"],
      commission_type: ["fixed", "percentage"],
      notification_channel: ["in_app", "email", "sms"],
      payment_method: ["cash", "gcash", "maya", "card", "bank_transfer", "other", "ewallet"],
      payment_status: ["pending", "paid", "refunded", "voided", "failed", "partial", "unpaid"],
      resource_type: ["room", "chair", "equipment", "vehicle", "other"],
      review_status: ["pending", "published", "hidden"],
      subscription_status: ["trialing", "active", "past_due", "cancelled", "expired"],
      tenant_status: ["pending", "active", "suspended", "archived"],
      verification_status: ["pending", "approved", "rejected"],
      waitlist_status: ["waiting", "notified", "converted", "expired", "cancelled"],
    },
  },
} as const;
