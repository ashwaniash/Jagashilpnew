import { useEffect, useState } from 'react';
import { Check, ImagePlus, Minus, Plus, Upload } from 'lucide-react';
import {
  CUSTOM_HAMPER_PRICE,
  CUSTOMISATION_FEE,
  CUSTOMISE_ITEMS,
  MAKE_HAMPER_PRICE,
  STYLES,
} from '../data/constants';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/slug';
import { DrawerShell } from './DrawerShell';
import { ProductImage } from './ProductImage';

export function HamperCustomiseDrawers() {
  const {
    products,
    siteImages,
    activeDrawer,
    closeDrawer,
    hamperMode,
    customiseType,
    addCustomLineItem,
    showToast,
  } = useStore();

  // Hamper builder state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hamperError, setHamperError] = useState<string | null>(null);

  // Generic customise drawer state
  const [custQty, setCustQty] = useState(1);
  const [custStyle, setCustStyle] = useState<string | null>(null);
  const [custPhoto, setCustPhoto] = useState<string | null>(null);
  const [custNote, setCustNote] = useState('');
  const [custError, setCustError] = useState<string | null>(null);

  useEffect(() => {
    if (activeDrawer === 'hamper') {
      setSelectedIds([]);
      setHamperError(null);
    }
    if (activeDrawer === 'customise') {
      setCustQty(1);
      setCustStyle(null);
      setCustPhoto(null);
      setCustNote('');
      setCustError(null);
    }
  }, [activeDrawer, hamperMode, customiseType]);

  const hamperPrice = hamperMode === 'ready' ? MAKE_HAMPER_PRICE : CUSTOM_HAMPER_PRICE;

  const toggleHamperProduct = (id: string) => {
    setHamperError(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        setHamperError('You can pick exactly 3 products for a hamper.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleAddHamper = () => {
    if (selectedIds.length !== 3) {
      setHamperError('Please select 3 products first.');
      return;
    }
    const names = selectedIds
      .map((id) => products.find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(', ');
    addCustomLineItem({
      key: `hamper-${Date.now()}`,
      name: `${hamperMode === 'ready' ? 'Hamper: ' : 'Customised Hamper: '}${names}`,
      price: hamperPrice,
      type: 'Hamper',
      qty: 1,
    });
    showToast('Hamper added to cart');
  };

  const custItem = CUSTOMISE_ITEMS.find((c) => c.type === customiseType);
  const baseProd = products.find((p) => p.type === customiseType);
  const custUnitPrice = (baseProd?.price || 199) + CUSTOMISATION_FEE;

  const handleCustUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const validExt = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type) && !validExt) {
      setCustError('Please upload only JPG, JPEG, or PNG images.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCustError('File is too large. Maximum size is 10MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setCustPhoto(ev.target.result);
        setCustError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const canSaveCustom = Boolean(custPhoto && custStyle);

  const handleAddCustom = () => {
    if (!custPhoto) {
      setCustError('Please upload your photo first.');
      return;
    }
    if (!custStyle) {
      setCustError('Please pick an art style.');
      return;
    }
    addCustomLineItem({
      key: `cust-${Date.now()}`,
      name: `Custom ${customiseType} — ${custStyle}`,
      price: custUnitPrice,
      type: customiseType || 'Gift',
      qty: custQty,
      customNote: custNote.trim() || null,
      customPhotoDataUrl: custPhoto,
    });
  };

  return (
    <>
      {/* HAMPER BUILDER DRAWER */}
      <DrawerShell
        open={activeDrawer === 'hamper'}
        title={hamperMode === 'ready' ? 'Make Your Hamper' : 'Customised Hamper'}
        onClose={closeDrawer}
        footer={
          <div className="space-y-2.5">
            {hamperError && <p className="text-xs font-semibold text-[#AD081B]">{hamperError}</p>}
            <div className="flex justify-between text-sm font-bold text-[#1A1A1A] tabular-nums">
              <span>Hamper Price ({selectedIds.length}/3)</span>
              <span>{formatINR(hamperPrice)}</span>
            </div>
            <button
              type="button"
              onClick={handleAddHamper}
              className={`w-full py-3 rounded-xl text-sm font-bold transition-colors ${
                selectedIds.length === 3
                  ? 'bg-[#E60023] hover:bg-[#AD081B] text-white'
                  : 'bg-[#C8C8C8] text-white'
              }`}
            >
              Add Hamper to Cart
            </button>
          </div>
        }
      >
        <p className="text-xs text-[#666666] mb-3 leading-relaxed">
          {hamperMode === 'ready'
            ? `Pick any 3 ready-made products — packed together for flat ${formatINR(MAKE_HAMPER_PRICE)}.`
            : `Pick any 3 products — personalised with your custom print starting at ${formatINR(CUSTOM_HAMPER_PRICE)}.`}
        </p>
        <div className="text-xs font-bold text-[#E60023] mb-3 tabular-nums">
          {selectedIds.length} / 3 selected
        </div>
        <div className="space-y-2">
          {products.map((p) => {
            const selected = selectedIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggleHamperProduct(p.id)}
                className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left transition-colors ${
                  selected ? 'border-[#E60023] bg-[#FFF5F5]' : 'border-[#EFEFEF] hover:border-[#DCDCDC]'
                }`}
              >
                <ProductImage
                  src={p.image_url}
                  alt={p.name}
                  type={p.type}
                  compact
                  className="w-12 h-12 rounded-lg shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-[#1A1A1A] truncate">{p.name}</div>
                  <div className="text-[11px] text-[#666666] tabular-nums">
                    {p.type} · {formatINR(p.price)}
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                    selected ? 'bg-[#E60023] border-[#E60023] text-white' : 'border-[#CCCCCC]'
                  }`}
                >
                  {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </DrawerShell>

      {/* CUSTOMISE GENERIC PRODUCT DRAWER — styled like FNP Upload Modal */}
      <DrawerShell
        open={activeDrawer === 'customise'}
        title={`Add Personalised Details`}
        onClose={closeDrawer}
        footer={
          <div className="space-y-2.5">
            {custError && <p className="text-xs font-semibold text-[#AD081B]">{custError}</p>}
            <div className="flex justify-between text-sm font-bold text-[#1A1A1A] tabular-nums">
              <span>Custom {customiseType || 'Gift'} Total</span>
              <span>{formatINR(custUnitPrice * custQty)}</span>
            </div>
            <button
              type="button"
              onClick={handleAddCustom}
              className={`w-full py-3 rounded-xl text-sm font-bold transition-colors ${
                canSaveCustom
                  ? 'bg-[#E60023] hover:bg-[#AD081B] text-white'
                  : 'bg-[#C8C8C8] text-white hover:bg-[#B8B8B8]'
              }`}
            >
              Save &amp; Add to Cart
            </button>
          </div>
        }
      >
        <div className="space-y-5 text-sm">
          {custItem && (
            <div className="p-3 rounded-xl bg-[#FFF8F8] border border-[#F5D6DA] text-xs text-[#555555] leading-relaxed">
              <strong className="text-[#1A1A1A]">Custom {customiseType}:</strong> {custItem.desc}
            </div>
          )}

          {/* Upload Photo Card matching reference popup */}
          <div className="border border-[#EFEFEF] rounded-2xl p-4 space-y-3.5 text-center">
            <div className="mx-auto w-full max-w-[220px] aspect-square rounded-2xl bg-[#FDF2F2] border border-[#F8D7DA] flex flex-col items-center justify-center overflow-hidden">
              {custPhoto ? (
                <img src={custPhoto} alt="Uploaded preview" className="w-full h-full object-cover" />
              ) : (
                <ImagePlus className="w-16 h-16 text-[#C94A5A]" strokeWidth={1.35} />
              )}
            </div>
            <div className="text-xs text-[#666666] space-y-0.5">
              <p>
                <strong className="text-[#1A1A1A]">Format:</strong> Only JPG, JPEG, PNG
              </p>
              <p>
                <strong className="text-[#1A1A1A]">File Size:</strong> 100KB - 10MB
              </p>
            </div>
            <label className="w-full py-2.5 px-4 rounded-xl border-[1.5px] border-[#E60023] bg-white hover:bg-[#FFF2F2] text-[#E60023] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{custPhoto ? 'Change Photo' : 'Upload Photo'}</span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="hidden"
                onChange={handleCustUpload}
              />
            </label>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#1A1A1A]">Quantity</span>
            <div className="inline-flex items-center border border-[#DCDCDC] rounded-xl bg-[#FAFAFA]">
              <button
                type="button"
                onClick={() => setCustQty((q) => Math.max(1, q - 1))}
                className="p-2 hover:bg-[#EFEFEF] rounded-l-xl"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-4 text-sm font-bold tabular-nums">{custQty}</span>
              <button
                type="button"
                onClick={() => setCustQty((q) => q + 1)}
                className="p-2 hover:bg-[#EFEFEF] rounded-r-xl"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-[#1A1A1A] mb-2">Choose Art Style</div>
            <div className="grid grid-cols-3 gap-2">
              {STYLES.map((style) => {
                const key = `avatarstyle_${style.key.toLowerCase().replace(/\s+/g, '')}`;
                const selected = custStyle === style.key;
                return (
                  <button
                    key={style.key}
                    type="button"
                    onClick={() => {
                      setCustStyle(style.key);
                      setCustError(null);
                    }}
                    className={`rounded-xl border-2 overflow-hidden text-center transition-colors ${
                      selected ? 'border-[#E60023] bg-[#FFF5F5]' : 'border-[#EFEFEF] hover:border-[#CCCCCC]'
                    }`}
                  >
                    <ProductImage
                      src={siteImages[key]}
                      alt={style.label}
                      type="Gift"
                      compact
                      className="aspect-square"
                    />
                    <div className="p-1.5 text-[11px] font-bold text-[#1A1A1A]">{style.label}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-[#1A1A1A] mb-1.5">
              Customisation Notes <span className="font-normal text-[#888888]">(optional)</span>
            </div>
            <textarea
              rows={2}
              value={custNote}
              onChange={(e) => setCustNote(e.target.value)}
              placeholder="Name to print, colour preference, special request..."
              className="w-full rounded-xl border border-[#DCDCDC] px-3 py-2 text-sm outline-none focus:border-[#E60023]"
            />
          </div>
        </div>
      </DrawerShell>
    </>
  );
}
