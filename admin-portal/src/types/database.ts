export type ThemeMode = 'light' | 'dark' | 'system';

export type LiveStatusState = 'open' | 'busy' | 'closed';

export type SectionId =
  | 'alerts'
  | 'services'
  | 'features'
  | 'gallery'
  | 'about'
  | 'contact';

export type LanguageCode = 'en' | 'hi' | 'mr';

export type AssetFolder = 'branding' | 'gallery' | 'owners' | 'badges';

export interface BrandingConfig {
  shop_name: string;
  logo_url: string;
  tagline: string;
  whatsapp_number: string;
  phone: string;
  email: string;
  upi_id: string;
  default_theme: ThemeMode;
}

export interface LiveStatusConfig {
  status: LiveStatusState;
  wait_time_text: string;
  custom_banner_notice: string;
}

export interface HeroConfig {
  badge_text: string;
  headline: string;
  subheadline: string;
  primary_cta_text: string;
  primary_cta_link: string;
  secondary_cta_text: string;
  secondary_cta_link: string;
  hero_image_url: string;
}

export interface SectionConfigItem {
  id: SectionId;
  enabled: boolean;
  sort_order: number;
  heading: string;
  subheading: string;
}

export interface FeatureCardItem {
  id: string;
  title: string;
  description: string;
  route: string;
  icon_name: string;
  badge_text: string;
  enabled: boolean;
}

export interface TrustStatItem {
  label: string;
  value: string;
}

export interface CertificationBadgeItem {
  name: string;
  badge_url: string;
  enabled: boolean;
}

export interface TrustStatsConfig {
  stats: TrustStatItem[];
  certifications: CertificationBadgeItem[];
}

export interface DayTimingItem {
  day: string;
  hours: string;
  is_closed: boolean;
}

export interface SocialLinksConfig {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  telegram?: string;
  twitter?: string;
}

export interface ContactInfoConfig {
  address: string;
  google_maps_embed_url: string;
  google_maps_link: string;
  timings: DayTimingItem[];
  social_links: SocialLinksConfig;
  footer_text: string;
}

export interface LanguageTranslationOverrides {
  shop_name?: string;
  tagline?: string;
  wait_time_text?: string;
  custom_banner_notice?: string;
  hero_badge_text?: string;
  hero_headline?: string;
  hero_subheadline?: string;
  primary_cta_text?: string;
  secondary_cta_text?: string;
  footer_text?: string;
  sections?: Partial<
    Record<SectionId, { heading?: string; subheading?: string }>
  >;
}

export interface TranslationsConfig {
  hi?: LanguageTranslationOverrides;
  mr?: LanguageTranslationOverrides;
}

export interface SiteSettingsRow {
  id: number;
  branding: BrandingConfig;
  live_status: LiveStatusConfig;
  hero: HeroConfig;
  section_config: SectionConfigItem[];
  feature_cards: FeatureCardItem[];
  trust_stats: TrustStatsConfig;
  contact_info: ContactInfoConfig;
  translations: TranslationsConfig;
  updated_at?: string;
}

export interface ExamAlertRow {
  id: string;
  title: string;
  category: string;
  last_date: string | null;
  details: string;
  link_url: string;
  is_active: boolean;
  created_at?: string;
}

export interface ServiceRow {
  id: string;
  name: string;
  category: string;
  price_text: string;
  turnaround_time: string;
  icon_name: string;
  description: string;
  required_documents: string[];
  action_route: string;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ShopGalleryRow {
  id: string;
  image_url: string;
  caption: string;
  category: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
}

export interface OwnerRow {
  id: string;
  name: string;
  role: string;
  photo_url: string;
  bio: string;
  experience_years: number;
  specialties: string[];
  phone: string;
  whatsapp: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
}

export interface LandingPageData {
  settings: SiteSettingsRow;
  examAlerts: ExamAlertRow[];
  services: ServiceRow[];
  gallery: ShopGalleryRow[];
  owners: OwnerRow[];
  meta: {
    source: 'supabase' | 'fallback' | 'hybrid';
    supabaseConfigured: boolean;
    emptyTables: Array<
      'site_settings' | 'exam_alerts' | 'services' | 'shop_gallery' | 'owners'
    >;
  };
}

export type SiteSettingsUpdate = Omit<SiteSettingsRow, 'id' | 'updated_at'> & {
  id?: number;
};

export type ExamAlertInput = Omit<ExamAlertRow, 'id' | 'created_at'> & {
  id?: string;
};

export type ServiceInput = Omit<ServiceRow, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
};

export type ShopGalleryInput = Omit<ShopGalleryRow, 'id' | 'created_at'> & {
  id?: string;
};

export type OwnerInput = Omit<OwnerRow, 'id' | 'created_at'> & {
  id?: string;
};

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      admin_push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label: string | null;
          created_at: string;
          last_seen_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label?: string | null;
          created_at?: string;
          last_seen_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          device_label?: string | null;
          created_at?: string;
          last_seen_at?: string;
        };
        Relationships: [];
      };
      admin_users: {
        Row: {
          user_id: string;
          email: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          email: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          id: number;
          branding: Json;
          live_status: Json;
          hero: Json;
          section_config: Json;
          feature_cards: Json;
          trust_stats: Json;
          contact_info: Json;
          translations: Json;
          updated_at: string;
        };
        Insert: {
          id?: number;
          branding?: Json;
          live_status?: Json;
          hero?: Json;
          section_config?: Json;
          feature_cards?: Json;
          trust_stats?: Json;
          contact_info?: Json;
          translations?: Json;
          updated_at?: string;
        };
        Update: {
          id?: number;
          branding?: Json;
          live_status?: Json;
          hero?: Json;
          section_config?: Json;
          feature_cards?: Json;
          trust_stats?: Json;
          contact_info?: Json;
          translations?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      exam_alerts: {
        Row: {
          id: string;
          title: string;
          category: string;
          last_date: string | null;
          details: string;
          link_url: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          category?: string;
          last_date?: string | null;
          details?: string;
          link_url?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          category?: string;
          last_date?: string | null;
          details?: string;
          link_url?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          id: string;
          name: string;
          category: string;
          price_text: string;
          turnaround_time: string;
          icon_name: string;
          description: string;
          required_documents: string[];
          action_route: string;
          is_featured: boolean;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category?: string;
          price_text?: string;
          turnaround_time?: string;
          icon_name?: string;
          description?: string;
          required_documents?: string[];
          action_route?: string;
          is_featured?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?: string;
          price_text?: string;
          turnaround_time?: string;
          icon_name?: string;
          description?: string;
          required_documents?: string[];
          action_route?: string;
          is_featured?: boolean;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_gallery: {
        Row: {
          id: string;
          image_url: string;
          caption: string;
          category: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          image_url: string;
          caption?: string;
          category?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          image_url?: string;
          caption?: string;
          category?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      owners: {
        Row: {
          id: string;
          name: string;
          role: string;
          photo_url: string;
          bio: string;
          experience_years: number;
          specialties: string[];
          phone: string;
          whatsapp: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          role?: string;
          photo_url?: string;
          bio?: string;
          experience_years?: number;
          specialties?: string[];
          phone?: string;
          whatsapp?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          role?: string;
          photo_url?: string;
          bio?: string;
          experience_years?: number;
          specialties?: string[];
          phone?: string;
          whatsapp?: string;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
