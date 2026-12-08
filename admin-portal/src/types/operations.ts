export type OrderType = 'print' | 'drop' | 'apply' | 'service';

export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'verification'
  | 'document_missing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'paid';

export type PaymentMode = 'pending' | 'cash' | 'upi';

export interface PrintSpecs {
  color_mode?: 'bw' | 'color';
  sides?: 'single' | 'double';
  copies?: number;
  pages?: number;
  binding?: string;
  lamination?: boolean;
  paper_size?: string;
  notes?: string;
}

export interface ServiceOrderRow {
  id: string;
  tracking_code: string;
  pickup_code?: string | null;
  order_type: OrderType;
  customer_name: string;
  customer_phone: string;
  service_name: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_mode: PaymentMode;
  amount: number;
  print_specs: PrintSpecs;
  form_data: Record<string, string>;
  file_urls: string[];
  file_purged: boolean;
  operator_notes: string;
  created_at: string;
  updated_at?: string;
}

export interface PublicOrderTrackResult {
  tracking_code: string;
  pickup_code?: string | null;
  order_type: OrderType;
  customer_first_name: string;
  service_name: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  amount: number;
  operator_notes: string;
  file_purged: boolean;
  created_at: string;
  updated_at?: string;
}

export type LedgerEntryType = 'income' | 'expense';
export type LedgerPaymentMode = 'cash' | 'upi';

export interface LedgerEntryRow {
  id: string;
  entry_type: LedgerEntryType;
  payment_mode: LedgerPaymentMode;
  amount: number;
  category: string;
  description: string;
  order_id?: string | null;
  entry_date: string;
  created_at: string;
}
