import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import {
  deleteCouponAdmin,
  saveCouponAdmin,
  saveSiteCategoriesConfig,
  saveSiteStoreConfig,
} from '../../lib/adminApi';
import { formatINR } from '../../lib/slug';
import { uploadCategoryIcon } from '../../lib/supabase';
import type { CategoryItem, CouponRecord, SiteStoreConfig } from '../../types/store';

interface AdminCouponsTabProps {
  adminUid: string;
  coupons: CouponRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminCouponsTab({ adminUid, coupons, loading, onRefresh, onNotify }: AdminCouponsTabProps) {
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrder, setMinOrder] = useState('499');
  const [maxDiscount, setMaxDiscount] = useState('250');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCouponAdmin(adminUid, {
        code: code.trim().toUpperCase(),
        title: title.trim(),
        discount_type: discountType,
        discount_value: Number(discountValue) || 0,
        min_order: Number(minOrder) || 0,
        max_discount: discountType === 'percent' ? Number(maxDiscount) || 0 : 0,
        active: true,
      });
      onNotify(`Saved coupon ${code.trim().toUpperCase()}`);
      setCode('');
      setTitle('');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save coupon', true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (c: CouponRecord) => {
    try {
      await saveCouponAdmin(adminUid, { ...c, active: !c.active });
      onNotify(`${c.code} ${c.active ? 'paused' : 'activated'}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update coupon', true);
    }
  };

  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);

  const handleDelete = async (c: CouponRecord) => {
    try {
      await deleteCouponAdmin(c.code);
      setConfirmDeleteCode(null);
      onNotify(`Deleted coupon ${c.code}`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete coupon', true);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#1A1A1A]">Create / Update Coupon</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Coupon Code</span>
            <input
              required
              value={code}
              maxLength={24}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              placeholder="WELCOME10"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-medium text-[#555555]">Offer Description</span>
            <input
              required
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="10% off on your first personalised gift"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Type</span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percent' | 'flat')}
              className="w-full h-10 px-3 text-sm bg-white border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            >
              <option value="percent">Percentage (%)</option>
              <option value="flat">Flat Amount (₹)</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">
              Value ({discountType === 'percent' ? '%' : '₹'})
            </span>
            <input
              required
              type="number"
              min="1"
              max={discountType === 'percent' ? 90 : 100000}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Min Order (₹)</span>
            <input
              type="number"
              min="0"
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3">
          {discountType === 'percent' ? (
            <label className="block space-y-1 w-48">
              <span className="text-xs font-medium text-[#555555]">Max Discount Cap (₹)</span>
              <input
                type="number"
                min="0"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
              />
            </label>
          ) : (
            <div />
          )}
          <button
            type="submit"
            disabled={saving}
            className="h-10 inline-flex items-center gap-1.5 px-5 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Coupon'}</span>
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#E8E8E8] rounded-xl divide-y divide-[#F0F0F0]">
        {loading ? (
          <div className="p-6 text-sm text-[#666666]">Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#666666]">No coupons created yet.</div>
        ) : (
          coupons.map((c) => (
            <div key={c.code} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#1A1A1A] tabular-nums">{c.code}</div>
                <div className="text-xs text-[#555555]">
                  {c.title} · {c.discount_type === 'percent' ? `${c.discount_value}% off` : `${formatINR(c.discount_value)} off`} · Min {formatINR(c.min_order)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-xs font-semibold ${c.active ? 'text-[#15803D]' : 'text-[#666666]'}`}>
                  {c.active ? 'Active' : 'Paused'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleToggle(c)}
                  className="w-8 h-8 rounded-lg hover:bg-[#F2F2F2] flex items-center justify-center text-[#444444]"
                  title={c.active ? 'Pause coupon' : 'Activate coupon'}
                >
                  {c.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                {confirmDeleteCode === c.code ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDelete(c)}
                      className="h-7 px-2 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCode(null)}
                      className="h-7 px-2 rounded-md border border-[#E2E2E2] text-[11px] font-semibold text-[#555555]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCode(c.code)}
                    className="w-8 h-8 rounded-lg hover:bg-[#FFF2F2] flex items-center justify-center text-[#DC2626]"
                    title="Delete coupon"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface AdminCategoriesTabProps {
  adminUid: string;
  initialCategories: CategoryItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminCategoriesTab({
  adminUid,
  initialCategories,
  onRefresh,
  onNotify,
}: AdminCategoriesTabProps) {
  const [items, setItems] = useState<CategoryItem[]>(initialCategories);
  const [newType, setNewType] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  useEffect(() => {
    setItems(initialCategories);
  }, [initialCategories]);

  const handleUploadNewIcon = async (file: File | null) => {
    if (!file) return;
    setUploadingKey('new');
    try {
      const publicUrl = await uploadCategoryIcon(file);
      setNewIcon(publicUrl);
      onNotify('Category icon uploaded');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Icon upload failed', true);
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadRowIcon = async (idx: number, file: File | null) => {
    if (!file) return;
    setUploadingKey(`row-${idx}`);
    try {
      const publicUrl = await uploadCategoryIcon(file);
      setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, icon_url: publicUrl } : item)));
      onNotify('Icon uploaded — click Save Categories to publish');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Icon upload failed', true);
    } finally {
      setUploadingKey(null);
    }
  };

  const addCategory = () => {
    const type = newType.trim();
    if (!type) return;
    setItems([
      ...items,
      {
        type,
        label: newLabel.trim() || type,
        icon_url: newIcon.trim() || null,
        active: true,
        sort_order: items.length,
      },
    ]);
    setNewType('');
    setNewLabel('');
    setNewIcon('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSiteCategoriesConfig(adminUid, items);
      onNotify('Categories saved to storefront');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save categories', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1A1A1A]">Add Category</h3>
          <span className="text-[11px] font-medium text-[#666666]">
            Icon size: <strong>512 × 512 px</strong> (1:1 Transparent PNG, under 100 KB · displays at 84 × 84 px, no border)
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            placeholder="Internal type (e.g. Cushion)"
            className="h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
          />
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Display label (e.g. Cushions)"
            className="h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
          />
          <div className="flex items-center gap-2">
            <label className="h-10 px-3.5 inline-flex items-center gap-1.5 rounded-lg border border-[#DDDDDD] bg-[#FAFAFA] hover:bg-[#FFF2F2] hover:border-[#E60023] text-xs font-semibold text-[#1A1A1A] cursor-pointer shrink-0 transition-colors">
              {uploadingKey === 'new' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E60023]" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-[#E60023]" />
              )}
              <span>{uploadingKey === 'new' ? 'Uploading...' : 'Upload PNG'}</span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg"
                className="hidden"
                disabled={uploadingKey !== null}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  e.target.value = '';
                  void handleUploadNewIcon(file);
                }}
              />
            </label>
            <input
              value={newIcon}
              onChange={(e) => setNewIcon(e.target.value)}
              placeholder="or paste PNG URL"
              className="h-10 flex-1 min-w-0 px-3 text-xs border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </div>
        </div>
        {newIcon && (
          <div className="flex items-center gap-2.5 pt-1">
            <div className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center bg-[#FAFAFA] shrink-0">
              <img src={newIcon} alt="Preview" referrerPolicy="no-referrer" className="w-full h-full object-contain" />
            </div>
            <span className="text-xs text-[#666666] truncate flex-1">Ready to add with transparent PNG preview</span>
            <button
              type="button"
              onClick={() => setNewIcon('')}
              className="text-xs font-medium text-[#DC2626] hover:underline"
            >
              Clear
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={addCategory}
          className="h-9 inline-flex items-center gap-1.5 px-4 bg-[#1A1A1A] hover:bg-black text-white text-xs font-semibold rounded-lg"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add to List</span>
        </button>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl divide-y divide-[#F0F0F0]">
        {items.map((cat, idx) => (
          <div key={`${cat.type}-${idx}`} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-[10px] font-semibold text-[#777777] bg-[#FAFAFA]">
                {cat.icon_url ? (
                  <img src={cat.icon_url} alt={cat.label} referrerPolicy="no-referrer" className="w-full h-full object-contain" />
                ) : (
                  cat.label.slice(0, 2).toUpperCase()
                )}
              </div>
              <input
                value={cat.label}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...next[idx], label: e.target.value };
                  setItems(next);
                }}
                className="h-9 px-2.5 text-sm font-medium border border-[#E2E2E2] rounded-lg w-36 focus:outline-none focus:border-[#E60023]"
              />
              <label className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E2E2E2] bg-[#FAFAFA] hover:bg-[#FFF2F2] hover:border-[#E60023] text-xs font-semibold text-[#1A1A1A] cursor-pointer shrink-0 transition-colors">
                {uploadingKey === `row-${idx}` ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E60023]" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#E60023]" />
                )}
                <span>{uploadingKey === `row-${idx}` ? 'Uploading...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  disabled={uploadingKey !== null}
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = '';
                    void handleUploadRowIcon(idx, file);
                  }}
                />
              </label>
              <div className="relative flex items-center">
                <input
                  value={cat.icon_url || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], icon_url: e.target.value.trim() || null };
                    setItems(next);
                  }}
                  placeholder="or paste PNG URL"
                  className="h-9 pl-2.5 pr-7 text-xs border border-[#E2E2E2] rounded-lg w-44 focus:outline-none focus:border-[#E60023]"
                />
                {cat.icon_url && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...items];
                      next[idx] = { ...next[idx], icon_url: null };
                      setItems(next);
                    }}
                    title="Clear icon"
                    className="absolute right-1.5 w-5 h-5 rounded hover:bg-[#F2F2F2] flex items-center justify-center text-[#888888]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <span className="text-xs text-[#666666]">Type: {cat.type}</span>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={cat.active !== false}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], active: e.target.checked };
                    setItems(next);
                  }}
                  className="w-4 h-4 accent-[#E60023]"
                />
                <span>Active</span>
              </label>
              <button
                type="button"
                onClick={() => setItems(items.filter((_, i) => i !== idx))}
                className="w-8 h-8 rounded-lg hover:bg-[#FFF2F2] text-[#DC2626] flex items-center justify-center"
                title="Remove category"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="h-10 px-6 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
        >
          {saving ? 'Saving...' : 'Save Categories'}
        </button>
      </div>
    </div>
  );
}

interface AdminSettingsTabProps {
  adminUid: string;
  initialConfig: SiteStoreConfig;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminSettingsTab({ adminUid, initialConfig, onRefresh, onNotify }: AdminSettingsTabProps) {
  const [form, setForm] = useState<SiteStoreConfig>(initialConfig);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(initialConfig);
  }, [initialConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteStoreConfig(adminUid, form);
      onNotify('Store settings saved');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#1A1A1A]">Top Announcement Bar</h3>
            <p className="text-xs text-[#666666]">Shown above the storefront header when enabled.</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.announcement_active}
              onChange={(e) => setForm({ ...form, announcement_active: e.target.checked })}
              className="w-4 h-4 accent-[#E60023]"
            />
            <span>Active</span>
          </label>
        </div>
        <input
          maxLength={200}
          value={form.announcement_text}
          onChange={(e) => setForm({ ...form, announcement_text: e.target.value })}
          placeholder="Free Pan-India delivery on all personalised gifts · Dispatch via Ekart"
          className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
        />
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#1A1A1A]">Shipping & Support Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Pickup Pincode</span>
            <input
              maxLength={6}
              value={form.pickup_pincode}
              onChange={(e) => setForm({ ...form, pickup_pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              placeholder="121013"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Preferred Courier</span>
            <input
              maxLength={40}
              value={form.preferred_courier}
              onChange={(e) => setForm({ ...form, preferred_courier: e.target.value })}
              placeholder="Ekart"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Support Phone</span>
            <input
              maxLength={25}
              value={form.support_phone}
              onChange={(e) => setForm({ ...form, support_phone: e.target.value })}
              placeholder="+91-70614-59730"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#555555]">Support Email</span>
            <input
              type="email"
              maxLength={160}
              value={form.support_email}
              onChange={(e) => setForm({ ...form, support_email: e.target.value })}
              placeholder="v8xmedia@gmail.com"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </label>
          <label className="block space-y-1 sm:col-span-2">
            <span className="text-xs font-medium text-[#555555]">Free Delivery Label</span>
            <input
              maxLength={80}
              value={form.free_delivery_label}
              onChange={(e) => setForm({ ...form, free_delivery_label: e.target.value })}
              placeholder="Free Pan-India Delivery"
              className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </label>
        </div>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#1A1A1A]">Maintenance Notice</h3>
            <p className="text-xs text-[#666666]">Displays a notice banner across the storefront when enabled.</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={form.maintenance_mode}
              onChange={(e) => setForm({ ...form, maintenance_mode: e.target.checked })}
              className="w-4 h-4 accent-[#E60023]"
            />
            <span>Enable</span>
          </label>
        </div>
        <input
          maxLength={300}
          value={form.maintenance_message}
          onChange={(e) => setForm({ ...form, maintenance_message: e.target.value })}
          placeholder="We are updating our gift catalog. Orders continue normally."
          className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="h-10 px-6 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
