import { ActiveMediaSource } from '../types/studio';

const HLS_EXTENSION = /\.m3u8(\?.*)?$/i;
const MJPEG_PATTERN = /\.(mjpg|mjpeg)(\?.*)?$|axis-cgi\/mjpg|\/mjpeg/i;
const VIDEO_EXTENSIONS = /\.(mp4|webm|ogg|ogv|mov|m4v)(\?.*)?$/i;
const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|webp|gif|avif)(\?.*)?$/i;

function normalizeHttpUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return '';
  }
  return `https://${trimmed}`;
}

function parseTimestampSeconds(rawTime: string | null): number | null {
  if (!rawTime) return null;
  if (/^\d+$/.test(rawTime)) {
    return Number(rawTime);
  }
  const match = rawTime.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (!match) return null;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const total = hours * 3600 + mins * 60 + secs;
  return total > 0 ? total : null;
}

export function extractYouTubeEmbedUrl(
  urlObj: URL,
): { embedUrl: string; videoId: string; isLivePath: boolean } | null {
  const host = urlObj.hostname.replace(/^www\./i, '').toLowerCase();
  let videoId = '';
  let isLivePath = false;

  if (host === 'youtu.be') {
    videoId = urlObj.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const parts = urlObj.pathname.split('/').filter(Boolean);
    if (urlObj.pathname === '/watch') {
      videoId = urlObj.searchParams.get('v') || '';
    } else if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') {
      videoId = parts[1] || '';
      isLivePath = parts[0] === 'live';
    }
  }

  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return null;
  }

  const startSec =
    parseTimestampSeconds(urlObj.searchParams.get('t')) ??
    parseTimestampSeconds(urlObj.searchParams.get('start'));

  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
  });
  if (startSec !== null) {
    params.set('start', String(startSec));
  }

  return {
    videoId,
    isLivePath,
    embedUrl: `https://www.youtube.com/embed/${videoId}?${params.toString()}`,
  };
}

export function extractTwitchEmbedUrl(urlObj: URL): { embedUrl: string; label: string; isLive: boolean } | null {
  const host = urlObj.hostname.replace(/^www\./i, '').toLowerCase();
  if (host !== 'twitch.tv' && host !== 'm.twitch.tv') {
    return null;
  }

  const parentHost =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : 'localhost';

  const parts = urlObj.pathname.split('/').filter(Boolean);
  if (parts.length === 0) return null;

  if (parts[0] === 'videos' && parts[1] && /^\d+$/.test(parts[1])) {
    return {
      embedUrl: `https://player.twitch.tv/?video=${parts[1]}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
      label: `Twitch Video · ${parts[1]}`,
      isLive: false,
    };
  }

  const channel = parts[0];
  if (!/^[a-zA-Z0-9_]{2,32}$/.test(channel)) return null;

  return {
    embedUrl: `https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(parentHost)}`,
    label: `Twitch Live · ${channel}`,
    isLive: true,
  };
}

export function extractVimeoEmbedUrl(urlObj: URL): string | null {
  const host = urlObj.hostname.replace(/^www\./i, '').toLowerCase();
  if (host !== 'vimeo.com' && host !== 'player.vimeo.com') {
    return null;
  }
  const match = urlObj.pathname.match(/\/(\d+)(?:\/|$)/);
  if (!match) return null;
  return `https://player.vimeo.com/video/${match[1]}`;
}

export function extractDailymotionEmbedUrl(urlObj: URL): string | null {
  const host = urlObj.hostname.replace(/^www\./i, '').toLowerCase();
  if (host === 'dai.ly') {
    const id = urlObj.pathname.split('/').filter(Boolean)[0];
    return id ? `https://www.dailymotion.com/embed/video/${encodeURIComponent(id)}` : null;
  }
  if (host === 'dailymotion.com') {
    const match = urlObj.pathname.match(/\/video\/([a-zA-Z0-9]+)/);
    return match ? `https://www.dailymotion.com/embed/video/${encodeURIComponent(match[1])}` : null;
  }
  return null;
}

export function parseMediaUrl(rawInput: string): {
  source: ActiveMediaSource | null;
  error?: string;
} {
  const normalized = normalizeHttpUrl(rawInput);
  if (!normalized) {
    return {
      source: null,
      error: 'กรุณากรอก URL ที่ขึ้นต้นด้วย http:// หรือ https:// ให้ถูกต้อง',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      source: null,
      error: 'รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      source: null,
      error: 'รองรับเฉพาะโปรโตคอล http และ https เท่านั้น',
    };
  }

  const yt = extractYouTubeEmbedUrl(parsed);
  if (yt) {
    return {
      source: {
        type: 'youtube',
        label: `YouTube · ${yt.videoId}`,
        originalUrl: normalized,
        resolvedUrl: yt.embedUrl,
        isLiveHint: yt.isLivePath,
      },
    };
  }

  const twitch = extractTwitchEmbedUrl(parsed);
  if (twitch) {
    return {
      source: {
        type: 'twitch',
        label: twitch.label,
        originalUrl: normalized,
        resolvedUrl: twitch.embedUrl,
        isLiveHint: twitch.isLive,
      },
    };
  }

  const vimeoEmbed = extractVimeoEmbedUrl(parsed);
  if (vimeoEmbed) {
    return {
      source: {
        type: 'vimeo',
        label: `Vimeo · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: vimeoEmbed,
      },
    };
  }

  const dmEmbed = extractDailymotionEmbedUrl(parsed);
  if (dmEmbed) {
    return {
      source: {
        type: 'dailymotion',
        label: `Dailymotion · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: dmEmbed,
      },
    };
  }

  if (HLS_EXTENSION.test(parsed.pathname) || HLS_EXTENSION.test(parsed.href)) {
    return {
      source: {
        type: 'hls',
        label: `HLS Live Stream · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: normalized,
        isLiveHint: true,
      },
    };
  }

  if (MJPEG_PATTERN.test(parsed.pathname) || MJPEG_PATTERN.test(parsed.search)) {
    return {
      source: {
        type: 'mjpeg',
        label: `MJPEG Cam Live · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: normalized,
        isLiveHint: true,
      },
    };
  }

  if (VIDEO_EXTENSIONS.test(parsed.pathname)) {
    return {
      source: {
        type: 'video',
        label: `วิดีโอออนไลน์ · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: normalized,
      },
    };
  }

  if (IMAGE_EXTENSIONS.test(parsed.pathname)) {
    return {
      source: {
        type: 'image',
        label: `ภาพเว็บ · ${parsed.hostname}`,
        originalUrl: normalized,
        resolvedUrl: normalized,
      },
    };
  }

  return {
    source: {
      type: 'iframe',
      label: `หน้าเว็บ · ${parsed.hostname}`,
      originalUrl: normalized,
      resolvedUrl: normalized,
    },
  };
}

export function getSourceTypeLabel(type: ActiveMediaSource['type']): string {
  switch (type) {
    case 'demo':
      return 'ฉากจำลอง';
    case 'youtube':
      return 'YouTube Embed';
    case 'twitch':
      return 'Twitch Live';
    case 'vimeo':
      return 'Vimeo Embed';
    case 'dailymotion':
      return 'Dailymotion Embed';
    case 'hls':
      return 'HLS Stream (.m3u8)';
    case 'mjpeg':
      return 'MJPEG Cam Live';
    case 'video':
      return 'วิดีโอออนไลน์';
    case 'image':
      return 'รูปภาพเว็บ';
    case 'local-video':
      return 'ไฟล์วิดีโอในเครื่อง';
    case 'local-image':
      return 'ไฟล์ภาพในเครื่อง';
    case 'iframe':
      return 'หน้าเว็บ Iframe';
  }
}
