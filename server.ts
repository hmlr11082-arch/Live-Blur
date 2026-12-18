import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_HTML_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 6000;

interface LinkInspectionResult {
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
  extractedStreams: Array<{
    url: string;
    kind: 'hls' | 'video' | 'mjpeg' | 'embed';
  }>;
  errorMessage?: string;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true; // link-local
    }
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) {
        return isPrivateOrBlockedIp(mapped);
      }
    }
    return false;
  }

  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('รูปแบบ URL ไม่ถูกต้อง');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('รองรับเฉพาะโปรโตคอล http และ https เท่านั้น');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('ไม่อนุญาตให้ตรวจสอบที่อยู่ภายในเครือข่ายส่วนตัว');
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('ไม่อนุญาตให้ตรวจสอบ IP ภายในเครือข่ายส่วนตัว');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('ไม่พบชื่อโดเมนปลายทาง');
  }
  for (const record of records) {
    if (isPrivateOrBlockedIp(record.address)) {
      throw new Error('โดเมนปลายทางชี้ไปยัง IP ภายในที่ถูกจำกัด');
    }
  }

  return parsed;
}

function resolveCandidateUrl(raw: string, baseUrl: URL): string | null {
  try {
    const cleaned = raw.replace(/\\u002F/gi, '/').replace(/\\\//g, '/').trim();
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    if (net.isIP(resolved.hostname) && isPrivateOrBlockedIp(resolved.hostname)) {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function inspectHtmlContent(
  html: string,
  baseUrl: URL,
): Pick<
  LinkInspectionResult,
  | 'pageTitle'
  | 'isLiveCamCandidate'
  | 'liveConfidence'
  | 'liveIndicators'
  | 'cssBlurDetected'
  | 'blurIndicators'
  | 'extractedStreams'
> {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 140) : '';

  const liveIndicators: string[] = [];
  const blurIndicators: string[] = [];
  const extractedStreams: Array<{ url: string; kind: 'hls' | 'video' | 'mjpeg' | 'embed' }> = [];
  const seenStreams = new Set<string>();

  const addStream = (rawCandidate: string, kind: 'hls' | 'video' | 'mjpeg' | 'embed') => {
    const resolved = resolveCandidateUrl(rawCandidate, baseUrl);
    if (!resolved || seenStreams.has(resolved)) return;
    seenStreams.add(resolved);
    extractedStreams.push({ url: resolved, kind });
  };

  // Detect HLS (.m3u8) streams
  const hlsMatches = html.matchAll(/(?:https?:\\?\/\\?\/|\/)[^\s"'<>`]+\.m3u8(?:\?[^\s"'<>`]+)?/gi);
  for (const m of hlsMatches) {
    addStream(m[0], 'hls');
    if (extractedStreams.length >= 6) break;
  }

  // Detect direct MP4 / WebM streams
  const mp4Matches = html.matchAll(/(?:https?:\\?\/\\?\/|\/)[^\s"'<>`]+\.(?:mp4|webm|mov)(?:\?[^\s"'<>`]+)?/gi);
  for (const m of mp4Matches) {
    addStream(m[0], 'video');
    if (extractedStreams.length >= 8) break;
  }

  // Detect MJPEG cam streams
  const mjpegMatches = html.matchAll(/(?:https?:\\?\/\\?\/|\/)[^\s"'<>`]+\.(?:mjpg|mjpeg)(?:\?[^\s"'<>`]+)?/gi);
  for (const m of mjpegMatches) {
    addStream(m[0], 'mjpeg');
    if (extractedStreams.length >= 10) break;
  }

  // Detect og:video / twitter:player
  const ogVideoMatches = html.matchAll(
    /<meta[^>]+(?:property|name)=["'](?:og:video(?::url|:secure_url)?|twitter:player)["'][^>]+content=["']([^"']+)["']/gi,
  );
  for (const m of ogVideoMatches) {
    addStream(m[1], 'embed');
  }

  // Live & Cam keywords analysis
  if (extractedStreams.some((s) => s.kind === 'hls')) {
    liveIndicators.push('พบสตรีมสด HLS (.m3u8) ฝังอยู่ในหน้าเว็บ');
  }
  if (extractedStreams.some((s) => s.kind === 'mjpeg')) {
    liveIndicators.push('พบฟีดกล้อง MJPEG Camera Stream');
  }
  if (/<video\b/i.test(html)) {
    liveIndicators.push('พบแท็กวิดีโอ HTML5 (<video>) ในหน้าเว็บ');
  }
  if (/\b(?:isLive|live_stream|liveBroadcast|webcam|cam[-_ ]?live|rtsp|hls\.js|videojs)\b/i.test(html)) {
    liveIndicators.push('พบโครงสร้าง/คำบ่งชี้การถ่ายทอดสดหรือกล้อง Cam Live');
  }
  if (/youtube\.com\/embed|player\.twitch\.tv|player\.vimeo\.com/i.test(html)) {
    liveIndicators.push('พบเครื่องเล่นวิดีโอฝังตัว (Embed Player)');
  }

  // CSS Blur & Backdrop-filter inspection
  const filterBlurMatches = html.match(/filter\s*:\s*[^;{}]*blur\(\s*[\d.]+(?:px|rem|em)\s*\)/gi);
  if (filterBlurMatches && filterBlurMatches.length > 0) {
    blurIndicators.push(`พบ CSS ${filterBlurMatches[0].trim()} (${filterBlurMatches.length} จุด)`);
  }

  const backdropBlurMatches = html.match(
    /(?:-webkit-)?backdrop-filter\s*:\s*[^;{}]*blur\(\s*[\d.]+(?:px|rem|em)\s*\)/gi,
  );
  if (backdropBlurMatches && backdropBlurMatches.length > 0) {
    blurIndicators.push(`พบแถบกระจกฝ้า ${backdropBlurMatches[0].trim()}`);
  }

  const blurClassMatches = html.match(/\b(?:backdrop-blur(?:-[a-z0-9]+)?|blur-(?:sm|md|lg|xl|2xl|3xl)|is-blurred|video-blur|cam-blur|nsfw-blur|spoiler-blur)\b/gi);
  if (blurClassMatches && blurClassMatches.length > 0) {
    const uniqueClasses = Array.from(new Set(blurClassMatches.map((c) => c.toLowerCase()))).slice(0, 4);
    blurIndicators.push(`พบคลาสสไตล์เบลอ: ${uniqueClasses.join(', ')}`);
  }

  const cssBlurDetected = blurIndicators.length > 0;
  const isLiveCamCandidate = liveIndicators.length > 0;
  const liveConfidence: 'high' | 'medium' | 'low' =
    liveIndicators.length >= 2 || extractedStreams.some((s) => s.kind === 'hls' || s.kind === 'mjpeg')
      ? 'high'
      : liveIndicators.length === 1
        ? 'medium'
        : 'low';

  return {
    pageTitle,
    isLiveCamCandidate,
    liveConfidence,
    liveIndicators,
    cssBlurDetected,
    blurIndicators,
    extractedStreams: extractedStreams.slice(0, 6),
  };
}

async function inspectExternalLink(rawUrl: string): Promise<LinkInspectionResult> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let currentUrl = safeUrl;
    let response: globalThis.Response | null = null;

    // Manually handle at most 2 safe redirects to prevent SSRF bypass via redirect
    for (let hop = 0; hop < 3; hop += 1) {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'BlurViewStudio-Inspector/1.0',
          Accept: 'text/html,application/vnd.apple.mpegurl,video/*,image/*,*/*;q=0.8',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await assertSafeExternalUrl(nextUrl.toString());
        continue;
      }
      break;
    }

    if (!response) {
      throw new Error('ไม่ได้รับการตอบกลับจากเซิร์ฟเวอร์ปลายทาง');
    }

    const contentType = (response.headers.get('content-type') || 'unknown').toLowerCase();
    const xFrameOptions = (response.headers.get('x-frame-options') || '').toLowerCase();
    const csp = (response.headers.get('content-security-policy') || '').toLowerCase();

    const iframeBlocked =
      xFrameOptions.includes('deny') ||
      xFrameOptions.includes('sameorigin') ||
      /frame-ancestors\s+(?:'none'|'self')/.test(csp);

    const liveIndicators: string[] = [];
    const blurIndicators: string[] = [];
    const extractedStreams: Array<{ url: string; kind: 'hls' | 'video' | 'mjpeg' | 'embed' }> = [];

    // Direct stream headers check
    if (
      contentType.includes('mpegurl') ||
      currentUrl.pathname.toLowerCase().endsWith('.m3u8')
    ) {
      liveIndicators.push('ลิงก์ปลายทางเป็น HLS Live Stream (.m3u8) โดยตรง');
      extractedStreams.push({ url: currentUrl.toString(), kind: 'hls' });
      return {
        checkedUrl: currentUrl.toString(),
        reachable: response.ok,
        statusCode: response.status,
        contentType,
        pageTitle: currentUrl.hostname,
        isLiveCamCandidate: true,
        liveConfidence: 'high',
        liveIndicators,
        cssBlurDetected: false,
        blurIndicators,
        iframeBlocked: false,
        extractedStreams,
      };
    }

    if (contentType.includes('multipart/x-mixed-replace')) {
      liveIndicators.push('ลิงก์ปลายทางเป็นฟีดกล้องสด MJPEG Stream');
      extractedStreams.push({ url: currentUrl.toString(), kind: 'mjpeg' });
      return {
        checkedUrl: currentUrl.toString(),
        reachable: response.ok,
        statusCode: response.status,
        contentType,
        pageTitle: currentUrl.hostname,
        isLiveCamCandidate: true,
        liveConfidence: 'high',
        liveIndicators,
        cssBlurDetected: false,
        blurIndicators,
        iframeBlocked: false,
        extractedStreams,
      };
    }

    if (contentType.startsWith('video/')) {
      liveIndicators.push('ลิงก์ปลายทางเป็นไฟล์/สตรีมวิดีโอออนไลน์โดยตรง');
      extractedStreams.push({ url: currentUrl.toString(), kind: 'video' });
      return {
        checkedUrl: currentUrl.toString(),
        reachable: response.ok,
        statusCode: response.status,
        contentType,
        pageTitle: currentUrl.hostname,
        isLiveCamCandidate: false,
        liveConfidence: 'medium',
        liveIndicators,
        cssBlurDetected: false,
        blurIndicators,
        iframeBlocked: false,
        extractedStreams,
      };
    }

    if (contentType.includes('text/html')) {
      const reader = response.body?.getReader();
      let html = '';
      if (reader) {
        const decoder = new TextDecoder('utf-8');
        let bytesRead = 0;
        while (bytesRead < MAX_HTML_BYTES) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          bytesRead += value.byteLength;
          html += decoder.decode(value, { stream: true });
        }
        try {
          await reader.cancel();
        } catch {
          // Ignore cancel error
        }
      }

      const analyzed = inspectHtmlContent(html, currentUrl);
      const isYouTubeLive =
        /youtube\.com|youtu\.be/i.test(currentUrl.hostname) &&
        (/liveBroadcast|isLiveContent"\s*:\s*true/i.test(html) ||
          currentUrl.pathname.includes('/live/'));

      if (isYouTubeLive) {
        analyzed.liveIndicators.unshift('ตรวจพบการถ่ายทอดสด YouTube Live');
        analyzed.isLiveCamCandidate = true;
        analyzed.liveConfidence = 'high';
      }

      return {
        checkedUrl: currentUrl.toString(),
        reachable: response.ok,
        statusCode: response.status,
        contentType,
        pageTitle: analyzed.pageTitle || currentUrl.hostname,
        isLiveCamCandidate: analyzed.isLiveCamCandidate,
        liveConfidence: analyzed.liveConfidence,
        liveIndicators: analyzed.liveIndicators,
        cssBlurDetected: analyzed.cssBlurDetected,
        blurIndicators: analyzed.blurIndicators,
        iframeBlocked,
        extractedStreams: analyzed.extractedStreams,
      };
    }

    return {
      checkedUrl: currentUrl.toString(),
      reachable: response.ok,
      statusCode: response.status,
      contentType,
      pageTitle: currentUrl.hostname,
      isLiveCamCandidate: false,
      liveConfidence: 'low',
      liveIndicators,
      cssBlurDetected: false,
      blurIndicators,
      iframeBlocked,
      extractedStreams,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/inspect-link', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'กรุณาระบุ URL ที่ต้องการตรวจสอบ' });
      return;
    }

    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    try {
      const result = await inspectExternalLink(normalized);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อเพื่อตรวจสอบลิงก์นี้ได้';
      res.status(422).json({
        checkedUrl: normalized,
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
        errorMessage: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BlurView Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
