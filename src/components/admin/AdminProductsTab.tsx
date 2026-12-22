import { useMemo, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { deleteAdminProduct, saveAdminProduct } from '../../lib/adminApi';
import { formatINR } from '../../lib/slug';
import type { AdminProductOverride, CategoryItem, Product } from '../../types/store';

interface AdminProductsTabProps {
  adminUid: string;
  baseProducts: Product[];
  adminOverrides: AdminProductOverride[];
  categories: CategoryItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface ProductFormState {
  id: string;
  name: string;
  type: string;
  price: string;
  mrp: string;
  image_url: string;
  description: string;
  product_badge: string;
  custom_tag_label: string;
  weight_grams: string;
  customisation_fee: string;
  tags: string;
  best: boolean;
  customisable: boolean;
  active: boolean;
  highlight: boolean;
  photo_upload_enabled: boolean;
  photo_upload_max: string;
  note_enabled: boolean;
  note_fields: string;
}

const EMPTY_FORM: ProductFormState = {
  id: '',
  name: '',
  type: 'Keychain',
  price: '',
  mrp: '',
  image_url: '',
  description: '',
  product_badge: '',
  custom_tag_label: '',
  weight_grams: '250',
  customisation_fee: '150',
  tags: '',
  best: false,
  customisable: false,
  active: true,
  highlight: false,
  photo_upload_enabled: false,
  photo_upload_max: '1',
  note_enabled: false,
  note_fields: '',
};

export function AdminProductsTab({
  adminUid,
  baseProducts,
  adminOverrides,
  categories,
  onRefresh,
  onNotify,
}: AdminProductsTabProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [editing, setEditing] = useState<ProductFormState | null>(null);
  const [editingExistingOverride, setEditingExistingOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  const overrideMap = useMemo(() => {
    const map = new Map<string, AdminProductOverride>();
    adminOverrides.forEach((o) => map.set(o.id, o));
    return map;
  }, [adminOverrides]);

  const rows = useMemo(() => {
    const list: { product: Product; active: boolean; source: 'supabase' | 'override' | 'custom' }[] = [];
    const seen = new Set<string>();

    for (const p of baseProducts) {
      seen.add(p.id);
      const ov = overrideMap.get(p.id);
      if (ov) {
        list.push({
          product: {
            ...p,
            name: ov.name,
            type: ov.type,
            price: ov.price,
            mrp: ov.mrp,
            best: ov.best,
            customisable: ov.customisable,
            highlight: ov.highlight,
            image_url: ov.image_url || p.image_url,
            product_badge: ov.product_badge,
            custom_tag_label: ov.custom_tag_label,
            description: ov.description,
            customisation_fee: ov.customisation_fee,
            weight_grams: ov.weight_grams,
            photo_upload_enabled: ov.photo_upload_enabled,
            photo_upload_max: ov.photo_upload_max,
            note_enabled: ov.note_enabled,
            note_fields: ov.note_fields,
            tags: ov.tags,
          },
          active: ov.active,
          source: 'override',
        });
      } else {
        list.push({ product: p, active: true, source: 'supabase' });
      }
    }

    for (const ov of adminOverrides) {
      if (!seen.has(ov.id)) {
        list.unshift({
          product: {
            id: ov.id,
            name: ov.name,
            type: ov.type,
            price: ov.price,
            mrp: ov.mrp,
            best: ov.best,
            customisable: ov.customisable,
            highlight: ov.highlight,
            image_url: ov.image_url || null,
            product_badge: ov.product_badge || '',
            custom_tag_label: ov.custom_tag_label || '',
            description: ov.description || '',
            customisation_fee: ov.customisation_fee ?? null,
            weight_grams: ov.weight_grams || 250,
            photo_upload_enabled: ov.photo_upload_enabled,
            photo_upload_max: ov.photo_upload_max || 1,
            note_enabled: ov.note_enabled,
            note_fields: ov.note_fields || [],
            tags: ov.tags || [],
          },
          active: ov.active,
          source: 'custom',
        });
      }
    }

    const q = search.trim().toLowerCase();
    return list.filter(({ product }) => {
      if (catFilter !== 'All' && product.type !== catFilter) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.id.toLowerCase().includes(q) ||
        product.type.toLowerCase().includes(q) ||
        (product.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [adminOverrides, baseProducts, catFilter, overrideMap, search]);

  const openCreate = () => {
    setEditingExistingOverride(false);
    setEditing({
      ...EMPTY_FORM,
      id: `js-${Date.now().toString(36)}`,
      type: categories[0]?.type || 'Keychain',
    });
  };

  const openEdit = (product: Product, active: boolean, hasOverride: boolean) => {
    setEditingExistingOverride(hasOverride);
    setEditing({
      id: product.id,
      name: product.name,
      type: product.type,
      price: String(product.price),
      mrp: String(product.mrp || product.price),
      image_url: product.image_url || '',
      description: product.description || '',
      product_badge: product.product_badge || '',
      custom_tag_label: product.custom_tag_label || '',
      weight_grams: String(product.weight_grams || 250),
      customisation_fee: String(product.customisation_fee ?? 150),
      tags: (product.tags || []).join(', '),
      best: Boolean(product.best),
      customisable: Boolean(product.customisable),
      active,
      highlight: Boolean(product.highlight),
      photo_upload_enabled: Boolean(product.photo_upload_enabled),
      photo_upload_max: String(product.photo_upload_max || 1),
      note_enabled: Boolean(product.note_enabled),
      note_fields: (product.note_fields || []).join(', '),
    });
  };

  const handleToggleVisibility = async (product: Product, currentActive: boolean) => {
    try {
      await saveAdminProduct(adminUid, {
        id: product.id,
        name: product.name,
        type: product.type,
        price: product.price,
        mrp: product.mrp || product.price,
        best: product.best,
        customisable: product.customisable,
        active: !currentActive,
        highlight: Boolean(product.highlight),
        image_url: product.image_url || '',
        product_badge: product.product_badge || '',
        custom_tag_label: product.custom_tag_label || '',
        description: product.description || '',
        customisation_fee: product.customisation_fee ?? 0,
        weight_grams: product.weight_grams || 250,
        photo_upload_enabled: Boolean(product.photo_upload_enabled),
        photo_upload_max: product.photo_upload_max || 1,
        note_enabled: Boolean(product.note_enabled),
        note_fields: product.note_fields || [],
        tags: product.tags || [],
      });
      onNotify(currentActive ? `Hidden "${product.name}" from store` : `Restored "${product.name}"`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update product visibility', true);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await saveAdminProduct(adminUid, {
        id: editing.id.trim(),
        name: editing.name.trim(),
        type: editing.type.trim(),
        price: Number(editing.price) || 0,
        mrp: Number(editing.mrp) || Number(editing.price) || 0,
        image_url: editing.image_url.trim(),
        description: editing.description.trim(),
        product_badge: editing.product_badge.trim(),
        custom_tag_label: editing.custom_tag_label.trim(),
        weight_grams: Number(editing.weight_grams) || 250,
        customisation_fee: Number(editing.customisation_fee) || 0,
        tags: editing.tags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        best: editing.best,
        customisable: editing.customisable,
        active: editing.active,
        highlight: editing.highlight,
        photo_upload_enabled: editing.photo_upload_enabled,
        photo_upload_max: Math.max(1, Math.min(10, Number(editing.photo_upload_max) || 1)),
        note_enabled: editing.note_enabled,
        note_fields: editing.note_fields
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onNotify(`Saved "${editing.name.trim()}"`);
      setEditing(null);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save product', true);
    } finally {
      setSaving(false);
    }
  };

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDeleteOverride = async (id: string, name: string) => {
    try {
      await deleteAdminProduct(id);
      setConfirmDeleteId(null);
      onNotify(`Removed "${name}"`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove product', true);
    }
  };

  const categoryChoices = useMemo(() => {
    const set = new Set<string>(categories.map((c) => c.type));
    baseProducts.forEach((p) => set.add(p.type));
    return Array.from(set).sort();
  }, [baseProducts, categories]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products, IDs or tags"
              className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-10 px-3 text-xs font-semibold bg-white border border-[#E2E2E2] rounded-lg focus:outline-none focus:border-[#E60023]"
          >
            <option value="All">All Categories</option>
            {categoryChoices.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="h-10 inline-flex items-center justify-center gap-1.5 px-4 bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#EFEFEF] bg-[#FAFAFA] text-xs font-semibold text-[#555555]">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Price / MRP</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Visibility</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-sm text-[#666666]">
                    No products found.
                  </td>
                </tr>
              ) : (
                rows.map(({ product, active, source }) => (
                  <tr key={product.id} className={`hover:bg-[#FAFAFA] transition-colors ${!active ? 'opacity-60' : ''}`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#F5F5F5] border border-[#EFEFEF] overflow-hidden shrink-0 flex items-center justify-center text-[10px] text-[#777777]">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            'IMG'
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1A1A1A] truncate max-w-[260px]">{product.name}</div>
                          <div className="text-[11px] text-[#666666] tabular-nums">
                            {product.id}
                            {product.best ? ' · Bestseller' : ''}
                            {product.customisable ? ' · Customisable' : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#444444]">{product.type}</td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span className="font-semibold text-[#1A1A1A]">{formatINR(product.price)}</span>
                      {product.mrp > product.price && (
                        <span className="text-xs text-[#777777] line-through ml-1.5">{formatINR(product.mrp)}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#555555]">
                      {source === 'custom' ? 'Admin Added' : source === 'override' ? 'Edited' : 'Base Catalog'}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span className={active ? 'text-[#15803D]' : 'text-[#DC2626]'}>
                        {active ? 'Live' : 'Hidden'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(product, active, source !== 'supabase')}
                          title="Edit product"
                          className="w-8 h-8 rounded-md hover:bg-[#F0F0F0] flex items-center justify-center text-[#444444]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleVisibility(product, active)}
                          title={active ? 'Hide from store' : 'Show on store'}
                          className="w-8 h-8 rounded-md hover:bg-[#F0F0F0] flex items-center justify-center text-[#444444]"
                        >
                          {active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        {source !== 'supabase' && (
                          confirmDeleteId === product.id ? (
                            <div className="inline-flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                onClick={() => void handleDeleteOverride(product.id, product.name)}
                                className="h-7 px-2 rounded-md bg-[#DC2626] text-white text-[11px] font-semibold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 px-2 rounded-md border border-[#E2E2E2] text-[11px] font-semibold text-[#555555]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              title={source === 'custom' ? 'Delete product' : 'Revert to base catalog'}
                              className="w-8 h-8 rounded-md hover:bg-[#FFF2F2] flex items-center justify-center text-[#DC2626]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
          onClick={() => setEditing(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Edit Product"
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-xl border border-[#E8E8E8] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A1A1A]">
                {editingExistingOverride ? 'Edit Product' : 'Add / Override Product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg hover:bg-[#F5F5F5] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Product ID</span>
                  <input
                    required
                    value={editing.id}
                    disabled={editingExistingOverride}
                    onChange={(e) => setEditing({ ...editing, id: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg disabled:bg-[#F5F5F5] tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Category</span>
                  <input
                    required
                    list="admin-cat-options"
                    value={editing.type}
                    onChange={(e) => setEditing({ ...editing, type: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                  />
                  <datalist id="admin-cat-options">
                    {categoryChoices.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#555555]">Product Name</span>
                <input
                  required
                  maxLength={120}
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                />
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Price (₹)</span>
                  <input
                    required
                    type="number"
                    min="0"
                    value={editing.price}
                    onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">MRP (₹)</span>
                  <input
                    required
                    type="number"
                    min="0"
                    value={editing.mrp}
                    onChange={(e) => setEditing({ ...editing, mrp: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Weight (g)</span>
                  <input
                    type="number"
                    min="1"
                    value={editing.weight_grams}
                    onChange={(e) => setEditing({ ...editing, weight_grams: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Custom Fee (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={editing.customisation_fee}
                    onChange={(e) => setEditing({ ...editing, customisation_fee: e.target.value })}
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums focus:outline-none focus:border-[#E60023]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#555555]">Image URL (https://)</span>
                <input
                  type="url"
                  maxLength={600}
                  value={editing.image_url}
                  onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#555555]">Description</span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full p-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Tags (comma-separated)</span>
                  <input
                    value={editing.tags}
                    onChange={(e) => setEditing({ ...editing, tags: e.target.value })}
                    placeholder="birthday, rakhi, sister, love"
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Badge Key (optional)</span>
                  <input
                    maxLength={40}
                    value={editing.product_badge}
                    onChange={(e) => setEditing({ ...editing, product_badge: e.target.value })}
                    placeholder="trending, new, limited"
                    className="w-full h-10 px-3 text-sm border border-[#DDDDDD] rounded-lg focus:outline-none focus:border-[#E60023]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
                {[
                  { key: 'active', label: 'Visible on Store' },
                  { key: 'best', label: 'Bestseller' },
                  { key: 'highlight', label: 'Highlight' },
                  { key: 'customisable', label: 'Customisable' },
                  { key: 'photo_upload_enabled', label: 'Photo Upload' },
                  { key: 'note_enabled', label: 'Note Fields' },
                ].map(({ key, label }) => (
                  <label key={key} className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(editing[key as keyof ProductFormState])}
                      onChange={(e) => setEditing({ ...editing, [key]: e.target.checked })}
                      className="w-4 h-4 accent-[#E60023]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {editing.photo_upload_enabled && (
                <label className="block space-y-1 max-w-[160px]">
                  <span className="text-xs font-medium text-[#555555]">Max Photos (1–10)</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={editing.photo_upload_max}
                    onChange={(e) => setEditing({ ...editing, photo_upload_max: e.target.value })}
                    className="w-full h-9 px-3 text-sm border border-[#DDDDDD] rounded-lg tabular-nums"
                  />
                </label>
              )}

              {editing.note_enabled && (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#555555]">Note Field Labels (comma-separated)</span>
                  <input
                    value={editing.note_fields}
                    onChange={(e) => setEditing({ ...editing, note_fields: e.target.value })}
                    placeholder="Name on Mug, Gift Message"
                    className="w-full h-9 px-3 text-sm border border-[#DDDDDD] rounded-lg"
                  />
                </label>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex items-center justify-end gap-2 bg-[#FAFAFA]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-4 text-sm font-semibold text-[#555555] hover:bg-[#EFEFEF] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-5 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
