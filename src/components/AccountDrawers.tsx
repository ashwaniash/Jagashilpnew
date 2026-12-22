import { useState } from 'react';
import { Check, Edit3, Heart, LifeBuoy, LogOut, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import { ORDER_STEPS } from '../data/constants';
import { useStore } from '../context/StoreContext';
import { formatINR, normalizePhone10 } from '../lib/slug';
import type { SavedAddress } from '../types/store';
import { DrawerShell } from './DrawerShell';
import { ProductImage } from './ProductImage';

function StatusStepper({ status }: { status: string }) {
  if (status === 'cancelled') {
    return <p className="text-xs font-bold text-[#E60023] mt-2">This order was cancelled.</p>;
  }
  const activeIdx = Math.max(0, ORDER_STEPS.findIndex((s) => s.key === status));
  return (
    <div className="flex items-start justify-between mt-3 relative">
      {ORDER_STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <div key={step.key} className="flex flex-col items-center flex-1 relative">
            {idx < ORDER_STEPS.length - 1 && (
              <div
                className={`absolute top-2.5 left-1/2 w-full h-0.5 ${
                  idx < activeIdx ? 'bg-[#16A34A]' : 'bg-[#D5D9D9]'
                }`}
              />
            )}
            <div
              className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center ${
                done ? 'bg-[#16A34A] text-white' : 'bg-[#E3E6E6] text-[#666666]'
              }`}
            >
              {done && <Check className="w-3 h-3" strokeWidth={3} />}
            </div>
            <span
              className={`text-[10px] mt-1 font-semibold text-center ${
                done ? 'text-[#1A1A1A]' : 'text-[#666666]'
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function AccountDrawers() {
  const {
    products,
    activeDrawer,
    openDrawer,
    closeDrawer,
    currentCustomer,
    authStatus,
    signInWithGoogle,
    signOut,
    myOrders,
    myAddresses,
    myTickets,
    selectedOrder,
    setSelectedOrder,
    saveAddress,
    setDefaultAddress,
    deleteAddress,
    submitSupportTicket,
    wishlist,
    toggleWishlist,
    handleQuickAdd,
    openProductPage,
  } = useStore();

  // Address form state
  const [addrFormOpen, setAddrFormOpen] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | undefined>(undefined);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    full_name: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    is_default: false,
  });
  const [addrError, setAddrError] = useState<string | null>(null);
  const [addrSaving, setAddrSaving] = useState(false);

  // Help Center ticket form
  const [tkType, setTkType] = useState('Replace');
  const [tkOrder, setTkOrder] = useState('');
  const [tkName, setTkName] = useState('');
  const [tkPhone, setTkPhone] = useState('');
  const [tkMsg, setTkMsg] = useState('');
  const [tkStatus, setTkStatus] = useState<{ msg: string; isError: boolean } | null>(null);
  const [tkSubmitting, setTkSubmitting] = useState(false);

  const openAddrForm = (existing?: SavedAddress) => {
    setAddrError(null);
    if (existing) {
      setEditingAddrId(existing.id);
      setAddrForm({
        label: existing.label || 'Home',
        full_name: existing.full_name || '',
        address: existing.address || '',
        city: existing.city || '',
        state: existing.state || '',
        pincode: existing.pincode || '',
        is_default: Boolean(existing.is_default),
      });
    } else {
      setEditingAddrId(undefined);
      setAddrForm({
        label: 'Home',
        full_name: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        is_default: myAddresses.length === 0,
      });
    }
    setAddrFormOpen(true);
  };

  const handleSaveAddress = async () => {
    if (!addrForm.address.trim() || !addrForm.city.trim() || !addrForm.pincode.trim()) {
      setAddrError('Address, city, and pincode are required.');
      return;
    }
    setAddrSaving(true);
    setAddrError(null);
    try {
      await saveAddress(addrForm, editingAddrId);
      setAddrFormOpen(false);
    } catch (err) {
      setAddrError(err instanceof Error ? err.message : 'Could not save address');
    } finally {
      setAddrSaving(false);
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = tkName.trim() || currentCustomer?.user_metadata?.full_name || '';
    const phone = tkPhone.trim() || normalizePhone10(currentCustomer?.phone);
    if (!name || !phone || !tkMsg.trim()) {
      setTkStatus({ msg: 'Name, phone, and issue description are required.', isError: true });
      return;
    }
    setTkSubmitting(true);
    setTkStatus(null);
    try {
      await submitSupportTicket({
        issue_type: tkType,
        order_ref: tkOrder.trim(),
        customer_name: name,
        customer_phone: phone,
        message: tkMsg.trim(),
      });
      setTkOrder('');
      setTkMsg('');
      setTkStatus({ msg: 'Ticket submitted — we will get in touch soon.', isError: false });
    } catch (err) {
      setTkStatus({ msg: err instanceof Error ? err.message : 'Failed to submit ticket.', isError: true });
    } finally {
      setTkSubmitting(false);
    }
  };

  const activeOrder = myOrders.find((o) => o.order_status !== 'delivered' && o.order_status !== 'cancelled');
  const wishlistedProducts = products.filter((p) => wishlist.includes(p.id));
  const fullName = currentCustomer?.user_metadata?.full_name || currentCustomer?.user_metadata?.name || 'Namaste!';
  const avatarUrl = currentCustomer?.user_metadata?.avatar_url || currentCustomer?.user_metadata?.picture || '';

  return (
    <>
      {/* 1. ACCOUNT DRAWER */}
      <DrawerShell open={activeDrawer === 'account'} title="Your Account" onClose={closeDrawer}>
        {/* Quick tiles */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <button
            type="button"
            onClick={() => openDrawer('wishlist')}
            className="flex flex-col items-center gap-1.5 p-3.5 rounded-md border border-[#E6E8EA] bg-[#FAFAFA] hover:border-[#E60023] text-xs font-semibold text-[#1A1A1A]"
          >
            <Heart className="w-5 h-5 text-[#E60023]" />
            <span>Wishlist ({wishlist.length})</span>
          </button>
          <button
            type="button"
            onClick={() => openDrawer('helpCenter')}
            className="flex flex-col items-center gap-1.5 p-3.5 rounded-md border border-[#E6E8EA] bg-[#FAFAFA] hover:border-[#E60023] text-xs font-semibold text-[#1A1A1A]"
          >
            <LifeBuoy className="w-5 h-5 text-[#E60023]" />
            <span>Help Center</span>
          </button>
        </div>

        {!currentCustomer ? (
          <div className="border border-[#E6E8EA] rounded-md p-6 text-center space-y-4 bg-[#FAFAFA]">
            <p className="text-sm text-[#666666] leading-relaxed">
              Sign in with Google to track your orders, save delivery addresses, and check out faster next time.
            </p>
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2.5 px-4 rounded-md border border-[#D5D9D9] bg-white hover:bg-[#F7F8F8] text-[#1A1A1A] text-sm font-semibold inline-flex items-center justify-center gap-2.5 shadow-xs"
            >
              <svg width="18" height="18" viewBox="0 0 48 48">
                <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
                <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
                <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
                <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
              </svg>
              <span>Continue with Google</span>
            </button>
            {authStatus && (
              <p className={`text-xs font-semibold ${authStatus.isError ? 'text-[#E60023]' : 'text-[#E60023]'}`}>
                {authStatus.msg}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Profile */}
            <div className="flex items-center gap-3 pb-4 border-b border-[#E6E8EA]">
              <div className="w-12 h-12 rounded-xl bg-[#E60023] text-white flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={fullName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  fullName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[#1A1A1A] truncate">{fullName}</div>
                <div className="text-xs text-[#666666] truncate">{currentCustomer.email}</div>
              </div>
            </div>

            {/* Active Order Track */}
            {activeOrder && (
              <div className="border border-[#E60023]/25 bg-[#FFF5F5] rounded-md p-3.5">
                <div className="flex justify-between items-start text-xs">
                  <div>
                    <div className="font-bold text-[#1A1A1A]">
                      Track Order #{activeOrder.id.slice(0, 8)}
                    </div>
                    <div className="text-[#666666] tabular-nums">
                      {new Date(activeOrder.created_at).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {formatINR(activeOrder.total)}
                    </div>
                  </div>
                </div>
                <StatusStepper status={activeOrder.order_status} />
                {activeOrder.shiprocket_awb && (
                  <div className="mt-3 flex items-center justify-between text-xs bg-white px-2.5 py-2 rounded border border-[#D5D9D9]">
                    <span>
                      AWB: <strong>{activeOrder.shiprocket_awb}</strong>
                    </span>
                    <a
                      href={`https://shiprocket.co/tracking/${activeOrder.shiprocket_awb}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#E60023] font-semibold hover:underline"
                    >
                      Track ›
                    </a>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(activeOrder);
                    openDrawer('orderDetail');
                  }}
                  className="mt-2.5 text-xs font-semibold text-[#E60023] hover:underline"
                >
                  View full details
                </button>
              </div>
            )}

            {/* Saved Addresses */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#666666]">Saved Addresses</h3>
                <button
                  type="button"
                  onClick={() => openAddrForm()}
                  className="text-xs font-semibold text-[#E60023] hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New</span>
                </button>
              </div>

              {addrFormOpen && (
                <div className="mb-3 p-3 border border-[#D5D9D9] rounded-md bg-[#FAFAFA] space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={addrForm.label}
                      onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                      className="rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                    >
                      <option>Home</option>
                      <option>Work</option>
                      <option>Other</option>
                    </select>
                    <input
                      type="text"
                      value={addrForm.full_name}
                      onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                      placeholder="Receiver name"
                      className="rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={addrForm.address}
                    onChange={(e) => setAddrForm({ ...addrForm, address: e.target.value })}
                    placeholder="House no., street, area"
                    className="w-full rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      placeholder="City"
                      className="rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                    />
                    <input
                      type="text"
                      value={addrForm.state}
                      onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                      placeholder="State"
                      className="rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                    />
                    <input
                      type="text"
                      maxLength={6}
                      value={addrForm.pincode}
                      onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                      placeholder="Pincode"
                      className="rounded border border-[#888C8C] px-2 py-1.5 bg-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 font-medium">
                    <input
                      type="checkbox"
                      checked={addrForm.is_default}
                      onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })}
                    />
                    <span>Set as default address</span>
                  </label>
                  {addrError && <p className="text-[#E60023] font-semibold">{addrError}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={addrSaving}
                      onClick={handleSaveAddress}
                      className="flex-1 py-1.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white font-semibold"
                    >
                      {addrSaving ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddrFormOpen(false)}
                      className="px-4 py-1.5 rounded-full border border-[#D5D9D9] bg-white font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {myAddresses.length === 0 ? (
                <p className="text-xs text-[#666666]">No saved addresses yet.</p>
              ) : (
                <div className="space-y-2">
                  {myAddresses.map((addr) => (
                    <div key={addr.id} className="border border-[#E6E8EA] rounded-md p-3 text-xs">
                      <div className="flex items-center gap-2 mb-1">
                        <MapPin className="w-3.5 h-3.5 text-[#E60023]" />
                        <span className="font-bold text-[#1A1A1A]">{addr.label}</span>
                        {addr.is_default && <span className="text-[#16A34A] font-semibold">· Default</span>}
                      </div>
                      <p className="text-[#666666] leading-relaxed">
                        {addr.full_name ? `${addr.full_name}, ` : ''}
                        {addr.address}, {addr.city}, {addr.state} — {addr.pincode}
                      </p>
                      <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold">
                        {!addr.is_default && (
                          <button
                            type="button"
                            onClick={() => setDefaultAddress(addr.id)}
                            className="text-[#E60023] hover:underline"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openAddrForm(addr)}
                          className="inline-flex items-center gap-1 text-[#1A1A1A] hover:underline"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAddress(addr.id)}
                          className="inline-flex items-center gap-1 text-[#E60023] hover:underline"
                        >
                          <Trash2 className="w-3 h-3" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* My Orders */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#666666] mb-2">My Orders</h3>
              {myOrders.length === 0 ? (
                <div className="text-center py-6 border border-dashed border-[#D5D9D9] rounded text-xs text-[#666666]">
                  <Package className="w-6 h-6 mx-auto mb-1 opacity-50" />
                  No orders yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {myOrders.map((o) => (
                    <div key={o.id} className="border border-[#E6E8EA] rounded-md p-3 text-xs">
                      <div className="flex justify-between font-bold text-[#1A1A1A] tabular-nums">
                        <span>{formatINR(o.total)}</span>
                        <span className="text-[#666666] font-normal">
                          {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <p className="text-[#666666] mt-1 line-clamp-1">
                        {(o.items || []).map((i) => `${i.qty}× ${i.name}`).join(', ')}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="uppercase font-bold text-[10px] text-[#E60023]">{o.order_status}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(o);
                            openDrawer('orderDetail');
                          }}
                          className="text-[#E60023] font-semibold hover:underline"
                        >
                          View details
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={signOut}
              className="w-full py-2.5 rounded-full border border-[#E60023]/40 text-[#E60023] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </DrawerShell>

      {/* 2. ORDER DETAIL DRAWER */}
      <DrawerShell
        open={activeDrawer === 'orderDetail'}
        title="Order Details"
        onClose={() => openDrawer('account')}
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            <div>
              <div className="font-mono font-bold text-[#1A1A1A]">Order #{selectedOrder.id.slice(0, 8)}</div>
              <div className="text-[#666666]">
                {new Date(selectedOrder.created_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </div>
              <StatusStepper status={selectedOrder.order_status} />
            </div>
            {selectedOrder.shiprocket_awb && (
              <div className="bg-[#FFF5F5] border border-[#E60023]/25 rounded-xl p-2.5 flex justify-between items-center">
                <span>
                  AWB: <strong>{selectedOrder.shiprocket_awb}</strong>
                </span>
                <a
                  href={`https://shiprocket.co/tracking/${selectedOrder.shiprocket_awb}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#E60023] hover:underline"
                >
                  Track ›
                </a>
              </div>
            )}
            <div className="border-t border-[#E6E8EA] pt-3">
              <h4 className="font-bold uppercase text-[#666666] mb-2">Items</h4>
              {(selectedOrder.items || []).map((i, idx) => (
                <div key={idx} className="flex justify-between py-1 tabular-nums">
                  <span>
                    {i.qty}× {i.name}
                  </span>
                  <span className="font-semibold">{formatINR((i.price || 0) * (i.qty || 1))}</span>
                </div>
              ))}
              {(selectedOrder.addons || []).map((a, idx) => (
                <div key={idx} className="flex justify-between py-1 text-[#666666] tabular-nums">
                  <span>
                    {a.qty}× {a.label || a.name}
                  </span>
                  <span>{formatINR((a.price || 0) * (a.qty || 1))}</span>
                </div>
              ))}
              <div className="border-t border-[#E6E8EA] mt-2 pt-2 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatINR(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.discount ? (
                  <div className="flex justify-between text-[#16A34A]">
                    <span>Discount</span>
                    <span>-{formatINR(selectedOrder.discount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between font-bold text-sm text-[#1A1A1A]">
                  <span>Total</span>
                  <span>{formatINR(selectedOrder.total)}</span>
                </div>
              </div>
            </div>
            <div className="border-t border-[#E6E8EA] pt-3">
              <h4 className="font-bold uppercase text-[#666666] mb-1">Delivery Address</h4>
              <p className="text-[#666666] leading-relaxed">
                {selectedOrder.customer_name}
                <br />
                {selectedOrder.customer_address}
                <br />
                {[selectedOrder.customer_city, selectedOrder.customer_state, selectedOrder.customer_pincode]
                  .filter(Boolean)
                  .join(', ')}
                <br />
                +91 {normalizePhone10(selectedOrder.customer_phone)}
              </p>
            </div>
            <div className="border-t border-[#E6E8EA] pt-3">
              <h4 className="font-bold uppercase text-[#666666] mb-1">Payment Status</h4>
              <p className="capitalize font-semibold text-[#1A1A1A]">{selectedOrder.payment_status}</p>
            </div>
          </div>
        )}
      </DrawerShell>

      {/* 3. WISHLIST DRAWER */}
      <DrawerShell open={activeDrawer === 'wishlist'} title={`My Wishlist (${wishlistedProducts.length})`} onClose={closeDrawer}>
        {wishlistedProducts.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Heart className="w-10 h-10 text-[#CCCCCC] mx-auto" />
            <p className="text-sm text-[#666666]">Your wishlist is empty. Tap the heart icon on any gift to save it here.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#E6E8EA]">
            {wishlistedProducts.map((p) => (
              <div key={p.id} className="py-3 first:pt-0 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    openProductPage(p);
                  }}
                  className="w-20 h-20 rounded border border-[#E6E8EA] overflow-hidden shrink-0"
                >
                  <ProductImage src={p.image_url} alt={p.name} type={p.type} compact className="w-full h-full" />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      openProductPage(p);
                    }}
                    className="text-sm font-semibold text-[#1A1A1A] hover:text-[#AD081B] text-left line-clamp-2"
                  >
                    {p.name}
                  </button>
                  <div className="text-sm font-bold tabular-nums mt-0.5">{formatINR(p.price)}</div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleQuickAdd(p);
                        toggleWishlist(p.id);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-semibold"
                    >
                      Move to Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.id)}
                      className="text-xs text-[#E60023] font-medium hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </DrawerShell>

      {/* 4. HELP CENTER DRAWER */}
      <DrawerShell open={activeDrawer === 'helpCenter'} title="Help Center" onClose={closeDrawer}>
        <form onSubmit={handleSubmitTicket} className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold uppercase tracking-wide text-[#666666]">Raise a Support Ticket</h3>
            {!currentCustomer && (
              <button
                type="button"
                onClick={() => openDrawer('account')}
                className="text-[#E60023] font-bold hover:underline"
              >
                Sign in with Google
              </button>
            )}
          </div>
          <div>
            <label className="block font-semibold text-[#1A1A1A] mb-1">Issue Type</label>
            <select
              value={tkType}
              onChange={(e) => setTkType(e.target.value)}
              className="w-full rounded border border-[#888C8C] px-2.5 py-2 bg-white"
            >
              <option value="Replace">Replace Item</option>
              <option value="Refund">Refund</option>
              <option value="Return">Return</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#1A1A1A] mb-1">Order Reference (optional)</label>
            <input
              type="text"
              value={tkOrder}
              onChange={(e) => setTkOrder(e.target.value)}
              placeholder="Order # or short description"
              className="w-full rounded border border-[#888C8C] px-2.5 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-[#1A1A1A] mb-1">Your Name</label>
              <input
                type="text"
                value={tkName}
                onChange={(e) => setTkName(e.target.value)}
                placeholder={currentCustomer?.user_metadata?.full_name || 'Your name'}
                className="w-full rounded border border-[#888C8C] px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1A1A1A] mb-1">Phone</label>
              <input
                type="tel"
                value={tkPhone}
                onChange={(e) => setTkPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full rounded border border-[#888C8C] px-2.5 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#1A1A1A] mb-1">Describe the Issue</label>
            <textarea
              rows={3}
              value={tkMsg}
              onChange={(e) => setTkMsg(e.target.value)}
              placeholder="Tell us what happened..."
              className="w-full rounded border border-[#888C8C] px-2.5 py-2"
            />
          </div>
          {tkStatus && (
            <p className={`font-semibold ${tkStatus.isError ? 'text-[#E60023]' : 'text-[#16A34A]'}`}>
              {tkStatus.msg}
            </p>
          )}
          <button
            type="submit"
            disabled={tkSubmitting}
            className="w-full py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white font-semibold"
          >
            {tkSubmitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#E6E8EA]">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#666666] mb-2">My Tickets</h3>
          {!currentCustomer ? (
            <p className="text-xs text-[#666666]">Sign in to see your past support tickets.</p>
          ) : myTickets.length === 0 ? (
            <p className="text-xs text-[#666666]">No tickets raised yet.</p>
          ) : (
            <div className="space-y-2">
              {myTickets.map((t) => (
                <div key={t.id} className="border border-[#E6E8EA] rounded p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>{t.issue_type}</span>
                    <span className="text-[#666666] font-normal">
                      {new Date(t.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                  <p className="text-[#666666]">{t.message}</p>
                  {t.admin_reply && (
                    <div className="bg-[#F7F9FA] p-2 rounded border border-[#E6E8EA] italic">
                      Reply: {t.admin_reply}
                    </div>
                  )}
                  <div className="text-[10px] font-bold uppercase text-[#E60023]">
                    {t.status.replace('_', ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </DrawerShell>
    </>
  );
}
