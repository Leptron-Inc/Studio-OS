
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
            "ai_usage": {
                  Row: {
                    "created_at": string,"id": string,"input_chars": number,"kind": string,"status": string,"studio_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_chars": number,"kind"?: string,"status"?: string,"studio_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_chars"?: number,"kind"?: string,"status"?: string,"studio_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"client_requests": {
                  Row: {
                    "assigned_to": string | null,"category": string,"completed_at": string | null,"created_at": string,"description": string,"id": string,"project_id": string,"source": string,"status": Database["public"]['Enums']["request_status"],"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"category"?: string,"completed_at"?: string | null,"created_at"?: string,"description": string,"id"?: string,"project_id": string,"source"?: string,"status"?: Database["public"]['Enums']["request_status"],"studio_id": string
                  }
                  Update: {
                    "assigned_to"?: string | null,"category"?: string,"completed_at"?: string | null,"created_at"?: string,"description"?: string,"id"?: string,"project_id"?: string,"source"?: string,"status"?: Database["public"]['Enums']["request_status"],"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "client_requests_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "team_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "client_requests_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "client_requests_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "client_requests_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "city": string | null,"created_at": string,"email": string | null,"id": string,"is_demo": boolean,"name": string,"notes": string | null,"partner_name": string | null,"phone": string | null,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"name": string,"notes"?: string | null,"partner_name"?: string | null,"phone"?: string | null,"studio_id": string
                  }
                  Update: {
                    "city"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"is_demo"?: boolean,"name"?: string,"notes"?: string | null,"partner_name"?: string | null,"phone"?: string | null,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_payouts": {
                  Row: {
                    "amount": number,"created_at": string,"description": string | null,"event_crew_id": string | null,"id": string,"notes": string | null,"paid_at": string | null,"project_id": string | null,"status": Database["public"]['Enums']["payout_status"],"studio_id": string,"team_member_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"description"?: string | null,"event_crew_id"?: string | null,"id"?: string,"notes"?: string | null,"paid_at"?: string | null,"project_id"?: string | null,"status"?: Database["public"]['Enums']["payout_status"],"studio_id": string,"team_member_id"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"description"?: string | null,"event_crew_id"?: string | null,"id"?: string,"notes"?: string | null,"paid_at"?: string | null,"project_id"?: string | null,"status"?: Database["public"]['Enums']["payout_status"],"studio_id"?: string,"team_member_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_payouts_member_studio_fkey"
      columns: ["team_member_id","studio_id"]
isOneToOne: false
      referencedRelation: "team_members"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_slot_studio_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "event_crew"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_slot_studio_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["clashing_event_crew_id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_slot_studio_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["event_crew_id","studio_id"]
    },{
      foreignKeyName: "crew_payouts_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"crew_role_rates": {
                  Row: {
                    "crew_role_id": string,"full_day_rate": number,"half_day_rate": number,"studio_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "crew_role_id": string,"full_day_rate"?: number,"half_day_rate"?: number,"studio_id": string,"updated_at"?: string
                  }
                  Update: {
                    "crew_role_id"?: string,"full_day_rate"?: number,"half_day_rate"?: number,"studio_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_role_rates_role_fk"
      columns: ["crew_role_id","studio_id"]
isOneToOne: false
      referencedRelation: "crew_roles"
      referencedColumns: ["id","studio_id"]
    }
                  ]
                },"crew_roles": {
                  Row: {
                    "created_at": string,"full_day_rate": number,"half_day_rate": number,"id": string,"name": string,"sort_order": number,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_day_rate"?: number,"half_day_rate"?: number,"id"?: string,"name": string,"sort_order"?: number,"studio_id": string
                  }
                  Update: {
                    "created_at"?: string,"full_day_rate"?: number,"half_day_rate"?: number,"id"?: string,"name"?: string,"sort_order"?: number,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "crew_roles_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"deliverable_types": {
                  Row: {
                    "created_at": string,"default_spec": string | null,"id": string,"name": string,"price": number,"sort_order": number,"studio_id": string,"turnaround_days": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_spec"?: string | null,"id"?: string,"name": string,"price"?: number,"sort_order"?: number,"studio_id": string,"turnaround_days"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"default_spec"?: string | null,"id"?: string,"name"?: string,"price"?: number,"sort_order"?: number,"studio_id"?: string,"turnaround_days"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliverable_types_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"deliverables": {
                  Row: {
                    "assigned_to": string | null,"completed_at": string | null,"created_at": string,"deliverable_type_id": string | null,"due_date": string | null,"gallery_url": string | null,"id": string,"name": string,"project_id": string,"sort_order": number,"spec": string | null,"status": Database["public"]['Enums']["deliverable_status"],"studio_id": string,"visible_to_client": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deliverable_type_id"?: string | null,"due_date"?: string | null,"gallery_url"?: string | null,"id"?: string,"name": string,"project_id": string,"sort_order"?: number,"spec"?: string | null,"status"?: Database["public"]['Enums']["deliverable_status"],"studio_id": string,"visible_to_client"?: boolean
                  }
                  Update: {
                    "assigned_to"?: string | null,"completed_at"?: string | null,"created_at"?: string,"deliverable_type_id"?: string | null,"due_date"?: string | null,"gallery_url"?: string | null,"id"?: string,"name"?: string,"project_id"?: string,"sort_order"?: number,"spec"?: string | null,"status"?: Database["public"]['Enums']["deliverable_status"],"studio_id"?: string,"visible_to_client"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliverables_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "team_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deliverables_deliverable_type_id_fkey"
      columns: ["deliverable_type_id"]
isOneToOne: false
      referencedRelation: "deliverable_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deliverables_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "deliverables_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "deliverables_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"enquiry_rate_limits": {
                  Row: {
                    "created_at": string,"id": string,"key_hash": string | null,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"key_hash"?: string | null,"studio_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"key_hash"?: string | null,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enquiry_rate_limits_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"event_crew": {
                  Row: {
                    "call_time": string | null,"confirmed": boolean,"created_at": string,"crew_role_id": string | null,"day_type": string,"event_id": string,"id": string,"slot_label": string,"studio_id": string,"team_member_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "call_time"?: string | null,"confirmed"?: boolean,"created_at"?: string,"crew_role_id"?: string | null,"day_type"?: string,"event_id": string,"id"?: string,"slot_label": string,"studio_id": string,"team_member_id"?: string | null
                  }
                  Update: {
                    "call_time"?: string | null,"confirmed"?: boolean,"created_at"?: string,"crew_role_id"?: string | null,"day_type"?: string,"event_id"?: string,"id"?: string,"slot_label"?: string,"studio_id"?: string,"team_member_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_crew_event_studio_fkey"
      columns: ["event_id","studio_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "event_crew_member_studio_fkey"
      columns: ["team_member_id","studio_id"]
isOneToOne: false
      referencedRelation: "team_members"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "event_crew_role_studio_fkey"
      columns: ["crew_role_id","studio_id"]
isOneToOne: false
      referencedRelation: "crew_roles"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "event_crew_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"event_crew_private": {
                  Row: {
                    "event_crew_id": string,"rate": number,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_crew_id": string,"rate": number,"studio_id": string
                  }
                  Update: {
                    "event_crew_id"?: string,"rate"?: number,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_crew_private_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "event_crew"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "event_crew_private_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["clashing_event_crew_id","studio_id"]
    },{
      foreignKeyName: "event_crew_private_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["event_crew_id","studio_id"]
    },{
      foreignKeyName: "event_crew_private_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "city": string | null,"date": string | null,"end_time": string | null,"id": string,"name": string,"notes": string | null,"project_id": string,"sort_order": number,"start_time": string | null,"studio_id": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"date"?: string | null,"end_time"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"project_id": string,"sort_order"?: number,"start_time"?: string | null,"studio_id": string,"venue"?: string | null
                  }
                  Update: {
                    "city"?: string | null,"date"?: string | null,"end_time"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"project_id"?: string,"sort_order"?: number,"start_time"?: string | null,"studio_id"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "events_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "events_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": string,"created_at": string,"description": string | null,"id": string,"project_id": string | null,"spent_on": string,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"project_id"?: string | null,"spent_on"?: string,"studio_id": string
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"project_id"?: string | null,"spent_on"?: string,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "expenses_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "expenses_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"footage_logs": {
                  Row: {
                    "event_crew_id": string | null,"event_id": string,"id": string,"label": string,"recorded": boolean,"remark": string | null,"storage_location": string | null,"studio_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_crew_id"?: string | null,"event_id": string,"id"?: string,"label": string,"recorded"?: boolean,"remark"?: string | null,"storage_location"?: string | null,"studio_id": string,"updated_at"?: string
                  }
                  Update: {
                    "event_crew_id"?: string | null,"event_id"?: string,"id"?: string,"label"?: string,"recorded"?: boolean,"remark"?: string | null,"storage_location"?: string | null,"studio_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "footage_logs_event_studio_fkey"
      columns: ["event_id","studio_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "footage_logs_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "event_crew"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "footage_logs_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["clashing_event_crew_id","studio_id"]
    },{
      foreignKeyName: "footage_logs_slot_fkey"
      columns: ["event_crew_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_crew_clashes"
      referencedColumns: ["event_crew_id","studio_id"]
    },{
      foreignKeyName: "footage_logs_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"import_batch_leads": {
                  Row: {
                    "batch_id": string,"lead_id": string,"row_hash": string,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"lead_id": string,"row_hash": string,"studio_id": string
                  }
                  Update: {
                    "batch_id"?: string,"lead_id"?: string,"row_hash"?: string,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_batch_leads_batch_fkey"
      columns: ["batch_id","studio_id"]
isOneToOne: false
      referencedRelation: "import_batches"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "import_batch_leads_lead_fkey"
      columns: ["lead_id","studio_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "import_batch_leads_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"import_batches": {
                  Row: {
                    "created_at": string,"created_by": string | null,"filename": string | null,"id": string,"kind": string,"row_count": number,"skipped_duplicates": number,"studio_id": string,"undone_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"filename"?: string | null,"id"?: string,"kind"?: string,"row_count": number,"skipped_duplicates"?: number,"studio_id": string,"undone_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"filename"?: string | null,"id"?: string,"kind"?: string,"row_count"?: number,"skipped_duplicates"?: number,"studio_id"?: string,"undone_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "import_batches_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_status": Database["public"]['Enums']["lead_status"] | null,"id": string,"kind": string,"lead_id": string,"note": string | null,"studio_id": string,"to_status": Database["public"]['Enums']["lead_status"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["lead_status"] | null,"id"?: string,"kind": string,"lead_id": string,"note"?: string | null,"studio_id": string,"to_status"?: Database["public"]['Enums']["lead_status"] | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["lead_status"] | null,"id"?: string,"kind"?: string,"lead_id"?: string,"note"?: string | null,"studio_id"?: string,"to_status"?: Database["public"]['Enums']["lead_status"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_events_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_events_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "budget": number | null,"city": string | null,"client_id": string | null,"created_at": string,"email": string | null,"events_note": string | null,"follow_up_on": string | null,"id": string,"is_demo": boolean,"lost_reason": string | null,"name": string,"notes": string | null,"partner_name": string | null,"phone": string | null,"raw_message": string | null,"source": string,"status": Database["public"]['Enums']["lead_status"],"studio_id": string,"wedding_date": string | null,"_lead_import_hash": string | null
                  }
                  ComputedFields: "_lead_import_hash"
                  Insert: {
                    "budget"?: number | null,"city"?: string | null,"client_id"?: string | null,"created_at"?: string,"email"?: string | null,"events_note"?: string | null,"follow_up_on"?: string | null,"id"?: string,"is_demo"?: boolean,"lost_reason"?: string | null,"name": string,"notes"?: string | null,"partner_name"?: string | null,"phone"?: string | null,"raw_message"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["lead_status"],"studio_id": string,"wedding_date"?: string | null
                  }
                  Update: {
                    "budget"?: number | null,"city"?: string | null,"client_id"?: string | null,"created_at"?: string,"email"?: string | null,"events_note"?: string | null,"follow_up_on"?: string | null,"id"?: string,"is_demo"?: boolean,"lost_reason"?: string | null,"name"?: string,"notes"?: string | null,"partner_name"?: string | null,"phone"?: string | null,"raw_message"?: string | null,"source"?: string,"status"?: Database["public"]['Enums']["lead_status"],"studio_id"?: string,"wedding_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"items": NonNullable<Json>,"name": string,"price": number | null,"sort_order": number,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"items"?: NonNullable<Json>,"name": string,"price"?: number | null,"sort_order"?: number,"studio_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"items"?: NonNullable<Json>,"name"?: string,"price"?: number | null,"sort_order"?: number,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "packages_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_receipts": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"id": string,"idempotency_key": string,"method": string,"payment_id": string,"received_on": string,"reference": string | null,"studio_id": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key": string,"method": string,"payment_id": string,"received_on": string,"reference"?: string | null,"studio_id": string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idempotency_key"?: string,"method"?: string,"payment_id"?: string,"received_on"?: string,"reference"?: string | null,"studio_id"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_receipts_payment_studio_fkey"
      columns: ["payment_id","studio_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "payment_receipts_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_split_items": {
                  Row: {
                    "anchor": Database["public"]['Enums']["due_anchor"],"id": string,"name": string,"offset_days": number,"percent": number,"sort_order": number,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anchor": Database["public"]['Enums']["due_anchor"],"id"?: string,"name": string,"offset_days"?: number,"percent": number,"sort_order"?: number,"studio_id": string
                  }
                  Update: {
                    "anchor"?: Database["public"]['Enums']["due_anchor"],"id"?: string,"name"?: string,"offset_days"?: number,"percent"?: number,"sort_order"?: number,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_split_items_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"created_at": string,"due_date": string | null,"id": string,"method": string | null,"name": string,"notes": string | null,"paid_amount": number,"paid_at": string | null,"percent": number | null,"project_id": string,"reference": string | null,"sort_order": number,"status": Database["public"]['Enums']["payment_status"],"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"due_date"?: string | null,"id"?: string,"method"?: string | null,"name": string,"notes"?: string | null,"paid_amount"?: number,"paid_at"?: string | null,"percent"?: number | null,"project_id": string,"reference"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["payment_status"],"studio_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"due_date"?: string | null,"id"?: string,"method"?: string | null,"name"?: string,"notes"?: string | null,"paid_amount"?: number,"paid_at"?: string | null,"percent"?: number | null,"project_id"?: string,"reference"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["payment_status"],"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "payments_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "payments_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"portal_rate_limits": {
                  Row: {
                    "created_at": string,"id": number,"key_hash": string | null,"kind": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"key_hash"?: string | null,"kind": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"key_hash"?: string | null,"kind"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string | null,"full_name": string | null,"id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id": string,"phone"?: string | null
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string | null,"id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"project_private": {
                  Row: {
                    "notes": string | null,"portal_enabled": boolean,"portal_token": string,"portal_token_rotated_at": string | null,"project_id": string,"studio_id": string,"total_amount": number
                  }
                  ComputedFields: never
                  Insert: {
                    "notes"?: string | null,"portal_enabled"?: boolean,"portal_token"?: string,"portal_token_rotated_at"?: string | null,"project_id": string,"studio_id": string,"total_amount"?: number
                  }
                  Update: {
                    "notes"?: string | null,"portal_enabled"?: boolean,"portal_token"?: string,"portal_token_rotated_at"?: string | null,"project_id"?: string,"studio_id"?: string,"total_amount"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_private_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "project_private_project_studio_fkey"
      columns: ["project_id","studio_id"]
isOneToOne: false
      referencedRelation: "v_project_finance"
      referencedColumns: ["project_id","studio_id"]
    },{
      foreignKeyName: "project_private_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "client_id": string | null,"created_at": string,"id": string,"is_demo": boolean,"lead_id": string | null,"name": string,"quote_id": string | null,"status": Database["public"]['Enums']["project_status"],"studio_id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"lead_id"?: string | null,"name": string,"quote_id"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"studio_id": string,"type"?: string
                  }
                  Update: {
                    "client_id"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"lead_id"?: string | null,"name"?: string,"quote_id"?: string | null,"status"?: Database["public"]['Enums']["project_status"],"studio_id"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_quote_id_fkey"
      columns: ["quote_id"]
isOneToOne: true
      referencedRelation: "quotes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"public_rate_limits": {
                  Row: {
                    "created_at": string,"id": number,"key_hash": string,"kind": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"key_hash": string,"kind": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"key_hash"?: string,"kind"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"quote_events": {
                  Row: {
                    "city": string | null,"date": string | null,"end_time": string | null,"id": string,"name": string,"quote_id": string,"sort_order": number,"start_time": string | null,"studio_id": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "city"?: string | null,"date"?: string | null,"end_time"?: string | null,"id"?: string,"name": string,"quote_id": string,"sort_order"?: number,"start_time"?: string | null,"studio_id": string,"venue"?: string | null
                  }
                  Update: {
                    "city"?: string | null,"date"?: string | null,"end_time"?: string | null,"id"?: string,"name"?: string,"quote_id"?: string,"sort_order"?: number,"start_time"?: string | null,"studio_id"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_events_quote_same_studio"
      columns: ["quote_id","studio_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "quote_events_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_lines": {
                  Row: {
                    "amount": number,"day": string | null,"description": string,"id": string,"kind": Database["public"]['Enums']["line_kind"],"qty": number,"quote_event_id": string | null,"quote_id": string,"ref_id": string | null,"sort_order": number,"spec": string | null,"studio_id": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number,"day"?: string | null,"description": string,"id"?: string,"kind": Database["public"]['Enums']["line_kind"],"qty"?: number,"quote_event_id"?: string | null,"quote_id": string,"ref_id"?: string | null,"sort_order"?: number,"spec"?: string | null,"studio_id": string,"unit_price"?: number
                  }
                  Update: {
                    "amount"?: number,"day"?: string | null,"description"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["line_kind"],"qty"?: number,"quote_event_id"?: string | null,"quote_id"?: string,"ref_id"?: string | null,"sort_order"?: number,"spec"?: string | null,"studio_id"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_lines_event_same_quote"
      columns: ["quote_event_id","quote_id"]
isOneToOne: false
      referencedRelation: "quote_events"
      referencedColumns: ["id","quote_id"]
    },{
      foreignKeyName: "quote_lines_quote_same_studio"
      columns: ["quote_id","studio_id"]
isOneToOne: false
      referencedRelation: "quotes"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "quote_lines_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"accepted_name": string | null,"accepted_via": string | null,"change_request": string | null,"change_requested_at": string | null,"client_id": string | null,"created_at": string,"discount": number,"id": string,"is_demo": boolean,"lead_id": string | null,"notes": string | null,"public_token": string,"sent_at": string | null,"status": Database["public"]['Enums']["quote_status"],"studio_id": string,"subtotal": number,"tax_amount": number,"tax_percent": number,"terms": string | null,"title": string,"total": number,"total_override": number | null,"valid_until": string | null,"viewed_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_name"?: string | null,"accepted_via"?: string | null,"change_request"?: string | null,"change_requested_at"?: string | null,"client_id"?: string | null,"created_at"?: string,"discount"?: number,"id"?: string,"is_demo"?: boolean,"lead_id"?: string | null,"notes"?: string | null,"public_token"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"studio_id": string,"subtotal"?: number,"tax_amount"?: number,"tax_percent"?: number,"terms"?: string | null,"title": string,"total"?: number,"total_override"?: number | null,"valid_until"?: string | null,"viewed_at"?: string | null
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"accepted_name"?: string | null,"accepted_via"?: string | null,"change_request"?: string | null,"change_requested_at"?: string | null,"client_id"?: string | null,"created_at"?: string,"discount"?: number,"id"?: string,"is_demo"?: boolean,"lead_id"?: string | null,"notes"?: string | null,"public_token"?: string,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["quote_status"],"studio_id"?: string,"subtotal"?: number,"tax_amount"?: number,"tax_percent"?: number,"terms"?: string | null,"title"?: string,"total"?: number,"total_override"?: number | null,"valid_until"?: string | null,"viewed_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_lead_same_studio"
      columns: ["lead_id","studio_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "quotes_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"services": {
                  Row: {
                    "created_at": string,"id": string,"input_type": string,"name": string,"price": number,"sort_order": number,"studio_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_type"?: string,"name": string,"price"?: number,"sort_order"?: number,"studio_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_type"?: string,"name"?: string,"price"?: number,"sort_order"?: number,"studio_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"studio_members": {
                  Row: {
                    "created_at": string,"id": string,"role": Database["public"]['Enums']["member_role"],"studio_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["member_role"],"studio_id": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"role"?: Database["public"]['Enums']["member_role"],"studio_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "studio_members_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"studios": {
                  Row: {
                    "address": string | null,"city": string | null,"created_at": string,"created_by": string | null,"default_terms": string | null,"email": string | null,"gstin": string | null,"id": string,"logo_url": string | null,"name": string,"onboarding_completed": boolean,"plan": string,"slug": string,"survey": NonNullable<Json>,"upi_id": string | null,"upi_payee_name": string | null,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_terms"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"logo_url"?: string | null,"name": string,"onboarding_completed"?: boolean,"plan"?: string,"slug": string,"survey"?: NonNullable<Json>,"upi_id"?: string | null,"upi_payee_name"?: string | null,"whatsapp"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"default_terms"?: string | null,"email"?: string | null,"gstin"?: string | null,"id"?: string,"logo_url"?: string | null,"name"?: string,"onboarding_completed"?: boolean,"plan"?: string,"slug"?: string,"survey"?: NonNullable<Json>,"upi_id"?: string | null,"upi_payee_name"?: string | null,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"team_members": {
                  Row: {
                    "active": boolean,"created_at": string,"day_rate": number | null,"default_crew_role_id": string | null,"id": string,"is_demo": boolean,"member_type": Database["public"]['Enums']["member_type"],"name": string,"phone": string | null,"priority": number,"role_title": string | null,"show_phone_to_client": boolean,"studio_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"day_rate"?: number | null,"default_crew_role_id"?: string | null,"id"?: string,"is_demo"?: boolean,"member_type"?: Database["public"]['Enums']["member_type"],"name": string,"phone"?: string | null,"priority"?: number,"role_title"?: string | null,"show_phone_to_client"?: boolean,"studio_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"day_rate"?: number | null,"default_crew_role_id"?: string | null,"id"?: string,"is_demo"?: boolean,"member_type"?: Database["public"]['Enums']["member_type"],"name"?: string,"phone"?: string | null,"priority"?: number,"role_title"?: string | null,"show_phone_to_client"?: boolean,"studio_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_members_default_crew_role_id_fkey"
      columns: ["default_crew_role_id"]
isOneToOne: false
      referencedRelation: "crew_roles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_crew_clashes": {
                  Row: {
                    "clashing_event_crew_id": string,"clashing_event_id": string,"date": string | null,"event_crew_id": string,"event_id": string,"studio_id": string,"team_member_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "event_crew_member_studio_fkey"
      columns: ["team_member_id","studio_id"]
isOneToOne: false
      referencedRelation: "team_members"
      referencedColumns: ["id","studio_id"]
    },{
      foreignKeyName: "event_crew_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                },"v_project_finance": {
                  Row: {
                    "balance_due": number | null,"crew_payouts": number | null,"expenses": number | null,"is_demo": boolean,"name": string,"next_due_date": string | null,"overdue": number | null,"paid_out": number | null,"profit": number | null,"project_id": string,"received": number | null,"status": Database["public"]['Enums']["project_status"],"studio_id": string,"total_amount": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "projects_studio_id_fkey"
      columns: ["studio_id"]
isOneToOne: false
      referencedRelation: "studios"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "_convert_quote":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"_import_date":
{ Args: { "p": string }; Returns: string
                           },
"_lead_import_hash":
{ Args: { "l": Omit<Database["public"]['Tables']["leads"]['Row'], Database["public"]['Tables']["leads"]['ComputedFields']> }; Returns: string
                           },
"_portal_allow":
{ Args: { "p_key": string,"p_kind": string,"p_token": string }; Returns: boolean
                           },
"_public_allow":
{ Args: { "p_key": string,"p_kind": string,"p_subject": string }; Returns: boolean
                           },
"accept_quote":
{ Args: { "p_expected_total": number,"p_name": string,"p_token": string }; Returns: Json
                           },
"add_crew_slot":
{ Args: { "p_crew_role_id": string,"p_day_type": string,"p_event_id": string,"p_label"?: string,"p_rate"?: number }; Returns: string
                           },
"ai_intake_allow":
{ Args: { "p_chars": number,"p_studio_id": string }; Returns: Json
                           },
"ai_intake_finish":
{ Args: { "p_status": string,"p_usage": string }; Returns: undefined
                           },
"convert_quote_to_project":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"create_project":
{ Args: { "p_client": Json,"p_events"?: Json,"p_project": Json,"p_studio_id": string }; Returns: string
                           },
"create_studio":
{ Args: { "p_city"?: string,"p_name": string,"p_slug": string,"p_whatsapp"?: string }; Returns: string
                           },
"create_suggested_payouts":
{ Args: { "p_project_id": string }; Returns: number
                           },
"crew_conflicts":
{ Args: { "p_event_id": string }; Returns: {
              "member_id": string,"other_date": string,"other_end": string,"other_event_id": string,"other_event_name": string,"other_project_id": string,"other_project_name": string,"other_start": string,"same_project": boolean,"slot_id": string
            }[]
                           },
"current_team_member_id":
{ Args: { "p_studio_id": string }; Returns: string
                           },
"delete_project":
{ Args: { "p_confirm_name": string,"p_project_id": string }; Returns: undefined
                           },
"deliverable_stats":
{ Args: { "p_scope"?: string }; Returns: {
              "done": number,"in_progress": number,"not_started": number,"overdue": number,"review": number,"total": number
            }[]
                           },
"demo_state":
{ Args: { "p_studio_id": string }; Returns: Json
                           },
"events_conflict":
{ Args: { "a_end": string,"a_project": string,"a_start": string,"b_end": string,"b_project": string,"b_start": string }; Returns: boolean
                           },
"get_portal":
{ Args: { "p_client_key"?: string,"p_token": string }; Returns: Json
                           },
"get_public_quote":
{ Args: { "p_token": string }; Returns: Json
                           },
"get_public_studio":
{ Args: { "p_slug": string }; Returns: Json
                           },
"has_studio_role":
{ Args: { "p_roles": (Database["public"]['Enums']["member_role"])[],"p_studio_id": string }; Returns: boolean
                           },
"import_leads":
{ Args: { "p_filename": string,"p_rows": Json,"p_studio_id": string }; Returns: Json
                           },
"is_my_event":
{ Args: { "p_event_id": string }; Returns: boolean
                           },
"is_my_project":
{ Args: { "p_project_id": string }; Returns: boolean
                           },
"is_slug_available":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"is_studio_member":
{ Args: { "p_studio_id": string }; Returns: boolean
                           },
"list_roster":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": boolean,"day_rate": number,"default_crew_role_id": string,"id": string,"member_type": Database["public"]['Enums']["member_type"],"name": string,"phone": string,"priority": number,"role_title": string,"show_phone_to_client": boolean,"studio_id": string
            }[]
                           },
"load_demo_wedding":
{ Args: { "p_studio_id": string }; Returns: string
                           },
"mark_quote_viewed":
{ Args: { "p_token": string }; Returns: undefined
                           },
"new_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"normalize_phone":
{ Args: { "p_phone": string }; Returns: string
                           },
"record_footage":
{ Args: { "p_id": string,"p_recorded": boolean,"p_remark": string,"p_storage_location": string }; Returns: boolean
                           },
"record_receipt":
{ Args: { "p_amount": number,"p_idempotency_key": string,"p_method": string,"p_payment_id": string,"p_received_on": string,"p_reference": string }; Returns: Json
                           },
"remove_demo_wedding":
{ Args: { "p_studio_id": string }; Returns: Json
                           },
"reorder_freelancers":
{ Args: { "p_crew_role_id": string,"p_ids": (string)[] }; Returns: undefined
                           },
"request_quote_changes":
{ Args: { "p_message": string,"p_token": string }; Returns: boolean
                           },
"resolve_client_request":
{ Args: { "p_done": boolean,"p_id": string }; Returns: boolean
                           },
"rotate_portal_token":
{ Args: { "p_project": string }; Returns: string
                           },
"save_payment_schedule":
{ Args: { "p_project_id": string,"p_rows": Json }; Returns: undefined
                           },
"save_payment_split":
{ Args: { "p_items": Json,"p_studio_id": string }; Returns: undefined
                           },
"save_quote":
{ Args: { "p_events": Json,"p_lines": Json,"p_quote": Json,"p_quote_id": string }; Returns: undefined
                           },
"send_quote":
{ Args: { "p_quote_id": string }; Returns: string
                           },
"set_lead_status":
{ Args: { "p_lead_id": string,"p_lost_reason"?: string,"p_note"?: string,"p_only_from"?: Database["public"]['Enums']["lead_status"],"p_status": Database["public"]['Enums']["lead_status"] }; Returns: boolean
                           },
"set_my_deliverable_status":
{ Args: { "p_id": string,"p_status": Database["public"]['Enums']["deliverable_status"] }; Returns: boolean
                           },
"shares_event_with":
{ Args: { "p_member_id": string }; Returns: boolean
                           },
"submit_enquiry":
{ Args: { "p_city"?: string,"p_client_key"?: string,"p_email"?: string,"p_message"?: string,"p_name": string,"p_phone": string,"p_slug": string,"p_wedding_date"?: string }; Returns: string
                           },
"submit_portal_request":
{ Args: { "p_category": string,"p_client_key"?: string,"p_description": string,"p_token": string }; Returns: string
                           },
"today_ist":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"undo_import":
{ Args: { "p_batch": string }; Returns: Json
                           },
"void_receipt":
{ Args: { "p_reason": string,"p_receipt_id": string }; Returns: undefined
                           }
          }
          Enums: {
            "deliverable_status": "not_started"|"in_progress"|"review"|"done","due_anchor": "on_booking"|"before_first_event"|"after_last_event","lead_status": "new"|"contacted"|"quoted"|"won"|"lost","line_kind": "crew"|"service"|"deliverable"|"custom","member_role": "owner"|"manager"|"crew","member_type": "in_house"|"freelancer","payment_status": "due"|"partially_paid"|"paid"|"waived","payout_status": "pending"|"paid","project_status": "active"|"completed"|"archived"|"cancelled","quote_status": "draft"|"sent"|"changes_requested"|"accepted"|"expired","request_status": "pending"|"done"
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
            "deliverable_status": ["not_started", "in_progress", "review", "done"],"due_anchor": ["on_booking", "before_first_event", "after_last_event"],"lead_status": ["new", "contacted", "quoted", "won", "lost"],"line_kind": ["crew", "service", "deliverable", "custom"],"member_role": ["owner", "manager", "crew"],"member_type": ["in_house", "freelancer"],"payment_status": ["due", "partially_paid", "paid", "waived"],"payout_status": ["pending", "paid"],"project_status": ["active", "completed", "archived", "cancelled"],"quote_status": ["draft", "sent", "changes_requested", "accepted", "expired"],"request_status": ["pending", "done"]
          }
        }
} as const
