import { Activity, AlertTriangle, CheckCircle2, Play, Radio, RefreshCw, ShieldAlert } from 'lucide-react';
import { LinkInspectionResult, PixelBlurAnalysis } from '../types/studio';

interface LinkInspectorPanelProps {
  isInspecting: boolean;
  inspectionResult: LinkInspectionResult | null;
  pixelAnalysis: PixelBlurAnalysis;
  onReinspect: () => void;
  onLoadExtractedStream: (streamUrl: string) => void;
}

function getStreamKindLabel(kind: 'hls' | 'video' | 'mjpeg' | 'embed'): string {
  switch (kind) {
    case 'hls':
      return 'HLS Live (.m3u8)';
    case 'mjpeg':
      return 'MJPEG Cam';
    case 'video':
      return 'วิดีโอตรง';
    case 'embed':
      return 'Embed Video';
  }
}

export function LinkInspectorPanel({
  isInspecting,
  inspectionResult,
  pixelAnalysis,
  onReinspect,
  onLoadExtractedStream,
}: LinkInspectorPanelProps) {
  const hasAnyBlurFinding =
    Boolean(inspectionResult?.cssBlurDetected) || pixelAnalysis.status === 'blurred';

  const liveConfidenceLabel =
    inspectionResult?.liveConfidence === 'high'
      ? 'ความมั่นใจสูง'
      : inspectionResult?.liveConfidence === 'medium'
        ? 'ปานกลาง'
        : 'ทั่วไป';

  return (
    <section
      id="cam-inspector"
      aria-labelledby="cam-inspector-heading"
      className="rounded-xl border border-white/[0.08] bg-[#13161D] p-5 flex flex-col gap-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="cam-inspector-heading" className="text-base font-semibold text-zinc-100">
            ผลตรวจจับ Cam Live และสถานะการเบลอของลิงก์
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            วิเคราะห์โครงสร้างหน้าเว็บ (CSS Blur / สตรีม .m3u8 / ฟีดกล้องสด) ควบคู่กับการวัดความคมชัดพิกเซลจริง
          </p>
        </div>

        <button
          type="button"
          onClick={onReinspect}
          disabled={isInspecting}
          className="h-9 px-3.5 rounded-lg bg-[#1A1E28] hover:bg-[#232836] disabled:opacity-50 border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-blue-400 ${isInspecting ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isInspecting ? 'กำลังสแกนลิงก์...' : 'สแกนลิงก์อีกครั้ง'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Live Cam Detection */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0B0D11] p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">การตรวจจับสตรีม Cam Live</span>
            <Radio
              className={`h-4 w-4 ${
                inspectionResult?.isLiveCamCandidate ? 'text-amber-400' : 'text-zinc-500'
              }`}
              aria-hidden="true"
            />
          </div>

          {isInspecting ? (
            <div className="text-sm font-medium text-zinc-300">กำลังตรวจสอบเฮดเดอร์และสตรีม...</div>
          ) : inspectionResult ? (
            <>
              <div className="text-sm font-semibold text-zinc-100">
                {inspectionResult.isLiveCamCandidate
                  ? `พบสัญญาณ Cam Live / สตรีมสด (${liveConfidenceLabel})`
                  : 'ไม่พบสัญญาณกล้องสดโดยตรง'}
              </div>
              {inspectionResult.liveIndicators.length > 0 ? (
                <ul className="mt-1 space-y-1 text-xs text-zinc-400">
                  {inspectionResult.liveIndicators.map((ind) => (
                    <li key={ind}>• {ind}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500">
                  {inspectionResult.errorMessage ||
                    'ยังไม่พบแท็ก .m3u8, MJPEG หรือตัวบ่งชี้กล้องถ่ายทอดสดในลิงก์นี้'}
                </p>
              )}
            </>
          ) : (
            <div className="text-xs text-zinc-400">
              วางลิงก์วิดีโอออนไลน์หรือหน้าเว็บที่มีกล้องสดเพื่อเริ่มวิเคราะห์อัตโนมัติ
            </div>
          )}
        </div>

        {/* Card 2: CSS & Page Overlay Blur Detection */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0B0D11] p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">ตรวจพบการเบลอจากหน้าเว็บต้นทาง</span>
            {hasAnyBlurFinding ? (
              <ShieldAlert className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            )}
          </div>

          {isInspecting ? (
            <div className="text-sm font-medium text-zinc-300">กำลังสแกน CSS และตัวกรองเบลอ...</div>
          ) : inspectionResult ? (
            <>
              <div
                className={`text-sm font-semibold ${
                  inspectionResult.cssBlurDetected ? 'text-amber-300' : 'text-zinc-100'
                }`}
              >
                {inspectionResult.cssBlurDetected
                  ? 'ตรวจพบ CSS Blur บังภาพในหน้าเว็บ'
                  : 'ไม่พบคำสั่ง CSS Blur ในโค้ดหน้าเว็บ'}
              </div>
              {inspectionResult.blurIndicators.length > 0 ? (
                <ul className="mt-1 space-y-1 text-xs text-amber-200/80">
                  {inspectionResult.blurIndicators.map((ind) => (
                    <li key={ind}>• {ind}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-500">
                  {inspectionResult.iframeBlocked
                    ? 'หน้าเว็บนี้บล็อกการแสดงใน Iframe (X-Frame-Options) แนะนำให้ดึงสตรีมตรงด้านล่าง'
                    : 'ไม่พบ filter: blur() หรือ backdrop-filter: blur() ใน HTML ของลิงก์นี้'}
                </p>
              )}
            </>
          ) : (
            <div className="text-xs text-zinc-400">
              เมื่อวางลิงก์ ระบบจะตรวจหา <span className="font-mono text-zinc-300">filter: blur()</span> และชั้นบังกล้องให้อัตโนมัติ
            </div>
          )}
        </div>

        {/* Card 3: Real-time Frame Sharpness (Laplacian Pixel Analysis) */}
        <div className="rounded-lg border border-white/[0.07] bg-[#0B0D11] p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">วิเคราะห์ความเบลอจากพิกเซลเฟรม</span>
            {pixelAnalysis.status === 'blurred' ? (
              <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Activity className="h-4 w-4 text-blue-400" aria-hidden="true" />
            )}
          </div>

          <div
            className={`text-sm font-semibold ${
              pixelAnalysis.status === 'blurred'
                ? 'text-amber-300'
                : pixelAnalysis.status === 'soft'
                  ? 'text-zinc-200'
                  : 'text-zinc-100'
            }`}
          >
            {pixelAnalysis.status === 'blurred' && 'ตรวจพบภาพต้นทางถูกเบลอ'}
            {pixelAnalysis.status === 'soft' && 'ภาพต้นทางค่อนข้างนุ่ม (ความคมชัดปานกลาง)'}
            {pixelAnalysis.status === 'sharp' && 'ภาพต้นทางคมชัดปกติ'}
            {pixelAnalysis.status === 'analyzing' && 'กำลังรอเฟรมวิดีโอเพื่อวิเคราะห์...'}
            {pixelAnalysis.status === 'cors-blocked' && 'วัดพิกเซลข้ามโดเมนไม่ได้ (ติด CORS)'}
            {pixelAnalysis.status === 'unsupported' && 'โหมด Embed ภายนอก (วัดเฉพาะโครงสร้างลิงก์)'}
            {pixelAnalysis.status === 'idle' && 'พร้อมวิเคราะห์เมื่อเริ่มเล่นวิดีโอ'}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
            <span>
              Sharpness:{' '}
              <strong className="text-zinc-200">
                {pixelAnalysis.sharpnessScore !== null ? pixelAnalysis.sharpnessScore : '—'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Edge:{' '}
              <strong className="text-zinc-200">
                {pixelAnalysis.edgeDensityPct !== null ? `${pixelAnalysis.edgeDensityPct}%` : '—'}
              </strong>
            </span>
          </div>

          <p className="text-[11px] text-zinc-500">
            คำนวณค่า Laplacian Variance จากภาพต้นทางก่อนเข้าฟิลเตอร์ของสตูดิโอ
          </p>
        </div>
      </div>

      {/* Extracted direct streams from webpage */}
      {inspectionResult && inspectionResult.extractedStreams.length > 0 && (
        <div className="rounded-lg border border-blue-500/30 bg-blue-950/15 p-3.5">
          <div className="text-xs font-semibold text-blue-200">
            สตรีมวิดีโอ / กล้องสดที่ดึงได้จากลิงก์นี้ ({inspectionResult.extractedStreams.length} รายการ)
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            คลิกเปิดสตรีมโดยตรงเพื่อข้ามหน้าเว็บที่มีตัวครอบเบลอหรือติดข้อจำกัด Iframe
          </p>
          <div className="mt-2.5 flex flex-col gap-2">
            {inspectionResult.extractedStreams.map((stream) => (
              <div
                key={stream.url}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md bg-[#0B0D11]/90 border border-white/[0.06] px-3 py-2"
              >
                <div className="min-w-0 flex items-center gap-2 text-xs">
                  <span className="font-mono text-blue-400 shrink-0">
                    {getStreamKindLabel(stream.kind)}
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="truncate font-mono text-zinc-300">{stream.url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadExtractedStream(stream.url)}
                  className="h-7 px-3 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>เล่นสตรีมนี้โดยตรง</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
