import type { AppRoute, CategoryItem, Product } from '../types/store';

export function slugify(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getProductSlug(product: Pick<Product, 'id' | 'name'>): string {
  const base = slugify(product.name) || 'product';
  return `${base}--${encodeURIComponent(product.id)}`;
}

export function getProductPath(product: Pick<Product, 'id' | 'name'>): string {
  return `/product/${getProductSlug(product)}`;
}

export function getCategorySlug(type: string): string {
  return slugify(type) || 'all';
}

export function getCategoryPath(type: string): string {
  if (!type || type === 'All') return '/products';
  return `/category/${getCategorySlug(type)}`;
}

export function getTagPath(key: string): string {
  return `/tag/${encodeURIComponent(key)}`;
}

export function findProductBySlug(products: Product[], slug: string): Product | undefined {
  const decoded = decodeURIComponent(slug || '');
  const parts = decoded.split('--');
  if (parts.length >= 2) {
    const id = parts[parts.length - 1];
    const exact = products.find((p) => String(p.id) === id);
    if (exact) return exact;
  }
  const byId = products.find((p) => String(p.id) === decoded);
  if (byId) return byId;
  return products.find((p) => slugify(p.name) === slugify(decoded));
}

export function findCategoryBySlug(categories: CategoryItem[], slug: string): CategoryItem | undefined {
  const target = slugify(decodeURIComponent(slug || ''));
  return categories.find((c) => slugify(c.type) === target || slugify(c.label) === target);
}

export function parseRoute(pathname: string, search: string): AppRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  const searchQuery = params.get('search')?.trim();
  if (cleanPath === '/products') {
    return { view: 'products', search: searchQuery || undefined };
  }
  if (cleanPath === '/customised') {
    return { view: 'customised' };
  }
  if (cleanPath === '/categories') {
    return { view: 'categories' };
  }
  if (cleanPath === '/account') {
    return { view: 'account' };
  }
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return { view: 'admin' };
  }
  if (cleanPath.startsWith('/product/')) {
    return { view: 'product', productSlug: cleanPath.slice('/product/'.length) };
  }
  if (cleanPath.startsWith('/category/')) {
    return { view: 'category', categorySlug: cleanPath.slice('/category/'.length) };
  }
  if (cleanPath.startsWith('/tag/')) {
    return { view: 'tag', tagKey: decodeURIComponent(cleanPath.slice('/tag/'.length)) };
  }
  if (searchQuery) {
    return { view: 'products', search: searchQuery };
  }
  return { view: 'home' };
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export function normalizePhone10(raw?: string | null): string {
  return (raw || '').replace(/\D/g, '').slice(-10);
}

export function getDiscountPct(price: number, mrp?: number): number {
  if (!mrp || mrp <= price) return 0;
  return Math.round((1 - price / mrp) * 100);
}

export function getEstimatedDeliveryRange(): string {
  const now = new Date();
  const min = new Date(now);
  min.setDate(now.getDate() + 4);
  const max = new Date(now);
  max.setDate(now.getDate() + 7);
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `${fmt(min)} – ${fmt(max)}`;
}
