/**
 * Depth-map particle sampling & placeholder heightmaps (Phase 3 P1).
 *
 * When real photos are processed with `scripts/depth.py` into `public/depth/<slug>-depth.png`
 * and added to AVAILABLE_DEPTH_ASSETS, `loadDepthAsset` loads them seamlessly through the
 * exact same `sampleDepth()` contract. Until then, `proceduralRelief()` generates deterministic
 * geometric/architectural reliefs (never stock or synthetic human faces).
 */
import type { DepthSampleResult } from './sets';

/** Slugs present in `public/depth/` (`<slug>-depth.png` and optional `<slug>-color.webp`). */
export const AVAILABLE_DEPTH_ASSETS: readonly string[] = [
  'portrait',
  'city-bhubaneswar',
  'city-abu-dhabi',
  'city-new-york',
  'city-mumbai',
  'city-frankfurt',
  'city-london',
  'city-detroit-flint',
  'city-athens',
  'city-tbilisi',
  'city-singapore',
  'city-istanbul',
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Deterministic placeholder heightmaps (non-face geometric sculpture for Shot 0; stepped skyline
 * topography for Shot 4 city dioramas).
 */
export function proceduralRelief(kind: 'portrait' | 'city', seed: string, width = 96, height = 96) {
  const n = width * height;
  const depth = new Uint8Array(n);
  const luma = new Float32Array(n);
  const rng = mulberry32(hashSeed(`${kind}:${seed}`));

  if (kind === 'portrait') {
    for (let y = 0; y < height; y++) {
      const ny = (y / (height - 1)) * 2 - 1;
      for (let x = 0; x < width; x++) {
        const nx = (x / (width - 1)) * 2 - 1;
        const r = Math.hypot(nx * 1.15, ny * 0.92);
        const mask = Math.max(0, 1 - Math.pow(Math.min(1.2, r / 0.92), 2.4));
        const dome = Math.cos(Math.min(1, r) * Math.PI * 0.5);
        const contour = 0.5 + 0.5 * Math.cos(r * 18.0 + Math.atan2(ny, nx) * 2.0);
        const sideLight = 0.5 + 0.5 * (-nx * 0.65 - ny * 0.35);
        const h = Math.max(0, Math.min(1, mask * (0.45 * dome + 0.32 * contour + 0.23 * sideLight)));
        const idx = y * width + x;
        depth[idx] = Math.round(h * 255);
        luma[idx] = 0.2 + 0.8 * h;
      }
    }
    return { depth, luma, width, height };
  }

  // City skyline placeholder: stepped architectural blocks clustered around a radial plinth
  const blocks: { cx: number; cy: number; hw: number; hh: number; h: number }[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const ang = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.75) * 0.68;
    const core = 1 - rad / 0.85;
    blocks.push({
      cx: Math.cos(ang) * rad,
      cy: Math.sin(ang) * rad,
      hw: 0.06 + rng() * 0.11,
      hh: 0.06 + rng() * 0.11,
      h: Math.max(0.18, Math.min(1, core * (0.45 + rng() * 0.55))),
    });
  }
  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1)) * 2 - 1;
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1)) * 2 - 1;
      const radial = Math.hypot(nx, ny);
      let h = radial < 0.88 ? 0.08 * (1 - radial / 0.88) : 0;
      for (const b of blocks) {
        if (Math.abs(nx - b.cx) <= b.hw && Math.abs(ny - b.cy) <= b.hh) {
          h = Math.max(h, b.h);
        }
      }
      const idx = y * width + x;
      depth[idx] = Math.round(h * 255);
      luma[idx] = Math.min(1, 0.25 + 0.75 * h);
    }
  }
  return { depth, luma, width, height };
}

/**
 * Samples `count` 3D points from a depth buffer (plus optional RGBA colour buffer) using
 * depth-and-edge importance weighting so relief contours stay crisp at any particle budget.
 */
export function sampleDepth(
  color: Uint8ClampedArray | null,
  depth: Uint8Array,
  width: number,
  height: number,
  count: number,
  opts: {
    scaleX?: number;
    scaleY?: number;
    depthScale?: number;
    jitter?: number;
    minDepth?: number;
    depthPower?: number;
    preserveAspect?: boolean;
    uniformForeground?: boolean;
    seed?: string;
  } = {},
): DepthSampleResult {
  const maxDim = Math.max(width, height, 1);
  const ax = opts.preserveAspect ? width / maxDim : 1;
  const ay = opts.preserveAspect ? height / maxDim : 1;
  const scaleX = (opts.scaleX ?? 1) * ax;
  const scaleY = (opts.scaleY ?? 1) * ay;
  const depthScale = opts.depthScale ?? 0.6;
  const jitter = opts.jitter ?? 0.6;
  const minDepth = opts.minDepth ?? 0.02;
  const depthPower = opts.depthPower ?? 1.0;
  const uniformFg = opts.uniformForeground ?? false;
  const total = width * height;
  const cdf = new Float64Array(total);
  let sum = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const d = depth[idx] / 255;
      const dx = x + 1 < width ? Math.abs(depth[idx + 1] - depth[idx]) / 255 : 0;
      const dy = y + 1 < height ? Math.abs(depth[idx + width] - depth[idx]) / 255 : 0;
      const edge = Math.min(1, (dx + dy) * 3.0);
      let lum = 0;
      if (color && color.length >= (idx + 1) * 4) {
        const o = idx * 4;
        lum = (0.2126 * color[o] + 0.7152 * color[o + 1] + 0.0722 * color[o + 2]) / 255;
      }
      const w = d >= minDepth
        ? (uniformFg ? 0.45 + 0.35 * d + 1.8 * edge : 0.08 + 0.42 * d + 2.2 * edge + 0.18 * lum)
        : d > 0.04 ? 0.015 + 1.4 * edge + 0.08 * lum : 0.002;
      sum += w;
      cdf[idx] = sum;
    }
  }

  const positions = new Float32Array(count * 3);
  const luma = new Float32Array(count);
  const colors = color ? new Float32Array(count * 3) : undefined;
  const rng = mulberry32(hashSeed(opts.seed ?? `${width}x${height}:${count}`));

  for (let i = 0; i < count; i++) {
    const target = rng() * sum;
    let lo = 0, hi = total - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const px = lo % width;
    const py = (lo / width) | 0;
    const jx = px + 0.5 + (rng() - 0.5) * jitter;
    const jy = py + 0.5 + (rng() - 0.5) * jitter;
    const d01 = Math.pow(depth[lo] / 255, depthPower);

    positions[i * 3] = (jx / width - 0.5) * 2 * scaleX;
    positions[i * 3 + 1] = (0.5 - jy / height) * 2 * scaleY;
    positions[i * 3 + 2] = (d01 - 0.5) * depthScale;

    if (color && color.length >= (lo + 1) * 4 && colors) {
      const o = lo * 4;
      const r = color[o] / 255;
      const g = color[o + 1] / 255;
      const b = color[o + 2] / 255;
      const rawLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      luma[i] = rawLum;
      // Gentle luminance floor lift so dark illuminated facades stay legible in additive blending
      const lift = 0.16 + 0.84 * Math.min(1, rawLum * 1.15 + d01 * 0.25);
      const scale = rawLum > 0.04 ? lift / Math.max(rawLum, 0.08) : 1;
      colors[i * 3] = Math.min(1, r * Math.min(1.8, scale));
      colors[i * 3 + 1] = Math.min(1, g * Math.min(1.8, scale));
      colors[i * 3 + 2] = Math.min(1, b * Math.min(1.8, scale));
    } else {
      luma[i] = 0.25 + 0.75 * d01;
    }
  }
  return { positions, luma, colors };
}

export interface DepthAssetData {
  color: Uint8ClampedArray | null;
  depth: Uint8Array;
  width: number;
  height: number;
}

const assetCache = new Map<string, Promise<DepthAssetData | null>>();
const resolvedAssets = new Map<string, DepthAssetData | null>();

export function peekDepthAsset(slug: string, withColor = true, maxGrid = 256): DepthAssetData | null | undefined {
  return resolvedAssets.get(`${slug}:${withColor ? 1 : 0}:${maxGrid}`);
}

/** Loads `<slug>-depth.png` (and optional `<slug>-color.webp`) from `/depth/` when registered, capped at `maxGrid` and cached. */
export function loadDepthAsset(slug: string, withColor = true, maxGrid = 256): Promise<DepthAssetData | null> {
  if (!AVAILABLE_DEPTH_ASSETS.includes(slug)) return Promise.resolve(null);
  const key = `${slug}:${withColor ? 1 : 0}:${maxGrid}`;
  let pending = assetCache.get(key);
  if (pending) return pending;
  pending = (async (): Promise<DepthAssetData | null> => {
    try {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.decoding = 'async';
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });
      const [dImg, cImg] = await Promise.all([
        loadImg(`/depth/${slug}-depth.png`),
        withColor ? loadImg(`/depth/${slug}-color.webp`).catch(() => null) : Promise.resolve(null),
      ]);
      const nw = dImg.naturalWidth, nh = dImg.naturalHeight;
      if (!(nw > 0 && nh > 0)) return null;
      const scale = Math.min(1, maxGrid / Math.max(nw, nh));
      const w = Math.max(16, Math.round(nw * scale));
      const h = Math.max(16, Math.round(nh * scale));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(dImg, 0, 0, w, h);
      const dRgba = ctx.getImageData(0, 0, w, h).data;
      const depth = new Uint8Array(w * h);
      for (let i = 0; i < depth.length; i++) depth[i] = dRgba[i * 4];

      let color: Uint8ClampedArray | null = null;
      if (cImg) {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(cImg, 0, 0, w, h);
        color = ctx.getImageData(0, 0, w, h).data;
      }
      const res = { color, depth, width: w, height: h };
      resolvedAssets.set(key, res);
      return res;
    } catch {
      resolvedAssets.set(key, null);
      return null;
    }
  })();
  assetCache.set(key, pending);
  return pending;
}

/** Warms the depth asset cache without blocking startup. */
export function prefetchDepthAsset(slug: string, withColor = false, maxGrid = 128) {
  void loadDepthAsset(slug, withColor, maxGrid);
}
