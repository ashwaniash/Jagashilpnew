import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DEFAULT_CANONICAL = 'https://jagashilp.in';

interface FirebaseClientCfg {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

const firebaseCfg: FirebaseClientCfg = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8')) as FirebaseClientCfg;
  } catch {
    return {};
  }
})();

const seedRaw = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.resolve(__dirname, 'src/data/catalogSeed.json'), 'utf-8')) as {
      products?: Array<Record<string, unknown>>;
      main_categories?: Array<Record<string, unknown>>;
    };
  } catch {
    return {};
  }
})();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface CatalogProduct {
  id: string;
  name: string;
  type: string;
  price: number;
  mrp: number;
  image_url?: string | null;
  description?: string;
  customisable?: boolean;
  best?: boolean;
  tags: string[];
}

interface CatalogCategory {
  type: string;
  label: string;
}

const FALLBACK_PRODUCTS: CatalogProduct[] = [
  { id: 'k1', name: 'Mandala Doodle Keychain', type: 'Keychain', price: 149, mrp: 199, description: 'Hand-doodled mandala keychain crafted with love.', tags: ['rakhi', 'birthday', 'sister'] },
  { id: 'k2', name: 'Peacock Feather Keychain', type: 'Keychain', price: 179, mrp: 229, description: 'Vibrant hand-painted peacock feather charm keychain.', tags: ['rakhi', 'brother'] },
  { id: 'k3', name: 'Ganesha Blessing Keychain', type: 'Keychain', price: 199, mrp: 249, description: 'Artisanal Ganesha blessing keychain.', tags: ['rakhi', 'housewarming'] },
  { id: 'k4', name: 'Rangoli Charm Keychain', type: 'Keychain', price: 149, mrp: 189, description: 'Colourful Indian rangoli-inspired doodle keychain.', tags: ['birthday', 'friend'] },
  { id: 'm1', name: 'Classic White Mug', type: 'Mug', price: 299, mrp: 349, description: 'High-gloss 330ml ceramic mug ready for custom prints.', tags: ['rakhi', 'anniversary', 'him', 'love'] },
  { id: 'm2', name: 'Black Magic Mug', type: 'Mug', price: 349, mrp: 399, description: 'Heat-sensitive colour-changing magic ceramic mug.', tags: ['thankyou'] },
  { id: 't1', name: 'Natural Canvas Tote', type: 'Tote Bag', price: 349, mrp: 399, description: 'Heavyweight eco-friendly cotton canvas tote bag.', tags: ['congrats', 'her'] },
  { id: 't2', name: 'Black Canvas Tote', type: 'Tote Bag', price: 399, mrp: 449, description: 'Sleek matte black canvas tote.', tags: [] },
  { id: 's1', name: 'White Round Neck Tee', type: 'T-Shirt', price: 499, mrp: 599, description: 'Soft combed-cotton round neck T-shirt.', tags: ['birthday', 'retirement', 'kids'] },
  { id: 's2', name: 'Black Round Neck Tee', type: 'T-Shirt', price: 549, mrp: 649, description: 'Classic black bio-washed cotton tee.', tags: ['babyshower'] },
  { id: 'f1', name: 'Doodle Mandala Fridge Magnet', type: 'Fridge Magnet', price: 99, mrp: 129, description: 'Strong glossy mandala fridge magnet.', tags: ['housewarming', 'thinking'] },
];

const FALLBACK_CATEGORIES: CatalogCategory[] = [
  { type: 'Keychain', label: 'Keychains' },
  { type: 'Mug', label: 'Mugs' },
  { type: 'Tote Bag', label: 'Tote Bags' },
  { type: 'T-Shirt', label: 'T-Shirts' },
  { type: 'Fridge Magnet', label: 'Fridge Magnets' },
];

function unwrapFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values || [];
    return arr.map((item) => unwrapFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = unwrapFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

const SEED_PRODUCTS: CatalogProduct[] =
  Array.isArray(seedRaw.products) && seedRaw.products.length > 0
    ? seedRaw.products
        .filter((p) => p.active !== false)
        .map((p) => ({
          id: String(p.id),
          name: String(p.name || 'Product'),
          type: String(p.category || p.type || 'Gift'),
          price: Number(p.price) || 0,
          mrp: Number(p.mrp) || Number(p.price) || 0,
          image_url: p.image_url ? String(p.image_url) : null,
          description: p.description ? String(p.description) : '',
          customisable: Boolean(p.customisable),
          best: Boolean(p.best),
          tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
        }))
    : FALLBACK_PRODUCTS;

const SEED_CATEGORIES: CatalogCategory[] =
  Array.isArray(seedRaw.main_categories) && seedRaw.main_categories.length > 0
    ? seedRaw.main_categories
        .filter((c) => c.active !== false)
        .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        .map((c) => ({ type: String(c.type || ''), label: String(c.label || c.type || '') }))
        .filter((c) => c.type.length > 0)
    : FALLBACK_CATEGORIES;

let cache: { products: CatalogProduct[]; categories: CatalogCategory[]; fetchedAt: number } = {
  products: SEED_PRODUCTS,
  categories: SEED_CATEGORIES,
  fetchedAt: 0,
};

const CACHE_TTL_MS = 5 * 60 * 1000;

async function getCatalog() {
  if (Date.now() - cache.fetchedAt < CACHE_TTL_MS && cache.fetchedAt > 0) {
    return cache;
  }
  let products = [...SEED_PRODUCTS];
  let categories = [...SEED_CATEGORIES];

  if (firebaseCfg.projectId && firebaseCfg.firestoreDatabaseId && firebaseCfg.apiKey) {
    const fsBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseCfg.projectId)}/databases/${encodeURIComponent(firebaseCfg.firestoreDatabaseId)}/documents`;
    const keyQ = `?key=${encodeURIComponent(firebaseCfg.apiKey)}`;
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch(`${fsBase}:runQuery${keyQ}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: { from: [{ collectionId: 'adminProducts' }], limit: 200 },
          }),
        }),
        fetch(`${fsBase}/siteConfig/categories${keyQ}`),
      ]);

      if (prodRes.ok) {
        const rows = (await prodRes.json()) as Array<{ document?: { fields?: Record<string, Record<string, unknown>> } }>;
        const overrides = rows
          .filter((r) => Boolean(r.document?.fields))
          .map((r) => {
            const f = r.document!.fields!;
            return {
              id: String(unwrapFirestoreValue(f.id) || ''),
              name: String(unwrapFirestoreValue(f.name) || ''),
              type: String(unwrapFirestoreValue(f.type) || 'Gift'),
              price: Number(unwrapFirestoreValue(f.price) || 0),
              mrp: Number(unwrapFirestoreValue(f.mrp) || 0),
              image_url: unwrapFirestoreValue(f.imageUrl) ? String(unwrapFirestoreValue(f.imageUrl)) : null,
              description: String(unwrapFirestoreValue(f.description) || ''),
              customisable: Boolean(unwrapFirestoreValue(f.customisable)),
              best: Boolean(unwrapFirestoreValue(f.best)),
              active: unwrapFirestoreValue(f.active) !== false,
              tags: Array.isArray(unwrapFirestoreValue(f.tags))
                ? (unwrapFirestoreValue(f.tags) as unknown[]).map(String)
                : [],
            };
          })
          .filter((o) => o.id.length > 0);

        if (overrides.length > 0) {
          const ovMap = new Map(overrides.map((o) => [o.id, o]));
          const seen = new Set<string>();
          const merged: CatalogProduct[] = [];
          for (const base of SEED_PRODUCTS) {
            seen.add(base.id);
            const ov = ovMap.get(base.id);
            if (!ov) {
              merged.push(base);
            } else if (ov.active) {
              merged.push({
                id: ov.id,
                name: ov.name || base.name,
                type: ov.type || base.type,
                price: ov.price,
                mrp: ov.mrp >= ov.price ? ov.mrp : ov.price,
                image_url: ov.image_url || base.image_url,
                description: ov.description || base.description,
                customisable: ov.customisable,
                best: ov.best,
                tags: ov.tags.length > 0 ? ov.tags : base.tags,
              });
            }
          }
          for (const ov of overrides) {
            if (!seen.has(ov.id) && ov.active) {
              merged.unshift({
                id: ov.id,
                name: ov.name,
                type: ov.type,
                price: ov.price,
                mrp: ov.mrp >= ov.price ? ov.mrp : ov.price,
                image_url: ov.image_url,
                description: ov.description,
                customisable: ov.customisable,
                best: ov.best,
                tags: ov.tags,
              });
            }
          }
          products = merged;
        }
      }

      if (catRes.ok) {
        const docJson = (await catRes.json()) as { fields?: { items?: Record<string, unknown> } };
        const rawItems = unwrapFirestoreValue(docJson.fields?.items);
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          categories = rawItems
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object' && (x as Record<string, unknown>).active !== false))
            .map((c) => ({ type: String(c.type || ''), label: String(c.label || c.type || '') }))
            .filter((c) => c.type.length > 0);
        }
      }
    } catch {
      // keep seed fallback when Firestore REST is temporarily unreachable
    }
  }

  cache = { products, categories, fetchedAt: Date.now() };
  return cache;
}

function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(text: string): string {
  return escapeHtml(text);
}

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL && /^https?:\/\//.test(process.env.APP_URL)) {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
  if (host) return `${proto}://${host}`;
  return DEFAULT_CANONICAL;
}

function findProductBySlug(products: CatalogProduct[], slug: string): CatalogProduct | undefined {
  const decoded = decodeURIComponent(slug || '');
  const parts = decoded.split('--');
  if (parts.length >= 2) {
    const id = parts[parts.length - 1];
    const exact = products.find((p) => String(p.id) === id);
    if (exact) return exact;
  }
  return products.find((p) => String(p.id) === decoded || slugify(p.name) === slugify(decoded));
}

function buildSeoHtml(
  template: string,
  opts: {
    title: string;
    description: string;
    canonicalUrl: string;
    ogType?: string;
    imageUrl?: string;
    robotsContent?: string;
    extraMeta?: string;
    jsonLd?: Record<string, unknown>;
    noscriptBody?: string;
  }
): string {
  const safeTitle = escapeHtml(opts.title);
  const safeDesc = escapeHtml(opts.description.slice(0, 160));
  const safeUrl = escapeHtml(opts.canonicalUrl);
  const safeImg = escapeHtml(opts.imageUrl || `${DEFAULT_CANONICAL}/og-image.jpg`);
  const ogType = opts.ogType || 'website';

  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, `<meta name="description" content="${safeDesc}" />`)
    .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${safeUrl}" />`)
    .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/, `<meta property="og:type" content="${ogType}" />`)
    .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${safeDesc}" />`)
    .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${safeUrl}" />`)
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${safeImg}" />`)
    .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${safeDesc}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${safeImg}" />`);

  if (opts.robotsContent) {
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
      `<meta name="robots" content="${escapeHtml(opts.robotsContent)}" />`
    );
  }

  const extraParts: string[] = [];
  if (opts.extraMeta) extraParts.push(opts.extraMeta);
  if (opts.jsonLd) {
    extraParts.push(
      `<script id="ld-json-dynamic" type="application/ld+json">${JSON.stringify(opts.jsonLd).replace(/</g, '\\u003c')}</script>`
    );
  }
  html = html.replace('<!--SEO_HEAD_SLOT-->', extraParts.join('\n    '));
  html = html.replace('<!--SEO_BODY_SLOT-->', opts.noscriptBody || '');
  return html;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Razorpay server-side order creation (replaces Supabase Edge Function)
  app.post('/api/razorpay/create-order', async (req: Request, res: Response) => {
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keyId || !keySecret) {
      res.status(503).json({
        success: false,
        error: 'Online payments are not configured yet. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 80) : '';
    const amountRupees = Number(body.amountRupees);
    if (!orderId || !Number.isFinite(amountRupees) || amountRupees < 1 || amountRupees > 500000) {
      res.status(400).json({ success: false, error: 'Invalid order ID or amount.' });
      return;
    }

    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amountRupees * 100),
          currency: 'INR',
          receipt: orderId.slice(0, 40),
          notes: { store_order_id: orderId },
        }),
      });
      const data = (await rzpRes.json()) as { id?: string; error?: { description?: string } };
      if (!rzpRes.ok || !data.id) {
        res.status(502).json({
          success: false,
          error: data.error?.description || 'Failed to create Razorpay order.',
        });
        return;
      }
      res.status(200).json({ success: true, razorpay_order_id: data.id });
    } catch {
      res.status(502).json({ success: false, error: 'Could not reach Razorpay gateway.' });
    }
  });

  // Razorpay server-side HMAC-SHA256 payment signature verification
  app.post('/api/razorpay/verify-payment', (req: Request, res: Response) => {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      res.status(503).json({
        success: false,
        error: 'Payment verification secret (RAZORPAY_KEY_SECRET) is not configured in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const orderId = typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId = typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature = typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ success: false, error: 'Missing payment verification details.' });
      return;
    }

    const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const sigBuf = Buffer.from(signature, 'utf8');
    const matched = expectedBuf.length === sigBuf.length && crypto.timingSafeEqual(expectedBuf, sigBuf);

    if (!matched) {
      res.status(400).json({ success: false, error: 'Payment signature verification failed.' });
      return;
    }
    res.status(200).json({ success: true });
  });

  // Jaga gifting assistant endpoint powered by Gemini Interactions API
  app.post('/api/gift-finder', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Jaga is not configured yet. Please check your Gemini API key in Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const query = typeof body.query === 'string' ? body.query.trim().slice(0, 400) : '';
    const recipient = typeof body.recipient === 'string' ? body.recipient.trim().slice(0, 60) : '';
    const occasion = typeof body.occasion === 'string' ? body.occasion.trim().slice(0, 60) : '';
    const feeling = typeof body.feeling === 'string' ? body.feeling.trim().slice(0, 60) : '';
    const onlyCustom = Boolean(body.onlyCustom);
    const rawBudget = body.maxPrice != null ? Number(body.maxPrice) : NaN;
    const maxPrice = Number.isFinite(rawBudget) && rawBudget > 0 && rawBudget <= 100000 ? rawBudget : null;

    if (!query && !recipient && !occasion && !feeling && !onlyCustom && !maxPrice) {
      res.status(400).json({ error: 'Please describe who you are gifting for or pick at least one preference.' });
      return;
    }

    try {
      const { products } = await getCatalog();
      const candidatePool = products
        .filter((p) => {
          if (onlyCustom && !p.customisable) return false;
          if (maxPrice && p.price > maxPrice) return false;
          return true;
        })
        .slice(0, 80);

      const poolToSend = candidatePool.length > 0 ? candidatePool : products.slice(0, 80);
      const compactCatalog = poolToSend.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.type,
        price: p.price,
        customisable: Boolean(p.customisable),
        bestseller: Boolean(p.best),
        tags: (p.tags || []).slice(0, 8),
        desc: (p.description || '').slice(0, 120),
      }));

      const preferences = [
        query ? `Customer request: "${query}"` : '',
        recipient ? `Recipient: ${recipient}` : '',
        occasion ? `Occasion: ${occasion}` : '',
        feeling ? `Mood/Feeling: ${feeling}` : '',
        maxPrice ? `Preferred max budget: ₹${maxPrice}` : '',
        onlyCustom ? 'Must be customisable / personalised with photo or name if available' : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are Jaga, the friendly gifting assistant for Jagashilp, an Indian personalised & handmade gifting store. ' +
          'Recommend the best 3 to 5 gifts strictly from the provided catalog JSON using their EXACT "id" strings. ' +
          'Never invent products or IDs. Match the customer’s language vibe (English or polite Hinglish if they wrote in Hinglish/Hindi). ' +
          'Write a brief, warm 1-2 sentence summary and a concise 1-line reason for each recommended gift explaining why it fits.',
        input:
          `Customer preferences:\n${preferences}\n\n` +
          `Store catalog (JSON):\n${JSON.stringify(compactCatalog)}`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Short warm 1-2 sentence reply explaining the curated gift picks.',
              },
              recommendations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    productId: {
                      type: 'string',
                      description: 'Exact id of a product from the provided catalog JSON.',
                    },
                    reason: {
                      type: 'string',
                      description: 'Concise 1-line reason why this gift is a great match.',
                    },
                  },
                  required: ['productId', 'reason'],
                },
              },
            },
            required: ['summary', 'recommendations'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'No suggestions were returned. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        recommendations?: Array<{ productId?: string; reason?: string }>;
      };

      const catalogMap = new Map(products.map((p) => [String(p.id), p]));
      const seen = new Set<string>();
      const recommendations = (parsed.recommendations || [])
        .map((rec) => {
          const id = String(rec?.productId || '').trim();
          const match = catalogMap.get(id);
          if (!match || seen.has(id)) return null;
          seen.add(id);
          return {
            productId: match.id,
            reason: String(rec?.reason || 'Great match from our Jagashilp collection.').slice(0, 180),
          };
        })
        .filter((x): x is { productId: string; reason: string } => x !== null)
        .slice(0, 6);

      res.status(200).json({
        summary: String(parsed.summary || 'Here are our top gift picks for you!').slice(0, 320),
        recommendations,
        fallbackApplied: candidatePool.length === 0,
      });
    } catch (err) {
      console.error('Jaga Gemini error:', err);
      const message = err instanceof Error ? err.message : 'Jaga error';
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Jaga is busy right now (quota limit reached). Please try again in a moment.',
        });
        return;
      }
      if (message.includes('403') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Could not verify the Gemini API key. Please check Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: 'Could not get gift suggestions right now. Please try again.',
      });
    }
  });

  // NimbusPost live pincode serviceability & EDD endpoint (keys loaded strictly from env)
  const pincodeCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
  let nimbusLoginCache: { token: string; expiresAt: number } | null = null;

  const extractCourierList = (json: Record<string, unknown>): Record<string, unknown>[] => {
    const asArray = (val: unknown): Record<string, unknown>[] | null =>
      Array.isArray(val) && val.length > 0 && val.every((x) => x && typeof x === 'object')
        ? (val as Record<string, unknown>[])
        : Array.isArray(val) && val.length === 0
          ? []
          : null;

    const direct = asArray(json.data);
    if (direct !== null) return direct;

    const dataObj =
      json.data && typeof json.data === 'object' && !Array.isArray(json.data)
        ? (json.data as Record<string, unknown>)
        : null;

    if (dataObj) {
      for (const key of [
        'couriers',
        'available_couriers',
        'available_courier_companies',
        'courier_companies',
        'data',
        'list',
        'results',
      ]) {
        const nested = asArray(dataObj[key]);
        if (nested !== null) return nested;
      }

      const values = Object.values(dataObj).filter(
        (v): v is Record<string, unknown> => Boolean(v && typeof v === 'object' && !Array.isArray(v))
      );
      if (
        values.length > 0 &&
        values.some(
          (v) =>
            'courier_name' in v ||
            'name' in v ||
            'estimated_delivery_days' in v ||
            'etd_days' in v ||
            'edd' in v ||
            'etd' in v ||
            'freight_charges' in v ||
            'rate' in v
        )
      ) {
        return values;
      }

      if (
        'courier_name' in dataObj ||
        'estimated_delivery_days' in dataObj ||
        'edd' in dataObj ||
        'etd' in dataObj
      ) {
        return [dataObj];
      }
    }

    for (const key of ['couriers', 'available_couriers', 'result', 'results']) {
      const topNested = asArray(json[key]);
      if (topNested !== null) return topNested;
    }

    return [];
  };

  const getNimbusLoginToken = async (
    apiBase: string,
    email: string,
    password: string,
    forceRefresh = false
  ): Promise<{ token: string | null; error?: string }> => {
    if (!forceRefresh && nimbusLoginCache && nimbusLoginCache.expiresAt > Date.now()) {
      return { token: nimbusLoginCache.token };
    }

    const loginRes = await fetch(`${apiBase}/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(10000),
    });
    const loginJson = (await loginRes.json().catch(() => ({}))) as Record<string, unknown>;

    const rawData = loginJson.data;
    const token =
      typeof rawData === 'string' && rawData.trim()
        ? rawData.trim()
        : rawData && typeof rawData === 'object' && typeof (rawData as Record<string, unknown>).token === 'string'
          ? String((rawData as Record<string, unknown>).token).trim()
          : typeof loginJson.token === 'string'
            ? loginJson.token.trim()
            : '';

    if (!loginRes.ok || loginJson.status === false || !token) {
      const msg =
        (typeof loginJson.message === 'string' && loginJson.message.trim()) ||
        (typeof loginJson.error === 'string' && loginJson.error.trim()) ||
        'Could not authenticate with NimbusPost.';
      return { token: null, error: msg.replace(/\s+/g, ' ') };
    }

    nimbusLoginCache = {
      token,
      expiresAt: Date.now() + 10 * 60 * 60 * 1000, // 10 hours
    };
    return { token };
  };

  app.post('/api/check-pincode', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const pincode = typeof body.pincode === 'string' ? body.pincode.replace(/\D/g, '') : '';
    if (!/^[0-9]{6}$/.test(pincode)) {
      res.status(400).json({ error: 'Please enter a valid 6-digit Indian pincode.' });
      return;
    }

    const rawWeight = Number(body.weightGrams);
    const weightGrams = Number.isFinite(rawWeight) ? Math.max(50, Math.min(25000, Math.round(rawWeight))) : 250;
    const pickupPincode = /^[0-9]{6}$/.test(String(process.env.NIMBUSPOST_PICKUP_PINCODE || ''))
      ? String(process.env.NIMBUSPOST_PICKUP_PINCODE)
      : '121013';

    const apiBase = (process.env.NIMBUSPOST_API_BASE || 'https://api.nimbuspost.com/v1').replace(/\/+$/, '');
    const email = (process.env.NIMBUSPOST_EMAIL || '').trim();
    const password = (process.env.NIMBUSPOST_PASSWORD || '').trim();
    const directToken = (process.env.NIMBUSPOST_API_TOKEN || '').trim();
    const apiKey = (process.env.NIMBUSPOST_API_KEY || '').trim();
    const apiSecret = (process.env.NIMBUSPOST_API_SECRET || '').trim();

    const hasEmailAuth = Boolean(email && password);
    const hasTokenAuth = Boolean(directToken);
    const hasKeyAuth = Boolean(apiKey && apiSecret);

    if (!hasEmailAuth && !hasTokenAuth && !hasKeyAuth) {
      res.status(503).json({
        configured: false,
        error:
          'Live delivery check needs NIMBUSPOST_EMAIL and NIMBUSPOST_PASSWORD (or NIMBUSPOST_API_TOKEN) set in Settings > Secrets.',
      });
      return;
    }

    const cacheKey = `${pickupPincode}:${pincode}:${weightGrams}`;
    const cached = pincodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.status(200).json(cached.payload);
      return;
    }

    try {
      const callServiceability = (headers: Record<string, string>, payload: Record<string, unknown>) =>
        fetch(`${apiBase}/courier/serviceability`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(10000),
        });

      const primaryBody = {
        origin: pickupPincode,
        destination: pincode,
        payment_type: 'prepaid',
        order_amount: 499,
        weight: weightGrams,
        length: 15,
        breadth: 15,
        height: 10,
      };

      const buildHeaders = async (forceRefresh = false): Promise<{ headers: Record<string, string> | null; error?: string }> => {
        if (hasEmailAuth) {
          const login = await getNimbusLoginToken(apiBase, email, password, forceRefresh);
          if (!login.token) return { headers: null, error: login.error };
          return { headers: { Authorization: `Bearer ${login.token}` } };
        }
        if (hasTokenAuth) {
          return { headers: { Authorization: `Bearer ${directToken}` } };
        }
        return {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'NP-API-KEY': apiKey,
            'NP-API-SECRET': apiSecret,
          },
        };
      };

      let auth = await buildHeaders(false);
      if (!auth.headers) {
        res.status(502).json({
          configured: true,
          error: `NimbusPost login failed: ${auth.error || 'Check NIMBUSPOST_EMAIL and NIMBUSPOST_PASSWORD.'}`,
        });
        return;
      }

      let upstream = await callServiceability(auth.headers, primaryBody);
      let rawText = await upstream.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        json = {};
      }

      const upstreamMsgRaw =
        (typeof json.message === 'string' && json.message.trim()) ||
        (typeof json.error === 'string' && json.error.trim()) ||
        '';
      const isTokenError =
        upstream.status === 401 || /missing or invalid token|invalid token|token expired|unauthorized/i.test(upstreamMsgRaw);

      // Refresh cached login token once if NimbusPost expired it
      if (isTokenError && hasEmailAuth) {
        auth = await buildHeaders(true);
        if (auth.headers) {
          upstream = await callServiceability(auth.headers, primaryBody);
          rawText = await upstream.text();
          try {
            json = JSON.parse(rawText) as Record<string, unknown>;
          } catch {
            json = {};
          }
        }
      }

      if (!upstream.ok) {
        const msg =
          (typeof json.message === 'string' && json.message.trim()) ||
          (typeof json.error === 'string' && json.error.trim()) ||
          'Could not verify delivery date with NimbusPost right now.';
        console.error('NimbusPost API non-OK:', upstream.status, msg);
        res.status(upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status).json({
          configured: true,
          error: `NimbusPost: ${msg}`,
        });
        return;
      }

      if (json.status === false || json.success === false || json.status === 'error' || json.status === 'failed') {
        const upstreamMsg =
          (typeof json.message === 'string' && json.message.trim()) ||
          (typeof json.error === 'string' && json.error.trim()) ||
          'NimbusPost rejected the delivery check request.';
        const tokenHint =
          !hasEmailAuth && !hasTokenAuth && /token/i.test(upstreamMsg)
            ? ' Add NIMBUSPOST_EMAIL and NIMBUSPOST_PASSWORD (or NIMBUSPOST_API_TOKEN) in Settings > Secrets for NimbusPost v1 API auth.'
            : '';
        console.error('NimbusPost API logical failure:', upstreamMsg);
        res.status(502).json({
          configured: true,
          error: `NimbusPost: ${upstreamMsg}${tokenHint}`,
        });
        return;
      }

      const rawList = extractCourierList(json);
      const serviceableList = rawList.filter(
        (item) => item.serviceable !== false && item.is_serviceable !== false
      );

      if (serviceableList.length === 0) {
        const confirmedEmpty = json.status === true && Array.isArray(json.data);
        if (!confirmedEmpty) {
          console.warn('NimbusPost unexpected empty payload keys:', Object.keys(json));
          res.status(502).json({
            configured: true,
            error:
              typeof json.message === 'string' && json.message.trim()
                ? `NimbusPost: ${json.message.trim()}`
                : 'Unexpected response from NimbusPost while checking this pincode.',
          });
          return;
        }
        res.status(200).json({
          configured: true,
          serviceable: false,
          pincode,
          pickupPincode,
          message: `Delivery is currently unavailable to ${pincode}.`,
        });
        return;
      }

      const parsedCouriers = serviceableList
        .map((item) => {
          const name = String(item.name || item.courier_name || 'Courier Partner');
          const rawDays =
            item.estimated_delivery_days ??
            item.etd_days ??
            item.transit_days ??
            item.min_days ??
            item.etd ??
            item.estimated_delivery ??
            item.edd;
          let days: number | null = null;
          let eddLabel: string | null = null;

          if (typeof rawDays === 'number' && Number.isFinite(rawDays) && rawDays > 0) {
            days = Math.round(rawDays);
          } else if (typeof rawDays === 'string') {
            const numMatch = rawDays.match(/\d+/);
            if (/^\d{4}-\d{2}-\d{2}/.test(rawDays)) {
              const dt = new Date(rawDays);
              if (!Number.isNaN(dt.getTime())) {
                eddLabel = dt.toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                });
                days = Math.max(1, Math.ceil((dt.getTime() - Date.now()) / 86400000));
              }
            } else if (numMatch) {
              days = Number(numMatch[0]);
            }
          }

          return {
            name,
            days,
            eddLabel,
            codAvailable: Boolean(item.cod === 1 || item.cod === true || item.is_cod_available === true),
          };
        })
        .sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

      // Prioritize Ekart when available from NimbusPost; fall back to fastest serviceable courier
      const ekartCouriers = parsedCouriers.filter((c) => /e[\s-]*kart/i.test(c.name));
      const preferredCourierMatched = ekartCouriers.length > 0;
      const selected = preferredCourierMatched ? ekartCouriers[0] : parsedCouriers[0];

      const estimatedDays = selected.days ? selected.days + 1 : null; // +1 day studio dispatch buffer
      const estDate =
        selected.eddLabel ||
        (estimatedDays
          ? new Date(Date.now() + estimatedDays * 86400000).toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
            })
          : null);

      const payload = {
        configured: true,
        serviceable: true,
        pincode,
        pickupPincode,
        courierName: selected.name,
        preferredCourierMatched,
        courierCount: parsedCouriers.length,
        estimatedDays,
        estimatedDate: estDate,
        codAvailable: preferredCourierMatched
          ? selected.codAvailable
          : parsedCouriers.some((c) => c.codAvailable),
      };

      pincodeCache.set(cacheKey, { expiresAt: Date.now() + 30 * 60 * 1000, payload });
      res.status(200).json(payload);
    } catch (err) {
      console.error('NimbusPost pincode check error:', err);
      res.status(502).json({
        configured: true,
        error: 'Could not reach NimbusPost delivery service right now. Please try again.',
      });
    }
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /account\nDisallow: /admin\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const { products, categories } = await getCatalog();
    const today = new Date().toISOString().split('T')[0];

    const urls: string[] = [];
    const pushUrl = (loc: string, priority: string, changefreq: string, image?: string | null) => {
      const imgBlock = image
        ? `\n    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`
        : '';
      urls.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>${imgBlock}\n  </url>`
      );
    };

    pushUrl(`${baseUrl}/`, '1.0', 'daily');
    pushUrl(`${baseUrl}/products`, '0.9', 'daily');
    pushUrl(`${baseUrl}/customised`, '0.9', 'daily');
    pushUrl(`${baseUrl}/categories`, '0.8', 'weekly');

    for (const cat of categories) {
      pushUrl(`${baseUrl}/category/${slugify(cat.type)}`, '0.85', 'weekly');
    }

    const allTags = new Set<string>();
    for (const prod of products) {
      const pSlug = `${slugify(prod.name) || 'product'}--${encodeURIComponent(prod.id)}`;
      pushUrl(`${baseUrl}/product/${pSlug}`, '0.95', 'weekly', prod.image_url);
      (prod.tags || []).forEach((t) => allTags.add(t));
    }

    for (const tag of allTags) {
      pushUrl(`${baseUrl}/tag/${encodeURIComponent(tag)}`, '0.7', 'weekly');
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  let viteServer: {
    middlewares: express.RequestHandler;
    transformIndexHtml: (url: string, html: string) => Promise<string>;
  } | null = null;

  if (!IS_PROD) {
    const { createServer } = await import('vite');
    viteServer = await createServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(viteServer.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
  }

  app.use('*', async (req: Request, res: Response) => {
    try {
      const urlPath = (req.originalUrl || '/').split('?')[0].replace(/\/+$/, '') || '/';
      const baseUrl = getBaseUrl(req);
      const { products, categories } = await getCatalog();

      const templatePath = IS_PROD
        ? path.resolve(__dirname, 'dist/index.html')
        : path.resolve(__dirname, 'index.html');
      let template = fs.readFileSync(templatePath, 'utf-8');
      if (viteServer) {
        template = await viteServer.transformIndexHtml(req.originalUrl, template);
      }

      if (urlPath.startsWith('/product/')) {
        const slug = urlPath.slice('/product/'.length);
        const product = findProductBySlug(products, slug);
        if (product) {
          const canonicalSlug = `${slugify(product.name) || 'product'}--${encodeURIComponent(product.id)}`;
          const canonicalUrl = `${baseUrl}/product/${canonicalSlug}`;
          const catUrl = `${baseUrl}/category/${slugify(product.type)}`;
          const desc =
            (product.description || '').trim() ||
            `Buy ${product.name} online at Jagashilp for ₹${product.price}. Handmade personalised ${product.type.toLowerCase()} with free shipping across India.`;
          const priceValidUntil = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

          const jsonLd: Record<string, unknown> = {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Product',
                name: product.name,
                image: product.image_url ? [product.image_url] : [`${DEFAULT_CANONICAL}/og-image.jpg`],
                description: desc,
                sku: product.id,
                mpn: `JS-${product.id.toUpperCase()}`,
                category: product.type,
                brand: { '@type': 'Brand', name: 'Jagashilp' },
                offers: {
                  '@type': 'Offer',
                  url: canonicalUrl,
                  priceCurrency: 'INR',
                  price: product.price,
                  priceValidUntil,
                  itemCondition: 'https://schema.org/NewCondition',
                  availability: 'https://schema.org/InStock',
                  seller: { '@type': 'Organization', name: 'Jagashilp' },
                  shippingDetails: {
                    '@type': 'OfferShippingDetails',
                    shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' },
                    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
                  },
                  hasMerchantReturnPolicy: {
                    '@type': 'MerchantReturnPolicy',
                    applicableCountry: 'IN',
                    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
                    merchantReturnDays: 7,
                  },
                },
              },
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
                  { '@type': 'ListItem', position: 2, name: product.type, item: catUrl },
                  { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
                ],
              },
            ],
          };

          const html = buildSeoHtml(template, {
            title: `${product.name} — ₹${product.price} | Jagashilp`,
            description: desc,
            canonicalUrl,
            ogType: 'product',
            imageUrl: product.image_url || undefined,
            extraMeta: `<meta property="product:price:amount" content="${product.price}" />\n    <meta property="product:price:currency" content="INR" />`,
            jsonLd,
            noscriptBody: `<noscript><main><h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(desc)}</p><p>Price: ₹${product.price}</p><p>Category: ${escapeHtml(product.type)}</p></main></noscript>`,
          });
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
          return;
        }
      }

      if (urlPath.startsWith('/category/')) {
        const slug = urlPath.slice('/category/'.length);
        const cat = categories.find((c) => slugify(c.type) === slugify(slug) || slugify(c.label) === slugify(slug));
        const label = cat ? cat.label : slug.replace(/-/g, ' ');
        const canonicalUrl = `${baseUrl}${urlPath}`;
        const html = buildSeoHtml(template, {
          title: `${label} — Buy Online | Jagashilp`,
          description: `Shop handmade & personalised ${label.toLowerCase()} online at Jagashilp. Custom gifting across India with free delivery.`,
          canonicalUrl,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: label,
            url: canonicalUrl,
          },
        });
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
        return;
      }

      if (urlPath === '/admin' || urlPath.startsWith('/admin/')) {
        const adminHtml = buildSeoHtml(template, {
          title: 'Admin Panel | Jagashilp',
          description: 'Jagashilp store administration portal.',
          canonicalUrl: `${baseUrl}/admin`,
          robotsContent: 'noindex, nofollow',
        });
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(adminHtml);
        return;
      }

      const defaultHtml = buildSeoHtml(template, {
        title: 'Jagashilp — Personalised Gifts, Keychains & Mugs',
        description:
          'Shop handmade, hand-painted custom keychains, mugs, tote bags, T-shirts and gift hampers at Jagashilp. Free shipping across India and secure online payment.',
        canonicalUrl: `${baseUrl}${urlPath}`,
      });
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(defaultHtml);
    } catch (err) {
      console.error('SSR SEO render error:', err);
      res.status(500).send('Internal Server Error');
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jagashilp server listening on http://localhost:${PORT}`);
  });
}

startServer();
