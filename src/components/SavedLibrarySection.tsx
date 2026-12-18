import React, { useMemo, useState } from 'react';
import { Bookmark, Play, Search, Trash2 } from 'lucide-react';
import { SavedSourceItem } from '../types/studio';
import { getSourceTypeLabel } from '../utils/urlParser';

interface SavedLibrarySectionProps {
  items: SavedSourceItem[];
  showSaveComposer: boolean;
  defaultTitle: string;
  canSaveCurrent: boolean;
  onConfirmSave: (title: string) => void;
  onCancelSave: () => void;
  onOpenSaveComposer: () => void;
  onLoadSavedItem: (item: SavedSourceItem) => void;
  onDeleteSavedItem: (id: string) => void;
}

export function SavedLibrarySection({
  items,
  showSaveComposer,
  defaultTitle,
  canSaveCurrent,
  onConfirmSave,
  onCancelSave,
  onOpenSaveComposer,
  onLoadSavedItem,
  onDeleteSavedItem,
}: SavedLibrarySectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'youtube' | 'video' | 'iframe'>('all');
  const [titleInput, setTitleInput] = useState(defaultTitle);
  const [prevDefaultTitle, setPrevDefaultTitle] = useState(defaultTitle);

  if (prevDefaultTitle !== defaultTitle) {
    setPrevDefaultTitle(defaultTitle);
    setTitleInput(defaultTitle);
  }

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.originalUrl.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType =
        typeFilter === 'all' ||
        (typeFilter === 'youtube' && item.sourceType === 'youtube') ||
        (typeFilter === 'video' &&
          (item.sourceType === 'video' || item.sourceType === 'vimeo')) ||
        (typeFilter === 'iframe' &&
          item.sourceType !== 'youtube' &&
          item.sourceType !== 'video' &&
          item.sourceType !== 'vimeo');

      return matchesSearch && matchesType;
    });
  }, [items, searchQuery, typeFilter]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = titleInput.trim() || defaultTitle || 'รายการที่บันทึกไว้';
    onConfirmSave(cleaned);
  };

  return (
    <section
      id="saved-library"
      aria-labelledby="saved-library-heading"
      className="rounded-xl border border-white/[0.08] bg-[#13161D] p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 id="saved-library-heading" className="text-lg font-semibold text-zinc-100">
            รายการลิงก์และค่าปรับที่บันทึกไว้
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            จัดเก็บลิงก์ YouTube หรือหน้าเว็บพร้อมระดับความเบลอที่ตั้งไว้ในเบราว์เซอร์ของคุณ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อหรือ URL..."
              aria-label="ค้นหารายการที่บันทึก"
              className="h-9 w-52 rounded-lg bg-[#0B0D11] border border-white/[0.08] pl-8 pr-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center rounded-lg bg-[#0B0D11] p-0.5 border border-white/[0.06]">
            {(
              [
                ['all', 'ทั้งหมด'],
                ['youtube', 'YouTube'],
                ['video', 'วิดีโอ'],
                ['iframe', 'อื่นๆ'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === key
                    ? 'bg-[#1D222E] text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {showSaveComposer && (
        <form
          onSubmit={handleSaveSubmit}
          className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-lg border border-blue-500/40 bg-[#0B0D11] p-3.5"
        >
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            placeholder="ตั้งชื่อรายการ เช่น Podcast ฟังก่อนนอน หรือ ฉากฝึกฟังภาษา..."
            aria-label="ชื่อรายการที่จะบันทึก"
            className="flex-1 h-9 rounded-lg bg-[#13161D] border border-white/[0.1] px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              ยืนยันบันทึก
            </button>
            <button
              type="button"
              onClick={onCancelSave}
              className="h-9 px-3 rounded-lg bg-[#1A1E28] hover:bg-[#232836] text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      {filteredItems.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-white/[0.1] bg-[#0B0D11]/60 py-10 px-6 text-center">
          <Bookmark className="mx-auto h-6 w-6 text-zinc-500" aria-hidden="true" />
          <p className="mt-2.5 text-sm font-medium text-zinc-200">
            {items.length === 0
              ? 'ยังไม่มีลิงก์หรือค่าปรับที่บันทึกไว้'
              : 'ไม่พบรายการที่ตรงกับคำค้นหา'}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {items.length === 0
              ? 'โหลดลิงก์ YouTube หรือเว็บที่ต้องการ แล้วกดบันทึกเพื่อเปิดกลับมาใช้งานพร้อมค่าเบลอเดิมได้ทันที'
              : 'ลองล้างคำค้นหาหรือเลือกตัวกรองทั้งหมด'}
          </p>
          {items.length === 0 && canSaveCurrent && !showSaveComposer && (
            <button
              type="button"
              onClick={onOpenSaveComposer}
              className="mt-4 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              บันทึกรายการปัจจุบัน
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-3 py-3.5 hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-zinc-100 truncate">{item.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  <span>{getSourceTypeLabel(item.sourceType)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-zinc-300">
                    Blur {item.filters.blurPx}px
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Bright {item.filters.brightnessPct}%
                  </span>
                  {item.filters.spoilerMaskEnabled && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-blue-400">
                        แถบซ่อนเฉพาะจุด {item.filters.spoilerMaskBlurPx}px
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadSavedItem(item)}
                  className="h-8 px-3.5 rounded-lg bg-[#1A1E28] hover:bg-blue-600 text-zinc-200 hover:text-white border border-white/[0.08] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>เปิดใช้งาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSavedItem(item.id)}
                  aria-label={`ลบ ${item.title}`}
                  className="h-8 w-8 rounded-lg bg-[#1A1E28] hover:bg-rose-600/20 hover:text-rose-400 border border-white/[0.08] text-zinc-400 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
