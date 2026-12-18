export type MediaSourceType =
  | 'demo'
  | 'youtube'
  | 'twitch'
  | 'vimeo'
  | 'dailymotion'
  | 'hls'
  | 'mjpeg'
  | 'video'
  | 'image'
  | 'iframe'
  | 'local-video'
  | 'local-image';

export interface SpoilerRect {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export interface FilterSettings {
  blurPx: number;
  brightnessPct: number;
  saturationPct: number;
  contrastPct: number;
  edgeBleedFix: boolean;
  hoverToPeek: boolean;
  spoilerMaskEnabled: boolean;
  spoilerMaskBlurPx: number;
  spoilerRect: SpoilerRect;
}

export interface ActiveMediaSource {
  type: MediaSourceType;
  label: string;
  originalUrl: string;
  resolvedUrl: string;
  demoSceneId?: string;
  isLiveHint?: boolean;
}

export interface OpticalPreset {
  id: string;
  name: string;
  description: string;
  blurPx: number;
  brightnessPct: number;
  saturationPct: number;
  contrastPct: number;
}

export interface DemoScene {
  id: string;
  title: string;
  subtitleText: string;
  durationLabel: string;
  imagePath: string;
}

export interface SavedSourceItem {
  id: string;
  title: string;
  originalUrl: string;
  sourceType: MediaSourceType;
  savedAt: number;
  filters: Pick<
    FilterSettings,
    | 'blurPx'
    | 'brightnessPct'
    | 'saturationPct'
    | 'contrastPct'
    | 'edgeBleedFix'
    | 'hoverToPeek'
    | 'spoilerMaskEnabled'
    | 'spoilerMaskBlurPx'
  >;
}

export interface ExtractedStreamCandidate {
  url: string;
  kind: 'hls' | 'video' | 'mjpeg' | 'embed';
}

export interface LinkInspectionResult {
  checkedUrl: string;
  reachable: boolean;
  statusCode: number | null;
  contentType: string;
  pageTitle: string;
  isLiveCamCandidate: boolean;
  liveConfidence: 'high' | 'medium' | 'low';
  liveIndicators: string[];
  cssBlurDetected: boolean;
  blurIndicators: string[];
  iframeBlocked: boolean;
  extractedStreams: ExtractedStreamCandidate[];
  errorMessage?: string;
}

export interface PixelBlurAnalysis {
  status: 'idle' | 'analyzing' | 'sharp' | 'soft' | 'blurred' | 'cors-blocked' | 'unsupported';
  sharpnessScore: number | null;
  edgeDensityPct: number | null;
  updatedAt: number | null;
}
