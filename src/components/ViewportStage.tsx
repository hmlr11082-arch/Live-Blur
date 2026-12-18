import Hls from 'hls.js';
import React, { useEffect, useRef, useState } from 'react';
import { CameraOff, Eye, Maximize2, Minimize2, Pause, Play, Subtitles } from 'lucide-react';
import { DEMO_SCENES } from '../data/presets';
import {
  ActiveMediaSource,
  FilterSettings,
  PixelBlurAnalysis,
  SpoilerRect,
} from '../types/studio';
import { analyzeDrawableSharpness } from '../utils/blurDetector';
import { SpoilerMaskOverlay } from './SpoilerMaskOverlay';

interface ViewportStageProps {
  source: ActiveMediaSource;
  filters: FilterSettings;
  isTheaterMode: boolean;
  onToggleTheaterMode: () => void;
  onSelectDemoScene: (sceneId: string) => void;
  onChangeSpoilerRect: (next: SpoilerRect) => void;
  onPixelAnalysisUpdate: (analysis: PixelBlurAnalysis) => void;
}

export function ViewportStage({
  source,
  filters,
  isTheaterMode,
  onToggleTheaterMode,
  onSelectDemoScene,
  onChangeSpoilerRect,
  onPixelAnalysisUpdate,
}: ViewportStageProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isHovering, setIsHovering] = useState(false);
  const [isComparingOriginal, setIsComparingOriginal] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [simulateSourceBlur, setSimulateSourceBlur] = useState(false);
  const [showDemoSubtitle, setShowDemoSubtitle] = useState(true);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [useAnonymousCors, setUseAnonymousCors] = useState(true);
  const [prevUrl, setPrevUrl] = useState(source.resolvedUrl);

  if (prevUrl !== source.resolvedUrl) {
    setPrevUrl(source.resolvedUrl);
    setMediaLoadError(false);
    setUseAnonymousCors(source.type !== 'local-video' && source.type !== 'local-image');
  }

  const activeDemoScene =
    DEMO_SCENES.find((s) => s.id === source.demoSceneId) ?? DEMO_SCENES[0];

  // Attach HLS.js for .m3u8 live cam and online streams
  useEffect(() => {
    const video = videoRef.current;
    if (!video || source.type !== 'hls') return;

    let hls: Hls | null = null;
    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
      });
      hls.loadSource(source.resolvedUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (useAnonymousCors) {
            setUseAnonymousCors(false);
          } else {
            setMediaLoadError(true);
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source.resolvedUrl;
    } else {
      setMediaLoadError(true);
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [source.type, source.resolvedUrl, useAnonymousCors]);

  // Render Demo scene onto real HTML5 Canvas (supports simulated source cam blur + live pixel detection)
  useEffect(() => {
    if (source.type !== 'demo') return;
    const canvas = demoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isCancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = activeDemoScene.imagePath;

    const startTime = performance.now();

    const drawFrame = (now: number) => {
      if (isCancelled) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (img.complete && img.naturalWidth > 0) {
        const elapsed = demoPlaying ? (now - startTime) / 1000 : 0;
        const zoom = 1.03 + 0.04 * (0.5 + 0.5 * Math.sin(elapsed * 0.45));
        const panX = Math.sin(elapsed * 0.35) * 14;
        const panY = Math.cos(elapsed * 0.28) * 8;

        ctx.save();
        ctx.filter = simulateSourceBlur ? 'blur(9px)' : 'none';
        const drawW = w * zoom;
        const drawH = h * zoom;
        const offsetX = (w - drawW) / 2 + panX;
        const offsetY = (h - drawH) / 2 + panY;
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#090b10';
        ctx.fillRect(0, 0, w, h);
      }

      if (demoPlaying) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    img.onload = () => {
      if (!isCancelled) {
        drawFrame(performance.now());
      }
    };
    img.onerror = () => {
      if (!isCancelled) {
        setMediaLoadError(true);
      }
    };

    if (demoPlaying) {
      rafId = requestAnimationFrame(drawFrame);
    }

    return () => {
      isCancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [source.type, activeDemoScene.imagePath, demoPlaying, simulateSourceBlur]);

  // Real-time Laplacian pixel sharpness sampler
  useEffect(() => {
    const isEmbed =
      source.type === 'youtube' ||
      source.type === 'twitch' ||
      source.type === 'vimeo' ||
      source.type === 'dailymotion' ||
      source.type === 'iframe';

    if (isEmbed) {
      onPixelAnalysisUpdate({
        status: 'unsupported',
        sharpnessScore: null,
        edgeDensityPct: null,
        updatedAt: Date.now(),
      });
      return;
    }

    const runCheck = () => {
      if (source.type === 'demo' && demoCanvasRef.current) {
        onPixelAnalysisUpdate(analyzeDrawableSharpness(demoCanvasRef.current));
        return;
      }
      if (
        (source.type === 'video' || source.type === 'local-video' || source.type === 'hls') &&
        videoRef.current
      ) {
        onPixelAnalysisUpdate(analyzeDrawableSharpness(videoRef.current));
        return;
      }
      if (
        (source.type === 'image' || source.type === 'local-image' || source.type === 'mjpeg') &&
        imageRef.current
      ) {
        onPixelAnalysisUpdate(analyzeDrawableSharpness(imageRef.current));
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 700);
    return () => window.clearInterval(intervalId);
  }, [source.type, source.resolvedUrl, simulateSourceBlur, onPixelAnalysisUpdate]);

  const isPeeking = isComparingOriginal || (filters.hoverToPeek && isHovering);

  const effectiveBlur = isPeeking ? 0 : filters.blurPx;
  const effectiveBrightness = isComparingOriginal ? 100 : filters.brightnessPct;
  const effectiveSaturation = isComparingOriginal ? 100 : filters.saturationPct;
  const effectiveContrast = isComparingOriginal ? 100 : filters.contrastPct;

  const scaleCompensation =
    filters.edgeBleedFix && effectiveBlur > 0
      ? 1 + Math.min(0.14, effectiveBlur * 0.0022)
      : 1;

  const mediaStyle: React.CSSProperties = {
    filter: `blur(${effectiveBlur}px) brightness(${effectiveBrightness}%) saturate(${effectiveSaturation}%) contrast(${effectiveContrast}%)`,
    transform: `scale(${scaleCompensation})`,
    transition: 'filter 180ms cubic-bezier(0.16, 1, 0.3, 1), transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
  };

  const handleVideoElementError = () => {
    if (useAnonymousCors && source.type === 'video') {
      setUseAnonymousCors(false);
    } else {
      setMediaLoadError(true);
    }
  };

  const handleImageElementError = () => {
    if (useAnonymousCors && (source.type === 'image' || source.type === 'mjpeg')) {
      setUseAnonymousCors(false);
    } else {
      setMediaLoadError(true);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={stageContainerRef}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
        className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.08] bg-black"
      >
        <div style={mediaStyle} className="h-full w-full origin-center">
          {source.type === 'demo' && (
            <div className="relative h-full w-full overflow-hidden bg-zinc-950">
              {!mediaLoadError ? (
                <canvas
                  ref={demoCanvasRef}
                  width={960}
                  height={540}
                  aria-label={activeDemoScene.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950 p-6 text-center">
                  <div>
                    <p className="text-base font-semibold text-zinc-200">{activeDemoScene.title}</p>
                    <p className="mt-1 text-xs text-zinc-400">ฉากจำลองสำหรับทดสอบเอฟเฟกต์ความเบลอ</p>
                  </div>
                </div>
              )}

              {showDemoSubtitle && (
                <div className="pointer-events-none absolute inset-x-0 bottom-7 flex justify-center px-6">
                  <p className="max-w-2xl rounded-lg bg-black/80 px-4 py-2 text-center text-sm sm:text-base font-medium text-white shadow-lg">
                    {activeDemoScene.subtitleText}
                  </p>
                </div>
              )}
            </div>
          )}

          {(source.type === 'youtube' ||
            source.type === 'twitch' ||
            source.type === 'vimeo' ||
            source.type === 'dailymotion' ||
            source.type === 'iframe') && (
            <iframe
              key={source.resolvedUrl}
              src={source.resolvedUrl}
              title={source.label}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-full w-full border-0 bg-zinc-950"
            />
          )}

          {(source.type === 'video' || source.type === 'local-video' || source.type === 'hls') &&
            (!mediaLoadError ? (
              <video
                key={`${source.resolvedUrl}-${useAnonymousCors ? 'cors' : 'nocors'}`}
                ref={videoRef}
                src={source.type === 'hls' ? undefined : source.resolvedUrl}
                crossOrigin={useAnonymousCors ? 'anonymous' : undefined}
                controls
                playsInline
                autoPlay={source.type === 'hls'}
                onError={handleVideoElementError}
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 p-6 text-center">
                <p className="text-sm font-semibold text-rose-400">ไม่สามารถเล่นสตรีมวิดีโอออนไลน์นี้ได้</p>
                <p className="mt-1.5 max-w-md text-xs text-zinc-400">
                  เซิร์ฟเวอร์ต้นทางอาจปิดกั้นการสตรีมข้ามโดเมน หรือสตรีม .m3u8 ออฟไลน์แล้ว ลองนำเข้าไฟล์จากเครื่องหรือตรวจสอบสตรีมที่ดึงได้จากแผงตรวจจับ
                </p>
              </div>
            ))}

          {(source.type === 'image' ||
            source.type === 'local-image' ||
            source.type === 'mjpeg') &&
            (!mediaLoadError ? (
              <img
                key={`${source.resolvedUrl}-${useAnonymousCors ? 'cors' : 'nocors'}`}
                ref={imageRef}
                src={source.resolvedUrl}
                alt={source.label}
                crossOrigin={useAnonymousCors ? 'anonymous' : undefined}
                referrerPolicy="no-referrer"
                onError={handleImageElementError}
                className="h-full w-full bg-zinc-950 object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 p-6 text-center">
                <p className="text-sm font-semibold text-rose-400">ไม่สามารถโหลดฟีดภาพหรือกล้องนี้ได้</p>
                <p className="mt-1 text-xs text-zinc-400">กรุณาตรวจสอบ URL หรือเลือกไฟล์ภาพจากในเครื่อง</p>
              </div>
            ))}
        </div>

        {filters.spoilerMaskEnabled && (
          <SpoilerMaskOverlay
            rect={filters.spoilerRect}
            blurPx={isComparingOriginal ? 0 : filters.spoilerMaskBlurPx}
            containerRef={stageContainerRef}
            onChangeRect={onChangeSpoilerRect}
          />
        )}

        {isPeeking && (
          <div className="pointer-events-none absolute top-3 left-3 z-30 rounded-md bg-black/75 px-2.5 py-1 text-xs font-medium text-zinc-100">
            {isComparingOriginal ? 'แสดงต้นฉบับชั่วคราว' : 'ชี้เมาส์เพื่อดูชัด (0px)'}
          </div>
        )}
      </div>

      {/* Stage toolbar below frame */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#13161D] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
          <span className="text-zinc-200 font-medium">Blur {effectiveBlur}px</span>
          <span aria-hidden="true">·</span>
          <span>Bright {effectiveBrightness}%</span>
          <span aria-hidden="true">·</span>
          <span>Sat {effectiveSaturation}%</span>
          <span aria-hidden="true">·</span>
          <span>Edge Fix {filters.edgeBleedFix ? 'เปิด' : 'ปิด'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {source.type === 'demo' && (
            <>
              <div className="flex items-center rounded-lg bg-[#0B0D11] p-0.5 border border-white/[0.06]">
                {DEMO_SCENES.map((scene, idx) => (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onSelectDemoScene(scene.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      activeDemoScene.id === scene.id
                        ? 'bg-[#1D222E] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    ฉาก {idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSimulateSourceBlur((s) => !s)}
                aria-pressed={simulateSourceBlur}
                className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  simulateSourceBlur
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-[#1A1E28] border-white/[0.08] text-zinc-300 hover:text-white'
                }`}
              >
                <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>จำลอง Cam ถูกเบลอ</span>
              </button>

              <button
                type="button"
                onClick={() => setDemoPlaying((p) => !p)}
                className="h-8 px-3 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                {demoPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>พักภาพ</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>เล่นภาพ</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowDemoSubtitle((s) => !s)}
                aria-pressed={showDemoSubtitle}
                className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  showDemoSubtitle
                    ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                    : 'bg-[#1A1E28] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Subtitles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ซับตัวอย่าง</span>
              </button>
            </>
          )}

          <button
            type="button"
            onPointerDown={() => setIsComparingOriginal(true)}
            onPointerUp={() => setIsComparingOriginal(false)}
            onPointerLeave={() => setIsComparingOriginal(false)}
            onPointerCancel={() => setIsComparingOriginal(false)}
            className="h-8 px-3 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap select-none cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            <span>กดค้างดูต้นฉบับ</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheaterMode}
            aria-pressed={isTheaterMode}
            className="h-8 px-3 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/[0.08] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isTheaterMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                <span>โหมดสตูดิโอ</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                <span>ขยายเต็มแถว</span>
              </>
            )}
          </button>
        </div>
      </div>

      {source.type === 'iframe' && (
        <p className="text-xs text-zinc-400 px-1">
          หมายเหตุ: หากหน้าเว็บปลายทางบล็อกการแสดงใน Iframe สามารถดูสตรีมวิดีโอหรือกล้องที่ระบบตรวจพบได้ในส่วน "ผลตรวจจับ Cam Live" ด้านล่าง
        </p>
      )}
    </div>
  );
}
