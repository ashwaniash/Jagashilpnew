import { CANONICAL_SITE_URL, DEFAULT_META_DESC, DEFAULT_TITLE } from '../data/constants';
import type { Product, ProductReview } from '../types/store';
import { getCategoryPath, getProductPath } from './slug';

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(url: string): void {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = url;
}

function setDynamicJsonLd(payload: Record<string, unknown> | null): void {
  const existing = document.getElementById('ld-json-dynamic');
  if (!payload) {
    existing?.remove();
    return;
  }
  const script = existing || document.createElement('script');
  script.id = 'ld-json-dynamic';
  script.setAttribute('type', 'application/ld+json');
  script.textContent = JSON.stringify(payload);
  if (!existing) document.head.appendChild(script);
}

function currentBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return CANONICAL_SITE_URL;
}

export function applyDefaultSeo(title = DEFAULT_TITLE, description = DEFAULT_META_DESC, path = '/'): void {
  const fullUrl = `${currentBaseUrl()}${path}`;
  document.title = title;
  setMeta('name', 'description', description.slice(0, 160));
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description.slice(0, 160));
  setMeta('property', 'og:url', fullUrl);
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description.slice(0, 160));
  setCanonical(fullUrl);
  setDynamicJsonLd(null);
}

export function applyCategorySeo(categoryLabel: string, path: string, products: Product[]): void {
  const title = `${categoryLabel} — Buy Online | Jagashilp`;
  const description = `Explore ${products.length || ''} handmade & personalised ${categoryLabel.toLowerCase()} at Jagashilp. Custom photo & name gifting with free shipping across India.`.replace(/\s+/g, ' ').trim();
  const fullUrl = `${currentBaseUrl()}${path}`;

  document.title = title;
  setMeta('name', 'description', description.slice(0, 160));
  setMeta('property', 'og:type', 'website');
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description.slice(0, 160));
  setMeta('property', 'og:url', fullUrl);
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description.slice(0, 160));
  setCanonical(fullUrl);

  setDynamicJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: categoryLabel,
        description,
        url: fullUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${currentBaseUrl()}/` },
          { '@type': 'ListItem', position: 2, name: categoryLabel, item: fullUrl },
        ],
      },
    ],
  });
}

export function applyProductSeo(product: Product, reviews: ProductReview[]): void {
  const productPath = getProductPath(product);
  const fullUrl = `${currentBaseUrl()}${productPath}`;
  const categoryUrl = `${currentBaseUrl()}${getCategoryPath(product.type)}`;
  const title = `${product.name} — ₹${product.price} | Jagashilp`;
  const rawDesc =
    product.description ||
    `Buy ${product.name} online at Jagashilp for ₹${product.price}. Handmade personalised ${product.type.toLowerCase()} crafted in India with secure online payment.`;
  const description = rawDesc.replace(/\s+/g, ' ').trim().slice(0, 160);
  const imageList = product.image_url ? [product.image_url] : [`${CANONICAL_SITE_URL}/og-image.jpg`];

  document.title = title;
  setMeta('name', 'description', description);
  setMeta('property', 'og:type', 'product');
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', fullUrl);
  setMeta('property', 'og:image', imageList[0]);
  setMeta('property', 'product:price:amount', String(product.price));
  setMeta('property', 'product:price:currency', 'INR');
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', imageList[0]);
  setCanonical(fullUrl);

  const priceValidUntil = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const productSchema: Record<string, unknown> = {
    '@type': 'Product',
    name: product.name,
    image: imageList,
    description: rawDesc.trim(),
    sku: String(product.id),
    mpn: `JS-${String(product.id).toUpperCase()}`,
    category: product.type,
    brand: { '@type': 'Brand', name: 'Jagashilp' },
    offers: {
      '@type': 'Offer',
      url: fullUrl,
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
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 2, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 3, maxValue: 5, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
      },
    },
  };

  if (reviews.length > 0) {
    const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(avg.toFixed(1)),
      reviewCount: reviews.length,
      bestRating: 5,
      worstRating: 1,
    };
    productSchema.review = reviews.slice(0, 5).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.reviewer_name },
      datePublished: r.created_at.split('T')[0],
      name: r.title,
      reviewBody: r.comment,
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  setDynamicJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      productSchema,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${currentBaseUrl()}/` },
          { '@type': 'ListItem', position: 2, name: product.type, item: categoryUrl },
          { '@type': 'ListItem', position: 3, name: product.name, item: fullUrl },
        ],
      },
    ],
  });
}
