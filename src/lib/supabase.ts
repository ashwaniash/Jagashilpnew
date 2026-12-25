import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  CATEGORIES_FALLBACK,
  FEELINGS_FALLBACK,
  GIFT_RECIPIENTS_FALLBACK,
  OCCASIONS_FALLBACK,
  PRODUCTS_FALLBACK,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../data/constants';
import type {
  CategoryItem,
  CategorySection,
  FeelingCard,
  GiftRecipient,
  OccasionCard,
  Product,
  ProductReview,
  PromoTile,
} from '../types/store';

export const sb: SupabaseClient | null = (() => {
  try {
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch {
    return null;
  }
})();

export function compressImage(dataUrl: string, maxWidth = 900, quality = 0.82): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxWidth) {
        h = Math.round((h * maxWidth) / w);
        w = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not prepare image canvas'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Image compression failed'));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = dataUrl;
  });
}

export async function uploadCustomerPhoto(dataUrl: string): Promise<string> {
  if (!sb) throw new Error('Backend connection unavailable');
  const blob = await compressImage(dataUrl, 900, 0.82);
  const path = `order-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await sb.storage.from('customer-uploads').upload(path, blob, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}

const ALLOWED_ICON_TYPES = new Set(['image/png', 'image/webp', 'image/jpeg']);

function resizeIconKeepTransparency(file: File, maxDim = 512): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const mime = file.type === 'image/webp' ? 'image/webp' : file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'png';

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const { width, height } = img;
      // Preserve exact original bytes when already within 512x512 and reasonably small
      if (width <= maxDim && height <= maxDim && file.size <= 300 * 1024) {
        resolve({ blob: file, contentType: mime, ext });
        return;
      }

      const scale = Math.min(1, maxDim / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not prepare image canvas'));
        return;
      }
      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      canvas.toBlob(
        (blob) => {
          if (blob) resolve({ blob, contentType: mime, ext });
          else reject(new Error('Icon optimization failed'));
        },
        mime,
        mime === 'image/png' ? undefined : 0.9
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to read selected image file'));
    };
    img.src = objectUrl;
  });
}

export async function uploadCategoryIcon(file: File): Promise<string> {
  if (!sb) throw new Error('Storage connection unavailable.');
  if (!ALLOWED_ICON_TYPES.has(file.type)) {
    throw new Error('Please choose a PNG, WebP, or JPG image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image is too large. Please keep it under 5 MB.');
  }

  const { blob, contentType, ext } = await resizeIconKeepTransparency(file, 512);
  const filePath = `catIcon-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await sb.storage.from('jagashilp-images').upload(filePath, blob, {
    contentType,
    cacheControl: '31536000',
    upsert: false,
  });

  if (error) {
    const msg = error.message || 'Upload failed';
    if (/policy|row-level|permission|unauthorized|403/i.test(msg)) {
      throw new Error(
        'Upload blocked by Supabase Storage policy on "jagashilp-images". Allow INSERT on that bucket or paste a direct image URL.'
      );
    }
    throw new Error(msg);
  }

  const { data } = sb.storage.from('jagashilp-images').getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Uploaded, but could not retrieve public image URL.');
  }
  return data.publicUrl;
}

export async function fetchProducts(): Promise<Product[]> {
  if (!sb) return PRODUCTS_FALLBACK;
  try {
    const { data, error } = await sb.from('products').select('*').eq('active', true).order('sort_order');
    if (error) throw error;
    if (data && data.length) {
      return data.map((p: Record<string, unknown>) => {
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
          type: String(p.category || 'Gift'),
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
      });
    }
  } catch (err) {
    console.error('Products load failed, using fallback data:', err);
  }
  return PRODUCTS_FALLBACK;
}

export async function fetchMainCategories(): Promise<CategoryItem[]> {
  if (!sb) return CATEGORIES_FALLBACK;
  try {
    const { data, error } = await sb
      .from('main_categories')
      .select('*')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    if (data && data.length) return data as CategoryItem[];
  } catch (err) {
    console.error('Main categories load failed:', err);
  }
  return CATEGORIES_FALLBACK;
}

export async function fetchGiftRecipients(): Promise<GiftRecipient[]> {
  if (!sb) return GIFT_RECIPIENTS_FALLBACK;
  try {
    const { data, error } = await sb
      .from('gift_recipients')
      .select('*')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    if (data && data.length) return data as GiftRecipient[];
  } catch (err) {
    console.error('Gift recipients load failed:', err);
  }
  return GIFT_RECIPIENTS_FALLBACK;
}

export async function fetchFeelings(): Promise<FeelingCard[]> {
  if (!sb) return FEELINGS_FALLBACK;
  try {
    const { data, error } = await sb
      .from('feeling_cards')
      .select('*')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    if (data && data.length) return data as FeelingCard[];
  } catch (err) {
    console.error('Feelings load failed:', err);
  }
  return FEELINGS_FALLBACK;
}

export async function fetchOccasions(): Promise<OccasionCard[]> {
  if (!sb) return OCCASIONS_FALLBACK;
  try {
    const { data, error } = await sb
      .from('occasion_cards')
      .select('*')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    if (data && data.length) return data as OccasionCard[];
  } catch (err) {
    console.error('Occasions load failed:', err);
  }
  return OCCASIONS_FALLBACK;
}

export async function fetchGiftImages(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!sb) return out;
  try {
    const { data, error } = await sb.from('gift_images').select('*');
    if (error) throw error;
    (data || []).forEach((row: { key: string; image_url: string }) => {
      out[row.key] = row.image_url;
    });
  } catch (err) {
    console.error('Gift images load failed:', err);
  }
  return out;
}

export async function fetchSiteImages(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!sb) return out;
  try {
    const { data, error } = await sb.from('site_images').select('*');
    if (error) throw error;
    (data || []).forEach((row: { key: string; image_url: string }) => {
      out[row.key] = row.image_url;
    });
  } catch (err) {
    console.error('Site images load failed:', err);
  }
  return out;
}

export async function fetchPromoTiles(): Promise<PromoTile[]> {
  if (!sb) return [];
  try {
    const { data, error } = await sb
      .from('promo_tiles')
      .select('*')
      .eq('active', true)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data || []) as PromoTile[];
  } catch (err) {
    console.error('Promo tiles load failed:', err);
    return [];
  }
}

export async function fetchCategorySections(): Promise<CategorySection[]> {
  if (!sb) return [];
  try {
    const [secRes, tileRes] = await Promise.all([
      sb.from('category_sections').select('*').order('sort_order'),
      sb.from('category_tiles').select('*').order('sort_order'),
    ]);
    const sections = (secRes.data || []) as Omit<CategorySection, 'tiles'>[];
    const tiles = (tileRes.data || []) as CategorySection['tiles'];
    return sections.map((s) => ({
      ...s,
      tiles: tiles.filter((t) => t.section_id === s.id),
    }));
  } catch (err) {
    console.error('Category sections load failed:', err);
    return [];
  }
}

const REVIEWS_STORAGE_KEY = 'jagashilp_reviews_v1';

function loadLocalReviews(productId: string): ProductReview[] {
  try {
    const all = JSON.parse(localStorage.getItem(REVIEWS_STORAGE_KEY) || '{}') as Record<string, ProductReview[]>;
    return all[productId] || [];
  } catch {
    return [];
  }
}

function saveLocalReview(review: ProductReview): void {
  try {
    const all = JSON.parse(localStorage.getItem(REVIEWS_STORAGE_KEY) || '{}') as Record<string, ProductReview[]>;
    const existing = all[review.product_id] || [];
    all[review.product_id] = [review, ...existing];
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

export async function fetchProductReviews(productId: string): Promise<ProductReview[]> {
  const local = loadLocalReviews(productId);
  if (!sb) return local;
  try {
    const { data, error } = await sb
      .from('product_reviews')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false });
    if (error) return local;
    const remote = (data || []) as ProductReview[];
    const seen = new Set(remote.map((r) => r.id));
    return [...remote, ...local.filter((r) => !seen.has(r.id))];
  } catch {
    return local;
  }
}

export async function submitProductReview(input: {
  product_id: string;
  reviewer_name: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase?: boolean;
}): Promise<ProductReview> {
  const fallbackReview: ProductReview = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    product_id: input.product_id,
    reviewer_name: input.reviewer_name,
    rating: input.rating,
    title: input.title,
    comment: input.comment,
    verified_purchase: Boolean(input.verified_purchase),
    helpful_count: 0,
    created_at: new Date().toISOString(),
  };

  if (!sb) {
    saveLocalReview(fallbackReview);
    return fallbackReview;
  }

  try {
    const { data, error } = await sb
      .from('product_reviews')
      .insert({
        product_id: input.product_id,
        reviewer_name: input.reviewer_name,
        rating: input.rating,
        title: input.title,
        comment: input.comment,
        verified_purchase: Boolean(input.verified_purchase),
        helpful_count: 0,
      })
      .select()
      .single();
    if (error || !data) {
      saveLocalReview(fallbackReview);
      return fallbackReview;
    }
    return data as ProductReview;
  } catch {
    saveLocalReview(fallbackReview);
    return fallbackReview;
  }
}
