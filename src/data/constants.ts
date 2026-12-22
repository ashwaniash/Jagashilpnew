import type {
  AddonKey,
  CategoryItem,
  FeelingCard,
  GiftRecipient,
  OccasionCard,
  Product,
} from '../types/store';

export const SUPABASE_URL = 'https://eyokoflhamibueoxbqwx.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_FcybQttvdd_6ghB3PW2PKQ_zkLCzwyQ';
export const RAZORPAY_KEY_ID = 'rzp_live_TYH5HRqACg3gPC';
export const CANONICAL_SITE_URL = 'https://jagashilp.in';

export const CUSTOMISATION_FEE = 150;
export const MAKE_HAMPER_PRICE = 499;
export const CUSTOM_HAMPER_PRICE = 999;
export const HAMPER_NUDGE_TARGET = 3;
export const HAMPER_NUDGE_DISCOUNT = 100;

export const ADDONS: Record<AddonKey, { label: string; price: number }> = {
  card: { label: 'Thank You Card', price: 49 },
  choco: { label: 'Box of Chocolates', price: 99 },
  wrap: { label: 'Gift Wrapping', price: 39 },
};

export const CATEGORIES_FALLBACK: CategoryItem[] = [
  { type: 'Keychain', label: 'Keychains' },
  { type: 'Mug', label: 'Mugs' },
  { type: 'Tote Bag', label: 'Tote Bags' },
  { type: 'T-Shirt', label: 'T-Shirts' },
  { type: 'Fridge Magnet', label: 'Fridge Magnets' },
];

export const PRODUCTS_FALLBACK: Product[] = [
  {
    id: 'k1',
    name: 'Mandala Doodle Keychain',
    type: 'Keychain',
    price: 149,
    mrp: 199,
    best: true,
    customisable: true,
    highlight: true,
    weight_grams: 50,
    description:
      'Hand-doodled mandala keychain crafted with love. Lightweight, durable, and ideal for everyday keys, bags, or gifting to someone special.',
    tags: ['rakhi', 'birthday', 'sister'],
  },
  {
    id: 'k2',
    name: 'Peacock Feather Keychain',
    type: 'Keychain',
    price: 179,
    mrp: 229,
    best: true,
    customisable: true,
    highlight: false,
    weight_grams: 50,
    description:
      'Vibrant hand-painted peacock feather charm keychain with glossy protective seal. Thoughtful keepsake gift for Rakhi and festive occasions.',
    tags: ['rakhi', 'brother'],
  },
  {
    id: 'k3',
    name: 'Ganesha Blessing Keychain',
    type: 'Keychain',
    price: 199,
    mrp: 249,
    best: false,
    customisable: false,
    highlight: false,
    weight_grams: 60,
    description:
      'Artisanal Ganesha blessing keychain designed to bring good luck wherever you go. A charming housewarming or festive token.',
    tags: ['rakhi', 'housewarming'],
  },
  {
    id: 'k4',
    name: 'Rangoli Charm Keychain',
    type: 'Keychain',
    price: 149,
    mrp: 189,
    best: false,
    customisable: false,
    highlight: true,
    weight_grams: 50,
    description:
      'Colourful Indian rangoli-inspired doodle keychain made to brighten up your keyring or backpack.',
    tags: ['birthday', 'friend'],
  },
  {
    id: 'm1',
    name: 'Classic White Mug',
    type: 'Mug',
    price: 299,
    mrp: 349,
    best: true,
    customisable: true,
    highlight: true,
    weight_grams: 350,
    description:
      'High-gloss 330ml ceramic mug ready for your favourite photo, name, or custom doodle message. Dishwasher-safe vibrant print.',
    tags: ['rakhi', 'anniversary', 'him', 'love'],
  },
  {
    id: 'm2',
    name: 'Black Magic Mug',
    type: 'Mug',
    price: 349,
    mrp: 399,
    best: false,
    customisable: false,
    highlight: false,
    weight_grams: 350,
    description:
      'Heat-sensitive colour-changing magic ceramic mug that reveals its artwork when you pour hot chai or coffee inside.',
    tags: ['thankyou'],
  },
  {
    id: 't1',
    name: 'Natural Canvas Tote',
    type: 'Tote Bag',
    price: 349,
    mrp: 399,
    best: true,
    customisable: true,
    highlight: false,
    weight_grams: 220,
    description:
      'Heavyweight eco-friendly cotton canvas tote bag with durable stitched handles. Great for college, shopping, and daily errands.',
    tags: ['congrats', 'her'],
  },
  {
    id: 't2',
    name: 'Black Canvas Tote',
    type: 'Tote Bag',
    price: 399,
    mrp: 449,
    best: false,
    customisable: false,
    highlight: false,
    weight_grams: 220,
    description:
      'Sleek matte black canvas tote with spacious compartment and hand-printed crisp artwork finish.',
    tags: [],
  },
  {
    id: 's1',
    name: 'White Round Neck Tee',
    type: 'T-Shirt',
    price: 499,
    mrp: 599,
    best: true,
    customisable: true,
    highlight: true,
    weight_grams: 250,
    description:
      'Soft breathable combed-cotton round neck T-shirt with custom artwork printing. Comfortable regular fit for everyday wear.',
    tags: ['birthday', 'retirement', 'kids'],
  },
  {
    id: 's2',
    name: 'Black Round Neck Tee',
    type: 'T-Shirt',
    price: 549,
    mrp: 649,
    best: false,
    customisable: false,
    highlight: false,
    weight_grams: 250,
    description:
      'Classic black bio-washed cotton tee finished with crisp fade-resistant artwork print.',
    tags: ['babyshower'],
  },
  {
    id: 'f1',
    name: 'Doodle Mandala Fridge Magnet',
    type: 'Fridge Magnet',
    price: 99,
    mrp: 129,
    best: false,
    customisable: true,
    highlight: true,
    weight_grams: 40,
    description:
      'Strong glossy mandala fridge magnet with intricate hand-doodled details. Brightens refrigerators, lockers, and metal boards.',
    tags: ['housewarming', 'thinking'],
  },
];

export const GIFT_RECIPIENTS_FALLBACK: GiftRecipient[] = [
  { key: 'him', label: 'Him' },
  { key: 'her', label: 'Her' },
  { key: 'kids', label: 'Kids' },
  { key: 'friend', label: 'Friend' },
  { key: 'sister', label: 'Sister' },
  { key: 'brother', label: 'Brother' },
  { key: 'girlfriend', label: 'Girlfriend' },
  { key: 'boyfriend', label: 'Boyfriend' },
];

export const FEELINGS_FALLBACK: FeelingCard[] = [
  { key: 'love', label: 'Love & Romance' },
  { key: 'thinking', label: 'Thinking Of You' },
  { key: 'apology', label: 'Apology' },
  { key: 'missyou', label: 'Miss You' },
  { key: 'congrats', label: 'Congratulations' },
];

export const OCCASIONS_FALLBACK: OccasionCard[] = [
  { key: 'birthday', title: 'Birthday' },
  { key: 'rakhi', title: 'Rakhi Gifts', badge: '28TH AUG' },
  { key: 'anniversary', title: 'Anniversary' },
  { key: 'congrats', title: 'Congratulations' },
  { key: 'thankyou', title: 'Thank You' },
  { key: 'housewarming', title: 'Housewarming' },
  { key: 'babyshower', title: 'Baby Shower' },
  { key: 'retirement', title: 'Retirement' },
];

export const CUSTOMISE_ITEMS = [
  {
    type: 'Keychain',
    desc: "Get a doodle-style keychain made with your photo or name — a keepsake you'll carry every day.",
  },
  {
    type: 'Mug',
    desc: 'Make your morning chai a little more personal — print your photo or message on a mug.',
  },
  {
    type: 'Tote Bag',
    desc: 'Your doodle design on a canvas tote — an everyday carry that stands out.',
  },
  {
    type: 'T-Shirt',
    desc: 'Get your custom design printed on a comfy tee — your style, your print.',
  },
];

export const STYLES = [
  { key: 'Ghibli', label: 'Ghibli Style', tag: 'Soft & dreamy' },
  { key: 'Vector', label: 'Vector Art', tag: 'Bold & flat' },
  { key: '2D Animation', label: '2D Animation', tag: 'Fun & poppy' },
];

export const PRODUCT_BADGES: Record<string, { label: string; color: string }> = {
  limited: { label: 'Limited Edition', color: '#7C3AED' },
  new: { label: 'New Arrival', color: '#E60023' },
  giftforall: { label: 'Gift for All', color: '#BE185D' },
  trending: { label: 'Trending', color: '#AD081B' },
  handmade: { label: 'Handmade with Love', color: '#6F4E37' },
  lastfew: { label: 'Only Few Left', color: '#B91C1C' },
};

export const ORDER_STEPS = [
  { key: 'new', label: 'Placed' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

const CASHFREE_ICON_BASE = 'https://cashfreelogo.cashfree.com/assets_images/pg/upi/64';
export const UPI_APP_STYLES: Record<string, { label: string; icon: string }> = {
  gpay: { label: 'Google Pay', icon: `${CASHFREE_ICON_BASE}/gpay.png` },
  google_pay: { label: 'Google Pay', icon: `${CASHFREE_ICON_BASE}/gpay.png` },
  phonepe: { label: 'PhonePe', icon: `${CASHFREE_ICON_BASE}/phonepe.png` },
  paytm: { label: 'Paytm', icon: `${CASHFREE_ICON_BASE}/paytm.png` },
  bhim: { label: 'BHIM', icon: `${CASHFREE_ICON_BASE}/bhim.png` },
  navi: { label: 'Navi', icon: `${CASHFREE_ICON_BASE}/navi.png` },
  bharatpe: { label: 'BharatPe', icon: `${CASHFREE_ICON_BASE}/bharatpe.png` },
};
export const ALLOWED_UPI_APPS = ['gpay', 'phonepe', 'paytm', 'navi', 'bhim', 'bharatpe'];

export const POLICY_LINKS = [
  { label: 'Privacy Policy', href: 'https://jagashilp.in/privacy-policy/' },
  { label: 'Terms & Conditions', href: 'https://jagashilp.in/terms-and-conditions/' },
  { label: 'Refund & Cancellation', href: 'https://jagashilp.in/refund-policy/' },
  { label: 'Shipping Policy', href: 'https://jagashilp.in/shipping-policy/' },
  { label: 'Contact Us', href: 'https://jagashilp.in/contact-us/' },
];

export const DEFAULT_TITLE = 'Jagashilp — Personalised Gifts, Keychains & Mugs';
export const DEFAULT_META_DESC =
  'Shop handmade, hand-painted custom keychains, mugs, tote bags, T-shirts and gift hampers at Jagashilp. Free shipping across India and secure online payment.';
