import { PixelBlurAnalysis } from '../types/studio';

const SAMPLE_WIDTH = 160;
const SAMPLE_HEIGHT = 90;

let sharedCanvas: HTMLCanvasElement | null = null;

function getAnalysisCanvas(): HTMLCanvasElement {
  if (!sharedCanvas) {
    sharedCanvas = document.createElement('canvas');
    sharedCanvas.width = SAMPLE_WIDTH;
    sharedCanvas.height = SAMPLE_HEIGHT;
  }
  return sharedCanvas;
}

export function analyzeDrawableSharpness(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
): PixelBlurAnalysis {
  try {
    if (source instanceof HTMLVideoElement) {
      if (source.readyState < 2 || source.videoWidth === 0 || source.videoHeight === 0) {
        return {
          status: 'analyzing',
          sharpnessScore: null,
          edgeDensityPct: null,
          updatedAt: Date.now(),
        };
      }
    }

    if (source instanceof HTMLImageElement && (!source.complete || source.naturalWidth === 0)) {
      return {
        status: 'analyzing',
        sharpnessScore: null,
        edgeDensityPct: null,
        updatedAt: Date.now(),
      };
    }

    const canvas = getAnalysisCanvas();
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return {
        status: 'unsupported',
        sharpnessScore: null,
        edgeDensityPct: null,
        updatedAt: Date.now(),
      };
    }

    ctx.clearRect(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    ctx.drawImage(source, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);

    const imageData = ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    const pixels = imageData.data;
    const totalPixels = SAMPLE_WIDTH * SAMPLE_HEIGHT;
    const gray = new Float32Array(totalPixels);

    for (let i = 0; i < totalPixels; i += 1) {
      const idx = i * 4;
      gray[i] = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
    }

    let sum = 0;
    let sumSq = 0;
    let count = 0;
    let strongEdges = 0;

    for (let y = 1; y < SAMPLE_HEIGHT - 1; y += 1) {
      const rowOffset = y * SAMPLE_WIDTH;
      for (let x = 1; x < SAMPLE_WIDTH - 1; x += 1) {
        const idx = rowOffset + x;
        const laplacian =
          4 * gray[idx] -
          gray[idx - 1] -
          gray[idx + 1] -
          gray[idx - SAMPLE_WIDTH] -
          gray[idx + SAMPLE_WIDTH];

        sum += laplacian;
        sumSq += laplacian * laplacian;
        if (Math.abs(laplacian) > 22) {
          strongEdges += 1;
        }
        count += 1;
      }
    }

    const mean = sum / count;
    const variance = Math.max(0, sumSq / count - mean * mean);
    const sharpnessScore = Number(variance.toFixed(1));
    const edgeDensityPct = Number(((strongEdges / count) * 100).toFixed(1));

    let status: PixelBlurAnalysis['status'] = 'sharp';
    if (sharpnessScore < 42 || edgeDensityPct < 3.5) {
      status = 'blurred';
    } else if (sharpnessScore < 110) {
      status = 'soft';
    }

    return {
      status,
      sharpnessScore,
      edgeDensityPct,
      updatedAt: Date.now(),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'SecurityError') {
      return {
        status: 'cors-blocked',
        sharpnessScore: null,
        edgeDensityPct: null,
        updatedAt: Date.now(),
      };
    }
    return {
      status: 'unsupported',
      sharpnessScore: null,
      edgeDensityPct: null,
      updatedAt: Date.now(),
    };
  }
}
