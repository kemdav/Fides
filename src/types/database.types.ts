
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "account_applications": {
                  Row: {
                    "approved_at": string | null,"consent_accepted_at": string,"created_at": string,"decided_at": string | null,"email": string,"full_name": string,"id": string,"phone": string | null,"plan_code": string,"reference_code": string,"resubmitted_at": string | null,"review_notes": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["application_status"],"submitted_at": string,"tenant_id": string | null,"terms_accepted_at": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"consent_accepted_at": string,"created_at"?: string,"decided_at"?: string | null,"email": string,"full_name": string,"id"?: string,"phone"?: string | null,"plan_code": string,"reference_code"?: string,"resubmitted_at"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"submitted_at"?: string,"tenant_id"?: string | null,"terms_accepted_at": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "approved_at"?: string | null,"consent_accepted_at"?: string,"created_at"?: string,"decided_at"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"phone"?: string | null,"plan_code"?: string,"reference_code"?: string,"resubmitted_at"?: string | null,"review_notes"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["application_status"],"submitted_at"?: string,"tenant_id"?: string | null,"terms_accepted_at"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_applications_plan_code_fkey"
      columns: ["plan_code"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "account_applications_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"admin_activity_log": {
                  Row: {
                    "action": string,"actor": string,"actor_id": string | null,"after_value": string,"application_id": string | null,"before_value": string,"business_name": string,"category": string,"created_at": string,"id": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string,"actor_id"?: string | null,"after_value"?: string,"application_id"?: string | null,"before_value"?: string,"business_name": string,"category": string,"created_at"?: string,"id"?: string,"reason"?: string
                  }
                  Update: {
                    "action"?: string,"actor"?: string,"actor_id"?: string | null,"after_value"?: string,"application_id"?: string | null,"before_value"?: string,"business_name"?: string,"category"?: string,"created_at"?: string,"id"?: string,"reason"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_activity_log_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "account_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "admin_activity_log_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "admin_tenant_list"
      referencedColumns: ["application_id"]
    }
                  ]
                },"application_businesses": {
                  Row: {
                    "application_id": string,"business_name": string,"business_type": string,"city": string,"created_at": string,"established_year": number,"logo_path": string | null,"logo_url": string | null,"province": string,"requested_slug": string | null,"street_address": string,"updated_at": string,"zip_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"business_name": string,"business_type": string,"city": string,"created_at"?: string,"established_year": number,"logo_path"?: string | null,"logo_url"?: string | null,"province": string,"requested_slug"?: string | null,"street_address": string,"updated_at"?: string,"zip_code": string
                  }
                  Update: {
                    "application_id"?: string,"business_name"?: string,"business_type"?: string,"city"?: string,"created_at"?: string,"established_year"?: number,"logo_path"?: string | null,"logo_url"?: string | null,"province"?: string,"requested_slug"?: string | null,"street_address"?: string,"updated_at"?: string,"zip_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_businesses_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "account_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_businesses_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "admin_tenant_list"
      referencedColumns: ["application_id"]
    }
                  ]
                },"application_change_requests": {
                  Row: {
                    "application_id": string,"created_at": string,"document_types": (string)[],"expires_at": string,"id": string,"note": string | null,"requested_by": string,"token_hash": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"document_types": (string)[],"expires_at": string,"id"?: string,"note"?: string | null,"requested_by": string,"token_hash": string,"used_at"?: string | null
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"document_types"?: (string)[],"expires_at"?: string,"id"?: string,"note"?: string | null,"requested_by"?: string,"token_hash"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_change_requests_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "account_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_change_requests_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "admin_tenant_list"
      referencedColumns: ["application_id"]
    }
                  ]
                },"application_documents": {
                  Row: {
                    "application_id": string,"created_at": string,"document_type": string,"file_name": string | null,"id": string,"mime_type": string | null,"size_bytes": number | null,"storage_path": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"document_type": string,"file_name"?: string | null,"id"?: string,"mime_type"?: string | null,"size_bytes"?: number | null,"storage_path"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"document_type"?: string,"file_name"?: string | null,"id"?: string,"mime_type"?: string | null,"size_bytes"?: number | null,"storage_path"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_documents_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "account_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_documents_application_id_fkey"
      columns: ["application_id"]
isOneToOne: false
      referencedRelation: "admin_tenant_list"
      referencedColumns: ["application_id"]
    },{
      foreignKeyName: "application_documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    }
                  ]
                },"application_identities": {
                  Row: {
                    "application_id": string,"created_at": string,"date_of_birth": string,"id_document_path": string | null,"id_type": string,"owner_legal_name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"date_of_birth": string,"id_document_path"?: string | null,"id_type": string,"owner_legal_name": string,"updated_at"?: string
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"date_of_birth"?: string,"id_document_path"?: string | null,"id_type"?: string,"owner_legal_name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_identities_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "account_applications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_identities_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "admin_tenant_list"
      referencedColumns: ["application_id"]
    }
                  ]
                },"appointment_services": {
                  Row: {
                    "appointment_id": string,"duration_minutes": number,"price_cents": number,"service_id": string,"staff_id": string | null,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"duration_minutes": number,"price_cents": number,"service_id": string,"staff_id"?: string | null,"tenant_id": string
                  }
                  Update: {
                    "appointment_id"?: string,"duration_minutes"?: number,"price_cents"?: number,"service_id"?: string,"staff_id"?: string | null,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointment_services_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_services_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_services_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_services_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_services_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"appointment_status_history": {
                  Row: {
                    "appointment_id": string,"changed_at": string,"changed_by": string | null,"from_status": Database["public"]['Enums']["appointment_status"],"id": string,"note": string | null,"tenant_id": string,"to_status": Database["public"]['Enums']["appointment_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"changed_at"?: string,"changed_by"?: string | null,"from_status": Database["public"]['Enums']["appointment_status"],"id"?: string,"note"?: string | null,"tenant_id": string,"to_status": Database["public"]['Enums']["appointment_status"]
                  }
                  Update: {
                    "appointment_id"?: string,"changed_at"?: string,"changed_by"?: string | null,"from_status"?: Database["public"]['Enums']["appointment_status"],"id"?: string,"note"?: string | null,"tenant_id"?: string,"to_status"?: Database["public"]['Enums']["appointment_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointment_status_history_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_status_history_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointment_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointment_status_history_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"appointments": {
                  Row: {
                    "branch_id": string,"cancellation_reason": string | null,"cancelled_at": string | null,"created_at": string,"created_by": string | null,"customer_id": string | null,"ends_at": string,"id": string,"notes": string | null,"paid_cents": number,"payment_status": string,"source": Database["public"]['Enums']["booking_source"],"staff_id": string,"starts_at": string,"status": Database["public"]['Enums']["appointment_status"],"tenant_id": string,"timezone": string | null,"total_cents": number,"updated_at": string,"waitlist_entry_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"ends_at": string,"id"?: string,"notes"?: string | null,"paid_cents"?: number,"payment_status"?: string,"source"?: Database["public"]['Enums']["booking_source"],"staff_id": string,"starts_at": string,"status"?: Database["public"]['Enums']["appointment_status"],"tenant_id": string,"timezone"?: string | null,"total_cents"?: number,"updated_at"?: string,"waitlist_entry_id"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"customer_id"?: string | null,"ends_at"?: string,"id"?: string,"notes"?: string | null,"paid_cents"?: number,"payment_status"?: string,"source"?: Database["public"]['Enums']["booking_source"],"staff_id"?: string,"starts_at"?: string,"status"?: Database["public"]['Enums']["appointment_status"],"tenant_id"?: string,"timezone"?: string | null,"total_cents"?: number,"updated_at"?: string,"waitlist_entry_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_customer_id_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointments_customer_id_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_tenant_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "appointments_waitlist_entry_fkey"
      columns: ["tenant_id","waitlist_entry_id"]
isOneToOne: false
      referencedRelation: "waitlist_entries"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"breaks": {
                  Row: {
                    "ends_at": string,"id": string,"shift_id": string,"starts_at": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"id"?: string,"shift_id": string,"starts_at": string,"tenant_id": string
                  }
                  Update: {
                    "ends_at"?: string,"id"?: string,"shift_id"?: string,"starts_at"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "breaks_shift_fkey"
      columns: ["tenant_id","shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "breaks_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "active": boolean,"address": string | null,"created_at": string,"email": string | null,"id": string,"is_default": boolean,"name": string,"phone": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_default"?: boolean,"name": string,"phone"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_default"?: boolean,"name"?: string,"phone"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branches_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"business_closures": {
                  Row: {
                    "ends_at": string,"id": string,"reason": string | null,"starts_at": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"id"?: string,"reason"?: string | null,"starts_at": string,"tenant_id": string
                  }
                  Update: {
                    "ends_at"?: string,"id"?: string,"reason"?: string | null,"starts_at"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_closures_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"business_hours": {
                  Row: {
                    "branch_id": string,"closes_at": string,"day_of_week": number,"id": string,"is_closed": boolean,"opens_at": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string,"closes_at": string,"day_of_week": number,"id"?: string,"is_closed"?: boolean,"opens_at": string,"tenant_id": string
                  }
                  Update: {
                    "branch_id"?: string,"closes_at"?: string,"day_of_week"?: number,"id"?: string,"is_closed"?: boolean,"opens_at"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "business_hours_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "business_hours_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_invitations": {
                  Row: {
                    "accepted_at": string | null,"canceled_at": string | null,"created_at": string,"customer_id": string,"email": string,"expires_at": string,"id": string,"invited_by": string | null,"sent_at": string,"status": Database["public"]['Enums']["customer_invite_status"],"tenant_id": string,"token_hash": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"canceled_at"?: string | null,"created_at"?: string,"customer_id": string,"email": string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"sent_at"?: string,"status"?: Database["public"]['Enums']["customer_invite_status"],"tenant_id": string,"token_hash": string,"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"canceled_at"?: string | null,"created_at"?: string,"customer_id"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"invited_by"?: string | null,"sent_at"?: string,"status"?: Database["public"]['Enums']["customer_invite_status"],"tenant_id"?: string,"token_hash"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_invitations_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_invitations_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_invitations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_notes": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"customer_id": string,"id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id": string,"body": string,"created_at"?: string,"customer_id": string,"id"?: string,"tenant_id": string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_notes_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_notes_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_notes_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "customer_notes_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "archived_at": string | null,"birthday": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"marketing_opt_in": boolean,"phone": string | null,"profile_id": string | null,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"birthday"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"marketing_opt_in"?: boolean,"phone"?: string | null,"profile_id"?: string | null,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"birthday"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"marketing_opt_in"?: boolean,"phone"?: string | null,"profile_id"?: string | null,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"document_types": {
                  Row: {
                    "category": string,"code": string,"created_at": string,"description": string,"is_required": boolean,"label": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"code": string,"created_at"?: string,"description"?: string,"is_required"?: boolean,"label": string,"sort_order"?: number
                  }
                  Update: {
                    "category"?: string,"code"?: string,"created_at"?: string,"description"?: string,"is_required"?: boolean,"label"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"inquiries": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"name": string,"phone": string | null,"tenant_id": string | null,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"phone"?: string | null,"tenant_id"?: string | null,"topic": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"phone"?: string | null,"tenant_id"?: string | null,"topic"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inquiries_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"leaves": {
                  Row: {
                    "approved": boolean,"ends_on": string,"id": string,"reason": string | null,"staff_id": string,"starts_on": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved"?: boolean,"ends_on": string,"id"?: string,"reason"?: string | null,"staff_id": string,"starts_on": string,"tenant_id": string
                  }
                  Update: {
                    "approved"?: boolean,"ends_on"?: string,"id"?: string,"reason"?: string | null,"staff_id"?: string,"starts_on"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leaves_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "leaves_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "channel": Database["public"]['Enums']["notification_channel"],"created_at": string,"id": string,"payload": NonNullable<Json>,"read_at": string | null,"recipient_id": string,"tenant_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: Database["public"]['Enums']["notification_channel"],"created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"recipient_id": string,"tenant_id": string,"type": string
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["notification_channel"],"created_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"read_at"?: string | null,"recipient_id"?: string,"tenant_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_recipient_membership_fkey"
      columns: ["tenant_id","recipient_id"]
isOneToOne: false
      referencedRelation: "tenant_memberships"
      referencedColumns: ["tenant_id","profile_id"]
    },{
      foreignKeyName: "notifications_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"package_items": {
                  Row: {
                    "package_id": string,"quantity": number,"service_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "package_id": string,"quantity"?: number,"service_id": string,"tenant_id": string
                  }
                  Update: {
                    "package_id"?: string,"quantity"?: number,"service_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_items_package_fkey"
      columns: ["tenant_id","package_id"]
isOneToOne: false
      referencedRelation: "packages"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "package_items_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "package_items_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"duration_minutes": number,"id": string,"is_archived": boolean,"name": string,"price_cents": number,"slug": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number,"id"?: string,"is_archived"?: boolean,"name": string,"price_cents"?: number,"slug": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number,"id"?: string,"is_archived"?: boolean,"name"?: string,"price_cents"?: number,"slug"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "packages_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"password_reset_codes": {
                  Row: {
                    "attempts": number,"code_hash": string,"consumed_at": string | null,"created_at": string,"email": string,"expires_at": string,"id": string,"reset_token_hash": string | null,"user_id": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"code_hash": string,"consumed_at"?: string | null,"created_at"?: string,"email": string,"expires_at": string,"id"?: string,"reset_token_hash"?: string | null,"user_id": string,"verified_at"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"code_hash"?: string,"consumed_at"?: string | null,"created_at"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"reset_token_hash"?: string | null,"user_id"?: string,"verified_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "amount_cents": number,"appointment_id": string | null,"created_at": string,"created_by": string | null,"currency": string,"customer_id": string | null,"id": string,"method": Database["public"]['Enums']["payment_method"],"net_cents": number,"notes": string | null,"paid_at": string | null,"recorded_by": string | null,"reference": string | null,"reference_number": string | null,"refund_reason": string | null,"refunded_at": string | null,"refunded_by": string | null,"status": Database["public"]['Enums']["payment_status"],"tenant_id": string,"updated_at": string,"vat_cents": number,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents"?: number,"appointment_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"net_cents"?: number,"notes"?: string | null,"paid_at"?: string | null,"recorded_by"?: string | null,"reference"?: string | null,"reference_number"?: string | null,"refund_reason"?: string | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"tenant_id": string,"updated_at"?: string,"vat_cents"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount_cents"?: number,"appointment_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"customer_id"?: string | null,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"net_cents"?: number,"notes"?: string | null,"paid_at"?: string | null,"recorded_by"?: string | null,"reference"?: string | null,"reference_number"?: string | null,"refund_reason"?: string | null,"refunded_at"?: string | null,"refunded_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"tenant_id"?: string,"updated_at"?: string,"vat_cents"?: number,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "payments_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_refunded_by_fkey"
      columns: ["refunded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"merchant_verification_documents": {
                  Row: {
                    "created_at": string,"document_type": string,"file_name": string,"group_code": string,"id": string,"mime_type": string,"rejection_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"size_bytes": number,"status": string,"storage_path": string,"tenant_id": string,"updated_at": string,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_type": string,"file_name": string,"group_code": string,"id"?: string,"mime_type": string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"size_bytes": number,"status"?: string,"storage_path": string,"tenant_id": string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"document_type"?: string,"file_name"?: string,"group_code"?: string,"id"?: string,"mime_type"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"size_bytes"?: number,"status"?: string,"storage_path"?: string,"tenant_id"?: string,"updated_at"?: string,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "merchant_verification_documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "verification_document_types"
      referencedColumns: ["document_type"]
    },{
      foreignKeyName: "merchant_verification_documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_capabilities": {
                  Row: {
                    "capability": string,"enabled_at": string,"enabled_by": string | null,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capability": string,"enabled_at"?: string,"enabled_by"?: string | null,"tenant_id": string
                  }
                  Update: {
                    "capability"?: string,"enabled_at"?: string,"enabled_by"?: string | null,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_capabilities_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_document_types": {
                  Row: {
                    "document_type": string,"group_code": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "document_type": string,"group_code": string,"sort_order"?: number
                  }
                  Update: {
                    "document_type"?: string,"group_code"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                }
                ,"platform_admins": {
                  Row: {
                    "active": boolean,"created_at": string,"display_name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"display_name": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"display_name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string | null,"id": string,"role": Database["public"]['Enums']["app_role"],"tenant_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"role"?: Database["public"]['Enums']["app_role"],"tenant_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["app_role"],"tenant_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"qr_passes": {
                  Row: {
                    "appointment_id": string,"expires_at": string,"id": string,"issued_at": string,"tenant_id": string,"token": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"expires_at": string,"id"?: string,"issued_at"?: string,"tenant_id": string,"token"?: string,"used_at"?: string | null
                  }
                  Update: {
                    "appointment_id"?: string,"expires_at"?: string,"id"?: string,"issued_at"?: string,"tenant_id"?: string,"token"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "qr_passes_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "qr_passes_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "qr_passes_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"registration_email_codes": {
                  Row: {
                    "attempts": number,"code_hash": string,"email": string,"expires_at": string,"id": string,"send_count": number,"sent_at": string,"used_at": string | null,"window_started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"code_hash": string,"email": string,"expires_at": string,"id": string,"send_count": number,"sent_at": string,"used_at"?: string | null,"window_started_at": string
                  }
                  Update: {
                    "attempts"?: number,"code_hash"?: string,"email"?: string,"expires_at"?: string,"id"?: string,"send_count"?: number,"sent_at"?: string,"used_at"?: string | null,"window_started_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rejected_accounts": {
                  Row: {
                    "application_id": string | null,"business_name": string | null,"business_type": string | null,"created_at": string,"email": string,"email_sent": boolean,"full_name": string,"id": string,"location": string | null,"owner_legal_name": string | null,"phone": string | null,"plan_code": string | null,"reference_code": string | null,"rejected_at": string,"rejected_by": string,"rejection_reason": string,"submitted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"business_name"?: string | null,"business_type"?: string | null,"created_at"?: string,"email": string,"email_sent"?: boolean,"full_name": string,"id"?: string,"location"?: string | null,"owner_legal_name"?: string | null,"phone"?: string | null,"plan_code"?: string | null,"reference_code"?: string | null,"rejected_at"?: string,"rejected_by"?: string,"rejection_reason": string,"submitted_at"?: string | null
                  }
                  Update: {
                    "application_id"?: string | null,"business_name"?: string | null,"business_type"?: string | null,"created_at"?: string,"email"?: string,"email_sent"?: boolean,"full_name"?: string,"id"?: string,"location"?: string | null,"owner_legal_name"?: string | null,"phone"?: string | null,"plan_code"?: string | null,"reference_code"?: string | null,"rejected_at"?: string,"rejected_by"?: string,"rejection_reason"?: string,"submitted_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"resource_allocations": {
                  Row: {
                    "appointment_id": string | null,"created_at": string,"ends_at": string,"id": string,"resource_id": string,"starts_at": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id"?: string | null,"created_at"?: string,"ends_at": string,"id"?: string,"resource_id": string,"starts_at": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "appointment_id"?: string | null,"created_at"?: string,"ends_at"?: string,"id"?: string,"resource_id"?: string,"starts_at"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resource_allocations_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resource_allocations_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resource_allocations_resource_fkey"
      columns: ["tenant_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "resource_allocations_tenant_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "resource_allocations_tenant_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "resource_allocations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "branch_id": string,"active": boolean,"capacity": number,"created_at": string,"id": string,"name": string,"tenant_id": string,"type": Database["public"]['Enums']["resource_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string,"active"?: boolean,"capacity"?: number,"created_at"?: string,"id"?: string,"name": string,"tenant_id": string,"type"?: Database["public"]['Enums']["resource_type"],"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"active"?: boolean,"capacity"?: number,"created_at"?: string,"id"?: string,"name"?: string,"tenant_id"?: string,"type"?: Database["public"]['Enums']["resource_type"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "appointment_id": string | null,"comment": string | null,"created_at": string,"customer_id": string,"id": string,"published_at": string | null,"rating": number,"staff_id": string | null,"status": Database["public"]['Enums']["review_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id"?: string | null,"comment"?: string | null,"created_at"?: string,"customer_id": string,"id"?: string,"published_at"?: string | null,"rating": number,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "appointment_id"?: string | null,"comment"?: string | null,"created_at"?: string,"customer_id"?: string,"id"?: string,"published_at"?: string | null,"rating"?: number,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["review_status"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_appointment_fkey"
      columns: ["tenant_id","appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "reviews_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"service_addon_links": {
                  Row: {
                    "addon_id": string,"service_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "addon_id": string,"service_id": string,"tenant_id": string
                  }
                  Update: {
                    "addon_id"?: string,"service_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_addon_links_addon_fkey"
      columns: ["tenant_id","addon_id"]
isOneToOne: false
      referencedRelation: "service_addons"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_addon_links_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_addon_links_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"service_addons": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"duration_minutes": number,"id": string,"is_archived": boolean,"name": string,"price_cents": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number,"id"?: string,"is_archived"?: boolean,"name": string,"price_cents"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number,"id"?: string,"is_archived"?: boolean,"name"?: string,"price_cents"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_addons_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"service_categories": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"slug": string,"sort_order": number,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"slug": string,"sort_order"?: number,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"slug"?: string,"sort_order"?: number,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_categories_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"service_resources": {
                  Row: {
                    "resource_id": string,"service_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "resource_id": string,"service_id": string,"tenant_id": string
                  }
                  Update: {
                    "resource_id"?: string,"service_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "service_resources_resource_fkey"
      columns: ["tenant_id","resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_resources_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "service_resources_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"buffer_minutes": number,"category_id": string | null,"created_at": string,"description": string | null,"duration_minutes": number,"embedding": string | null,"id": string,"is_archived": boolean,"name": string,"price_cents": number,"slug": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"buffer_minutes"?: number,"category_id"?: string | null,"created_at"?: string,"description"?: string | null,"duration_minutes": number,"embedding"?: string | null,"id"?: string,"is_archived"?: boolean,"name": string,"price_cents"?: number,"slug": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"buffer_minutes"?: number,"category_id"?: string | null,"created_at"?: string,"description"?: string | null,"duration_minutes"?: number,"embedding"?: string | null,"id"?: string,"is_archived"?: boolean,"name"?: string,"price_cents"?: number,"slug"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_tenant_category_fkey"
      columns: ["tenant_id","category_id"]
isOneToOne: false
      referencedRelation: "service_categories"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "services_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"shifts": {
                  Row: {
                    "ends_at": string,"id": string,"staff_id": string,"starts_at": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"id"?: string,"staff_id": string,"starts_at": string,"tenant_id": string
                  }
                  Update: {
                    "ends_at"?: string,"id"?: string,"staff_id"?: string,"starts_at"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "shifts_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_email_change_cooldowns": {
                  Row: {
                    "expires_at": string,"profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "expires_at": string,"profile_id": string
                  }
                  Update: {
                    "expires_at"?: string,"profile_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_email_change_requests": {
                  Row: {
                    "claimed_at": string | null,"current_email": string,"expires_at": string,"new_email": string,"profile_id": string,"tenant_id": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "claimed_at"?: string | null,"current_email": string,"expires_at": string,"new_email": string,"profile_id": string,"tenant_id": string,"token_hash": string
                  }
                  Update: {
                    "claimed_at"?: string | null,"current_email"?: string,"expires_at"?: string,"new_email"?: string,"profile_id"?: string,"tenant_id"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_email_change_requests_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_invitations": {
                  Row: {
                    "accepted_at": string | null,"cancelled_at": string | null,"commission_type": Database["public"]['Enums']["commission_type"],"commission_value": number,"created_at": string,"email": string,"expires_at": string,"full_name": string,"id": string,"last_resent_at": string | null,"role": Database["public"]['Enums']["app_role"],"service_ids": (string)[],"tenant_id": string,"title": string | null,"token_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"cancelled_at"?: string | null,"commission_type"?: Database["public"]['Enums']["commission_type"],"commission_value"?: number,"created_at"?: string,"email": string,"expires_at": string,"full_name": string,"id"?: string,"last_resent_at"?: string | null,"role": Database["public"]['Enums']["app_role"],"service_ids"?: (string)[],"tenant_id": string,"title"?: string | null,"token_hash"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"cancelled_at"?: string | null,"commission_type"?: Database["public"]['Enums']["commission_type"],"commission_value"?: number,"created_at"?: string,"email"?: string,"expires_at"?: string,"full_name"?: string,"id"?: string,"last_resent_at"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"service_ids"?: (string)[],"tenant_id"?: string,"title"?: string | null,"token_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invitations_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_members": {
                  Row: {
                    "branch_id": string,"active": boolean,"bio": string | null,"commission_type": Database["public"]['Enums']["commission_type"],"commission_value": number,"created_at": string,"full_name": string,"id": string,"image_url": string | null,"phone": string | null,"profile_id": string | null,"sort_order": number,"tenant_id": string,"title": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string,"active"?: boolean,"bio"?: string | null,"commission_type"?: Database["public"]['Enums']["commission_type"],"commission_value"?: number,"created_at"?: string,"full_name": string,"id"?: string,"image_url"?: string | null,"phone"?: string | null,"profile_id"?: string | null,"sort_order"?: number,"tenant_id": string,"title"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"active"?: boolean,"bio"?: string | null,"commission_type"?: Database["public"]['Enums']["commission_type"],"commission_value"?: number,"created_at"?: string,"full_name"?: string,"id"?: string,"image_url"?: string | null,"phone"?: string | null,"profile_id"?: string | null,"sort_order"?: number,"tenant_id"?: string,"title"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_members_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_members_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_members_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_service_skills": {
                  Row: {
                    "service_id": string,"staff_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "service_id": string,"staff_id": string,"tenant_id": string
                  }
                  Update: {
                    "service_id"?: string,"staff_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_service_skills_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "staff_service_skills_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "staff_service_skills_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_invoices": {
                  Row: {
                    "amount_paid_cents": number,"billed_to_address": string,"billed_to_branch": string | null,"billed_to_email": string,"billed_to_name": string,"billed_to_tin": string | null,"billing_period_end": string,"billing_period_start": string,"created_at": string,"due_at": string,"id": string,"invoice_kind": string,"invoice_number": string,"issued_at": string,"paid_at": string | null,"status": string,"subscription_id": string | null,"subtotal_cents": number,"tenant_id": string,"tier_id": string | null,"tier_name": string,"total_cents": number,"updated_at": string,"vat_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_paid_cents"?: number,"billed_to_address"?: string,"billed_to_branch"?: string | null,"billed_to_email": string,"billed_to_name": string,"billed_to_tin"?: string | null,"billing_period_end": string,"billing_period_start": string,"created_at"?: string,"due_at": string,"id"?: string,"invoice_kind"?: string,"invoice_number": string,"issued_at"?: string,"paid_at"?: string | null,"status"?: string,"subscription_id"?: string | null,"subtotal_cents": number,"tenant_id": string,"tier_id"?: string | null,"tier_name": string,"total_cents": number,"updated_at"?: string,"vat_cents": number
                  }
                  Update: {
                    "amount_paid_cents"?: number,"billed_to_address"?: string,"billed_to_branch"?: string | null,"billed_to_email"?: string,"billed_to_name"?: string,"billed_to_tin"?: string | null,"billing_period_end"?: string,"billing_period_start"?: string,"created_at"?: string,"due_at"?: string,"id"?: string,"invoice_kind"?: string,"invoice_number"?: string,"issued_at"?: string,"paid_at"?: string | null,"status"?: string,"subscription_id"?: string | null,"subtotal_cents"?: number,"tenant_id"?: string,"tier_id"?: string | null,"tier_name"?: string,"total_cents"?: number,"updated_at"?: string,"vat_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_invoices_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_invoices_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_invoices_tier_id_fkey"
      columns: ["tier_id"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_payment_submissions": {
                  Row: {
                    "amount_cents": number,"bank_transfer_reference": string,"id": string,"invoice_id": string,"receipt_file_name": string | null,"receipt_storage_path": string | null,"reviewer_notes": string | null,"status": string,"submitted_at": string,"submitted_by": string | null,"tenant_id": string,"transfer_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"bank_transfer_reference": string,"id"?: string,"invoice_id": string,"receipt_file_name"?: string | null,"receipt_storage_path"?: string | null,"reviewer_notes"?: string | null,"status"?: string,"submitted_at"?: string,"submitted_by"?: string | null,"tenant_id": string,"transfer_date": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"bank_transfer_reference"?: string,"id"?: string,"invoice_id"?: string,"receipt_file_name"?: string | null,"receipt_storage_path"?: string | null,"reviewer_notes"?: string | null,"status"?: string,"submitted_at"?: string,"submitted_by"?: string | null,"tenant_id"?: string,"transfer_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_payment_submissions_invoice_id_fkey"
      columns: ["invoice_id"]
isOneToOne: false
      referencedRelation: "subscription_invoices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_payment_submissions_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_payment_submissions_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_plans": {
                  Row: {
                    "billing_cycle": string,"code": string,"created_at": string,"eyebrow": string,"features": (string)[],"is_active": boolean,"location_limit": number | null,"name": string,"price_php": number,"sort_order": number,"staff_limit": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_cycle"?: string,"code": string,"created_at"?: string,"eyebrow"?: string,"features"?: (string)[],"is_active"?: boolean,"location_limit"?: number | null,"name": string,"price_php": number,"sort_order"?: number,"staff_limit"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "billing_cycle"?: string,"code"?: string,"created_at"?: string,"eyebrow"?: string,"features"?: (string)[],"is_active"?: boolean,"location_limit"?: number | null,"name"?: string,"price_php"?: number,"sort_order"?: number,"staff_limit"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscription_tiers": {
                  Row: {
                    "active": boolean,"billing_interval": string,"code": string,"created_at": string,"description": string,"eyebrow": string,"features": (string)[],"id": string,"name": string,"price_cents": number,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"billing_interval"?: string,"code": string,"created_at"?: string,"description"?: string,"eyebrow"?: string,"features"?: (string)[],"id"?: string,"name": string,"price_cents"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"billing_interval"?: string,"code"?: string,"created_at"?: string,"description"?: string,"eyebrow"?: string,"features"?: (string)[],"id"?: string,"name"?: string,"price_cents"?: number,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "add_on_branches": number,"admin_scheduled_at": string | null,"admin_scheduled_tier_id": string | null,"cancel_at_period_end": boolean,"cancellation_reason": string | null,"cancelled_at": string | null,"created_at": string,"current_period_end": string | null,"current_period_start": string | null,"id": string,"reactivation_requested_at": string | null,"renewal_reminder_days": (number)[],"renewal_reminders_enabled": boolean,"scheduled_change_effective_at": string | null,"scheduled_tier_id": string | null,"status": Database["public"]['Enums']["subscription_status"],"tenant_id": string,"tier_id": string,"trial_conversion_scheduled": boolean,"trial_ends_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "add_on_branches"?: number,"admin_scheduled_at"?: string | null,"admin_scheduled_tier_id"?: string | null,"cancel_at_period_end"?: boolean,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"reactivation_requested_at"?: string | null,"renewal_reminder_days"?: (number)[],"renewal_reminders_enabled"?: boolean,"scheduled_change_effective_at"?: string | null,"scheduled_tier_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"tenant_id": string,"tier_id": string,"trial_conversion_scheduled"?: boolean,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "add_on_branches"?: number,"admin_scheduled_at"?: string | null,"admin_scheduled_tier_id"?: string | null,"cancel_at_period_end"?: boolean,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"created_at"?: string,"current_period_end"?: string | null,"current_period_start"?: string | null,"id"?: string,"reactivation_requested_at"?: string | null,"renewal_reminder_days"?: (number)[],"renewal_reminders_enabled"?: boolean,"scheduled_change_effective_at"?: string | null,"scheduled_tier_id"?: string | null,"status"?: Database["public"]['Enums']["subscription_status"],"tenant_id"?: string,"tier_id"?: string,"trial_conversion_scheduled"?: boolean,"trial_ends_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_admin_scheduled_tier_id_fkey"
      columns: ["admin_scheduled_tier_id"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_scheduled_tier_id_fkey"
      columns: ["scheduled_tier_id"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscriptions_tier_id_fkey"
      columns: ["tier_id"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_billing_profiles": {
                  Row: {
                    "billing_email": string,"billing_name": string,"branch_code": string | null,"cc_email": string | null,"city": string,"created_at": string,"postal_code": string,"province": string,"same_as_business_email": boolean,"street_barangay": string,"tenant_id": string,"tin": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing_email": string,"billing_name": string,"branch_code"?: string | null,"cc_email"?: string | null,"city"?: string,"created_at"?: string,"postal_code"?: string,"province"?: string,"same_as_business_email"?: boolean,"street_barangay"?: string,"tenant_id": string,"tin"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "billing_email"?: string,"billing_name"?: string,"branch_code"?: string | null,"cc_email"?: string | null,"city"?: string,"created_at"?: string,"postal_code"?: string,"province"?: string,"same_as_business_email"?: boolean,"street_barangay"?: string,"tenant_id"?: string,"tin"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_billing_profiles_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_memberships": {
                  Row: {
                    "created_at": string,"profile_id": string,"role": Database["public"]['Enums']["app_role"],"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"profile_id": string,"role"?: Database["public"]['Enums']["app_role"],"tenant_id": string
                  }
                  Update: {
                    "created_at"?: string,"profile_id"?: string,"role"?: Database["public"]['Enums']["app_role"],"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_memberships_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tenant_memberships_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenant_settings": {
                  Row: {
                    "about": string | null,"accent_color": string | null,"ai_concierge_enabled": boolean,"allow_indexing": boolean,"auto_confirm": boolean,"booking_lead_time_minutes": number,"booking_settings_updated_at": string | null,"booking_settings_updated_by": string | null,"business_category": string,"business_email": string | null,"cancellation_policy_notes": string | null,"cancellation_window_hours": number,"city_province": string | null,"cover_photo_name": string | null,"cover_photo_url": string | null,"created_at": string,"currency": string,"custom_domain": string | null,"custom_domain_last_checked_at": string | null,"custom_domain_status": string,"custom_domain_token": string | null,"default_buffer_minutes": number,"deposit_percent": number,"display_name": string | null,"dominant_color": string | null,"draft_settings": Json | null,"headline": string,"hours_mon_fri": string,"hours_sat": string,"hours_sun": string,"instagram": string | null,"is_published": boolean,"locale": string,"max_advance_days": number,"meta_description": string | null,"page_title": string | null,"phone_number": string | null,"postal_code": string | null,"published_at": string,"require_deposit": boolean,"reschedule_window_hours": number,"secondary_color": string | null,"show_contact_details": boolean,"show_featured_services": boolean,"show_opening_hours": boolean,"slot_interval_minutes": number,"social_description": string | null,"social_image_name": string | null,"social_image_url": string | null,"social_title": string | null,"staff_assignment_mode": string,"street_address": string | null,"supporting_message": string | null,"tagline": string | null,"tenant_id": string,"time_zone": string,"typography": string,"updated_at": string,"vat_rate_percent": number
                  }
                  ComputedFields: never
                  Insert: {
                    "about"?: string | null,"accent_color"?: string | null,"ai_concierge_enabled"?: boolean,"allow_indexing"?: boolean,"auto_confirm"?: boolean,"booking_lead_time_minutes"?: number,"booking_settings_updated_at"?: string | null,"booking_settings_updated_by"?: string | null,"business_category"?: string,"business_email"?: string | null,"cancellation_policy_notes"?: string | null,"cancellation_window_hours"?: number,"city_province"?: string | null,"cover_photo_name"?: string | null,"cover_photo_url"?: string | null,"created_at"?: string,"currency"?: string,"custom_domain"?: string | null,"custom_domain_last_checked_at"?: string | null,"custom_domain_status"?: string,"custom_domain_token"?: string | null,"default_buffer_minutes"?: number,"deposit_percent"?: number,"display_name"?: string | null,"dominant_color"?: string | null,"draft_settings"?: Json | null,"headline"?: string,"hours_mon_fri"?: string,"hours_sat"?: string,"hours_sun"?: string,"instagram"?: string | null,"is_published"?: boolean,"locale"?: string,"max_advance_days"?: number,"meta_description"?: string | null,"page_title"?: string | null,"phone_number"?: string | null,"postal_code"?: string | null,"published_at"?: string,"require_deposit"?: boolean,"reschedule_window_hours"?: number,"secondary_color"?: string | null,"show_contact_details"?: boolean,"show_featured_services"?: boolean,"show_opening_hours"?: boolean,"slot_interval_minutes"?: number,"social_description"?: string | null,"social_image_name"?: string | null,"social_image_url"?: string | null,"social_title"?: string | null,"staff_assignment_mode"?: string,"street_address"?: string | null,"supporting_message"?: string | null,"tagline"?: string | null,"tenant_id": string,"time_zone"?: string,"typography"?: string,"updated_at"?: string,"vat_rate_percent"?: number
                  }
                  Update: {
                    "about"?: string | null,"accent_color"?: string | null,"ai_concierge_enabled"?: boolean,"allow_indexing"?: boolean,"auto_confirm"?: boolean,"booking_lead_time_minutes"?: number,"booking_settings_updated_at"?: string | null,"booking_settings_updated_by"?: string | null,"business_category"?: string,"business_email"?: string | null,"cancellation_policy_notes"?: string | null,"cancellation_window_hours"?: number,"city_province"?: string | null,"cover_photo_name"?: string | null,"cover_photo_url"?: string | null,"created_at"?: string,"currency"?: string,"custom_domain"?: string | null,"custom_domain_last_checked_at"?: string | null,"custom_domain_status"?: string,"custom_domain_token"?: string | null,"default_buffer_minutes"?: number,"deposit_percent"?: number,"display_name"?: string | null,"dominant_color"?: string | null,"draft_settings"?: Json | null,"headline"?: string,"hours_mon_fri"?: string,"hours_sat"?: string,"hours_sun"?: string,"instagram"?: string | null,"is_published"?: boolean,"locale"?: string,"max_advance_days"?: number,"meta_description"?: string | null,"page_title"?: string | null,"phone_number"?: string | null,"postal_code"?: string | null,"published_at"?: string,"require_deposit"?: boolean,"reschedule_window_hours"?: number,"secondary_color"?: string | null,"show_contact_details"?: boolean,"show_featured_services"?: boolean,"show_opening_hours"?: boolean,"slot_interval_minutes"?: number,"social_description"?: string | null,"social_image_name"?: string | null,"social_image_url"?: string | null,"social_title"?: string | null,"staff_assignment_mode"?: string,"street_address"?: string | null,"supporting_message"?: string | null,"tagline"?: string | null,"tenant_id"?: string,"time_zone"?: string,"typography"?: string,"updated_at"?: string,"vat_rate_percent"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "tenant_settings_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: true
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"tenants": {
                  Row: {
                    "accent_color": string | null,"address": string | null,"brand_color": string | null,"created_at": string,"id": string,"logo_url": string | null,"name": string,"phone": string | null,"secondary_color": string | null,"slug": string,"status": Database["public"]['Enums']["tenant_status"],"timezone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"address"?: string | null,"brand_color"?: string | null,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name": string,"phone"?: string | null,"secondary_color"?: string | null,"slug": string,"status"?: Database["public"]['Enums']["tenant_status"],"timezone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "accent_color"?: string | null,"address"?: string | null,"brand_color"?: string | null,"created_at"?: string,"id"?: string,"logo_url"?: string | null,"name"?: string,"phone"?: string | null,"secondary_color"?: string | null,"slug"?: string,"status"?: Database["public"]['Enums']["tenant_status"],"timezone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tier_features": {
                  Row: {
                    "enabled": boolean,"feature_key": string,"id": string,"limit_value": number | null,"tier_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "enabled"?: boolean,"feature_key": string,"id"?: string,"limit_value"?: number | null,"tier_id": string
                  }
                  Update: {
                    "enabled"?: boolean,"feature_key"?: string,"id"?: string,"limit_value"?: number | null,"tier_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tier_features_tier_id_fkey"
      columns: ["tier_id"]
isOneToOne: false
      referencedRelation: "subscription_tiers"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_documents": {
                  Row: {
                    "created_at": string,"doc_type": string,"id": string,"rejection_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["verification_status"],"storage_path": string,"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"doc_type": string,"id"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"storage_path": string,"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"doc_type"?: string,"id"?: string,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["verification_status"],"storage_path"?: string,"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_documents_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_documents_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"waitlist_entries": {
                  Row: {
                    "converted_appointment_id": string | null,"created_at": string,"customer_id": string | null,"guest_name": string | null,"guest_phone": string | null,"id": string,"joined_at": string,"notes": string | null,"notified_at": string | null,"service_id": string | null,"staff_id": string | null,"status": Database["public"]['Enums']["waitlist_status"],"tenant_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "converted_appointment_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"guest_name"?: string | null,"guest_phone"?: string | null,"id"?: string,"joined_at"?: string,"notes"?: string | null,"notified_at"?: string | null,"service_id"?: string | null,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["waitlist_status"],"tenant_id": string,"updated_at"?: string
                  }
                  Update: {
                    "converted_appointment_id"?: string | null,"created_at"?: string,"customer_id"?: string | null,"guest_name"?: string | null,"guest_phone"?: string | null,"id"?: string,"joined_at"?: string,"notes"?: string | null,"notified_at"?: string | null,"service_id"?: string | null,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["waitlist_status"],"tenant_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "waitlist_entries_converted_appointment_fkey"
      columns: ["tenant_id","converted_appointment_id"]
isOneToOne: false
      referencedRelation: "appointment_list"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_converted_appointment_fkey"
      columns: ["tenant_id","converted_appointment_id"]
isOneToOne: false
      referencedRelation: "appointments"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_registry"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_customer_fkey"
      columns: ["tenant_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_service_fkey"
      columns: ["tenant_id","service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    },{
      foreignKeyName: "waitlist_entries_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "admin_review_list": {
                  Row: {
                    "business_name": string | null,"email": string | null,"erased": boolean | null,"id": string | null,"owner_name": string | null,"reference_code": string | null,"sort_at": string | null,"tab": string | null,"waiting_since": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"admin_tenant_list": {
                  Row: {
                    "application_id": string,"approved_at": string | null,"billing_status": string | null,"business_name": string | null,"email": string,"next_billing": string | null,"owner_name": string | null,"plan_code": string | null,"reference_code": string,"status": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"appointment_list": {
                  Row: {
                    "branch_id": string | null,"assigned_staff_ids": (string)[] | null,"customer_name": string | null,"first_service": string | null,"id": string,"noted_name": string | null,"service_names": string | null,"source": string | null,"staff_id": string,"staff_name": string | null,"starts_at": string,"status": string | null,"tenant_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "appointments_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "appointments_tenant_staff_fkey"
      columns: ["tenant_id","staff_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["tenant_id","id"]
    }
                  ]
                },"customer_registry": {
                  Row: {
                    "archived_at": string | null,"birthday": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"invite_status": string | null,"last_visit_at": string | null,"lifetime_spend_cents": number | null,"marketing_opt_in": boolean,"notes_count": number | null,"phone": string | null,"registered": boolean | null,"sort_at": string | null,"tenant_id": string,"total_visits": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "customers_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "tenants"
      referencedColumns: ["id"]
    }
                  ]
                },"report_ledger": {
                  Row: {
                    "book": string | null,"category": string | null,"customer": string | null,"day": string | null,"gross_cents": number | null,"id": string | null,"method": string | null,"occurred_at": string | null,"quantity": number | null,"reference": string | null,"service": string | null,"staff_name": string | null,"tenant_id": string | null,"vat_cents": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "accept_staff_invitation":
{ Args: { "p_profile_id": string,"p_token_hash": string }; Returns: undefined
                           },
"apply_due_plan_changes":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"approve_application":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_application_id": string,"p_slug_base": string,"p_trial_days": number }; Returns: string
                           },
"assert_tenant_operator":
{ Args: { "p_tenant_id": string }; Returns: undefined
                           },
"change_tenant_plan":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_application_id": string,"p_reason": string,"p_tier_code": string }; Returns: string
                           },
"convert_waitlist_entry_to_appointment":
{ Args: { "p_ends_at": string,"p_mark_notified"?: boolean,"p_notes"?: string,"p_staff_id": string,"p_starts_at": string,"p_tenant_id": string,"p_timezone"?: string,"p_waitlist_entry_id": string }; Returns: {
              "appointment_id": string,"waitlist_entry_id": string
            }[]
                           },
"create_walkin_appointment_safe":
{ Args: { "p_customer_id": string,"p_duration_minutes"?: number,"p_ends_at": string,"p_notes"?: string,"p_service_id": string,"p_staff_id": string,"p_starts_at": string,"p_tenant_id": string,"p_timezone"?: string,"p_total_cents"?: number }; Returns: {
              "appointment_id": string,"starts_at": string
            }[]
                           },
"current_profile_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"ensure_tenant_subscription_workspace":
{ Args: { "p_tenant_id": string }; Returns: undefined
                           },
"get_merchant_overview_metrics":
{ Args: { "p_current_end": string,"p_current_start": string,"p_previous_end": string,"p_previous_start": string,"p_tenant_id": string }; Returns: {
              "active_customer_count": number,"average_order_value_cents": number,"booking_count": number,"customer_growth_percent": number,"revenue_cents": number,"revenue_change_percent": number
            }[]
                           },
"get_my_tenant_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"get_staff_commission_totals":
{ Args: { "p_period_end": string,"p_period_start": string,"p_staff_id"?: string,"p_tenant_id": string }; Returns: {
              "commission_cents": number,"staff_id": string
            }[]
                           },
"is_assigned_service_staff":
{ Args: { "p_appointment_id": string,"p_tenant_id": string }; Returns: boolean
                           },
"is_platform_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"manage_staff_profile":
{ Args: { "p_actor_id": string,"p_bio": string,"p_commission_type": Database["public"]['Enums']["commission_type"],"p_commission_value": number,"p_full_name": string,"p_image_url": string | null,"p_phone": string | null,"p_role": Database["public"]['Enums']["app_role"],"p_service_ids": (string)[],"p_staff_id": string,"p_tenant_id": string,"p_title": string }; Returns: undefined
                           },
"match_services":
{ Args: { "match_count": number,"p_tenant_id": string,"query_embedding": string }; Returns: {
              "description": string,"duration_minutes": number,"id": string,"name": string,"price_cents": number,"similarity": number
            }[]
                           },
"missing_required_documents":
{ Args: { "_application_id": string }; Returns: {
              "code": string,"label": string
            }[]
                           },
"reject_application":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_application_id": string,"p_reason": string }; Returns: boolean
                           },
"renew_change_link":
{ Args: { "p_application_id": string,"p_expires_at": string,"p_token_hash": string }; Returns: boolean
                           },
"renew_staff_invitation":
{ Args: { "p_expected_expiry": string,"p_invitation_id": string,"p_tenant_id": string,"p_token_hash": string }; Returns: boolean
                           },
"report_ledger_totals":
{ Args: { "p_book": string,"p_category"?: string,"p_from": string,"p_method"?: string,"p_search"?: string,"p_tenant_id": string,"p_to": string }; Returns: {
              "gross_cents": number,"records": number,"vat_cents": number
            }[]
                           },
"report_summary":
{ Args: { "p_from": string,"p_source"?: string,"p_tenant_id": string,"p_to": string,"p_trend_from"?: string }; Returns: Json
                           },
"request_application_changes":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_application_id": string,"p_document_types": (string)[],"p_expires_at": string,"p_note": string | null,"p_token_hash": string }; Returns: undefined
                           },
"reschedule_appointment":
{ Args: { "p_appointment_id": string,"p_date": string,"p_expected_start": string,"p_tenant_id": string,"p_time": string }; Returns: undefined
                           },
"reserve_staff_email_change":
{ Args: { "p_profile_id": string }; Returns: boolean
                           },
"reserve_staff_invitation":
{ Args: { "p_actor_id": string,"p_commission_type": Database["public"]['Enums']["commission_type"],"p_commission_value": number,"p_email": string,"p_full_name": string,"p_role": Database["public"]['Enums']["app_role"],"p_service_ids": (string)[],"p_tenant_id": string,"p_title": string,"p_token_hash": string }; Returns: string
                           },
"save_plan":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_appointment_limit": number,"p_branch_limit": number,"p_code": string,"p_commissions": boolean,"p_custom_domain": boolean,"p_description": string,"p_eyebrow": string,"p_features": (string)[],"p_name": string,"p_new_code": string,"p_price_cents": number,"p_staff_limit": number }; Returns: Json
                           },
"set_account_access":
{ Args: { "p_actor_id": string,"p_actor_name": string,"p_application_ids": (string)[],"p_reason": string,"p_suspend": boolean }; Returns: number
                           },
"set_plan_active":
{ Args: { "p_active": boolean,"p_actor_id": string,"p_actor_name": string,"p_code": string }; Returns: undefined
                           },
"submit_application_changes":
{ Args: { "p_documents": Json,"p_token_hash": string }; Returns: string
                           },
"tenant_appointments_in_month":
{ Args: { "p_at"?: string,"p_tenant_id": string }; Returns: number
                           },
"tenant_can_book_online":
{ Args: { "p_at"?: string,"p_tenant_id": string }; Returns: boolean
                           },
"tenant_has_feature":
{ Args: { "p_feature": string,"p_tenant_id": string }; Returns: boolean
                           },
"tenant_plan_id":
{ Args: { "p_tenant_id": string }; Returns: string
                           },
"tenant_plan_limit":
{ Args: { "p_feature": string,"p_tenant_id": string }; Returns: number
                           },
"tenant_staff_seat_limit":
{ Args: { "p_tenant_id": string }; Returns: number
                           }
          }
          Enums: {
            "app_role": "admin"|"owner"|"receptionist"|"staff"|"customer","application_status": "pending"|"approved"|"rejected"|"suspended"|"changes_requested","appointment_status": "pending_approval"|"confirmed"|"checked_in"|"in_service"|"completed"|"cancelled"|"rejected"|"expired"|"no_show","booking_source": "online"|"walk_in"|"phone","commission_type": "fixed"|"percentage","customer_invite_status": "pending"|"accepted"|"canceled"|"superseded"|"expired","notification_channel": "in_app"|"email"|"sms","payment_method": "cash"|"gcash"|"maya"|"card"|"bank_transfer"|"other"|"ewallet","payment_status": "pending"|"paid"|"refunded"|"voided"|"failed"|"partial"|"unpaid","resource_type": "room"|"chair"|"equipment"|"vehicle"|"other","review_status": "pending"|"published"|"hidden","subscription_status": "trialing"|"active"|"past_due"|"cancelled"|"expired","tenant_status": "pending"|"active"|"suspended"|"archived","verification_status": "pending"|"approved"|"rejected","waitlist_status": "waiting"|"notified"|"converted"|"expired"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["admin", "owner", "receptionist", "staff", "customer"],"application_status": ["pending", "approved", "rejected", "suspended", "changes_requested"],"appointment_status": ["pending_approval", "confirmed", "checked_in", "in_service", "completed", "cancelled", "rejected", "expired", "no_show"],"booking_source": ["online", "walk_in", "phone"],"commission_type": ["fixed", "percentage"],"customer_invite_status": ["pending", "accepted", "canceled", "superseded", "expired"],"notification_channel": ["in_app", "email", "sms"],"payment_method": ["cash", "gcash", "maya", "card", "bank_transfer", "other", "ewallet"],"payment_status": ["pending", "paid", "refunded", "voided", "failed", "partial", "unpaid"],"resource_type": ["room", "chair", "equipment", "vehicle", "other"],"review_status": ["pending", "published", "hidden"],"subscription_status": ["trialing", "active", "past_due", "cancelled", "expired"],"tenant_status": ["pending", "active", "suspended", "archived"],"verification_status": ["pending", "approved", "rejected"],"waitlist_status": ["waiting", "notified", "converted", "expired", "cancelled"]
          }
        }
} as const
