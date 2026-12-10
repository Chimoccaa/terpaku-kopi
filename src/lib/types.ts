export type OrderType = 'dine_in' | 'takeaway';

export type OrderStatus =
  | 'pending'
  | 'processing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface VariantSizeOption {
  label: string;
  price_delta: number;
}

export interface MenuVariantsConfig {
  temperatures: string[];
  sizes: VariantSizeOption[];
  sugar_levels: string[];
}

export interface SelectedVariants {
  temperature?: string;
  size?: string;
  sugar_level?: string;
}

export interface ShopProfile {
  id: string;
  name: string;
  tagline: string;
  description: string;
  address: string;
  maps_url: string;
  open_hours: string;
  whatsapp_number: string;
  instagram_handle: string;
  hero_banner_url: string;
  payment_methods: string[];
}

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  menu_count?: number;
}

export interface MenuItem {
  id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string;
  base_price: number;
  image_url: string;
  is_available: boolean;
  is_best_seller: boolean;
  is_deleted?: boolean;
  variants: MenuVariantsConfig;
}

export interface CartItem {
  cartKey: string;
  menuId: string;
  name: string;
  categoryName: string;
  basePrice: number;
  imageUrl: string;
  selectedVariants: SelectedVariants;
  unitPrice: number;
  quantity: number;
  notes: string;
  unavailableError?: boolean;
}

export interface OrderItem {
  id: string;
  order_id: string;
  menu_id: string;
  menu_name_snapshot: string;
  selected_variants: SelectedVariants;
  notes: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Order {
  id: string;
  order_code: string;
  customer_name: string;
  customer_whatsapp: string;
  order_type: OrderType;
  table_number: string | null;
  payment_method: string;
  total_amount: number;
  item_count?: number;
  status: OrderStatus;
  created_at: string;
  items: OrderItem[];
}

export interface AdminDashboardStats {
  todayRevenue: number;
  todayOrderCount: number;
  activeOrderCount: number;
  bestSellingMenu: {
    name: string;
    totalQty: number;
  } | null;
  recentOrders: Order[];
}
