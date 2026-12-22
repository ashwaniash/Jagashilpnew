import { useMemo, useState } from 'react';
import { Download, ExternalLink, Search, X } from 'lucide-react';
import { updateOrderAdmin } from '../../lib/adminApi';
import { formatINR } from '../../lib/slug';
import type { Order } from '../../types/store';

interface AdminOrdersTabProps {
  orders: Order[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ORDER_STATUSES = ['new', 'processing', 'shipped', 'delivered', 'cancelled'] as const;
const PAYMENT_STATUSES = ['pending', 'paid', 'failed'] as const;

function statusColor(status: string): string {
  if (status === 'delivered' || status === 'paid') return 'text-[#15803D]';
  if (status === 'cancelled' || status === 'failed') return 'text-[#DC2626]';
  if (status === 'shipped' || status === 'processing') return 'text-[#B45309]';
  return 'text-[#1A1A1A]';
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function AdminOrdersTab({ orders, loading, onRefresh, onNotify }: AdminOrdersTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [selected, setSelected] = useState<Order | null>(null);
  const [draftStatus, setDraftStatus] = useState<(typeof ORDER_STATUSES)[number]>('new');
  const [draftPayment, setDraftPayment] = useState<(typeof PAYMENT_STATUSES)[number]>('pending');
  const [draftAwb, setDraftAwb] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.order_status !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.payment_status !== paymentFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.includes(q) ||
        o.customer_pincode.includes(q) ||
        (o.customer_city || '').toLowerCase().includes(q) ||
        (o.shiprocket_awb || '').toLowerCase().includes(q)
      );
    });
  }, [orders, paymentFilter, search, statusFilter]);

  const openOrder = (order: Order) => {
    setSelected(order);
    const os = ORDER_STATUSES.includes(order.order_status as (typeof ORDER_STATUSES)[number])
      ? (order.order_status as (typeof ORDER_STATUSES)[number])
      : 'new';
    const ps = PAYMENT_STATUSES.includes(order.payment_status as (typeof PAYMENT_STATUSES)[number])
      ? (order.payment_status as (typeof PAYMENT_STATUSES)[number])
      : 'pending';
    setDraftStatus(os);
    setDraftPayment(ps);
    setDraftAwb(order.shiprocket_awb || '');
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateOrderAdmin(selected.id, {
        orderStatus: draftStatus,
        paymentStatus: draftPayment,
        shiprocketAwb: draftAwb.trim(),
      });
      onNotify(`Order #${selected.id.slice(-6)} updated`);
      setSelected({
        ...selected,
        order_status: draftStatus,
        payment_status: draftPayment,
        shiprocket_awb: draftAwb.trim() || null,
      });
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update order', true);
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'Order ID',
      'Date',
      'Customer',
      'Phone',
      'Email',
      'City',
      'State',
      'Pincode',
      'Items',
      'Total INR',
      'Payment Status',
      'Order Status',
      'AWB Tracking',
    ];
    const lines = [
      headers.join(','),
      ...filtered.map((o) =>
        [
          o.id,
          new Date(o.created_at).toLocaleDateString('en-IN'),
          o.customer_name,
          o.customer_phone,
          o.customer_email || '',
          o.customer_city,
          o.customer_state,
          o.customer_pincode,
          o.items.map((i) => `${i.name} x${i.qty}`).join(' | '),
          Math.round(o.total),
          o.payment_status,
          o.order_status,
          o.shiprocket_awb || '',
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jagashilp-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, name, phone, pincode or AWB"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] rounded-lg overflow-x-auto no-scrollbar">
            {(['all', ...ORDER_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md capitalize whitespace-nowrap shrink-0 transition-colors ${
                  statusFilter === st ? 'bg-white text-[#1A1A1A] shadow-xs' : 'text-[#555555] hover:text-[#1A1A1A]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            aria-label="Filter by payment status"
            className="h-9 px-3 text-xs font-semibold bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
          >
            <option value="all">All Payments</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>

          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold border border-[#E2E2E2] bg-white hover:bg-[#FAFAFA] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-xs font-semibold text-[#555555]">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">City / Pin</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="py-3.5 px-4">
                      <div className="h-5 bg-[#F2F2F2] rounded animate-pulse w-full" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center text-sm text-[#666666]">
                    No orders match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => openOrder(order)}
                    className="hover:bg-[#FAFAFA] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 tabular-nums">
                      <div className="font-semibold text-[#1A1A1A]">#{order.id.slice(-7)}</div>
                      <div className="text-[11px] text-[#666666]">
                        {new Date(order.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: '2-digit',
                        })}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1A1A1A] truncate max-w-[180px]">{order.customer_name}</div>
                      <div className="text-[11px] text-[#666666] tabular-nums">{order.customer_phone}</div>
                    </td>
                    <td className="py-3 px-4 text-[#444444] tabular-nums">
                      {order.customer_city} · {order.customer_pincode}
                    </td>
                    <td className="py-3 px-4 text-[#444444] tabular-nums">
                      {order.items.reduce((s, i) => s + (i.qty || 1), 0)} items
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-[#1A1A1A] tabular-nums">
                      {formatINR(order.total)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold capitalize ${statusColor(order.payment_status)}`}>
                      {order.payment_status}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold capitalize ${statusColor(order.order_status)}`}>
                      {order.order_status}
                      {order.shiprocket_awb ? (
                        <div className="text-[11px] font-normal text-[#666666] tabular-nums">
                          AWB {order.shiprocket_awb}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openOrder(order);
                        }}
                        className="text-xs font-semibold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order detail drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setSelected(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Order Details"
        >
          <div
            className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-[#E8E8E8] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-[#EFEFEF] px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#1A1A1A] tabular-nums">Order #{selected.id}</h3>
                <p className="text-xs text-[#666666] tabular-nums">
                  {new Date(selected.created_at).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close order details"
                className="w-9 h-9 rounded-lg hover:bg-[#F5F5F5] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-6 flex-1">
              {/* Fulfillment controls */}
              <div className="space-y-3 pb-5 border-b border-[#EFEFEF]">
                <h4 className="text-sm font-bold text-[#1A1A1A]">Fulfillment & Tracking</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#555555]">Order Status</span>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as (typeof ORDER_STATUSES)[number])}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#DDDDDD] rounded-lg capitalize focus:outline-none focus:border-[#E60023]"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#555555]">Payment Status</span>
                    <select
                      value={draftPayment}
                      onChange={(e) => setDraftPayment(e.target.value as (typeof PAYMENT_STATUSES)[number])}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#DDDDDD] rounded-lg capitalize focus:outline-none focus:border-[#E60023]"
                    >
                      {PAYMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Ekart / NimbusPost AWB Tracking ID</span>
                  <input
                    type="text"
                    value={draftAwb}
                    maxLength={80}
                    onChange={(e) => setDraftAwb(e.target.value)}
                    placeholder="e.g. FMPC1234567890"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="w-full h-10 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  {saving ? 'Saving changes...' : 'Save Order Update'}
                </button>
              </div>

              {/* Customer Address */}
              <div className="space-y-1.5 pb-5 border-b border-[#EFEFEF] text-sm">
                <h4 className="font-bold text-[#1A1A1A]">Customer & Shipping</h4>
                <p className="font-medium text-[#1A1A1A]">{selected.customer_name}</p>
                <p className="text-[#555555] tabular-nums">
                  {selected.customer_phone}
                  {selected.customer_email ? ` · ${selected.customer_email}` : ''}
                </p>
                <p className="text-[#444444] leading-relaxed">
                  {selected.customer_address}, {selected.customer_city}
                  {selected.customer_state ? `, ${selected.customer_state}` : ''} — {selected.customer_pincode}
                </p>
                <a
                  href={`https://wa.me/91${selected.customer_phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(
                    `Hello ${selected.customer_name}, regarding your Jagashilp order #${selected.id.slice(-7)}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#15803D] hover:underline"
                >
                  <span>Message on WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Line Items */}
              <div className="space-y-3 pb-5 border-b border-[#EFEFEF]">
                <h4 className="text-sm font-bold text-[#1A1A1A]">Ordered Items</h4>
                <div className="divide-y divide-[#F0F0F0]">
                  {selected.items.map((item, idx) => (
                    <div key={idx} className="py-2.5 space-y-1 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-medium text-[#1A1A1A]">{item.name}</div>
                          <div className="text-xs text-[#666666]">
                            {item.type || 'Gift'} · Qty {item.qty}
                          </div>
                        </div>
                        <div className="font-semibold text-[#1A1A1A] tabular-nums shrink-0">
                          {formatINR(item.price * item.qty)}
                        </div>
                      </div>
                      {item.customNote && (
                        <p className="text-xs text-[#444444] bg-[#FAFAFA] px-2.5 py-1.5 rounded">
                          Note: {item.customNote}
                        </p>
                      )}
                      {item.customNotes && item.customNotes.length > 0 && (
                        <div className="text-xs text-[#444444] bg-[#FAFAFA] px-2.5 py-1.5 rounded space-y-0.5">
                          {item.customNotes.map((nf, ni) => (
                            <div key={ni}>
                              <span className="font-semibold">{nf.label}:</span> {nf.value}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {selected.addons && selected.addons.length > 0 && (
                  <div className="pt-2 border-t border-[#F0F0F0] space-y-1">
                    <div className="text-xs font-semibold text-[#555555]">Add-Ons</div>
                    {selected.addons.map((a, i) => (
                      <div key={i} className="flex justify-between text-xs text-[#444444]">
                        <span>
                          {a.label || a.name} x{a.qty}
                        </span>
                        <span className="tabular-nums">{formatINR(a.price * a.qty)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#555555]">
                  <span>Subtotal</span>
                  <span>{formatINR(selected.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount</span>
                  <span>-{formatINR(selected.discount || 0)}</span>
                </div>
                <div className="flex justify-between font-bold text-[#1A1A1A] text-base pt-2 border-t border-[#EFEFEF]">
                  <span>Total</span>
                  <span>{formatINR(selected.total)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
