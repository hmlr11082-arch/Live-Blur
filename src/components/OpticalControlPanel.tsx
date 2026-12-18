import { BookmarkPlus, RotateCcw } from 'lucide-react';
import { DEFAULT_SPOILER_RECT, OPTICAL_PRESETS } from '../data/presets';
import { FilterSettings } from '../types/studio';

interface OpticalControlPanelProps {
  filters: FilterSettings;
  onUpdateFilters: (patch: Partial<FilterSettings>) => void;
  onApplyPreset: (presetId: string) => void;
  onResetFilters: () => void;
  onOpenSavePreset: () => void;
}

export function OpticalControlPanel({
  filters,
  onUpdateFilters,
  onApplyPreset,
  onResetFilters,
  onOpenSavePreset,
}: OpticalControlPanelProps) {
  const activePresetId = OPTICAL_PRESETS.find(
    (p) =>
      p.blurPx === filters.blurPx &&
      p.brightnessPct === filters.brightnessPct &&
      p.saturationPct === filters.saturationPct &&
      p.contrastPct === filters.contrastPct,
  )?.id;

  return (
    <aside
      aria-label="แผงควบคุมความเบลอและภาพ"
      className="flex flex-col gap-5 rounded-xl border border-white/[0.08] bg-[#13161D] p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">ควบคุมความเบลอและสายตา</h2>
          <p className="text-xs text-zinc-400 mt-0.5">ปรับค่าแบบเรียลไทม์ด้วยตัวเร่งความเร็ว GPU</p>
        </div>

        <button
          type="button"
          onClick={onResetFilters}
          className="px-3 py-1.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-xs font-medium text-zinc-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>รีเซ็ต</span>
        </button>
      </div>

      {/* Presets */}
      <div>
        <span className="block text-xs font-medium text-zinc-300 mb-2">โหมดสำเร็จรูป</span>
        <div className="grid grid-cols-2 gap-2">
          {OPTICAL_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.id)}
                className={`text-left rounded-lg px-3 py-2.5 border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isActive
                    ? 'bg-blue-600/15 border-blue-500/60 text-white'
                    : 'bg-[#0B0D11] border-white/[0.07] text-zinc-300 hover:border-white/[0.18]'
                }`}
              >
                <div className="text-xs font-semibold whitespace-nowrap">{preset.name}</div>
                <div className="text-[11px] text-zinc-400 mt-0.5 font-mono tabular-nums">
                  {preset.blurPx}px · {preset.brightnessPct}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-white/[0.07]" />

      {/* Sliders */}
      <div className="flex flex-col gap-4">
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-blur" className="font-medium text-zinc-200">
              ระดับความเบลอ (Blur Radius)
            </label>
            <span className="font-mono text-blue-400 font-semibold tabular-nums">
              {filters.blurPx} px
            </span>
          </div>
          <input
            id="slider-blur"
            type="range"
            min={0}
            max={60}
            step={1}
            value={filters.blurPx}
            onChange={(e) => onUpdateFilters({ blurPx: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-brightness" className="font-medium text-zinc-200">
              ความสว่าง (Brightness)
            </label>
            <span className="font-mono text-zinc-300 tabular-nums">
              {filters.brightnessPct}%
            </span>
          </div>
          <input
            id="slider-brightness"
            type="range"
            min={20}
            max={130}
            step={1}
            value={filters.brightnessPct}
            onChange={(e) => onUpdateFilters({ brightnessPct: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-saturation" className="font-medium text-zinc-200">
              ความสดของสี (Saturation)
            </label>
            <span className="font-mono text-zinc-300 tabular-nums">
              {filters.saturationPct}%
            </span>
          </div>
          <input
            id="slider-saturation"
            type="range"
            min={0}
            max={150}
            step={1}
            value={filters.saturationPct}
            onChange={(e) => onUpdateFilters({ saturationPct: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <label htmlFor="slider-contrast" className="font-medium text-zinc-200">
              ความต่างระดับแสง (Contrast)
            </label>
            <span className="font-mono text-zinc-300 tabular-nums">
              {filters.contrastPct}%
            </span>
          </div>
          <input
            id="slider-contrast"
            type="range"
            min={50}
            max={140}
            step={1}
            value={filters.contrastPct}
            onChange={(e) => onUpdateFilters({ contrastPct: Number(e.target.value) })}
            className="studio-slider"
          />
        </div>
      </div>

      <div className="h-px bg-white/[0.07]" />

      {/* Smart Behavior Switches */}
      <div id="spoiler-zone" className="flex flex-col gap-3">
        <span className="text-xs font-medium text-zinc-300">ฟีเจอร์เสริมอัจฉริยะ</span>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-zinc-200">ชี้เมาส์เพื่อดูชัดชั่วคราว</div>
            <div className="text-[11px] text-zinc-400">
              ปลดเบลออัตโนมัติเมื่อเลื่อนเมาส์เข้าพื้นที่วิดีโอ
            </div>
          </div>
          <input
            type="checkbox"
            checked={filters.hoverToPeek}
            onChange={(e) => onUpdateFilters({ hoverToPeek: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded accent-blue-600 cursor-pointer"
          />
        </label>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-zinc-200">แก้ขอบเบลอแหว่ง (Edge Bleed Fix)</div>
            <div className="text-[11px] text-zinc-400">
              ขยายเฟรมเล็กน้อยเพื่อป้องกันแสงขาว/ดำรั่วที่ขอบจอ
            </div>
          </div>
          <input
            type="checkbox"
            checked={filters.edgeBleedFix}
            onChange={(e) => onUpdateFilters({ edgeBleedFix: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded accent-blue-600 cursor-pointer"
          />
        </label>

        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-xs font-medium text-zinc-200">แถบเบลอเฉพาะจุด (ซ่อนซับไตเติล / สปอยล์)</div>
            <div className="text-[11px] text-zinc-400">
              เพิ่มกล่องกระจกฝ้าที่ลากและย่อขยายทับเฉพาะจุดได้
            </div>
          </div>
          <input
            type="checkbox"
            checked={filters.spoilerMaskEnabled}
            onChange={(e) => onUpdateFilters({ spoilerMaskEnabled: e.target.checked })}
            className="mt-0.5 h-4 w-4 rounded accent-blue-600 cursor-pointer"
          />
        </label>

        {filters.spoilerMaskEnabled && (
          <div className="mt-1 rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="slider-mask-blur" className="text-zinc-300 font-medium">
                ความเบลอของแถบเฉพาะจุด
              </label>
              <span className="font-mono text-blue-400 tabular-nums">
                {filters.spoilerMaskBlurPx} px
              </span>
            </div>
            <input
              id="slider-mask-blur"
              type="range"
              min={4}
              max={44}
              step={1}
              value={filters.spoilerMaskBlurPx}
              onChange={(e) => onUpdateFilters({ spoilerMaskBlurPx: Number(e.target.value) })}
              className="studio-slider"
            />
            <button
              type="button"
              onClick={() => onUpdateFilters({ spoilerRect: DEFAULT_SPOILER_RECT })}
              className="self-start text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
            >
              จัดตำแหน่งแถบกลับด้านล่างกลาง
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenSavePreset}
        className="mt-1 h-10 w-full rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.1] text-xs font-semibold text-zinc-100 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <BookmarkPlus className="h-4 w-4 text-blue-400" aria-hidden="true" />
        <span>บันทึกลิงก์และค่าปรับนี้ไว้ใช้งาน</span>
      </button>
    </aside>
  );
}
