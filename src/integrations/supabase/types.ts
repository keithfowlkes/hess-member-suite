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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      altcha_challenges: {
        Row: {
          created_at: string
          expires_at: string
          nonce: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          nonce: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          nonce?: string
        }
        Relationships: []
      }
      arctic_pricing_requests: {
        Row: {
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          id: string
          notes: string | null
          notified_emails: string[]
          organization_id: string | null
          organization_name: string
          state: string | null
          status: string
          updated_at: string
          user_id: string | null
          wants_pricing_info: boolean
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          notified_emails?: string[]
          organization_id?: string | null
          organization_name: string
          state?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          wants_pricing_info?: boolean
          zip_code?: string | null
        }
        Update: {
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          notified_emails?: string[]
          organization_id?: string | null
          organization_name?: string
          state?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          wants_pricing_info?: boolean
          zip_code?: string | null
        }
        Relationships: []
      }
      arctic_scan_rows: {
        Row: {
          category: string
          created_at: string
          events: number
          fetched_at: string
          id: string
          observation_time: string
          organization: string
          unique_event_group_ids: number
          unique_ips: number
          updated_at: string
          urgency: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          events?: number
          fetched_at?: string
          id?: string
          observation_time: string
          organization: string
          unique_event_group_ids?: number
          unique_ips?: number
          updated_at?: string
          urgency: string
        }
        Update: {
          category?: string
          created_at?: string
          events?: number
          fetched_at?: string
          id?: string
          observation_time?: string
          organization?: string
          unique_event_group_ids?: number
          unique_ips?: number
          updated_at?: string
          urgency?: string
        }
        Relationships: []
      }
      arctic_scan_syncs: {
        Row: {
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          observation_time: string | null
          row_count: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          observation_time?: string | null
          row_count?: number
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          observation_time?: string | null
          row_count?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      board_tab_views: {
        Row: {
          created_at: string
          tab: string
          updated_at: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          tab: string
          updated_at?: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          created_at?: string
          tab?: string
          updated_at?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: []
      }
      bulk_operations: {
        Row: {
          created_at: string | null
          id: string
          operation_data: Json | null
          operation_type: string
          performed_by: string | null
          registration_ids: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          operation_data?: Json | null
          operation_type: string
          performed_by?: string | null
          registration_ids: string[]
        }
        Update: {
          created_at?: string | null
          id?: string
          operation_data?: Json | null
          operation_type?: string
          performed_by?: string | null
          registration_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "bulk_operations_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partner_applications: {
        Row: {
          admin_note: string | null
          approved_level: string | null
          categories: string[]
          comments: string | null
          company_name: string
          contacts: NonNullable<Json>
          created_at: string
          decision_emailed_at: string | null
          description: string | null
          documents: NonNullable<Json>
          id: string
          institution_references: NonNullable<Json>
          logo_url: string | null
          member_offer: string | null
          partner_id: string | null
          requested_level: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          short_description: string | null
          status: string
          submitter_email: string
          submitter_name: string
          submitter_phone: string | null
          submitter_title: string | null
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          approved_level?: string | null
          categories?: string[]
          comments?: string | null
          company_name: string
          contacts?: NonNullable<Json>
          created_at?: string
          decision_emailed_at?: string | null
          description?: string | null
          documents?: NonNullable<Json>
          id?: string
          institution_references?: NonNullable<Json>
          logo_url?: string | null
          member_offer?: string | null
          partner_id?: string | null
          requested_level?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          short_description?: string | null
          status?: string
          submitter_email: string
          submitter_name: string
          submitter_phone?: string | null
          submitter_title?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          admin_note?: string | null
          approved_level?: string | null
          categories?: string[]
          comments?: string | null
          company_name?: string
          contacts?: NonNullable<Json>
          created_at?: string
          decision_emailed_at?: string | null
          description?: string | null
          documents?: NonNullable<Json>
          id?: string
          institution_references?: NonNullable<Json>
          logo_url?: string | null
          member_offer?: string | null
          partner_id?: string | null
          requested_level?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          short_description?: string | null
          status?: string
          submitter_email?: string
          submitter_name?: string
          submitter_phone?: string | null
          submitter_title?: string | null
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_partner_applications_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_applications_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partner_contacts: {
        Row: {
          created_at: string
          display_order: number
          email: string | null
          id: string
          name: string
          partner_id: string
          phone: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          email?: string | null
          id?: string
          name: string
          partner_id: string
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          email?: string | null
          id?: string
          name?: string
          partner_id?: string
          phone?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_partner_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partner_files: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          partner_id: string
          size_bytes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          partner_id: string
          size_bytes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          partner_id?: string
          size_bytes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_partner_files_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_files_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partner_reference_summaries: {
        Row: {
          created_at: string
          id: string
          partner_id: string
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          partner_id: string
          summary?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          partner_id?: string
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_partner_reference_summaries_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_reference_summaries_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: true
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partner_references: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          contact_title: string | null
          created_at: string
          display_order: number
          id: string
          institution_name: string
          notes: string | null
          organization_id: string | null
          partner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_title?: string | null
          created_at?: string
          display_order?: number
          id?: string
          institution_name: string
          notes?: string | null
          organization_id?: string | null
          partner_id: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_title?: string | null
          created_at?: string
          display_order?: number
          id?: string
          institution_name?: string
          notes?: string | null
          organization_id?: string | null
          partner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_partner_references_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_references_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_references_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_references_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      business_partners: {
        Row: {
          banner_url: string | null
          categories: string[]
          created_at: string
          created_by: string | null
          description_html: string | null
          display_order: number
          id: string
          is_featured: boolean
          is_published: boolean
          logo_url: string | null
          member_offer_html: string | null
          name: string
          partnership_level_id: string | null
          short_description: string | null
          slug: string
          updated_at: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          categories?: string[]
          created_at?: string
          created_by?: string | null
          description_html?: string | null
          display_order?: number
          id?: string
          is_featured?: boolean
          is_published?: boolean
          logo_url?: string | null
          member_offer_html?: string | null
          name: string
          partnership_level_id?: string | null
          short_description?: string | null
          slug: string
          updated_at?: string
          website_url?: string | null
        }
        Update: {
          banner_url?: string | null
          categories?: string[]
          created_at?: string
          created_by?: string | null
          description_html?: string | null
          display_order?: number
          id?: string
          is_featured?: boolean
          is_published?: boolean
          logo_url?: string | null
          member_offer_html?: string | null
          name?: string
          partnership_level_id?: string | null
          short_description?: string | null
          slug?: string
          updated_at?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_partners_partnership_level_id_fkey"
            columns: ["partnership_level_id"]
            isOneToOne: false
            referencedRelation: "partnership_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      communications: {
        Row: {
          communication_date: string
          communication_type: string
          contact_person_email: string | null
          contact_person_name: string | null
          contact_person_phone: string | null
          created_at: string
          created_by: string | null
          duration_minutes: number | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          notes: string
          organization_id: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          communication_date?: string
          communication_type: string
          contact_person_email?: string | null
          contact_person_name?: string | null
          contact_person_phone?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          notes: string
          organization_id: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          communication_date?: string
          communication_type?: string
          contact_person_email?: string | null
          contact_person_name?: string | null
          contact_person_phone?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          notes?: string
          organization_id?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "communications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      conference_registration_codes: {
        Row: {
          code: string
          conference_slug: string
          created_at: string
          id: string
          invoice_id: string | null
          issued_at: string
          organization_id: string
          redeemed_at: string | null
          redeemed_attendee_email: string | null
          redeemed_attendee_name: string | null
          send_error: string | null
          sent_status: string
          sent_to_conference_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          conference_slug?: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          issued_at?: string
          organization_id: string
          redeemed_at?: string | null
          redeemed_attendee_email?: string | null
          redeemed_attendee_name?: string | null
          send_error?: string | null
          sent_status?: string
          sent_to_conference_at?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          conference_slug?: string
          created_at?: string
          id?: string
          invoice_id?: string | null
          issued_at?: string
          organization_id?: string
          redeemed_at?: string | null
          redeemed_attendee_email?: string | null
          redeemed_attendee_name?: string | null
          send_error?: string | null
          sent_status?: string
          sent_to_conference_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conference_registration_codes_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conference_registration_codes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conference_registration_codes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_verification_queue: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          organization_id: string
          queued_by: string | null
          scheduled_for: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          organization_id: string
          queued_by?: string | null
          scheduled_for: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          organization_id?: string
          queued_by?: string | null
          scheduled_for?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_verification_queue_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_verification_queue_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_verifications: {
        Row: {
          confidence: string | null
          contact_name: string
          contact_title: string | null
          created_at: string
          found_title: string | null
          id: string
          institutional_url: string | null
          linkedin_url: string | null
          notes: string | null
          organization_id: string
          replacement_checked_at: string | null
          replacement_report: Json | null
          status: string
          summary: string | null
          updated_at: string
          verified_at: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          confidence?: string | null
          contact_name: string
          contact_title?: string | null
          created_at?: string
          found_title?: string | null
          id?: string
          institutional_url?: string | null
          linkedin_url?: string | null
          notes?: string | null
          organization_id: string
          replacement_checked_at?: string | null
          replacement_report?: Json | null
          status: string
          summary?: string | null
          updated_at?: string
          verified_at?: string
          verified_by?: string | null
        }
        Update: {
          confidence?: string | null
          contact_name?: string
          contact_title?: string | null
          created_at?: string
          found_title?: string | null
          id?: string
          institutional_url?: string | null
          linkedin_url?: string | null
          notes?: string | null
          organization_id?: string
          replacement_checked_at?: string | null
          replacement_report?: Json | null
          status?: string
          summary?: string | null
          updated_at?: string
          verified_at?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contact_verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contact_verifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_software_entries: {
        Row: {
          admin_notes: string | null
          created_at: string | null
          custom_value: string
          field_name: string
          id: string
          organization_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string | null
          custom_value: string
          field_name: string
          id?: string
          organization_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string | null
          custom_value?: string
          field_name?: string
          id?: string
          organization_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "custom_software_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_software_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboards: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_public: boolean
          layout: NonNullable<Json>
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_public?: boolean
          layout?: NonNullable<Json>
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_public?: boolean
          layout?: NonNullable<Json>
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      database_backups: {
        Row: {
          backup_data: NonNullable<Json>
          backup_size: number | null
          backup_type: string
          created_at: string
          created_by: string | null
          id: string
          row_count: number | null
          table_count: number | null
        }
        ComputedFields: never
        Insert: {
          backup_data: NonNullable<Json>
          backup_size?: number | null
          backup_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          row_count?: number | null
          table_count?: number | null
        }
        Update: {
          backup_data?: NonNullable<Json>
          backup_size?: number | null
          backup_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          row_count?: number | null
          table_count?: number | null
        }
        Relationships: []
      }
      email_logs: {
        Row: {
          created_at: string
          email_type: string
          id: string
          recipient: string
          result_data: Json | null
          sent_at: string
          subject: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_type: string
          id?: string
          recipient: string
          result_data?: Json | null
          sent_at?: string
          subject: string
          success?: boolean
        }
        Update: {
          created_at?: string
          email_type?: string
          id?: string
          recipient?: string
          result_data?: Json | null
          sent_at?: string
          subject?: string
          success?: boolean
        }
        Relationships: []
      }
      external_api_keys: {
        Row: {
          api_type: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          key_hash: string
          key_plain: string | null
          key_prefix: string
          last_used_at: string | null
          name: string
          request_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          api_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          key_hash: string
          key_plain?: string | null
          key_prefix: string
          last_used_at?: string | null
          name: string
          request_count?: number
          updated_at?: string
        }
        Update: {
          api_type?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          key_hash?: string
          key_plain?: string | null
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          request_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      external_app_access_log: {
        Row: {
          action: string
          app_id: string | null
          created_at: string | null
          id: string
          ip_address: string | null
          scopes_requested: string[] | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          app_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          scopes_requested?: string[] | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          app_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          scopes_requested?: string[] | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "external_app_access_log_app_id_fkey"
            columns: ["app_id"]
            isOneToOne: false
            referencedRelation: "external_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      external_applications: {
        Row: {
          allowed_scopes: string[] | null
          app_identifier: string
          app_url: string
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allowed_scopes?: string[] | null
          app_identifier: string
          app_url: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
        }
        Update: {
          allowed_scopes?: string[] | null
          app_identifier?: string
          app_url?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      form_field_configurations: {
        Row: {
          created_at: string
          description: string | null
          display_order: number | null
          field_id: string
          field_label: string
          field_name: string
          field_type: string
          id: string
          is_custom: boolean | null
          placeholder: string | null
          section: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          field_id: string
          field_label: string
          field_name: string
          field_type: string
          id?: string
          is_custom?: boolean | null
          placeholder?: string | null
          section: string
          updated_at?: string
          visibility: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number | null
          field_id?: string
          field_label?: string
          field_name?: string
          field_type?: string
          id?: string
          is_custom?: boolean | null
          placeholder?: string | null
          section?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: []
      }
      inbound_payment_notifications: {
        Row: {
          amount_paid: number | null
          contact_email: string | null
          created_at: string
          currency: string | null
          error_message: string | null
          external_reference: string | null
          id: string
          matched_invoice_id: string | null
          matched_organization_id: string | null
          organization_name: string | null
          paid_at: string | null
          payload: NonNullable<Json>
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          contact_email?: string | null
          created_at?: string
          currency?: string | null
          error_message?: string | null
          external_reference?: string | null
          id?: string
          matched_invoice_id?: string | null
          matched_organization_id?: string | null
          organization_name?: string | null
          paid_at?: string | null
          payload: NonNullable<Json>
          received_at?: string
          status?: string
        }
        Update: {
          amount_paid?: number | null
          contact_email?: string | null
          created_at?: string
          currency?: string | null
          error_message?: string | null
          external_reference?: string | null
          id?: string
          matched_invoice_id?: string | null
          matched_organization_id?: string | null
          organization_name?: string | null
          paid_at?: string | null
          payload?: NonNullable<Json>
          received_at?: string
          status?: string
        }
        Relationships: []
      }
      invoice_templates: {
        Row: {
          created_at: string
          custom_styles: Json | null
          footer_content: string | null
          header_content: string | null
          id: string
          is_default: boolean | null
          logo_url: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_styles?: Json | null
          footer_content?: string | null
          header_content?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_styles?: Json | null
          footer_content?: string | null
          header_content?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          due_date: string
          external_reference: string | null
          id: string
          invoice_date: string
          invoice_number: string
          notes: string | null
          opened_at: string | null
          organization_id: string
          paid_date: string | null
          payment_source: string | null
          period_end_date: string
          period_start_date: string
          prorated_amount: number | null
          sent_date: string | null
          status: Database["public"]["Enums"]["invoice_status"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          due_date: string
          external_reference?: string | null
          id?: string
          invoice_date?: string
          invoice_number: string
          notes?: string | null
          opened_at?: string | null
          organization_id: string
          paid_date?: string | null
          payment_source?: string | null
          period_end_date: string
          period_start_date: string
          prorated_amount?: number | null
          sent_date?: string | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string
          external_reference?: string | null
          id?: string
          invoice_date?: string
          invoice_number?: string
          notes?: string | null
          opened_at?: string | null
          organization_id?: string
          paid_date?: string | null
          payment_source?: string | null
          period_end_date?: string
          period_start_date?: string
          prorated_amount?: number | null
          sent_date?: string | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      map_coordinates: {
        Row: {
          created_at: string
          id: string
          state_code: string
          updated_at: string
          updated_by: string | null
          x_coordinate: number
          y_coordinate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          state_code: string
          updated_at?: string
          updated_by?: string | null
          x_coordinate: number
          y_coordinate: number
        }
        Update: {
          created_at?: string
          id?: string
          state_code?: string
          updated_at?: string
          updated_by?: string | null
          x_coordinate?: number
          y_coordinate?: number
        }
        Relationships: []
      }
      meeting_poll_invitees: {
        Row: {
          comment: string | null
          created_at: string
          email: string
          id: string
          invite_sent_at: string | null
          last_email_error: string | null
          last_reminded_at: string | null
          name: string | null
          poll_id: string
          responded_at: string | null
          source: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          email: string
          id?: string
          invite_sent_at?: string | null
          last_email_error?: string | null
          last_reminded_at?: string | null
          name?: string | null
          poll_id: string
          responded_at?: string | null
          source?: string
          token: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          email?: string
          id?: string
          invite_sent_at?: string | null
          last_email_error?: string | null
          last_reminded_at?: string | null
          name?: string | null
          poll_id?: string
          responded_at?: string | null
          source?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_poll_invitees_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "meeting_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_poll_options: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          poll_id: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          poll_id: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          poll_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "meeting_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_poll_votes: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          option_id: string
          poll_id: string
          response: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          option_id: string
          poll_id: string
          response: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          option_id?: string
          poll_id?: string
          response?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_poll_votes_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "meeting_poll_invitees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "meeting_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "meeting_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_polls: {
        Row: {
          allow_maybe: boolean
          created_at: string
          deadline: string | null
          description: string | null
          duration_minutes: number
          final_option_id: string | null
          hide_responses: boolean
          id: string
          location: string | null
          notify_on_response: boolean
          organizer_email: string
          organizer_id: string
          organizer_name: string
          share_token: string
          status: string
          timezone: string
          title: string
          updated_at: string
          zoom_link: string | null
        }
        ComputedFields: never
        Insert: {
          allow_maybe?: boolean
          created_at?: string
          deadline?: string | null
          description?: string | null
          duration_minutes?: number
          final_option_id?: string | null
          hide_responses?: boolean
          id?: string
          location?: string | null
          notify_on_response?: boolean
          organizer_email: string
          organizer_id: string
          organizer_name: string
          share_token: string
          status?: string
          timezone?: string
          title: string
          updated_at?: string
          zoom_link?: string | null
        }
        Update: {
          allow_maybe?: boolean
          created_at?: string
          deadline?: string | null
          description?: string | null
          duration_minutes?: number
          final_option_id?: string | null
          hide_responses?: boolean
          id?: string
          location?: string | null
          notify_on_response?: boolean
          organizer_email?: string
          organizer_id?: string
          organizer_name?: string
          share_token?: string
          status?: string
          timezone?: string
          title?: string
          updated_at?: string
          zoom_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_polls_final_option_fk"
            columns: ["final_option_id"]
            isOneToOne: false
            referencedRelation: "meeting_poll_options"
            referencedColumns: ["id"]
          },
        ]
      }
      member_registration_updates: {
        Row: {
          admin_notes: string | null
          approximate_date_joined_hess: string | null
          created_at: string
          existing_organization_id: string | null
          existing_organization_name: string | null
          id: string
          network_infrastructure: string | null
          organization_data: NonNullable<Json>
          registration_data: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          secondary_contact_phone: string | null
          status: string
          submission_type: string
          submitted_at: string
          submitted_email: string
          updated_at: string
          voip: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          approximate_date_joined_hess?: string | null
          created_at?: string
          existing_organization_id?: string | null
          existing_organization_name?: string | null
          id?: string
          network_infrastructure?: string | null
          organization_data?: NonNullable<Json>
          registration_data?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          secondary_contact_phone?: string | null
          status?: string
          submission_type?: string
          submitted_at?: string
          submitted_email: string
          updated_at?: string
          voip?: string | null
        }
        Update: {
          admin_notes?: string | null
          approximate_date_joined_hess?: string | null
          created_at?: string
          existing_organization_id?: string | null
          existing_organization_name?: string | null
          id?: string
          network_infrastructure?: string | null
          organization_data?: NonNullable<Json>
          registration_data?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          secondary_contact_phone?: string | null
          status?: string
          submission_type?: string
          submitted_at?: string
          submitted_email?: string
          updated_at?: string
          voip?: string | null
        }
        Relationships: []
      }
      organization_deletions: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          created_at: string
          deleted_at: string
          deleted_by: string | null
          id: string
          organization_id: string
          organization_name: string
          restored_at: string | null
          restored_by: string | null
          snapshot: Json | null
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          organization_id: string
          organization_name: string
          restored_at?: string | null
          restored_by?: string | null
          snapshot?: Json | null
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deleted_at?: string
          deleted_by?: string | null
          id?: string
          organization_id?: string
          organization_name?: string
          restored_at?: string | null
          restored_by?: string | null
          snapshot?: Json | null
        }
        Relationships: []
      }
      organization_invitations: {
        Row: {
          can_edit_organization: boolean
          created_at: string
          email: string
          expires_at: string
          id: string
          invitation_token: string
          invited_by: string
          invited_first_name: string | null
          invited_last_name: string | null
          organization_id: string
          revoked_at: string | null
          status: string
          updated_at: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          can_edit_organization?: boolean
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invitation_token: string
          invited_by: string
          invited_first_name?: string | null
          invited_last_name?: string | null
          organization_id: string
          revoked_at?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
        }
        Update: {
          can_edit_organization?: boolean
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string
          invited_first_name?: string | null
          invited_last_name?: string | null
          organization_id?: string
          revoked_at?: string | null
          status?: string
          updated_at?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_profile_edit_requests: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          organization_id: string
          original_organization_data: NonNullable<Json>
          original_profile_data: Json | null
          requested_by: string
          status: string
          updated_at: string
          updated_organization_data: NonNullable<Json>
          updated_profile_data: Json | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          organization_id: string
          original_organization_data: NonNullable<Json>
          original_profile_data?: Json | null
          requested_by: string
          status?: string
          updated_at?: string
          updated_organization_data: NonNullable<Json>
          updated_profile_data?: Json | null
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          original_organization_data?: NonNullable<Json>
          original_profile_data?: Json | null
          requested_by?: string
          status?: string
          updated_at?: string
          updated_organization_data?: NonNullable<Json>
          updated_profile_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_profile_edit_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_profile_edit_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_reassignment_requests: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          new_contact_email: string
          new_organization_data: NonNullable<Json>
          organization_id: string
          original_organization_data: Json | null
          requested_by: string | null
          status: string
          updated_at: string
          user_registration_data: Json | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          new_contact_email: string
          new_organization_data: NonNullable<Json>
          organization_id: string
          original_organization_data?: Json | null
          requested_by?: string | null
          status?: string
          updated_at?: string
          user_registration_data?: Json | null
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          new_contact_email?: string
          new_organization_data?: NonNullable<Json>
          organization_id?: string
          original_organization_data?: Json | null
          requested_by?: string | null
          status?: string
          updated_at?: string
          user_registration_data?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_reassignment_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_reassignment_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_transfer_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          current_contact_id: string | null
          expires_at: string
          id: string
          new_contact_email: string
          new_contact_first_name: string | null
          new_contact_id: string | null
          new_contact_last_name: string | null
          org_updated_at: string | null
          organization_id: string
          requested_by: string
          status: string
          transfer_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_contact_id?: string | null
          expires_at: string
          id?: string
          new_contact_email: string
          new_contact_first_name?: string | null
          new_contact_id?: string | null
          new_contact_last_name?: string | null
          org_updated_at?: string | null
          organization_id: string
          requested_by: string
          status?: string
          transfer_token: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_contact_id?: string | null
          expires_at?: string
          id?: string
          new_contact_email?: string
          new_contact_first_name?: string | null
          new_contact_id?: string | null
          new_contact_last_name?: string | null
          org_updated_at?: string | null
          organization_id?: string
          requested_by?: string
          status?: string
          transfer_token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_transfer_requests_current_contact_id_fkey"
            columns: ["current_contact_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_transfer_requests_new_contact_id_fkey"
            columns: ["new_contact_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_transfer_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_transfer_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address_line_1: string | null
          address_line_2: string | null
          admissions_crm: string | null
          alumni_advancement_crm: string | null
          annual_fee_amount: number | null
          approximate_date_joined_hess: string | null
          city: string | null
          contact_person_id: string | null
          country: string | null
          created_at: string
          document_management: string | null
          door_access: string | null
          email: string | null
          financial_aid: string | null
          financial_system: string | null
          hcm_hr: string | null
          housing_management: string | null
          id: string
          identity_management: string | null
          learning_management: string | null
          meal_plan_management: string | null
          membership_end_date: string | null
          membership_start_date: string | null
          membership_status:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name: string
          network_infrastructure: string | null
          notes: string | null
          organization_type: string | null
          other_software_comments: string | null
          partner_program_interest: string[] | null
          payment_platform: string | null
          payroll_system: string | null
          phone: string | null
          primary_contact_title: string | null
          primary_office_apple: boolean | null
          primary_office_dell: boolean | null
          primary_office_hp: boolean | null
          primary_office_lenovo: boolean | null
          primary_office_microsoft: boolean | null
          primary_office_other: boolean | null
          primary_office_other_details: string | null
          purchasing_system: string | null
          secondary_contact_email: string | null
          secondary_contact_phone: string | null
          secondary_contact_title: string | null
          secondary_first_name: string | null
          secondary_last_name: string | null
          show_systems_to_members: boolean
          state: string | null
          state_association: string | null
          student_fte: number | null
          student_information_system: string | null
          updated_at: string
          voip: string | null
          website: string | null
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          address_line_1?: string | null
          address_line_2?: string | null
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          annual_fee_amount?: number | null
          approximate_date_joined_hess?: string | null
          city?: string | null
          contact_person_id?: string | null
          country?: string | null
          created_at?: string
          document_management?: string | null
          door_access?: string | null
          email?: string | null
          financial_aid?: string | null
          financial_system?: string | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string
          identity_management?: string | null
          learning_management?: string | null
          meal_plan_management?: string | null
          membership_end_date?: string | null
          membership_start_date?: string | null
          membership_status?:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name: string
          network_infrastructure?: string | null
          notes?: string | null
          organization_type?: string | null
          other_software_comments?: string | null
          partner_program_interest?: string[] | null
          payment_platform?: string | null
          payroll_system?: string | null
          phone?: string | null
          primary_contact_title?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          primary_office_other_details?: string | null
          purchasing_system?: string | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          show_systems_to_members?: boolean
          state?: string | null
          state_association?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          updated_at?: string
          voip?: string | null
          website?: string | null
          zip_code?: string | null
        }
        Update: {
          address_line_1?: string | null
          address_line_2?: string | null
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          annual_fee_amount?: number | null
          approximate_date_joined_hess?: string | null
          city?: string | null
          contact_person_id?: string | null
          country?: string | null
          created_at?: string
          document_management?: string | null
          door_access?: string | null
          email?: string | null
          financial_aid?: string | null
          financial_system?: string | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string
          identity_management?: string | null
          learning_management?: string | null
          meal_plan_management?: string | null
          membership_end_date?: string | null
          membership_start_date?: string | null
          membership_status?:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name?: string
          network_infrastructure?: string | null
          notes?: string | null
          organization_type?: string | null
          other_software_comments?: string | null
          partner_program_interest?: string[] | null
          payment_platform?: string | null
          payroll_system?: string | null
          phone?: string | null
          primary_contact_title?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          primary_office_other_details?: string | null
          purchasing_system?: string | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          show_systems_to_members?: boolean
          state?: string | null
          state_association?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          updated_at?: string
          voip?: string | null
          website?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_contact_person_id_fkey"
            columns: ["contact_person_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_interest_contacts: {
        Row: {
          cohort_leader_id: string
          contacted_at: string
          created_at: string
          id: string
          notes: string | null
          organization_id: string
          partner_program: string
        }
        ComputedFields: never
        Insert: {
          cohort_leader_id: string
          contacted_at?: string
          created_at?: string
          id?: string
          notes?: string | null
          organization_id: string
          partner_program: string
        }
        Update: {
          cohort_leader_id?: string
          contacted_at?: string
          created_at?: string
          id?: string
          notes?: string | null
          organization_id?: string
          partner_program?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_interest_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partner_interest_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      partnership_levels: {
        Row: {
          badge_style: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          is_highlighted: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge_style?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          badge_style?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      pending_registrations: {
        Row: {
          address: string | null
          admin_notes: string | null
          admissions_crm: string | null
          alumni_advancement_crm: string | null
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          approximate_date_joined_hess: string | null
          city: string | null
          created_at: string
          document_management: string | null
          door_access: string | null
          duplicate_check_status: string | null
          email: string
          financial_aid: string | null
          financial_system: string | null
          first_name: string
          flags: string[] | null
          hcm_hr: string | null
          housing_management: string | null
          id: string
          identity_management: string | null
          is_private_nonprofit: boolean | null
          last_name: string
          learning_management: string | null
          login_hint: string | null
          meal_plan_management: string | null
          network_infrastructure: string | null
          organization_name: string
          original_submission_id: string | null
          other_software_comments: string | null
          partner_program_interest: string[] | null
          password_hash: string
          payment_platform: string | null
          payroll_system: string | null
          primary_contact_title: string | null
          primary_office_apple: boolean | null
          primary_office_dell: boolean | null
          primary_office_hp: boolean | null
          primary_office_lenovo: boolean | null
          primary_office_microsoft: boolean | null
          primary_office_other: boolean | null
          primary_office_other_details: string | null
          priority_level: string | null
          purchasing_system: string | null
          rejection_reason: string | null
          rejection_requires_resubmission: boolean | null
          requested_cohorts: Json | null
          resubmission_count: number | null
          secondary_contact_email: string | null
          secondary_contact_phone: string | null
          secondary_contact_title: string | null
          secondary_first_name: string | null
          secondary_last_name: string | null
          state: string | null
          state_association: string | null
          student_fte: number | null
          student_information_system: string | null
          updated_at: string
          voip: string | null
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          approximate_date_joined_hess?: string | null
          city?: string | null
          created_at?: string
          document_management?: string | null
          door_access?: string | null
          duplicate_check_status?: string | null
          email: string
          financial_aid?: string | null
          financial_system?: string | null
          first_name: string
          flags?: string[] | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string
          identity_management?: string | null
          is_private_nonprofit?: boolean | null
          last_name: string
          learning_management?: string | null
          login_hint?: string | null
          meal_plan_management?: string | null
          network_infrastructure?: string | null
          organization_name: string
          original_submission_id?: string | null
          other_software_comments?: string | null
          partner_program_interest?: string[] | null
          password_hash: string
          payment_platform?: string | null
          payroll_system?: string | null
          primary_contact_title?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          primary_office_other_details?: string | null
          priority_level?: string | null
          purchasing_system?: string | null
          rejection_reason?: string | null
          rejection_requires_resubmission?: boolean | null
          requested_cohorts?: Json | null
          resubmission_count?: number | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          state?: string | null
          state_association?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          updated_at?: string
          voip?: string | null
          zip?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          approximate_date_joined_hess?: string | null
          city?: string | null
          created_at?: string
          document_management?: string | null
          door_access?: string | null
          duplicate_check_status?: string | null
          email?: string
          financial_aid?: string | null
          financial_system?: string | null
          first_name?: string
          flags?: string[] | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string
          identity_management?: string | null
          is_private_nonprofit?: boolean | null
          last_name?: string
          learning_management?: string | null
          login_hint?: string | null
          meal_plan_management?: string | null
          network_infrastructure?: string | null
          organization_name?: string
          original_submission_id?: string | null
          other_software_comments?: string | null
          partner_program_interest?: string[] | null
          password_hash?: string
          payment_platform?: string | null
          payroll_system?: string | null
          primary_contact_title?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          primary_office_other_details?: string | null
          priority_level?: string | null
          purchasing_system?: string | null
          rejection_reason?: string | null
          rejection_requires_resubmission?: boolean | null
          requested_cohorts?: Json | null
          resubmission_count?: number | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          state?: string | null
          state_association?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          updated_at?: string
          voip?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pending_registrations_original_submission_id_fkey"
            columns: ["original_submission_id"]
            isOneToOne: false
            referencedRelation: "pending_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          first_name: string
          id: string
          last_name: string
          login_hint: string | null
          organization: string | null
          phone: string | null
          primary_contact_title: string | null
          secondary_contact_email: string | null
          secondary_contact_phone: string | null
          secondary_contact_title: string | null
          secondary_first_name: string | null
          secondary_last_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name: string
          id?: string
          last_name: string
          login_hint?: string | null
          organization?: string | null
          phone?: string | null
          primary_contact_title?: string | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          last_name?: string
          login_hint?: string | null
          organization?: string | null
          phone?: string | null
          primary_contact_title?: string | null
          secondary_contact_email?: string | null
          secondary_contact_phone?: string | null
          secondary_contact_title?: string | null
          secondary_first_name?: string | null
          secondary_last_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      public_pages: {
        Row: {
          content: string
          created_at: string
          created_by: string
          id: string
          is_published: boolean
          meta_description: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by: string
          id?: string
          is_published?: boolean
          meta_description?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          is_published?: boolean
          meta_description?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      registration_analytics: {
        Row: {
          additional_data: Json | null
          created_at: string | null
          id: string
          metric_date: string
          metric_name: string
          metric_value: number
        }
        ComputedFields: never
        Insert: {
          additional_data?: Json | null
          created_at?: string | null
          id?: string
          metric_date?: string
          metric_name: string
          metric_value: number
        }
        Update: {
          additional_data?: Json | null
          created_at?: string | null
          id?: string
          metric_date?: string
          metric_name?: string
          metric_value?: number
        }
        Relationships: []
      }
      scheduled_email_queue: {
        Row: {
          attempts: number
          batch_id: string
          created_at: string
          email_type: string
          id: string
          invoice_id: string | null
          last_error: string | null
          organization_id: string | null
          organization_name: string | null
          recipient: string
          scheduled_send_at: string
          sent_at: string | null
          status: string
          subject: string
          template_html: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          batch_id: string
          created_at?: string
          email_type?: string
          id?: string
          invoice_id?: string | null
          last_error?: string | null
          organization_id?: string | null
          organization_name?: string | null
          recipient: string
          scheduled_send_at?: string
          sent_at?: string | null
          status?: string
          subject: string
          template_html: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          batch_id?: string
          created_at?: string
          email_type?: string
          id?: string
          invoice_id?: string | null
          last_error?: string | null
          organization_id?: string | null
          organization_name?: string | null
          recipient?: string
          scheduled_send_at?: string
          sent_at?: string | null
          status?: string
          subject?: string
          template_html?: string
          updated_at?: string
        }
        Relationships: []
      }
      simplelists_cohort_mappings: {
        Row: {
          created_at: string
          field_value: string
          id: string
          is_active: boolean
          simplelists_list_name: string
          system_field: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_value: string
          id?: string
          is_active?: boolean
          simplelists_list_name: string
          system_field: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_value?: string
          id?: string
          is_active?: boolean
          simplelists_list_name?: string
          system_field?: string
          updated_at?: string
        }
        Relationships: []
      }
      simplelists_sync_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          email: string
          error_message: string | null
          id: string
          organization_name: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          email: string
          error_message?: string | null
          id?: string
          organization_name?: string | null
          status?: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          email?: string
          error_message?: string | null
          id?: string
          organization_name?: string | null
          status?: string
        }
        Relationships: []
      }
      survey_answers: {
        Row: {
          answer_options: Json | null
          answer_text: string | null
          created_at: string | null
          id: string
          question_id: string
          response_id: string
        }
        ComputedFields: never
        Insert: {
          answer_options?: Json | null
          answer_text?: string | null
          created_at?: string | null
          id?: string
          question_id: string
          response_id: string
        }
        Update: {
          answer_options?: Json | null
          answer_text?: string | null
          created_at?: string | null
          id?: string
          question_id?: string
          response_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "survey_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "survey_answers_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "survey_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_questions: {
        Row: {
          created_at: string | null
          display_order: number
          id: string
          options: Json | null
          question_text: string
          question_type: string
          required: boolean | null
          survey_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          display_order: number
          id?: string
          options?: Json | null
          question_text: string
          question_type: string
          required?: boolean | null
          survey_id: string
        }
        Update: {
          created_at?: string | null
          display_order?: number
          id?: string
          options?: Json | null
          question_text?: string
          question_type?: string
          required?: boolean | null
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_questions_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_responses: {
        Row: {
          id: string
          organization_id: string | null
          submitted_at: string | null
          survey_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          organization_id?: string | null
          submitted_at?: string | null
          survey_id: string
          user_id: string
        }
        Update: {
          id?: string
          organization_id?: string | null
          submitted_at?: string | null
          survey_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_responses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "survey_responses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "public_organization_directory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          target_audience: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          target_audience?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          target_audience?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      system_analytics_datacube: {
        Row: {
          created_at: string | null
          id: string
          institution_count: number
          institution_details: Json | null
          last_updated: string | null
          system_field: string
          system_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          institution_count?: number
          institution_details?: Json | null
          last_updated?: string | null
          system_field: string
          system_name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          institution_count?: number
          institution_details?: Json | null
          last_updated?: string | null
          system_field?: string
          system_name?: string
        }
        Relationships: []
      }
      system_field_options: {
        Row: {
          created_at: string
          field_name: string
          id: string
          option_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_name: string
          id?: string
          option_value: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          field_name?: string
          id?: string
          option_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_messages: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          email_type: string | null
          id: string
          is_active: boolean
          priority: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          email_type?: string | null
          id?: string
          is_active?: boolean
          priority?: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          email_type?: string | null
          id?: string
          is_active?: boolean
          priority?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      trend_analytics_entries: {
        Row: {
          analytic_key: string
          created_at: string
          description: string | null
          display_order: number
          enabled: boolean
          id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          analytic_key: string
          created_at?: string
          description?: string | null
          display_order?: number
          enabled?: boolean
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          analytic_key?: string
          created_at?: string
          description?: string | null
          display_order?: number
          enabled?: boolean
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_cohorts: {
        Row: {
          cohort: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cohort: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          cohort?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_messages: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          message_type: string
          organization: string | null
          updated_at: string
          user_email: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          message_type?: string
          organization?: string | null
          updated_at?: string
          user_email: string
          user_id?: string | null
          user_name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          message_type?: string
          organization?: string | null
          updated_at?: string
          user_email?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_business_partner_contacts: {
        Row: {
          display_order: number | null
          email: string | null
          id: string | null
          name: string | null
          partner_id: string | null
          phone: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "business_partner_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "business_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_partner_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "public_business_partner_directory"
            referencedColumns: ["id"]
          },
        ]
      }
      public_business_partner_directory: {
        Row: {
          banner_url: string | null
          categories: string[] | null
          description_html: string | null
          display_order: number | null
          id: string | null
          is_featured: boolean | null
          logo_url: string | null
          name: string | null
          partnership_level_id: string | null
          short_description: string | null
          slug: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          banner_url?: string | null
          categories?: string[] | null
          description_html?: string | null
          display_order?: number | null
          id?: string | null
          is_featured?: boolean | null
          logo_url?: string | null
          name?: string | null
          partnership_level_id?: string | null
          short_description?: string | null
          slug?: string | null
          website_url?: string | null
        }
        Update: {
          banner_url?: string | null
          categories?: string[] | null
          description_html?: string | null
          display_order?: number | null
          id?: string | null
          is_featured?: boolean | null
          logo_url?: string | null
          name?: string | null
          partnership_level_id?: string | null
          short_description?: string | null
          slug?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_partners_partnership_level_id_fkey"
            columns: ["partnership_level_id"]
            isOneToOne: false
            referencedRelation: "partnership_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      public_organization_directory: {
        Row: {
          admissions_crm: string | null
          alumni_advancement_crm: string | null
          city: string | null
          document_management: string | null
          door_access: string | null
          financial_aid: string | null
          financial_system: string | null
          hcm_hr: string | null
          housing_management: string | null
          id: string | null
          identity_management: string | null
          learning_management: string | null
          meal_plan_management: string | null
          membership_status:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name: string | null
          network_infrastructure: string | null
          organization_type: string | null
          payment_platform: string | null
          payroll_system: string | null
          primary_office_apple: boolean | null
          primary_office_dell: boolean | null
          primary_office_hp: boolean | null
          primary_office_lenovo: boolean | null
          primary_office_microsoft: boolean | null
          primary_office_other: boolean | null
          purchasing_system: string | null
          state: string | null
          student_fte: number | null
          student_information_system: string | null
          voip: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          city?: string | null
          document_management?: string | null
          door_access?: string | null
          financial_aid?: string | null
          financial_system?: string | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string | null
          identity_management?: string | null
          learning_management?: string | null
          meal_plan_management?: string | null
          membership_status?:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name?: string | null
          network_infrastructure?: string | null
          organization_type?: string | null
          payment_platform?: string | null
          payroll_system?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          purchasing_system?: string | null
          state?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          voip?: string | null
          website?: string | null
        }
        Update: {
          admissions_crm?: string | null
          alumni_advancement_crm?: string | null
          city?: string | null
          document_management?: string | null
          door_access?: string | null
          financial_aid?: string | null
          financial_system?: string | null
          hcm_hr?: string | null
          housing_management?: string | null
          id?: string | null
          identity_management?: string | null
          learning_management?: string | null
          meal_plan_management?: string | null
          membership_status?:
            | Database["public"]["Enums"]["membership_status"]
            | null
          name?: string | null
          network_infrastructure?: string | null
          organization_type?: string | null
          payment_platform?: string | null
          payroll_system?: string | null
          primary_office_apple?: boolean | null
          primary_office_dell?: boolean | null
          primary_office_hp?: boolean | null
          primary_office_lenovo?: boolean | null
          primary_office_microsoft?: boolean | null
          primary_office_other?: boolean | null
          purchasing_system?: string | null
          state?: string | null
          student_fte?: number | null
          student_information_system?: string | null
          voip?: string | null
          website?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      cleanup_old_backups: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_reassignment_placeholders: {
        Args: Record<PropertyKey, never>
        Returns: {
          cleaned_count: number
        }[]
      }
      cleanup_simplelists_sync_log: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cohort_leader_can_access_org: {
        Args: {
          org_admissions_crm: string
          org_alumni_advancement_crm: string
          org_document_management: string
          org_door_access: string
          org_financial_aid: string
          org_financial_system: string
          org_hcm_hr: string
          org_housing_management: string
          org_identity_management: string
          org_learning_management: string
          org_meal_plan_management: string
          org_network_infrastructure: string
          org_payment_platform: string
          org_payroll_system: string
          org_purchasing_system: string
          org_student_system: string
          org_voip: string
        }
        Returns: boolean
      }
      cohort_leader_can_update_profile: {
        Args: { _profile_id: string }
        Returns: boolean
      }
      colleague_can_edit_org: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      email_exists: { Args: { p_email: string }; Returns: boolean }
      ensure_contact_verification_job: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fix_user_password_from_registration: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_secure_token: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_arctic_peer_comparison: {
        Args: { _organization?: string }
        Returns: Json
      }
      get_board_activity_summary: { Args: { _user_id: string }; Returns: Json }
      get_board_member_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          cohorts: string[]
          email: string
          first_name: string
          last_name: string
          organization: string
          phone: string
          primary_contact_title: string
          user_id: string
        }[]
      }
      get_board_member_revenue_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_user_organization: { Args: { _user_id: string }; Returns: string }
      get_user_organization_by_contact: {
        Args: { _user_id: string }
        Returns: string
      }
      get_user_organization_ids: {
        Args: { _user_id: string }
        Returns: string[]
      }
      get_user_password_info: {
        Args: { user_email: string }
        Returns: {
          auth_user_id: string
          stored_password: string
          user_exists: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_org_primary_contact: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      refresh_analytics_datacube_sql: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_public_views: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      setup_admin_user: { Args: Record<PropertyKey, never>; Returns: undefined }
      stop_contact_verification_job: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "member" | "cohort_leader" | "board_member"
      invoice_status: "draft" | "sent" | "paid" | "overdue" | "cancelled"
      membership_status: "active" | "pending" | "expired" | "cancelled"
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
      app_role: ["admin", "member", "cohort_leader", "board_member"],
      invoice_status: ["draft", "sent", "paid", "overdue", "cancelled"],
      membership_status: ["active", "pending", "expired", "cancelled"],
    },
  },
} as const
