import { useCallback, useEffect, useRef, useState } from 'react';
import { ConceptUpgradeSection } from './components/ConceptUpgradeSection';
import { HeaderBar } from './components/HeaderBar';
import { LinkInspectorPanel } from './components/LinkInspectorPanel';
import { OpticalControlPanel } from './components/OpticalControlPanel';
import { SavedLibrarySection } from './components/SavedLibrarySection';
import { SourceLoaderBar } from './components/SourceLoaderBar';
import { ViewportStage } from './components/ViewportStage';
import {
  DEFAULT_FILTER_SETTINGS,
  DEMO_SCENES,
  OPTICAL_PRESETS,
} from './data/presets';
import {
  ActiveMediaSource,
  FilterSettings,
  LinkInspectionResult,
  PixelBlurAnalysis,
  SavedSourceItem,
  SpoilerRect,
} from './types/studio';
import { parseMediaUrl } from './utils/urlParser';

const STORAGE_KEY = 'blurview_saved_presets_v1';

function loadSavedLibrary(): SavedSourceItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [urlInput, setUrlInput] = useState('https://www.youtube.com/watch?v=jfKfPfyJRdk');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [activeSource, setActiveSource] = useState<ActiveMediaSource>({
    type: 'demo',
    label: DEMO_SCENES[0].title,
    originalUrl: '',
    resolvedUrl: DEMO_SCENES[0].imagePath,
    demoSceneId: DEMO_SCENES[0].id,
  });

  const [filters, setFilters] = useState<FilterSettings>(DEFAULT_FILTER_SETTINGS);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isShieldActive, setIsShieldActive] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedSourceItem[]>(() => loadSavedLibrary());
  const [showSaveComposer, setShowSaveComposer] = useState(false);

  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectionResult, setInspectionResult] = useState<LinkInspectionResult | null>(null);
  const [pixelAnalysis, setPixelAnalysis] = useState<PixelBlurAnalysis>({
    status: 'idle',
    sharpnessScore: null,
    edgeDensityPct: null,
    updatedAt: null,
  });

  const preShieldFiltersRef = useRef<FilterSettings | null>(null);
  const localObjectUrlRef = useRef<string | null>(null);
  const inspectAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedItems));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [savedItems]);

  useEffect(() => {
    return () => {
      if (localObjectUrlRef.current) {
        URL.revokeObjectURL(localObjectUrlRef.current);
      }
      if (inspectAbortRef.current) {
        inspectAbortRef.current.abort();
      }
    };
  }, []);

  const revokePreviousObjectUrl = useCallback(() => {
    if (localObjectUrlRef.current) {
      URL.revokeObjectURL(localObjectUrlRef.current);
      localObjectUrlRef.current = null;
    }
  }, []);

  const runLinkInspection = useCallback(async (targetUrl: string) => {
    if (inspectAbortRef.current) {
      inspectAbortRef.current.abort();
    }
    const controller = new AbortController();
    inspectAbortRef.current = controller;
    setIsInspecting(true);

    try {
      const response = await fetch('/api/inspect-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
        signal: controller.signal,
      });

      const data = (await response.json()) as LinkInspectionResult;
      if (!controller.signal.aborted) {
        setInspectionResult(data);
        if (data.isLiveCamCandidate) {
          setActiveSource((curr) =>
            curr.originalUrl === targetUrl ? { ...curr, isLiveHint: true } : curr,
          );
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setInspectionResult({
          checkedUrl: targetUrl,
          reachable: false,
          statusCode: null,
          contentType: 'unknown',
          pageTitle: '',
          isLiveCamCandidate: false,
          liveConfidence: 'low',
          liveIndicators: [],
          cssBlurDetected: false,
          blurIndicators: [],
          iframeBlocked: false,
          extractedStreams: [],
          errorMessage: 'ไม่สามารถเชื่อมต่อบริการตรวจสอบลิงก์ได้ในขณะนี้',
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsInspecting(false);
      }
    }
  }, []);

  const handleToggleShield = useCallback(() => {
    setIsShieldActive((prev) => {
      if (!prev) {
        preShieldFiltersRef.current = { ...filters };
        setFilters((curr) => ({
          ...curr,
          blurPx: 56,
          brightnessPct: 44,
          saturationPct: 30,
          hoverToPeek: false,
        }));
        return true;
      } else {
        const restored = preShieldFiltersRef.current ?? DEFAULT_FILTER_SETTINGS;
        setFilters(restored);
        preShieldFiltersRef.current = null;
        return false;
      }
    });
  }, [filters]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleShield();
      } else if (e.key === '[') {
        e.preventDefault();
        setIsShieldActive(false);
        setFilters((curr) => ({ ...curr, blurPx: Math.max(0, curr.blurPx - 4) }));
      } else if (e.key === ']') {
        e.preventDefault();
        setIsShieldActive(false);
        setFilters((curr) => ({ ...curr, blurPx: Math.min(60, curr.blurPx + 4) }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleShield]);

  const handleLoadAndInspectUrl = (overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? urlInput).trim();
    const { source, error } = parseMediaUrl(targetUrl);
    if (!source) {
      setUrlError(error ?? 'ไม่สามารถโหลด URL นี้ได้');
      return;
    }
    revokePreviousObjectUrl();
    setUrlError(null);
    setActiveSource(source);
    void runLinkInspection(source.originalUrl);
  };

  const handleInspectOnly = () => {
    const targetUrl = urlInput.trim();
    const { source, error } = parseMediaUrl(targetUrl);
    if (!source) {
      setUrlError(error ?? 'กรุณากรอก URL ที่ถูกต้องก่อนสแกน');
      return;
    }
    setUrlError(null);
    void runLinkInspection(source.originalUrl);
  };

  const handleLoadExtractedStream = (streamUrl: string) => {
    setUrlInput(streamUrl);
    const { source, error } = parseMediaUrl(streamUrl);
    if (!source) {
      setUrlError(error ?? 'ไม่สามารถเปิดสตรีมที่ดึงได้');
      return;
    }
    revokePreviousObjectUrl();
    setUrlError(null);
    setActiveSource(source);
  };

  const handleSelectLocalFile = (file: File) => {
    revokePreviousObjectUrl();
    const objectUrl = URL.createObjectURL(file);
    localObjectUrlRef.current = objectUrl;
    setUrlError(null);
    setInspectionResult(null);
    const isImage = file.type.startsWith('image/');
    setActiveSource({
      type: isImage ? 'local-image' : 'local-video',
      label: file.name,
      originalUrl: '',
      resolvedUrl: objectUrl,
    });
  };

  const handleSelectDemoScene = (sceneId: string) => {
    const scene = DEMO_SCENES.find((s) => s.id === sceneId) ?? DEMO_SCENES[0];
    revokePreviousObjectUrl();
    setUrlError(null);
    setInspectionResult(null);
    setActiveSource({
      type: 'demo',
      label: scene.title,
      originalUrl: '',
      resolvedUrl: scene.imagePath,
      demoSceneId: scene.id,
    });
  };

  const handleUpdateFilters = (patch: Partial<FilterSettings>) => {
    setIsShieldActive(false);
    setFilters((curr) => ({ ...curr, ...patch }));
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = OPTICAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setIsShieldActive(presetId === 'privacy');
    setFilters((curr) => ({
      ...curr,
      blurPx: preset.blurPx,
      brightnessPct: preset.brightnessPct,
      saturationPct: preset.saturationPct,
      contrastPct: preset.contrastPct,
    }));
  };

  const handleResetFilters = () => {
    setIsShieldActive(false);
    setFilters(DEFAULT_FILTER_SETTINGS);
  };

  const handleChangeSpoilerRect = (nextRect: SpoilerRect) => {
    setFilters((curr) => ({ ...curr, spoilerRect: nextRect }));
  };

  const handleNavigateSection = (sectionId: string) => {
    if (sectionId === 'spoiler-zone') {
      setFilters((curr) => ({ ...curr, spoilerMaskEnabled: true }));
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const canSaveCurrent =
    activeSource.type !== 'local-video' && activeSource.type !== 'local-image';

  const handleOpenSaveComposer = () => {
    if (!canSaveCurrent) {
      setUrlError('ไม่สามารถบันทึกไฟล์จากในเครื่องลงประวัติได้ กรุณาบันทึกเฉพาะลิงก์เว็บหรือวิดีโอออนไลน์');
      return;
    }
    setShowSaveComposer(true);
    const el = document.getElementById('saved-library');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleConfirmSave = (title: string) => {
    const targetUrl =
      activeSource.type === 'demo'
        ? `demo://${activeSource.demoSceneId ?? DEMO_SCENES[0].id}`
        : activeSource.originalUrl;

    const newItem: SavedSourceItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      originalUrl: targetUrl,
      sourceType: activeSource.type,
      savedAt: Date.now(),
      filters: {
        blurPx: filters.blurPx,
        brightnessPct: filters.brightnessPct,
        saturationPct: filters.saturationPct,
        contrastPct: filters.contrastPct,
        edgeBleedFix: filters.edgeBleedFix,
        hoverToPeek: filters.hoverToPeek,
        spoilerMaskEnabled: filters.spoilerMaskEnabled,
        spoilerMaskBlurPx: filters.spoilerMaskBlurPx,
      },
    };

    setSavedItems((curr) => [newItem, ...curr]);
    setShowSaveComposer(false);
  };

  const handleLoadSavedItem = (item: SavedSourceItem) => {
    setIsShieldActive(false);
    setFilters((curr) => ({
      ...curr,
      ...item.filters,
    }));

    if (item.sourceType === 'demo' || item.originalUrl.startsWith('demo://')) {
      const sceneId = item.originalUrl.replace('demo://', '');
      handleSelectDemoScene(sceneId);
    } else {
      setUrlInput(item.originalUrl);
      handleLoadAndInspectUrl(item.originalUrl);
    }

    const el = document.getElementById('studio');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleDeleteSavedItem = (id: string) => {
    setSavedItems((curr) => curr.filter((item) => item.id !== id));
  };

  const handlePixelAnalysisUpdate = useCallback((analysis: PixelBlurAnalysis) => {
    setPixelAnalysis(analysis);
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0D11] text-zinc-100 flex flex-col">
      <HeaderBar
        isShieldActive={isShieldActive}
        onToggleShield={handleToggleShield}
        onNavigateSection={handleNavigateSection}
      />

      <main
        id="studio"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-6 flex flex-col gap-6"
      >
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-100 text-balance">
            รับชมวิดีโอออนไลน์และตรวจจับ Cam Live ที่ถูกเบลอ
          </h1>
          <p className="text-sm text-zinc-400 max-w-3xl">
            รองรับ YouTube, Twitch, HLS (.m3u8), MJPEG Cam และวิดีโอออนไลน์ พร้อมสแกนตรวจหาสตรีมกล้องสดที่ถูก CSS Blur หรือมีภาพต้นทางเบลออัตโนมัติเมื่อวางลิงก์
          </p>
        </div>

        <SourceLoaderBar
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          onLoadAndInspectUrl={handleLoadAndInspectUrl}
          onInspectOnly={handleInspectOnly}
          onSelectLocalFile={handleSelectLocalFile}
          onSelectDemoScene={handleSelectDemoScene}
          activeSource={activeSource}
          isInspecting={isInspecting}
          urlError={urlError}
        />

        <div
          className={`grid grid-cols-1 gap-6 items-start ${
            isTheaterMode ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
          }`}
        >
          <div className={isTheaterMode ? 'lg:col-span-1' : 'lg:col-span-8'}>
            <ViewportStage
              source={activeSource}
              filters={filters}
              isTheaterMode={isTheaterMode}
              onToggleTheaterMode={() => setIsTheaterMode((t) => !t)}
              onSelectDemoScene={handleSelectDemoScene}
              onChangeSpoilerRect={handleChangeSpoilerRect}
              onPixelAnalysisUpdate={handlePixelAnalysisUpdate}
            />
          </div>

          <div className={isTheaterMode ? 'lg:col-span-1' : 'lg:col-span-4'}>
            <OpticalControlPanel
              filters={filters}
              onUpdateFilters={handleUpdateFilters}
              onApplyPreset={handleApplyPreset}
              onResetFilters={handleResetFilters}
              onOpenSavePreset={handleOpenSaveComposer}
            />
          </div>
        </div>

        <LinkInspectorPanel
          isInspecting={isInspecting}
          inspectionResult={inspectionResult}
          pixelAnalysis={pixelAnalysis}
          onReinspect={handleInspectOnly}
          onLoadExtractedStream={handleLoadExtractedStream}
        />

        <SavedLibrarySection
          items={savedItems}
          showSaveComposer={showSaveComposer}
          defaultTitle={activeSource.label}
          canSaveCurrent={canSaveCurrent}
          onConfirmSave={handleConfirmSave}
          onCancelSave={() => setShowSaveComposer(false)}
          onOpenSaveComposer={handleOpenSaveComposer}
          onLoadSavedItem={handleLoadSavedItem}
          onDeleteSavedItem={handleDeleteSavedItem}
        />

        <ConceptUpgradeSection />
      </main>

      <footer className="border-t border-white/[0.06] py-6 px-6 text-center text-xs text-zinc-500">
        BlurView Studio · รองรับสตรีมวิดีโอออนไลน์และตรวจจับการเบลอของกล้องสดแบบเรียลไทม์
      </footer>
    </div>
  );
}
