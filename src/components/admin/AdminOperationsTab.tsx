import { useMemo, useState } from 'react';
import { Download, Search, Star, Trash2, X } from 'lucide-react';
import { deleteReviewAdmin, updateTicketAdmin } from '../../lib/adminApi';
import { formatINR } from '../../lib/slug';
import type { Order, Product, ProductReview, SupportTicket } from '../../types/store';

interface AdminTicketsTabProps {
  tickets: SupportTicket[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const TICKET_STATUSES = ['open', 'in_progress', 'resolved'] as const;

export function AdminTicketsTab({ tickets, loading, onRefresh, onNotify }: AdminTicketsTabProps) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<SupportTicket | null>(null);
  const [draftStatus, setDraftStatus] = useState<(typeof TICKET_STATUSES)[number]>('open');
  const [draftReply, setDraftReply] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (filter !== 'all' && t.status !== filter) return false;
      if (!q) return true;
      return (
        t.customer_name.toLowerCase().includes(q) ||
        t.customer_phone.includes(q) ||
        (t.order_ref || '').toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q)
      );
    });
  }, [filter, search, tickets]);

  const openTicket = (t: SupportTicket) => {
    setActive(t);
    setDraftStatus(
      TICKET_STATUSES.includes(t.status as (typeof TICKET_STATUSES)[number])
        ? (t.status as (typeof TICKET_STATUSES)[number])
        : 'open'
    );
    setDraftReply(t.admin_reply || '');
  };

  const handleSave = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await updateTicketAdmin(active.id, { status: draftStatus, adminReply: draftReply });
      onNotify('Ticket updated');
      setActive(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update ticket', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, order ref or message"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#F2F2F3] rounded-lg">
          {(['all', ...TICKET_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 transition-colors ${
                filter === st ? 'bg-white text-[#1A1A1A] shadow-xs' : 'text-[#555555] hover:text-[#1A1A1A]'
              }`}
            >
              {st === 'in_progress' ? 'In Progress' : st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl divide-y divide-[#F0F0F0]">
        {loading ? (
          <div className="p-6 text-sm text-[#666666]">Loading tickets...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#666666]">No support tickets found.</div>
        ) : (
          filtered.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => openTicket(t)}
              className="w-full text-left px-5 py-4 hover:bg-[#FAFAFA] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#666666]">
                  <span className="font-semibold text-[#1A1A1A] text-sm">{t.customer_name}</span>
                  <span>·</span>
                  <span>{t.issue_type}</span>
                  {t.order_ref ? (
                    <>
                      <span>·</span>
                      <span className="tabular-nums">Ref {t.order_ref}</span>
                    </>
                  ) : null}
                  <span>·</span>
                  <span className="tabular-nums">{new Date(t.created_at).toLocaleDateString('en-IN')}</span>
                </div>
                <p className="text-sm text-[#444444] truncate max-w-2xl">{t.message}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span
                  className={`text-xs font-semibold ${
                    t.status === 'resolved'
                      ? 'text-[#15803D]'
                      : t.status === 'in_progress'
                        ? 'text-[#B45309]'
                        : 'text-[#E60023]'
                  }`}
                >
                  {t.status === 'in_progress' ? 'In Progress' : t.status.charAt(0).toUpperCase() + t.status.slice(1)}
                </span>
                <span className="text-xs font-semibold text-[#1A1A1A] underline-offset-2 hover:underline">Reply</span>
              </div>
            </button>
          ))
        )}
      </div>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
          onClick={() => setActive(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-xl border border-[#E8E8E8] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1A1A1A]">{active.customer_name}</h3>
                <p className="text-xs text-[#666666] tabular-nums">
                  {active.customer_phone} · {active.issue_type}
                  {active.order_ref ? ` · Ref ${active.order_ref}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActive(null)}
                aria-label="Close ticket modal"
                className="w-8 h-8 rounded-lg hover:bg-[#F5F5F5] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-lg bg-[#FAFAFA] border border-[#EFEFEF] text-sm text-[#333333] whitespace-pre-wrap">
                {active.message}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#555555]">Status</span>
                <select
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as (typeof TICKET_STATUSES)[number])}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#555555]">Admin Reply (visible to customer)</span>
                <textarea
                  rows={4}
                  maxLength={1500}
                  value={draftReply}
                  onChange={(e) => setDraftReply(e.target.value)}
                  placeholder="Write your update or resolution message..."
                  className="w-full p-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  className="h-9 px-4 text-sm font-semibold text-[#555555] hover:bg-[#F2F2F2] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={saving}
                  className="h-9 px-5 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
                >
                  {saving ? 'Saving...' : 'Save Reply'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminReviewsTabProps {
  reviews: ProductReview[];
  products: Product[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminReviewsTab({ reviews, products, loading, onRefresh, onNotify }: AdminReviewsTabProps) {
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const productMap = useMemo(() => {
    const m = new Map<string, string>();
    products.forEach((p) => m.set(p.id, p.name));
    return m;
  }, [products]);

  const filtered = useMemo(() => {
    if (ratingFilter === 'all') return reviews;
    return reviews.filter((r) => Math.round(r.rating) === Number(ratingFilter));
  }, [ratingFilter, reviews]);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDelete = async (review: ProductReview) => {
    try {
      await deleteReviewAdmin(review.id);
      setConfirmDeleteId(null);
      onNotify('Review deleted');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete review', true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#555555] tabular-nums">Showing latest {filtered.length} reviews (max 50 loaded)</p>
        <select
          value={ratingFilter}
          onChange={(e) => setRatingFilter(e.target.value)}
          aria-label="Filter by star rating"
          className="h-9 px-3 text-xs font-semibold bg-white border border-[#E2E2E2] rounded-lg"
        >
          <option value="all">All Ratings</option>
          {[5, 4, 3, 2, 1].map((s) => (
            <option key={s} value={String(s)}>
              {s} Stars
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl divide-y divide-[#F0F0F0]">
        {loading ? (
          <div className="p-6 text-sm text-[#666666]">Loading reviews...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#666666]">No reviews found.</div>
        ) : (
          filtered.map((r) => (
            <div key={r.id} className="px-5 py-4 flex items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#666666]">
                  <span className="inline-flex items-center gap-0.5 font-bold text-[#B45309] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {r.rating}.0
                  </span>
                  <span>·</span>
                  <span className="font-semibold text-[#1A1A1A]">{r.reviewer_name}</span>
                  <span>·</span>
                  <span className="truncate max-w-[220px]">{productMap.get(r.product_id) || r.product_id}</span>
                  <span>·</span>
                  <span className="tabular-nums">{new Date(r.created_at).toLocaleDateString('en-IN')}</span>
                </div>
                <div className="text-sm font-semibold text-[#1A1A1A]">{r.title}</div>
                <p className="text-sm text-[#444444]">{r.comment}</p>
              </div>
              {confirmDeleteId === r.id ? (
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDelete(r)}
                    className="h-8 px-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="h-8 px-2.5 rounded-lg border border-[#E2E2E2] text-xs font-semibold text-[#555555]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(r.id)}
                  title="Delete review"
                  className="w-8 h-8 rounded-lg hover:bg-[#FFF2F2] text-[#DC2626] flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface AdminCustomersTabProps {
  orders: Order[];
  tickets: SupportTicket[];
}

export function AdminCustomersTab({ orders, tickets }: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');

  const customers = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        phone: string;
        email: string;
        city: string;
        pincode: string;
        ordersCount: number;
        totalSpend: number;
        ticketsCount: number;
        lastActive: string;
      }
    >();

    for (const o of orders) {
      const key = o.customer_phone || o.customer_email || o.customer_id || o.id;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: o.customer_name,
          phone: o.customer_phone,
          email: o.customer_email || '',
          city: o.customer_city,
          pincode: o.customer_pincode,
          ordersCount: 1,
          totalSpend: o.payment_status === 'paid' ? o.total : 0,
          ticketsCount: 0,
          lastActive: o.created_at,
        });
      } else {
        existing.ordersCount += 1;
        if (o.payment_status === 'paid') existing.totalSpend += o.total;
        if (new Date(o.created_at) > new Date(existing.lastActive)) {
          existing.lastActive = o.created_at;
        }
      }
    }

    for (const t of tickets) {
      const key = t.customer_phone || t.customer_email || t.customer_id || t.id;
      const existing = map.get(key);
      if (existing) {
        existing.ticketsCount += 1;
      } else {
        map.set(key, {
          key,
          name: t.customer_name,
          phone: t.customer_phone,
          email: t.customer_email || '',
          city: '—',
          pincode: '—',
          ordersCount: 0,
          totalSpend: 0,
          ticketsCount: 1,
          lastActive: t.created_at,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }, [orders, search, tickets]);

  const exportCsv = () => {
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      'Name,Phone,Email,City,Pincode,Orders,Paid Spend INR,Tickets',
      ...customers.map((c) =>
        [c.name, c.phone, c.email, c.city, c.pincode, c.ordersCount, Math.round(c.totalSpend), c.ticketsCount]
          .map(esc)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jagashilp-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer name, phone, email or city"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
          />
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={customers.length === 0}
          className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold border border-[#E2E2E2] bg-white hover:bg-[#FAFAFA] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-xs font-semibold text-[#555555]">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Paid Spend</th>
                <th className="py-3 px-4 text-right">Tickets</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-sm text-[#666666]">
                    No customer records yet. Orders and tickets will populate this directory automatically.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.key} className="hover:bg-[#FAFAFA]">
                    <td className="py-3 px-4 font-semibold text-[#1A1A1A]">{c.name}</td>
                    <td className="py-3 px-4 tabular-nums text-[#555555]">
                      <div>{c.phone}</div>
                      {c.email && <div className="text-[11px]">{c.email}</div>}
                    </td>
                    <td className="py-3 px-4 text-[#555555] tabular-nums">
                      {c.city}
                      {c.pincode !== '—' ? ` · ${c.pincode}` : ''}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{c.ordersCount}</td>
                    <td className="py-3 px-4 text-right font-semibold text-[#1A1A1A] tabular-nums">
                      {formatINR(c.totalSpend)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">{c.ticketsCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
