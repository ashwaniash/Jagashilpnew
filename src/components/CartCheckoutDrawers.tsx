import { useState } from 'react';
import { Check, Gift, MapPin, Minus, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { ADDONS, HAMPER_NUDGE_DISCOUNT, HAMPER_NUDGE_TARGET } from '../data/constants';
import { useStore } from '../context/StoreContext';
import { upiAppStyleFor } from '../lib/razorpay';
import { formatINR } from '../lib/slug';
import type { AddonKey } from '../types/store';
import { DrawerShell } from './DrawerShell';
import { ProductImage } from './ProductImage';

export function CartCheckoutDrawers() {
  const {
    products,
    siteImages,
    cart,
    cartSubtotal,
    addonState,
    addonTotal,
    hamperDiscount,
    hamperUnlocked,
    cartTotal,
    changeCartQty,
    removeCartItem,
    changeAddonQty,
    activeDrawer,
    closeDrawer,
    openDrawer,
    navigate,
    myAddresses,
    checkoutDraft,
    setCheckoutDraft,
    reviewAddress,
    startCheckout,
    proceedToReview,
    confirmAndPay,
    paymentLoading,
    paymentStatus,
    retryOrderId,
    confirmedOrderId,
    upiApps,
    payWithUpiApp,
    fallbackToStandardCheckout,
    closeUpiPicker,
  } = useStore();

  const [formError, setFormError] = useState<string | null>(null);

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { name, phone, email, address, city, state, pincode } = checkoutDraft;
    if (!name.trim() || !phone.trim() || !email.trim() || !address.trim() || !city.trim() || !state.trim() || !pincode.trim()) {
      setFormError('All fields are required (email and pincode are needed for payment receipt and courier).');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setFormError('Please enter a valid 6-digit pincode.');
      return;
    }
    if (!/^\d{10}$/.test(phone.replace(/\D/g, ''))) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    setFormError(null);
    proceedToReview(checkoutDraft);
  };

  const remaining = Math.max(0, HAMPER_NUDGE_TARGET - cart.length);
  const progressPct = Math.min(100, (cart.length / HAMPER_NUDGE_TARGET) * 100);

  return (
    <>
      {/* 1. CART DRAWER */}
      <DrawerShell
        open={activeDrawer === 'cart'}
        title={`Shopping Cart (${cart.reduce((s, i) => s + i.qty, 0)})`}
        onClose={closeDrawer}
        footer={
          cart.length > 0 ? (
            <div className="space-y-2.5">
              {hamperDiscount > 0 && (
                <div className="flex justify-between text-xs font-bold text-[#16A34A] tabular-nums">
                  <span>Hamper Discount (3+ items)</span>
                  <span>-{formatINR(hamperDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline text-base font-bold text-[#1A1A1A] tabular-nums">
                <span>Subtotal</span>
                <span>{formatINR(cartTotal)}</span>
              </div>
              <button
                type="button"
                onClick={startCheckout}
                className="w-full py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-semibold transition-colors"
              >
                Proceed to Buy
              </button>
            </div>
          ) : undefined
        }
      >
        {cart.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <Gift className="w-10 h-10 text-[#888C8C] mx-auto" strokeWidth={1.5} />
            <p className="text-sm text-[#666666]">Your Jagashilp Cart is empty.</p>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                navigate('/products');
              }}
              className="px-5 py-2 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-semibold"
            >
              Browse Products
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Hamper Progress Banner */}
            {hamperUnlocked ? (
              <div className="border border-[#16A34A]/30 bg-[#ECFDF5] rounded-md p-3 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold text-[#16A34A]">
                    Hamper Unlocked — You Saved {formatINR(HAMPER_NUDGE_DISCOUNT)}!
                  </div>
                  <p className="text-[#666666] mt-0.5">
                    3+ different products added. Bundle discount applied automatically.
                  </p>
                </div>
              </div>
            ) : (
              <div className="border border-[#D5D9D9] bg-[#F7F9FA] rounded-md p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1A1A1A]">
                  <Gift className="w-4 h-4 text-[#E60023] shrink-0" />
                  <span>
                    Add {remaining} more product{remaining > 1 ? 's' : ''} to get {formatINR(HAMPER_NUDGE_DISCOUNT)} OFF
                  </span>
                </div>
                <div className="w-full h-2 bg-[#E3E6E6] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#E60023] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="divide-y divide-[#E6E8EA]">
              {cart.map((item) => {
                const prod = products.find((p) => p.id === item.productId);
                const thumb = item.customPhotoDataUrl || prod?.image_url;
                return (
                  <div key={item.key} className="py-3.5 first:pt-0 flex gap-3">
                    <div className="relative w-20 h-20 shrink-0 rounded border border-[#E6E8EA] overflow-hidden bg-[#F7F8F8]">
                      <ProductImage src={thumb} alt={item.name} type={item.type} compact className="w-full h-full" />
                      {item.customPhotoDataUrls && item.customPhotoDataUrls.length > 1 && (
                        <span className="absolute bottom-1 right-1 bg-[#E60023] text-white text-[10px] font-bold px-1.5 rounded">
                          +{item.customPhotoDataUrls.length - 1}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[#1A1A1A] leading-snug line-clamp-2">
                        {item.name}
                      </div>
                      <div className="text-xs text-[#16A34A] mt-0.5">In stock · Free delivery</div>
                      {item.customNotes && item.customNotes.length > 0 ? (
                        <div className="mt-1 space-y-0.5">
                          {item.customNotes.map((n, i) => (
                            <div key={i} className="text-[11px] text-[#666666] italic truncate">
                              <strong>{n.label}:</strong> &ldquo;{n.value}&rdquo;
                            </div>
                          ))}
                        </div>
                      ) : (
                        item.customNote && (
                          <div className="text-[11px] text-[#666666] italic mt-1 truncate">
                            &ldquo;{item.customNote}&rdquo;
                          </div>
                        )
                      )}
                      <div className="mt-1 text-sm font-bold text-[#1A1A1A] tabular-nums">
                        {formatINR(item.price)}
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="inline-flex items-center border border-[#D5D9D9] rounded-md bg-[#F0F2F2]">
                          <button
                            type="button"
                            onClick={() => changeCartQty(item.key, -1)}
                            aria-label="Decrease quantity"
                            className="p-1.5 hover:bg-[#E3E6E6]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-bold tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => changeCartQty(item.key, 1)}
                            aria-label="Increase quantity"
                            className="p-1.5 hover:bg-[#E3E6E6]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.key)}
                          className="text-xs font-medium text-[#E60023] hover:text-[#AD081B] hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add-ons Section */}
            <div className="border-t border-[#E6E8EA] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#666666] mb-2.5">
                Gift Add-ons
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ADDONS) as AddonKey[]).map((key) => {
                  const qty = addonState[key] || 0;
                  return (
                    <div
                      key={key}
                      className={`border rounded-md p-2 flex flex-col ${
                        qty > 0 ? 'border-[#E60023] bg-[#FFF2F2]' : 'border-[#E6E8EA]'
                      }`}
                    >
                      <ProductImage
                        src={siteImages[`addon_${key}`]}
                        alt={ADDONS[key].label}
                        type="Gift"
                        compact
                        className="aspect-square w-full rounded mb-1.5"
                      />
                      <div className="text-[11px] font-semibold text-[#1A1A1A] leading-tight min-h-[2.2em]">
                        {ADDONS[key].label}
                      </div>
                      <div className="text-[11px] text-[#666666] tabular-nums mb-1.5">
                        +{formatINR(ADDONS[key].price)}
                      </div>
                      <div className="mt-auto flex items-center justify-between bg-white border border-[#D5D9D9] rounded px-1 py-0.5">
                        <button type="button" onClick={() => changeAddonQty(key, -1)} className="p-0.5">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold tabular-nums">{qty}</span>
                        <button type="button" onClick={() => changeAddonQty(key, 1)} className="p-0.5">
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </DrawerShell>

      {/* 2. CHECKOUT / DELIVERY DETAILS DRAWER */}
      <DrawerShell
        open={activeDrawer === 'checkout'}
        title="Delivery Details"
        onClose={closeDrawer}
        footer={
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-bold tabular-nums">
              <span>Order Total</span>
              <span>{formatINR(cartTotal)}</span>
            </div>
            <button
              type="submit"
              form="checkout-form"
              className="w-full py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-semibold"
            >
              Review Order
            </button>
          </div>
        }
      >
        <form id="checkout-form" onSubmit={handleReviewSubmit} className="space-y-3.5 text-sm">
          {myAddresses.length > 0 && (
            <div className="pb-2">
              <div className="text-xs font-semibold text-[#666666] mb-2">Use a saved address</div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {myAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() =>
                      setCheckoutDraft({
                        ...checkoutDraft,
                        name: addr.full_name || checkoutDraft.name,
                        address: addr.address,
                        city: addr.city,
                        state: addr.state,
                        pincode: addr.pincode,
                      })
                    }
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#D5D9D9] bg-[#F7F8F8] hover:border-[#E60023] text-xs font-semibold text-[#1A1A1A]"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#E60023]" />
                    <span>
                      {addr.label}
                      {addr.is_default ? ' · Default' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Full Name</label>
            <input
              type="text"
              value={checkoutDraft.name}
              onChange={(e) => setCheckoutDraft({ ...checkoutDraft, name: e.target.value })}
              placeholder="Your name"
              className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Phone Number</label>
              <input
                type="tel"
                inputMode="numeric"
                value={checkoutDraft.phone}
                onChange={(e) => setCheckoutDraft({ ...checkoutDraft, phone: e.target.value })}
                placeholder="10-digit mobile"
                className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Email</label>
              <input
                type="email"
                value={checkoutDraft.email}
                onChange={(e) => setCheckoutDraft({ ...checkoutDraft, email: e.target.value })}
                placeholder="you@email.com"
                className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Delivery Address</label>
            <textarea
              rows={2}
              value={checkoutDraft.address}
              onChange={(e) => setCheckoutDraft({ ...checkoutDraft, address: e.target.value })}
              placeholder="House no., street, area"
              className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">
              Landmark <span className="font-normal text-[#666666]">(optional)</span>
            </label>
            <input
              type="text"
              value={checkoutDraft.landmark}
              onChange={(e) => setCheckoutDraft({ ...checkoutDraft, landmark: e.target.value })}
              placeholder="Nearby landmark"
              className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">City</label>
              <input
                type="text"
                value={checkoutDraft.city}
                onChange={(e) => setCheckoutDraft({ ...checkoutDraft, city: e.target.value })}
                placeholder="City"
                className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">State</label>
              <input
                type="text"
                value={checkoutDraft.state}
                onChange={(e) => setCheckoutDraft({ ...checkoutDraft, state: e.target.value })}
                placeholder="State"
                className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Pincode</label>
              <input
                type="text"
                maxLength={6}
                inputMode="numeric"
                value={checkoutDraft.pincode}
                onChange={(e) => setCheckoutDraft({ ...checkoutDraft, pincode: e.target.value })}
                placeholder="6-digit pincode"
                className="w-full rounded border border-[#888C8C] px-3 py-2 outline-none focus:border-[#E60023]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1A1A1A] mb-1">Country</label>
              <input
                type="text"
                value="India"
                disabled
                className="w-full rounded border border-[#D5D9D9] bg-[#F0F2F2] px-3 py-2 text-[#666666]"
              />
            </div>
          </div>

          {formError && (
            <div className="p-2.5 rounded border border-[#E60023]/30 bg-[#FEF2F2] text-xs font-semibold text-[#E60023]">
              {formError}
            </div>
          )}
        </form>
      </DrawerShell>

      {/* 3. ORDER REVIEW DRAWER */}
      <DrawerShell
        open={activeDrawer === 'orderReview'}
        title="Review Your Order"
        onClose={closeDrawer}
        footer={
          <div className="space-y-2.5">
            {paymentStatus && (
              <div
                className={`p-2.5 rounded text-xs font-semibold border ${
                  paymentStatus.isError
                    ? 'bg-[#FEF2F2] border-[#E60023]/30 text-[#E60023]'
                    : 'bg-[#FFF5F5] border-[#E60023]/25 text-[#1A1A1A]'
                }`}
              >
                {paymentStatus.msg}
              </div>
            )}
            <div className="flex justify-between text-sm font-bold tabular-nums">
              <span>Total Payable</span>
              <span>{formatINR(cartTotal)}</span>
            </div>
            <button
              type="button"
              disabled={paymentLoading}
              onClick={confirmAndPay}
              className="w-full py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-bold disabled:opacity-60 transition-colors"
            >
              {paymentLoading ? 'Processing...' : retryOrderId ? 'Retry Payment' : 'Proceed to Payment'}
            </button>
          </div>
        }
      >
        {reviewAddress && (
          <div className="space-y-4 text-sm">
            <div className="border border-[#E6E8EA] rounded-md p-3 bg-[#FAFAFA]">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold uppercase tracking-wide text-[#666666]">
                  Delivery Address
                </span>
                <button
                  type="button"
                  onClick={() => openDrawer('checkout')}
                  className="text-xs font-semibold text-[#E60023] hover:underline"
                >
                  Change
                </button>
              </div>
              <div className="font-semibold text-[#1A1A1A]">{reviewAddress.name}</div>
              <div className="text-xs text-[#666666] mt-0.5 leading-relaxed">
                {reviewAddress.address}
                {reviewAddress.landmark ? ` (Landmark: ${reviewAddress.landmark})` : ''}, {reviewAddress.city},{' '}
                {reviewAddress.state} — {reviewAddress.pincode}
              </div>
              <div className="text-xs text-[#666666] mt-1">
                {reviewAddress.phone} · {reviewAddress.email}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#666666] mb-2">Items</h3>
              <div className="divide-y divide-[#E6E8EA] border border-[#E6E8EA] rounded-md px-3">
                {cart.map((item) => (
                  <div key={item.key} className="py-2.5 flex justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1A1A1A]">
                        {item.name} × {item.qty}
                      </div>
                      {item.customNotes &&
                        item.customNotes.map((n, i) => (
                          <div key={i} className="text-[#666666] italic">
                            {n.label}: {n.value}
                          </div>
                        ))}
                    </div>
                    <span className="font-bold tabular-nums shrink-0">{formatINR(item.price * item.qty)}</span>
                  </div>
                ))}
                {(Object.keys(addonState) as AddonKey[])
                  .filter((k) => addonState[k] > 0)
                  .map((k) => (
                    <div key={k} className="py-2.5 flex justify-between gap-3 text-xs">
                      <span>
                        {ADDONS[k].label} × {addonState[k]}
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatINR(ADDONS[k].price * addonState[k])}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            <div className="border-t border-[#E6E8EA] pt-3 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-[#666666]">
                <span>Subtotal (items + add-ons)</span>
                <span>{formatINR(cartSubtotal + addonTotal)}</span>
              </div>
              {hamperDiscount > 0 && (
                <div className="flex justify-between text-[#16A34A] font-semibold">
                  <span>Hamper Discount</span>
                  <span>-{formatINR(hamperDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#16A34A]">
                <span>Delivery</span>
                <span>FREE</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#1A1A1A] border-t border-[#E6E8EA] pt-2">
                <span>Order Total</span>
                <span>{formatINR(cartTotal)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#666666]">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0" />
              <span>100% secure payment powered by Razorpay. Signature verified server-side.</span>
            </div>
          </div>
        )}
      </DrawerShell>

      {/* 4. MOBILE UPI APP PICKER */}
      <DrawerShell
        open={activeDrawer === 'upiPicker'}
        title="Pay via UPI App"
        onClose={closeUpiPicker}
        footer={
          <button
            type="button"
            onClick={fallbackToStandardCheckout}
            className="w-full py-2.5 rounded-full border border-[#D5D9D9] bg-white hover:bg-[#F7F8F8] text-xs font-semibold text-[#1A1A1A]"
          >
            Card / Netbanking / Wallet / Other
          </button>
        }
      >
        <p className="text-xs text-[#666666] mb-4">
          Select your preferred UPI app to complete payment securely.
        </p>
        <div className="grid grid-cols-3 gap-3">
          {upiApps.map((app) => {
            const style = upiAppStyleFor(app);
            return (
              <button
                key={app}
                type="button"
                disabled={paymentLoading}
                onClick={() => payWithUpiApp(app)}
                className="flex flex-col items-center gap-2 p-3 rounded-lg border border-[#E6E8EA] hover:border-[#E60023] bg-[#FAFAFA] transition-colors disabled:opacity-50"
              >
                <div className="w-11 h-11 rounded-lg bg-white shadow-xs flex items-center justify-center p-1.5">
                  {style.icon ? (
                    <img src={style.icon} alt={style.label} className="w-full h-full object-contain" />
                  ) : (
                    <span className="font-bold text-base text-[#E60023]">{style.initial}</span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-[#1A1A1A] text-center">{style.label}</span>
              </button>
            );
          })}
        </div>
      </DrawerShell>

      {/* 5. ORDER CONFIRMED DRAWER */}
      <DrawerShell open={activeDrawer === 'orderConfirmed'} title="Order Confirmed" onClose={closeDrawer}>
        <div className="py-12 flex flex-col items-center text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#16A34A] text-white flex items-center justify-center">
            <Check className="w-8 h-8" strokeWidth={3} />
          </div>
          <h3 className="text-xl font-bold text-[#1A1A1A]">Thank you! Order Confirmed</h3>
          <p className="text-sm text-[#666666] max-w-xs leading-relaxed">
            Payment received successfully. We&apos;ve saved your order and will reach out on your phone number to confirm delivery.
          </p>
          {confirmedOrderId && (
            <div className="text-xs font-mono bg-[#F0F2F2] px-3 py-1.5 rounded border border-[#D5D9D9]">
              Order Ref: #{confirmedOrderId.slice(0, 8)}
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 w-full max-w-xs">
            <button
              type="button"
              onClick={() => openDrawer('account')}
              className="flex-1 py-2.5 rounded-full border border-[#D5D9D9] bg-white hover:bg-[#F7F8F8] text-xs font-semibold text-[#1A1A1A]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                navigate('/');
              }}
              className="flex-1 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-semibold"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </DrawerShell>
    </>
  );
}
