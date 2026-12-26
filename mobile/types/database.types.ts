/*
 * Database types for the Spendly Supabase project.
 * Hand-written to match supabase/migrations. Regenerate with the Supabase CLI:
 *   npx supabase gen types typescript --project-id <ref> --schema public > src/lib/supabase/database.types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type TransactionType = "expense" | "income"

export type PaymentMethod =
  | "upi"
  | "credit_card"
  | "debit_card"
  | "cash"
  | "bank_transfer"
  | "wallet"

export type GroupMemberRole = "owner" | "admin" | "member"

export type InvitationStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "revoked"
  | "expired"

export type SplitType = "equal" | "exact" | "percentage" | "shares"

export type SettlementStatus = "pending" | "completed" | "cancelled" | "rejected" | "disputed"

export type NotificationType =
  | "budget_warning"
  | "group_invitation"
  | "expense_added"
  | "settlement"
  | "system"
  | "budget_daily"
  | "budget_monthly"
  | "budget_category"
  | "group_member_joined"
  | "settlement_request"
  | "settlement_confirmed"

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          email: string | null
          avatar_url: string | null
          currency: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name?: string
          email?: string | null
          avatar_url?: string | null
          currency?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email?: string | null
          avatar_url?: string | null
          currency?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          user_id: string
          currency: string
          notify_budget_warnings: boolean
          notify_group_activity: boolean
          notify_weekly_summary: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          user_id?: string
          currency?: string
          notify_budget_warnings?: boolean
          notify_group_activity?: boolean
          notify_weekly_summary?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          currency?: string
          notify_budget_warnings?: boolean
          notify_group_activity?: boolean
          notify_weekly_summary?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          user_id: string | null
          name: string
          icon: string
          color: string
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          icon?: string
          color?: string
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          icon?: string
          color?: string
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          id: string
          user_id: string
          title: string
          amount: number
          type: TransactionType
          category_id: string | null
          date: string
          method: PaymentMethod
          description: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          title: string
          amount: number
          type: TransactionType
          category_id?: string | null
          date?: string
          method?: PaymentMethod
          description?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          amount?: number
          type?: TransactionType
          category_id?: string | null
          date?: string
          method?: PaymentMethod
          description?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneRelation: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_budgets: {
        Row: {
          id: string
          user_id: string
          budget_date: string
          amount: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          budget_date: string
          amount: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          budget_date?: string
          amount?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_budgets_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_budgets: {
        Row: {
          id: string
          user_id: string
          month: string
          amount: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          month: string
          amount: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          month?: string
          amount?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "monthly_budgets_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      category_budgets: {
        Row: {
          id: string
          user_id: string
          category_id: string
          month: string
          amount: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          category_id: string
          month: string
          amount: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          category_id?: string
          month?: string
          amount?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneRelation: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_budgets_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      split_groups: {
        Row: {
          id: string
          name: string
          description: string
          purpose: string
          image_url: string | null
          created_by: string
          invite_code: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string
          purpose?: string
          image_url?: string | null
          created_by?: string
          invite_code?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string
          purpose?: string
          image_url?: string | null
          created_by?: string
          invite_code?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "split_groups_created_by_fkey"
            columns: ["created_by"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          id: string
          group_id: string
          user_id: string
          role: GroupMemberRole
          joined_at: string
        }
        Insert: {
          id?: string
          group_id: string
          user_id: string
          role?: GroupMemberRole
          joined_at?: string
        }
        Update: {
          id?: string
          group_id?: string
          user_id?: string
          role?: GroupMemberRole
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneRelation: false
            referencedRelation: "split_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_invitations: {
        Row: {
          id: string
          group_id: string
          invited_by: string
          invited_email: string | null
          invitee_user_id: string | null
          status: InvitationStatus
          token: string
          expires_at: string
          created_at: string
          responded_at: string | null
        }
        Insert: {
          id?: string
          group_id: string
          invited_by?: string
          invited_email?: string | null
          invitee_user_id?: string | null
          status?: InvitationStatus
          token?: string
          expires_at?: string
          created_at?: string
          responded_at?: string | null
        }
        Update: {
          id?: string
          group_id?: string
          invited_by?: string
          invited_email?: string | null
          invitee_user_id?: string | null
          status?: InvitationStatus
          token?: string
          expires_at?: string
          created_at?: string
          responded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_invitations_group_id_fkey"
            columns: ["group_id"]
            isOneRelation: false
            referencedRelation: "split_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_invitations_invitee_user_id_fkey"
            columns: ["invitee_user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_expenses: {
        Row: {
          id: string
          group_id: string
          created_by: string
          paid_by: string
          title: string
          description: string
          amount: number
          currency: string
          split_type: SplitType
          category_id: string | null
          expense_date: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          group_id: string
          created_by?: string
          paid_by: string
          title: string
          description?: string
          amount: number
          currency?: string
          split_type?: SplitType
          category_id?: string | null
          expense_date?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          group_id?: string
          created_by?: string
          paid_by?: string
          title?: string
          description?: string
          amount?: number
          currency?: string
          split_type?: SplitType
          category_id?: string | null
          expense_date?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneRelation: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_created_by_fkey"
            columns: ["created_by"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_group_id_fkey"
            columns: ["group_id"]
            isOneRelation: false
            referencedRelation: "split_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_participants: {
        Row: {
          id: string
          expense_id: string
          user_id: string
          amount_owed: number
          share_units: number | null
          created_at: string
        }
        Insert: {
          id?: string
          expense_id: string
          user_id: string
          amount_owed: number
          share_units?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          expense_id?: string
          user_id?: string
          amount_owed?: number
          share_units?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_participants_expense_id_fkey"
            columns: ["expense_id"]
            isOneRelation: false
            referencedRelation: "shared_expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_participants_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      settlements: {
        Row: {
          id: string
          group_id: string
          created_by: string
          from_user: string
          to_user: string
          amount: number
          note: string
          status: SettlementStatus
          settled_at: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          rejected_at: string | null
          disputed_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          group_id: string
          created_by?: string
          from_user: string
          to_user: string
          amount: number
          note?: string
          status?: SettlementStatus
          settled_at?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          rejected_at?: string | null
          disputed_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          group_id?: string
          created_by?: string
          from_user?: string
          to_user?: string
          amount?: number
          note?: string
          status?: SettlementStatus
          settled_at?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          rejected_at?: string | null
          disputed_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_created_by_fkey"
            columns: ["created_by"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_from_user_fkey"
            columns: ["from_user"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_group_id_fkey"
            columns: ["group_id"]
            isOneRelation: false
            referencedRelation: "split_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_to_user_fkey"
            columns: ["to_user"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      settlement_events: {
        Row: {
          id: string
          settlement_id: string
          group_id: string
          actor_id: string
          action: string
          note: string
          created_at: string
        }
        Insert: {
          id?: string
          settlement_id: string
          group_id: string
          actor_id: string
          action: string
          note?: string
          created_at?: string
        }
        Update: {
          id?: string
          settlement_id?: string
          group_id?: string
          actor_id?: string
          action?: string
          note?: string
          created_at?: string
        }
        Relationships: []
      }
      device_push_tokens: {
        Row: {
          id: string
          user_id: string
          expo_token: string
          platform: "ios" | "android"
          device_name: string | null
          enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          expo_token: string
          platform: "ios" | "android"
          device_name?: string | null
          enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          expo_token?: string
          platform?: "ios" | "android"
          device_name?: string | null
          enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          type: NotificationType
          title: string
          body: string
          data: Json
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type?: NotificationType
          title: string
          body?: string
          data?: Json
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          type?: NotificationType
          title?: string
          body?: string
          data?: Json
          read_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneRelation: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      accept_group_invitation: {
        Args: { invitation_token: string }
        Returns: string
      }
      create_notification: {
        Args: {
          p_user_id: string
          p_type: NotificationType
          p_title: string
          p_body?: string
          p_data?: unknown
        }
        Returns: string
      }
      notify_group_members: {
        Args: {
          p_group_id: string
          p_type: NotificationType
          p_title: string
          p_body?: string
          p_data?: unknown
        }
        Returns: number
      }
      create_shared_expense: {
        Args: {
          p_group_id: string
          p_title: string
          p_description?: string
          p_amount: number
          p_currency: string
          p_paid_by: string
          p_split_type: string
          p_expense_date: string
          p_category_id?: string | null
          p_participants: unknown
        }
        Returns: string
      }
      get_invitation_details: {
        Args: { invitation_token: string }
        Returns: Json
      }
      decline_group_invitation: {
        Args: { invitation_token: string }
        Returns: undefined
      }
      create_split_group: {
        Args: { group_name: string; group_description?: string }
        Returns: string
      }
      is_group_member: {
        Args: { target_group_id: string; target_user_id?: string }
        Returns: boolean
      }
      is_group_admin: {
        Args: { target_group_id: string; target_user_id?: string }
        Returns: boolean
      }
      is_group_owner: {
        Args: { target_group_id: string; target_user_id?: string }
        Returns: boolean
      }
      shares_group_with: {
        Args: { other_user_id: string }
        Returns: boolean
      }
      is_expense_group_member: {
        Args: { target_expense_id: string }
        Returns: boolean
      }
      is_user_in_expense_group: {
        Args: { target_expense_id: string; target_user_id: string }
        Returns: boolean
      }
      can_edit_expense: {
        Args: { target_expense_id: string }
        Returns: boolean
      }
    }
    Enums: {
      transaction_type: TransactionType
      payment_method: PaymentMethod
      group_member_role: GroupMemberRole
      invitation_status: InvitationStatus
      split_type: SplitType
      settlement_status: SettlementStatus
      notification_type: NotificationType
    }
    CompositeTypes: { [_ in never]: never }
  }
}
