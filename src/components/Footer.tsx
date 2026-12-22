import { ArrowUp, Mail, Phone, ShieldCheck, Truck, Gift } from 'lucide-react';
import { POLICY_LINKS } from '../data/constants';
import { useStore } from '../context/StoreContext';
import { getCategoryPath } from '../lib/slug';

export function Footer() {
  const { categories, occasions, navigate, openCategoryPage, openTagPage, openDrawer } = useStore();

  return (
    <footer className="mt-12 bg-[#FAFAFA] border-t border-[#EFEFEF] text-[#1A1A1A]">
      {/* Trust Strip */}
      <div className="border-b border-[#EFEFEF] bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF2F2] text-[#E60023] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="text-sm font-bold text-[#1A1A1A]">Free Pan-India Delivery</div>
              <div className="text-xs text-[#666666]">Safe, tracked courier shipping</div>
            </div>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF2F2] text-[#E60023] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="text-sm font-bold text-[#1A1A1A]">Handcrafted With Love</div>
              <div className="text-xs text-[#666666]">Customised &amp; hand-painted in India</div>
            </div>
          </div>
          <div className="flex items-center justify-center sm:justify-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFF2F2] text-[#E60023] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" strokeWidth={1.8} />
            </div>
            <div>
              <div className="text-sm font-bold text-[#1A1A1A]">100% Secure Payments</div>
              <div className="text-xs text-[#666666]">UPI, Cards &amp; Netbanking via Razorpay</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Columns */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div>
          <h3 className="font-bold text-[#1A1A1A] mb-3.5 text-sm">Shop Categories</h3>
          <ul className="space-y-2.5 text-[#555555] text-xs">
            {categories.map((c) => (
              <li key={c.type}>
                <a
                  href={getCategoryPath(c.type)}
                  onClick={(e) => {
                    e.preventDefault();
                    openCategoryPage(c.type);
                  }}
                  className="hover:text-[#E60023] transition-colors"
                >
                  {c.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="/customised"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/customised');
                }}
                className="hover:text-[#E60023] transition-colors font-semibold text-[#E60023]"
              >
                Customised Gifts
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-[#1A1A1A] mb-3.5 text-sm">Gift by Occasion</h3>
          <ul className="space-y-2.5 text-[#555555] text-xs">
            {occasions.slice(0, 6).map((o) => (
              <li key={o.key}>
                <button
                  type="button"
                  onClick={() => openTagPage(o.key)}
                  className="hover:text-[#E60023] transition-colors text-left"
                >
                  {o.title}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-[#1A1A1A] mb-3.5 text-sm">Your Account</h3>
          <ul className="space-y-2.5 text-[#555555] text-xs">
            <li>
              <button
                type="button"
                onClick={() => openDrawer('account')}
                className="hover:text-[#E60023] transition-colors"
              >
                Account &amp; Orders
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openDrawer('wishlist')}
                className="hover:text-[#E60023] transition-colors"
              >
                My Wishlist
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openDrawer('hamper')}
                className="hover:text-[#E60023] transition-colors"
              >
                Build a Hamper
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => openDrawer('helpCenter')}
                className="hover:text-[#E60023] transition-colors"
              >
                Help Center &amp; Tickets
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-bold text-[#1A1A1A] mb-3.5 text-sm">Policies &amp; Support</h3>
          <ul className="space-y-2.5 text-[#555555] text-xs">
            {POLICY_LINKS.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#E60023] transition-colors"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 pt-3 border-t border-[#EAEAEA] space-y-1.5 text-xs text-[#555555]">
            <div className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#E60023] shrink-0" />
              <span>v8xmedia@gmail.com</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#E60023] shrink-0" />
              <span>+91-70614-59730</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Red Accent Strip */}
      <div className="bg-[#E60023] text-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-extrabold tracking-tight text-sm text-white">
              Jagashilp<span className="text-[#FFE066]">.in</span>
            </span>
            <span className="opacity-80">· Handmade &amp; personalised gifts across India</span>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-semibold transition-colors"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Back to top</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
