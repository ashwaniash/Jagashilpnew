import rawSeed from '../data/catalogSeed.json';
import {
  CATEGORIES_FALLBACK,
  FEELINGS_FALLBACK,
  GIFT_RECIPIENTS_FALLBACK,
  OCCASIONS_FALLBACK,
  PRODUCTS_FALLBACK,
} from '../data/constants';
import type {
  CategoryItem,
  CategorySection,
  FeelingCard,
  GiftRecipient,
  OccasionCard,
  Product,
  PromoTile,
} from '../types/store';

interface RawSeedShape {
  products?: Array<Record<string, unknown>>;
  main_categories?: Array<Record<string, unknown>>;
  gift_recipients?: Array<Record<string, unknown>>;
  feeling_cards?: Array<Record<string, unknown>>;
  occasion_cards?: Array<Record<string, unknown>>;
  gift_images?: Array<{ key?: string; image_url?: string }>;
  site_images?: Array<{ key?: string; image_url?: string }>;
  promo_tiles?: Array<Record<string, unknown>>;
}

const seed = (rawSeed || {}) as RawSeedShape;

function mapSeedProduct(p: Record<string, unknown>): Product {
  const price = Number(p.price) || 0;
  const rawMrp = Number(p.mrp) || 0;
  const noteFieldsRaw = p.note_fields;
  const noteFields =
    Array.isArray(noteFieldsRaw) && noteFieldsRaw.length
      ? noteFieldsRaw.map(String)
      : p.note_title
        ? [String(p.note_title)]
        : [];
  return {
    id: String(p.id),
    name: String(p.name || 'Untitled Product'),
    type: String(p.category || p.type || 'Gift'),
    price,
    mrp: rawMrp > price ? rawMrp : price,
    best: Boolean(p.best),
    image_url: p.image_url ? String(p.image_url) : null,
    product_badge: p.product_badge ? String(p.product_badge) : '',
    custom_tag_label: p.custom_tag_label ? String(p.custom_tag_label) : '',
    description: p.description ? String(p.description) : '',
    customisable: Boolean(p.customisable),
    customisation_fee: p.customisation_fee != null ? Number(p.customisation_fee) : null,
    weight_grams: Number(p.weight_grams) || 150,
    photo_upload_enabled: Boolean(p.photo_upload_enabled),
    photo_upload_max: Number(p.photo_upload_max) || 1,
    note_enabled: Boolean(p.note_enabled),
    note_fields: noteFields,
    highlight: Boolean(p.highlight),
    tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
  };
}

export async function fetchBaseProducts(): Promise<Product[]> {
  const rows = Array.isArray(seed.products)
    ? seed.products.filter((p) => p.active !== false).map(mapSeedProduct)
    : [];
  return rows.length > 0 ? rows : PRODUCTS_FALLBACK;
}

export async function fetchBaseCategories(): Promise<CategoryItem[]> {
  const rows = Array.isArray(seed.main_categories)
    ? seed.main_categories
        .filter((c) => c.active !== false)
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((c) => ({
          type: String(c.type || ''),
          label: String(c.label || c.type || ''),
          icon_url: c.icon_url ? String(c.icon_url) : null,
          banner_url: c.banner_url ? String(c.banner_url) : null,
          badge: c.badge ? String(c.badge) : null,
          active: c.active !== false,
          sort_order: typeof c.sort_order === 'number' ? c.sort_order : 0,
        }))
        .filter((c) => c.type.length > 0)
    : [];
  return rows.length > 0 ? rows : CATEGORIES_FALLBACK;
}

export async function fetchGiftRecipients(): Promise<GiftRecipient[]> {
  const rows = Array.isArray(seed.gift_recipients)
    ? seed.gift_recipients
        .filter((r) => r.active !== false)
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((r) => ({
          key: String(r.key || ''),
          label: String(r.label || r.key || ''),
          icon: r.icon ? String(r.icon) : undefined,
          image_url: r.image_url ? String(r.image_url) : null,
          active: r.active !== false,
          sort_order: typeof r.sort_order === 'number' ? r.sort_order : 0,
        }))
        .filter((r) => r.key.length > 0)
    : [];
  return rows.length > 0 ? rows : GIFT_RECIPIENTS_FALLBACK;
}

export async function fetchFeelings(): Promise<FeelingCard[]> {
  const rows = Array.isArray(seed.feeling_cards)
    ? seed.feeling_cards
        .filter((f) => f.active !== false)
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((f) => ({
          key: String(f.key || ''),
          label: String(f.label || f.key || ''),
          subtitle: f.subtitle ? String(f.subtitle) : undefined,
          image_url: f.image_url ? String(f.image_url) : null,
          active: f.active !== false,
          sort_order: typeof f.sort_order === 'number' ? f.sort_order : 0,
        }))
        .filter((f) => f.key.length > 0)
    : [];
  return rows.length > 0 ? rows : FEELINGS_FALLBACK;
}

export async function fetchOccasions(): Promise<OccasionCard[]> {
  const rows = Array.isArray(seed.occasion_cards)
    ? seed.occasion_cards
        .filter((o) => o.active !== false)
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((o) => ({
          key: String(o.key || ''),
          title: String(o.title || o.key || ''),
          subtitle: o.subtitle ? String(o.subtitle) : undefined,
          image_url: o.image_url ? String(o.image_url) : null,
          active: o.active !== false,
          sort_order: typeof o.sort_order === 'number' ? o.sort_order : 0,
        }))
        .filter((o) => o.key.length > 0)
    : [];
  return rows.length > 0 ? rows : OCCASIONS_FALLBACK;
}

export async function fetchGiftImages(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  (seed.gift_images || []).forEach((row) => {
    if (row.key && row.image_url) out[row.key] = row.image_url;
  });
  return out;
}

export async function fetchSiteImages(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  (seed.site_images || []).forEach((row) => {
    if (row.key && row.image_url) out[row.key] = row.image_url;
  });
  return out;
}

export async function fetchPromoTiles(): Promise<PromoTile[]> {
  return (Array.isArray(seed.promo_tiles) ? seed.promo_tiles : [])
    .filter((t) => t.active !== false)
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)) as unknown as PromoTile[];
}

export async function fetchCategorySections(): Promise<CategorySection[]> {
  return [];
}
