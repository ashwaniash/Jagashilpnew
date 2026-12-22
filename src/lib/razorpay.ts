import { ALLOWED_UPI_APPS, RAZORPAY_KEY_ID, UPI_APP_STYLES } from '../data/constants';

export interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } } & RazorpayResponse) => void) => void;
  getSupportedUpiIntentApps?: () => Promise<string[]>;
  createPayment?: (payload: Record<string, unknown>, opts: Record<string, boolean>) => void;
}

export type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

// Capture Standard Checkout (checkout.js) constructor before custom checkout (razorpay.js) overrides window.Razorpay
let standardRazorpayCtor: RazorpayConstructor | null =
  typeof window !== 'undefined' && window.Razorpay ? window.Razorpay : null;

export function getStandardRazorpayCtor(): RazorpayConstructor | null {
  if (!standardRazorpayCtor && typeof window !== 'undefined' && window.Razorpay) {
    standardRazorpayCtor = window.Razorpay;
  }
  return standardRazorpayCtor;
}

let customCheckoutPromise: Promise<RazorpayConstructor> | null = null;

export function loadCustomCheckoutScript(): Promise<RazorpayConstructor> {
  if (customCheckoutPromise) return customCheckoutPromise;
  // Ensure Standard Checkout constructor is captured first
  getStandardRazorpayCtor();
  customCheckoutPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/razorpay.js';
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error('Custom checkout constructor unavailable'));
    };
    script.onerror = () => reject(new Error('Custom checkout script load failed'));
    document.head.appendChild(script);
  });
  return customCheckoutPromise;
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function filterAllowedUpiApps(apps: string[]): string[] {
  return (apps || []).filter((app) => {
    const rawKey = String(app || '').toLowerCase().replace(/[^a-z]/g, '_');
    return ALLOWED_UPI_APPS.some((k) => rawKey.includes(k));
  });
}

export function upiAppStyleFor(app: string): { label: string; icon: string | null; initial: string } {
  const rawKey = String(app || '').toLowerCase().replace(/[^a-z]/g, '_');
  const found = Object.keys(UPI_APP_STYLES).find((k) => rawKey.includes(k));
  if (found) {
    return { ...UPI_APP_STYLES[found], initial: UPI_APP_STYLES[found].label.charAt(0).toUpperCase() };
  }
  const niceLabel =
    rawKey
      .split('_')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'UPI App';
  return { label: niceLabel, icon: null, initial: niceLabel.charAt(0).toUpperCase() };
}

export function openStandardCheckout(params: {
  orderId: string;
  razorpayOrderId: string;
  amountRupees: number;
  customer: { name: string; email: string; phone: string };
  logoUrl?: string;
  onSuccess: (response: RazorpayResponse) => void;
  onDismiss: () => void;
  onFailed: (message: string) => void;
}): void {
  const Ctor = getStandardRazorpayCtor();
  if (!Ctor) {
    params.onFailed('Payment gateway is still loading. Please wait a second and try again.');
    return;
  }

  const rzp = new Ctor({
    key: RAZORPAY_KEY_ID,
    amount: Math.round(params.amountRupees * 100),
    currency: 'INR',
    order_id: params.razorpayOrderId,
    name: 'Jagashilp',
    description: `Order #${params.orderId.slice(0, 8)}`,
    image: params.logoUrl || undefined,
    prefill: {
      name: params.customer.name,
      email: params.customer.email,
      contact: params.customer.phone,
    },
    theme: {
      color: '#E60023',
      backdrop_color: 'rgba(26,26,26,0.72)',
    },
    notes: { order_id: params.orderId },
    handler: (response: RazorpayResponse) => params.onSuccess(response),
    modal: {
      ondismiss: () => params.onDismiss(),
    },
  });

  rzp.on('payment.failed', (res) => {
    params.onFailed(res?.error?.description || 'Payment failed, please try again.');
  });

  rzp.open();
}
