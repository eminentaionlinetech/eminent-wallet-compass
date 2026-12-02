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
      account_provisioning: {
        Row: {
          completed_at: string | null
          created_at: string
          email: string
          email_sent_at: string | null
          email_status: string
          environment: string
          provider: string
          ready_at: string
          requested_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          email: string
          email_sent_at?: string | null
          email_status?: string
          environment: string
          provider: string
          ready_at: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          email?: string
          email_sent_at?: string | null
          email_status?: string
          environment?: string
          provider?: string
          ready_at?: string
          requested_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_provisioning_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          environment: string | null
          id: string
          metadata: NonNullable<Json>
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          environment?: string | null
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          environment?: string | null
          id?: string
          metadata?: NonNullable<Json>
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      currency_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          created_at: string
          currency: string
          environment: string
          provider: string
          routing_code: string | null
          routing_label: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          created_at?: string
          currency: string
          environment: string
          provider: string
          routing_code?: string | null
          routing_label?: string | null
          user_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          created_at?: string
          currency?: string
          environment?: string
          provider?: string
          routing_code?: string | null
          routing_label?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "currency_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_documents: {
        Row: {
          document_type: string
          file_name: string
          id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["kyc_document_status"]
          submitted_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          document_type: string
          file_name: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["kyc_document_status"]
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          document_type?: string
          file_name?: string
          id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["kyc_document_status"]
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kyc_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_verifications: {
        Row: {
          country: string
          created_at: string
          decided_at: string | null
          environment: string
          failure_reason: string | null
          id_documents: NonNullable<Json>
          id_status: string
          id_submitted_at: string | null
          liveness_checked_at: string | null
          liveness_status: string
          tier: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          decided_at?: string | null
          environment: string
          failure_reason?: string | null
          id_documents?: NonNullable<Json>
          id_status?: string
          id_submitted_at?: string | null
          liveness_checked_at?: string | null
          liveness_status?: string
          tier?: never
          updated_at?: string
          user_id: string
        }
        Update: {
          country?: string
          created_at?: string
          decided_at?: string | null
          environment?: string
          failure_reason?: string | null
          id_documents?: NonNullable<Json>
          id_status?: string
          id_submitted_at?: string | null
          liveness_checked_at?: string | null
          liveness_status?: string
          tier?: never
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kyc_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          address_line1: string | null
          address_line2: string | null
          city: string | null
          country: string | null
          created_at: string
          date_of_birth: string | null
          id: string
          kyc_status: Database["public"]["Enums"]["kyc_status"]
          legal_first_name: string | null
          legal_last_name: string | null
          legal_middle_name: string | null
          phone: string | null
          phone_key: string | null
          postal_code: string | null
          setup_completed_at: string | null
          state_region: string | null
          updated_at: string
          username: string | null
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"]
          address_line1?: string | null
          address_line2?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          id: string
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          legal_first_name?: string | null
          legal_last_name?: string | null
          legal_middle_name?: string | null
          phone?: string | null
          phone_key?: never
          postal_code?: string | null
          setup_completed_at?: string | null
          state_region?: string | null
          updated_at?: string
          username?: string | null
          wallet_id?: string | null
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          address_line1?: string | null
          address_line2?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          date_of_birth?: string | null
          id?: string
          kyc_status?: Database["public"]["Enums"]["kyc_status"]
          legal_first_name?: string | null
          legal_last_name?: string | null
          legal_middle_name?: string | null
          phone?: string | null
          phone_key?: never
          postal_code?: string | null
          setup_completed_at?: string | null
          state_region?: string | null
          updated_at?: string
          username?: string | null
          wallet_id?: string | null
        }
        Relationships: []
      }
      transaction_pins: {
        Row: {
          created_at: string
          failed_attempts: number
          locked_until: string | null
          pin_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failed_attempts?: number
          locked_until?: string | null
          pin_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          failed_attempts?: number
          locked_until?: string | null
          pin_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transaction_pins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      virtual_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          created_at: string
          environment: string
          provider: string
          provider_reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          created_at?: string
          environment: string
          provider: string
          provider_reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          created_at?: string
          environment?: string
          provider?: string
          provider_reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "virtual_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_balances: {
        Row: {
          available_minor: number
          currency: string
          environment: string
          pending_minor: number
          total_received_minor: number
          total_sent_minor: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_minor?: number
          currency: string
          environment: string
          pending_minor?: number
          total_received_minor?: number
          total_sent_minor?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          available_minor?: number
          currency?: string
          environment?: string
          pending_minor?: number
          total_received_minor?: number
          total_sent_minor?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount_minor: number
          counterparty: NonNullable<Json>
          created_at: string
          currency: string
          dest_amount_minor: number
          dest_currency: string
          environment: string
          fee_minor: number
          fx_rate: number
          id: string
          idempotency_key: string
          method: string
          note: string | null
          provider_reference: string | null
          provider_status: string | null
          reference: string
          status: Database["public"]["Enums"]["transaction_status"]
          total_minor: number
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          counterparty?: NonNullable<Json>
          created_at?: string
          currency: string
          dest_amount_minor: number
          dest_currency: string
          environment: string
          fee_minor?: number
          fx_rate?: number
          id?: string
          idempotency_key: string
          method: string
          note?: string | null
          provider_reference?: string | null
          provider_status?: string | null
          reference?: string
          status?: Database["public"]["Enums"]["transaction_status"]
          total_minor: number
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          counterparty?: NonNullable<Json>
          created_at?: string
          currency?: string
          dest_amount_minor?: number
          dest_currency?: string
          environment?: string
          fee_minor?: number
          fx_rate?: number
          id?: string
          idempotency_key?: string
          method?: string
          note?: string | null
          provider_reference?: string | null
          provider_status?: string | null
          reference?: string
          status?: Database["public"]["Enums"]["transaction_status"]
          total_minor?: number
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      complete_account_provisioning: {
        Args: { _user_id: string }
        Returns: number
      }
      convert_wallet_funds: {
        Args: {
          _amount_minor: number
          _dest_amount_minor: number
          _fee_minor: number
          _from: string
          _fx_rate: number
          _idempotency_key: string
          _to: string
          _user_id: string
        }
        Returns: {
          amount_minor: number
          counterparty: NonNullable<Json>
          created_at: string
          currency: string
          dest_amount_minor: number
          dest_currency: string
          environment: string
          fee_minor: number
          fx_rate: number
          id: string
          idempotency_key: string
          method: string
          note: string | null
          provider_reference: string | null
          provider_status: string | null
          reference: string
          status: Database["public"]["Enums"]["transaction_status"]
          total_minor: number
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_wallet_transaction: {
        Args: {
          _amount_minor: number
          _counterparty: Json
          _currency: string
          _dest_amount_minor: number
          _dest_currency: string
          _environment: string
          _fee_minor: number
          _fx_rate: number
          _idempotency_key: string
          _method: string
          _note: string
          _provider_status: string
          _status: Database["public"]["Enums"]["transaction_status"]
          _total_minor: number
          _type: Database["public"]["Enums"]["transaction_type"]
          _user_id: string
        }
        Returns: {
          amount_minor: number
          counterparty: NonNullable<Json>
          created_at: string
          currency: string
          dest_amount_minor: number
          dest_currency: string
          environment: string
          fee_minor: number
          fx_rate: number
          id: string
          idempotency_key: string
          method: string
          note: string | null
          provider_reference: string | null
          provider_status: string | null
          reference: string
          status: Database["public"]["Enums"]["transaction_status"]
          total_minor: number
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_test_currency_accounts: {
        Args: { _user_id: string }
        Returns: number
      }
      generate_tx_reference: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_wallet_id: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      set_transaction_pin: {
        Args: { _current_pin: string; _pin: string; _user_id: string }
        Returns: Json
      }
      simulate_test_deposit: {
        Args: {
          _amount_minor: number
          _currency: string
          _idempotency_key: string
          _payer: string
          _user_id: string
        }
        Returns: {
          amount_minor: number
          counterparty: NonNullable<Json>
          created_at: string
          currency: string
          dest_amount_minor: number
          dest_currency: string
          environment: string
          fee_minor: number
          fx_rate: number
          id: string
          idempotency_key: string
          method: string
          note: string | null
          provider_reference: string | null
          provider_status: string | null
          reference: string
          status: Database["public"]["Enums"]["transaction_status"]
          total_minor: number
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      verify_transaction_pin: {
        Args: { _pin: string; _user_id: string }
        Returns: Json
      }
    }
    Enums: {
      account_type:
        | "personal"
        | "student"
        | "salary_earner"
        | "business"
        | "company"
      app_role: "admin" | "user"
      kyc_document_status: "pending" | "approved" | "rejected"
      kyc_status: "not_started" | "pending" | "verified" | "rejected"
      transaction_status:
        | "draft"
        | "processing"
        | "completed"
        | "failed"
        | "cancelled"
      transaction_type: "deposit" | "send" | "withdrawal" | "conversion"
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
      account_type: [
        "personal",
        "student",
        "salary_earner",
        "business",
        "company",
      ],
      app_role: ["admin", "user"],
      kyc_document_status: ["pending", "approved", "rejected"],
      kyc_status: ["not_started", "pending", "verified", "rejected"],
      transaction_status: [
        "draft",
        "processing",
        "completed",
        "failed",
        "cancelled",
      ],
      transaction_type: ["deposit", "send", "withdrawal", "conversion"],
    },
  },
} as const
