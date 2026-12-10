export interface WebsiteSettings {
  brand_name: string
  tagline: string
  announcement_bar_text: string
  announcement_bar_enabled: boolean
  maintenance_mode: boolean
  maintenance_message: string
  logo_url: string
  favicon_url: string
  color_primary_olive: string
  color_deep_forest: string
  color_champagne_gold: string
  color_warm_ivory: string
  color_soft_beige: string
  color_muted_sage: string
  color_dark_text: string
  heading_font: string
  body_font: string
  contact_email: string
  contact_phone: string
  whatsapp_number: string
  studio_address: string
  business_hours: string
  instagram_url: string
  facebook_url: string
  linkedin_url: string
  pinterest_url: string
  footer_about: string
  shipping_info_summary: string
  show_wedding_catalogue?: boolean
  show_corporate_catalogue?: boolean
  show_event_hospitality_segment?: boolean
  wedding_catalogue_url?: string
  corporate_catalogue_url?: string
  default_seo_title: string
  default_seo_description: string
  social_share_image_url?: string
  google_site_verification?: string
  navigation_links: { label: string; path: string }[]
  upi_enabled: boolean
  cod_enabled: boolean
}

export interface Banner {
  id: number
  title: string
  subtitle: string
  eyebrow: string
  placement: string
  desktop_url: string
  mobile_url: string
  cta_primary_label: string
  cta_primary_url: string
  cta_secondary_label: string
  cta_secondary_url: string
}

export interface Category {
  id: number
  name: string
  slug: string
  subtitle: string
  description: string
  banner_url: string
  is_featured: boolean
  seo_title: string
  seo_description: string
  product_count: number
}

export interface Occasion {
  id: number
  name: string
  slug: string
  description: string
  image_static_url: string
}

export interface GiftPackaging {
  id: number
  name: string
  slug: string
  description: string
  price: string
  color_theme: string
  ribbon_style: string
  image_url: string
}

export interface ProductVariant {
  id: number
  name: string
  sku: string
  size_label: string
  regular_price: string
  discount_price: string | null
  effective_price: string
  stock_quantity: number
  is_active: boolean
}

export interface ProductImage {
  id: number
  url: string
  alt_text: string
  is_featured: boolean
  display_order: number
}

export interface Product {
  id: number
  title: string
  slug: string
  sku: string
  category: number
  category_name: string
  category_slug: string
  short_description: string
  description?: string
  whats_included?: string[]
  delivery_info?: string
  regular_price: string | null
  discount_price: string | null
  effective_price: string | null
  discount_percent: number
  is_quotation_only?: boolean
  catalogue_segment?: 'STANDARD' | 'WEDDING' | 'CORPORATE' | 'EVENT_HOSPITALITY'
  catalogue_source_key?: string
  stock_quantity: number
  low_stock_threshold: number
  in_stock: boolean
  is_featured: boolean
  is_bestseller: boolean
  is_seasonal: boolean
  is_customizable: boolean
  is_demo: boolean
  primary_image: string
  occasions: Occasion[]
  images?: ProductImage[]
  variants?: ProductVariant[]
  packaging_options?: GiftPackaging[]
  related_products?: Product[]
  seo_title?: string
  seo_description?: string
}

export interface HamperBoxSize {
  id: number
  name: string
  slug: string
  description: string
  base_price: string
  min_items: number
  max_items: number
  dimensions_label: string
  image_url: string
}

export interface HamperComponent {
  id: number
  name: string
  slug: string
  sku: string
  component_category: string
  category_label: string
  description: string
  price: string
  stock_quantity: number
  max_per_hamper: number
  image_url: string
}

export interface CartItem {
  localId: string
  item_type: 'PRODUCT' | 'CUSTOM_HAMPER'
  product_id?: number
  slug?: string
  variant_id?: number
  variant_label?: string
  packaging_id?: number
  packaging_label?: string
  packaging_price: number
  gift_message?: string
  title: string
  unit_price: number
  quantity: number
  image_url: string
  hamper?: {
    box_size_id: number
    box_name: string
    packaging_id?: number
    ribbon_color: string
    wrapping_style: string
    recipient_name: string
    gift_message: string
    items: { component_id: number; name: string; unit_price: number; quantity: number }[]
  }
}

export interface OrderResponse {
  id?: number
  order_number: string
  access_token: string
  customer_name: string
  customer_email: string
  customer_phone: string
  shipping_house_number: string
  shipping_street: string
  shipping_landmark: string
  shipping_city: string
  shipping_state: string
  shipping_pincode: string
  shipping_country: string
  payment_method: 'UPI_QR' | 'COD'
  payment_status: string
  fulfilment_status: string
  coupon_code_snapshot: string
  subtotal: string
  discount_amount: string
  shipping_charge: string
  cod_charge: string
  tax_amount: string
  total_amount: string
  estimated_delivery_text: string
  created_at: string
  items: any[]
  shipment?: any
  status_history?: any[]
  payment_info?: any
}
