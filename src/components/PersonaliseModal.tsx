import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload, X } from 'lucide-react';

interface PersonaliseModalProps {
  open: boolean;
  onClose: () => void;
  showPhoto: boolean;
  maxPhotos: number;
  initialPhotos: (string | null)[];
  showNote: boolean;
  noteFields: string[];
  initialNotes: string[];
  productName?: string;
  submitLabel?: string;
  onSave: (photos: (string | null)[], notes: string[]) => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024; // 10MB

export function PersonaliseModal({
  open,
  onClose,
  showPhoto,
  maxPhotos,
  initialPhotos,
  showNote,
  noteFields,
  initialNotes,
  productName,
  submitLabel = 'Save & Continue',
  onSave,
}: PersonaliseModalProps) {
  const [photos, setPhotos] = useState<(string | null)[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const normalized = Array.from({ length: Math.max(1, maxPhotos) }, (_, i) => initialPhotos[i] || null);
    setPhotos(normalized);
    setNotes(noteFields.map((_, i) => initialNotes[i] || ''));
    const firstEmpty = normalized.findIndex((p) => !p);
    setActiveSlot(firstEmpty >= 0 ? firstEmpty : 0);
    setError(null);
  }, [open, maxPhotos, initialPhotos, noteFields, initialNotes]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  const uploadedCount = photos.filter(Boolean).length;
  const currentPreview = photos[activeSlot] || null;
  const canSave = !showPhoto || uploadedCount > 0;

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const validExt = lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');
    if (!ALLOWED_TYPES.includes(file.type) && !validExt) {
      setError('Invalid format. Please upload only JPG, JPEG, or PNG images.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File is too large. Maximum allowed size is 10MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === 'string') {
        setPhotos((prev) => {
          const next = [...prev];
          next[activeSlot] = dataUrl;
          // Auto-advance to next empty slot if multi-photo
          if (maxPhotos > 1) {
            const nextEmpty = next.findIndex((p, idx) => !p && idx > activeSlot);
            const anyEmpty = nextEmpty >= 0 ? nextEmpty : next.findIndex((p) => !p);
            if (anyEmpty >= 0) setActiveSlot(anyEmpty);
          }
          return next;
        });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveSlot = (idx: number) => {
    setPhotos((prev) => prev.map((v, i) => (i === idx ? null : v)));
    setActiveSlot(idx);
  };

  const handleSave = () => {
    if (!canSave) {
      setError('Please upload at least one photo before continuing.');
      return;
    }
    onSave(photos, notes);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="personalise-modal-title"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-[440px] max-h-[92vh] bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-modal-pop">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFEFEF] shrink-0">
          <div className="min-w-0">
            <h2 id="personalise-modal-title" className="text-[17px] font-bold text-[#1A1A1A] leading-tight">
              Add Personalised Details
            </h2>
            {productName && (
              <p className="text-xs text-[#666666] truncate mt-0.5">{productName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close personalisation modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#666666] hover:bg-[#F5F5F5] hover:text-[#1A1A1A] shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {showPhoto && (
            <div className="border border-[#EEEEEE] rounded-2xl p-4 sm:p-5 bg-white space-y-4">
              {/* Centered Large Preview Box */}
              <div className="relative mx-auto w-full max-w-[260px] aspect-square rounded-2xl bg-[#FDF2F2] flex flex-col items-center justify-center overflow-hidden border border-[#F8D7DA]">
                {currentPreview ? (
                  <>
                    <img
                      src={currentPreview}
                      alt={`Personalised photo ${activeSlot + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(activeSlot)}
                      aria-label="Remove uploaded photo"
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 text-[#E60023] shadow-md flex items-center justify-center hover:bg-[#FFF2F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-full flex flex-col items-center justify-center text-[#C94A5A] hover:text-[#E60023] transition-colors cursor-pointer"
                    aria-label="Upload photo"
                  >
                    <ImagePlus className="w-20 h-20 opacity-85" strokeWidth={1.35} />
                    <span className="text-xs font-medium text-[#8C4A52] mt-2">
                      {maxPhotos > 1 ? `Tap to add Photo ${activeSlot + 1}` : 'Tap to preview your photo'}
                    </span>
                  </button>
                )}
              </div>

              {/* Multi-slot selector thumbnails when maxPhotos > 1 */}
              {maxPhotos > 1 && (
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {photos.map((slotImg, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSlot(idx)}
                      className={`relative w-12 h-12 rounded-lg border-2 overflow-hidden flex items-center justify-center text-[11px] font-semibold transition-colors ${
                        activeSlot === idx
                          ? 'border-[#E60023] bg-[#FFF2F2] text-[#E60023]'
                          : 'border-[#E5E5E5] bg-[#FAFAFA] text-[#666666] hover:border-[#E60023]/50'
                      }`}
                    >
                      {slotImg ? (
                        <img src={slotImg} alt={`Slot ${idx + 1}`} className="w-full h-full object-cover" />
                      ) : (
                        `#${idx + 1}`
                      )}
                    </button>
                  ))}
                </div>
              )}

              {/* Validation Specs */}
              <div className="text-center space-y-1 text-[13px] text-[#666666]">
                <p>
                  <span className="font-semibold text-[#1A1A1A]">Format:</span> Only JPG, JPEG, PNG
                </p>
                <p>
                  <span className="font-semibold text-[#1A1A1A]">File Size:</span> 100KB - 10MB
                </p>
              </div>

              {/* Hidden File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                className="hidden"
                onChange={handleFileSelected}
              />

              {/* Full-Width Outlined Red Upload Button */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 px-4 rounded-xl border-[1.5px] border-[#E60023] bg-white hover:bg-[#FFF2F2] active:scale-[0.99] text-[#E60023] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>
                  {currentPreview
                    ? maxPhotos > 1
                      ? `Replace Photo ${activeSlot + 1}`
                      : 'Change Photo'
                    : maxPhotos > 1
                      ? `Upload Photo ${activeSlot + 1}`
                      : 'Upload Photo'}
                </span>
              </button>
            </div>
          )}

          {/* Optional Customisation Note Fields */}
          {showNote && noteFields.length > 0 && (
            <div className="space-y-3 pt-1">
              {noteFields.map((label, idx) => (
                <div key={label}>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">{label}</label>
                  <textarea
                    rows={2}
                    value={notes[idx] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNotes((prev) => {
                        const next = [...prev];
                        next[idx] = val;
                        return next;
                      });
                    }}
                    placeholder={`Enter ${label.toLowerCase()}`}
                    className="w-full rounded-xl border border-[#DCDCDC] bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] placeholder:text-[#999999] outline-none focus:border-[#E60023] focus:ring-2 focus:ring-[#E60023]/15"
                  />
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#FFF2F2] border border-[#E60023]/25 text-xs font-semibold text-[#AD081B] text-center">
              {error}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-4 border-t border-[#EFEFEF] bg-white shrink-0">
          <button
            type="button"
            disabled={!canSave}
            onClick={handleSave}
            className={`w-full py-3.5 rounded-xl text-sm font-bold transition-colors ${
              canSave
                ? 'bg-[#E60023] hover:bg-[#AD081B] text-white cursor-pointer active:scale-[0.99]'
                : 'bg-[#C8C8C8] text-white cursor-not-allowed'
            }`}
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
