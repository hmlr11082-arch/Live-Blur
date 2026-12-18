import React, { useRef } from 'react';
import { FolderOpen, Globe, Play, ScanSearch, Sparkles } from 'lucide-react';
import { DEMO_SCENES } from '../data/presets';
import { ActiveMediaSource } from '../types/studio';
import { getSourceTypeLabel } from '../utils/urlParser';

interface SourceLoaderBarProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onLoadAndInspectUrl: (rawUrl?: string) => void;
  onInspectOnly: () => void;
  onSelectLocalFile: (file: File) => void;
  onSelectDemoScene: (sceneId: string) => void;
  activeSource: ActiveMediaSource;
  isInspecting: boolean;
  urlError: string | null;
}

export function SourceLoaderBar({
  urlInput,
  onUrlInputChange,
  onLoadAndInspectUrl,
  onInspectOnly,
  onSelectLocalFile,
  onSelectDemoScene,
  activeSource,
  isInspecting,
  urlError,
}: SourceLoaderBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLoadAndInspectUrl();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pastedText = e.clipboardData.getData('text').trim();
    if (pastedText && (/^https?:\/\//i.test(pastedText) || pastedText.includes('.'))) {
      onUrlInputChange(pastedText);
      // Automatically load and scan pasted link immediately
      window.setTimeout(() => {
        onLoadAndInspectUrl(pastedText);
      }, 0);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectLocalFile(file);
      e.target.value = '';
    }
  };

  return (
    <section
      aria-label="แถบโหลดและตรวจสอบลิงก์วิดีโอออนไลน์"
      className="border border-white/[0.08] bg-[#13161D] rounded-xl p-4"
    >
      <form onSubmit={handleSubmit} className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
        <div className="relative flex-1 min-w-0">
          <Globe
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={urlInput}
            onChange={(e) => onUrlInputChange(e.target.value)}
            onPaste={handlePaste}
            placeholder="วางลิงก์วิดีโอออนไลน์, YouTube, Twitch, HLS (.m3u8), MJPEG Cam หรือ URL หน้าเว็บ..."
            aria-label="ลิงก์วิดีโอออนไลน์หรือกล้อง Cam Live"
            className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#0B0D11] border border-white/[0.1] text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-colors"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="submit"
            className="h-11 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>เปิดดูและตรวจเบลอ</span>
          </button>

          <button
            type="button"
            onClick={onInspectOnly}
            disabled={isInspecting}
            className="h-11 px-3.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] disabled:opacity-50 border border-white/[0.08] text-zinc-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <ScanSearch className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>สแกนลิงก์</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-11 px-3.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-zinc-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <FolderOpen className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            <span>ไฟล์ในเครื่อง</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const currentIdx = DEMO_SCENES.findIndex((s) => s.id === activeSource.demoSceneId);
              const nextScene = DEMO_SCENES[(currentIdx + 1) % DEMO_SCENES.length];
              onSelectDemoScene(nextScene.id);
            }}
            className="h-11 px-3.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-zinc-200 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Sparkles className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <span>ฉากทดลอง</span>
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-zinc-300 font-medium">{getSourceTypeLabel(activeSource.type)}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-md">{activeSource.label}</span>
          {activeSource.isLiveHint && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-400 font-medium">สัญญาณถ่ายทอดสด / Cam Live</span>
            </>
          )}
          {activeSource.type === 'youtube' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-blue-400">แปลงเป็น YouTube Embed อัตโนมัติ</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-zinc-500">
          <span>วางลิงก์เพื่อตรวจจับ Cam Live ที่ถูกเบลออัตโนมัติ</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-zinc-300">B</span>
          <span>พรางจอ</span>
        </div>
      </div>

      {urlError && (
        <p role="alert" className="mt-2.5 text-xs text-rose-400 font-medium">
          คำเตือน: {urlError}
        </p>
      )}
    </section>
  );
}
