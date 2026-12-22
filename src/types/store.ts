export interface Product {
  id: string;
  name: string;
  type: string;
  price: number;
  mrp: number;
  best: boolean;
  image_url?: string | null;
  product_badge?: string;
  custom_tag_label?: string;
  description?: string;
  customisable: boolean;
  customisation_fee?: number | null;
  weight_grams?: number;
  photo_upload_enabled?: boolean;
  photo_upload_max?: number;
  note_enabled?: boolean;
  note_fields?: string[];
  highlight?: boolean;
  tags: string[];
}

export interface CategoryItem {
  type: string;
  label: string;
  icon_url?: string | null;
  banner_url?: string | null;
  badge?: string | null;
  active?: boolean;
  sort_order?: number;
}

export interface GiftRecipient {
  key: string;
  label: string;
  image_url?: string | null;
  active?: boolean;
  sort_order?: number;
}

export interface FeelingCard {
  key: string;
  label: string;
  image_url?: string | null;
  active?: boolean;
  sort_order?: number;
}

export interface OccasionCard {
  key: string;
  title: string;
  badge?: string | null;
  image_url?: string | null;
  active?: boolean;
  sort_order?: number;
}

export interface PromoTile {
  id?: string;
  image_url: string;
  is_large?: boolean;
  placement?: 'home' | 'category' | 'both' | string;
  link_type: 'product' | 'category' | string;
  link_value: string;
  active?: boolean;
  sort_order?: number;
}

export interface CategoryTile {
  id: string;
  section_id: string;
  name: string;
  image_url?: string | null;
  link_type: 'category' | 'tag' | string;
  link_value: string;
  sort_order?: number;
}

export interface CategorySection {
  id: string;
  name: string;
  bg_image_url?: string | null;
  sort_order?: number;
  tiles: CategoryTile[];
}

export interface CartNoteField {
  label: string;
  value: string;
}

export interface CartItem {
  key: string;
  productId?: string;
  name: string;
  price: number;
  type: string;
  qty: number;
  customNote?: string | null;
  customNotes?: CartNoteField[] | null;
  customPhotoDataUrl?: string | null;
  customPhotoDataUrls?: string[] | null;
}

export type AddonKey = 'card' | 'choco' | 'wrap';

export interface SavedAddress {
  id: string;
  customer_id: string;
  label: string;
  full_name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at?: string;
}

export interface OrderItem {
  name: string;
  type?: string;
  price: number;
  qty: number;
  weight_grams?: number;
  customNote?: string | null;
  customNotes?: CartNoteField[] | null;
  customPhotoPath?: string | null;
  customPhotoPaths?: string[] | null;
}

export interface OrderAddon {
  name?: string;
  label?: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  customer_address: string;
  customer_city: string;
  customer_state: string;
  customer_pincode: string;
  items: OrderItem[];
  addons?: OrderAddon[];
  subtotal: number;
  discount?: number;
  total: number;
  payment_status: string;
  order_status: string;
  shiprocket_awb?: string | null;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  customer_id?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  order_ref?: string | null;
  issue_type: string;
  message: string;
  admin_reply?: string | null;
  status: string;
  created_at: string;
}

export interface ProductReview {
  id: string;
  product_id: string;
  reviewer_name: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase?: boolean;
  helpful_count: number;
  created_at: string;
}

export interface CheckoutAddress {
  name: string;
  phone: string;
  email: string;
  address: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
}

export interface AdminProductOverride {
  id: string;
  name: string;
  type: string;
  price: number;
  mrp: number;
  best: boolean;
  customisable: boolean;
  active: boolean;
  highlight?: boolean;
  image_url?: string | null;
  product_badge?: string;
  custom_tag_label?: string;
  description?: string;
  customisation_fee?: number | null;
  weight_grams?: number;
  photo_upload_enabled?: boolean;
  photo_upload_max?: number;
  note_enabled?: boolean;
  note_fields?: string[];
  tags: string[];
  updated_at?: string;
}

export interface SiteStoreConfig {
  announcement_active: boolean;
  announcement_text: string;
  hero_title: string;
  hero_subtitle: string;
  hero_cta_text: string;
  hero_image_url: string;
  support_phone: string;
  support_email: string;
  pickup_pincode: string;
  preferred_courier: string;
  free_delivery_label: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  updated_at?: string;
}

export interface CouponRecord {
  code: string;
  title: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order: number;
  max_discount?: number | null;
  active: boolean;
  created_at?: string;
  updated_at?: string;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'products'; search?: string }
  | { view: 'customised' }
  | { view: 'categories' }
  | { view: 'category'; categorySlug: string }
  | { view: 'tag'; tagKey: string }
  | { view: 'product'; productSlug: string }
  | { view: 'account' }
  | { view: 'admin' };

export type DrawerType =
  | null
  | 'cart'
  | 'checkout'
  | 'orderReview'
  | 'upiPicker'
  | 'orderConfirmed'
  | 'account'
  | 'orderDetail'
  | 'wishlist'
  | 'helpCenter'
  | 'hamper'
  | 'customise';

export interface CustomerUser {
  id: string;
  email?: string;
  phone?: string;
  user_metadata?: {
    full_name?: string;
    name?: string;
    email?: string;
    avatar_url?: string;
    picture?: string;
  };
}
