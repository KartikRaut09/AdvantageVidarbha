import type {
  InventoryItemRecord,
  PartSubstituteRecord,
  RequestAlertRecord,
  SpareRequestRecord,
  SupplierRecord,
} from "@/types/domain";

export interface Database {
  public: {
    Tables: {
      suppliers: {
        Row: SupplierRecord;
        Insert: Omit<SupplierRecord, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<SupplierRecord, "id" | "created_at">>;
        Relationships: [];
      };
      part_substitutes: {
        Row: PartSubstituteRecord;
        Insert: Omit<PartSubstituteRecord, "id"> & { id?: string };
        Update: Partial<Omit<PartSubstituteRecord, "id">>;
        Relationships: [];
      };
      inventory_items: {
        Row: InventoryItemRecord;
        Insert: Omit<InventoryItemRecord, "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Omit<InventoryItemRecord, "id" | "created_at">>;
        Relationships: [];
      };
      spare_requests: {
        Row: SpareRequestRecord;
        Insert: Omit<SpareRequestRecord, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<SpareRequestRecord, "id" | "created_at">>;
        Relationships: [];
      };
      request_alerts: {
        Row: RequestAlertRecord;
        Insert: Omit<RequestAlertRecord, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<Omit<RequestAlertRecord, "id" | "created_at">>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      claim_request_alert: {
        Args: {
          p_request_id: string;
          p_alert_id: string;
          p_supplier_id: string;
        };
        Returns: { claimed: boolean; reason: string }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
