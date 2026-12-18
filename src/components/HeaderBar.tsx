interface HeaderBarProps {
  isShieldActive: boolean;
  onToggleShield: () => void;
  onNavigateSection: (sectionId: string) => void;
}

export function HeaderBar({
  isShieldActive,
  onToggleShield,
  onNavigateSection,
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0D11]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#studio"
          className="text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
        >
          BlurView Studio
        </a>

        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('studio')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
          >
            ห้องปรับแต่ง
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('cam-inspector')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
          >
            ตรวจจับ Cam
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('saved-library')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
          >
            รายการที่บันทึก
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('concept-upgrade')}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
          >
            เปรียบเทียบแนวคิด
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onToggleShield}
            aria-pressed={isShieldActive}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
              isShieldActive
                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            {isShieldActive ? 'ยกเลิกพรางจอ (B)' : 'พรางหน้าจอทันที (B)'}
          </button>
        </div>
      </div>
    </header>
  );
}
