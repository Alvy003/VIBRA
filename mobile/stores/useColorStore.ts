// stores/useColorStore.ts
import { create } from 'zustand';
import { getColors } from 'react-native-image-colors';
import { Platform } from 'react-native';

// Define gradient as a tuple type
type GradientColors = readonly [string, string, string, string];

interface TrackColors {
  gradient: GradientColors;
  dominant: string;
  isLoading: boolean;
}

interface ColorState {
  trackColors: Record<string, TrackColors>;
  extractColors: (trackId: string, artworkUri: string) => Promise<void>;
  getTrackColors: (trackId: string) => TrackColors;
}

// Default neutral gradient - typed as const to make it a tuple
const DEFAULT_GRADIENT: GradientColors = ['#1a1a2e', '#16213e', '#0f0f1a', '#121212'] as const;

const DEFAULT_COLORS: TrackColors = {
  gradient: DEFAULT_GRADIENT,
  dominant: '#1a1a2e',
  isLoading: false,
};

function getSaturationScore(hex: string): number {
  const color = hex.replace('#', '');
  const r = parseInt(color.substring(0, 2), 16) / 255;
  const g = parseInt(color.substring(2, 4), 16) / 255;
  const b = parseInt(color.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);

  return max === 0 ? 0 : (max - min) / max;
}

function lightenColor(hex: string, amount: number): string {
  const color = hex.replace('#', '');

  let r = parseInt(color.substring(0, 2), 16);
  let g = parseInt(color.substring(2, 4), 16);
  let b = parseInt(color.substring(4, 6), 16);

  r = Math.min(255, Math.floor(r + (255 - r) * amount));
  g = Math.min(255, Math.floor(g + (255 - g) * amount));
  b = Math.min(255, Math.floor(b + (255 - b) * amount));

  return `#${r.toString(16).padStart(2, '0')}${g
    .toString(16)
    .padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function getVibrantColor(hex: string): string {
  const color = hex.replace('#', '');

  let r = parseInt(color.substring(0, 2), 16);
  let g = parseInt(color.substring(2, 4), 16);
  let b = parseInt(color.substring(4, 6), 16);

  const gray = (r + g + b) / 3;
  const boost = 1.3;

  r = Math.min(255, Math.max(0, Math.floor(gray + (r - gray) * boost)));
  g = Math.min(255, Math.max(0, Math.floor(gray + (g - gray) * boost)));
  b = Math.min(255, Math.max(0, Math.floor(gray + (b - gray) * boost)));

  return `#${r.toString(16).padStart(2, '0')}${g
    .toString(16)
    .padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function getLuminance(hex: string): number {
  const color = hex.replace('#', '');
  const r = parseInt(color.substring(0, 2), 16) / 255;
  const g = parseInt(color.substring(2, 4), 16) / 255;
  const b = parseInt(color.substring(4, 6), 16) / 255;

  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function normalizeColor(hex: string): string {
  let color = hex;
  const luminance = getLuminance(color);
  const saturation = getSaturationScore(color);

  // Too dark (< 18% luminance) → lighten
  if (luminance < 0.18) {
    color = lightenColor(color, 0.3);
  }

  // Too bright (> 85% luminance) → darken
  if (luminance > 0.85) {
    color = darkenColor(color, 0.35);
  }

  // Too desaturated (< 20% saturation) → boost
  if (saturation < 0.20) {
    color = getVibrantColor(color);
  }

  // Re-check after adjustments - if still gray, shift toward blue-tint default
  const finalSat = getSaturationScore(color);
  if (finalSat < 0.15) {
    // Blend with a subtle blue to avoid pure gray
    return blendColors(color, '#2d4a7c', 0.3);
  }

  return color;
}

// Helper: blend two hex colors
function blendColors(hex1: string, hex2: string, ratio: number): string {
  const c1 = hex1.replace('#', '');
  const c2 = hex2.replace('#', '');

  const r1 = parseInt(c1.substring(0, 2), 16);
  const g1 = parseInt(c1.substring(2, 4), 16);
  const b1 = parseInt(c1.substring(4, 6), 16);

  const r2 = parseInt(c2.substring(0, 2), 16);
  const g2 = parseInt(c2.substring(2, 4), 16);
  const b2 = parseInt(c2.substring(4, 6), 16);

  const r = Math.round(r1 * (1 - ratio) + r2 * ratio);
  const g = Math.round(g1 * (1 - ratio) + g2 * ratio);
  const b = Math.round(b1 * (1 - ratio) + b2 * ratio);

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// Darken a hex color by a percentage
function darkenColor(hex: string, amount: number): string {
  const color = hex.replace('#', '');

  let r = parseInt(color.substring(0, 2), 16);
  let g = parseInt(color.substring(2, 4), 16);
  let b = parseInt(color.substring(4, 6), 16);

  r = Math.max(0, Math.floor(r * (1 - amount)));
  g = Math.max(0, Math.floor(g * (1 - amount)));
  b = Math.max(0, Math.floor(b * (1 - amount)));

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// Adjust saturation (reduce for more muted look)
function adjustSaturation(hex: string, amount: number): string {
  const color = hex.replace('#', '');
  let r = parseInt(color.substring(0, 2), 16);
  let g = parseInt(color.substring(2, 4), 16);
  let b = parseInt(color.substring(4, 6), 16);

  const gray = 0.2989 * r + 0.587 * g + 0.114 * b;

  r = Math.round(r * amount + gray * (1 - amount));
  g = Math.round(g * amount + gray * (1 - amount));
  b = Math.round(b * amount + gray * (1 - amount));

  r = Math.min(255, Math.max(0, r));
  g = Math.min(255, Math.max(0, g));
  b = Math.min(255, Math.max(0, b));

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r: number, g: number, b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function normalizeToSpotifyHSL(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  const [h, s, l] = rgbToHsl(r, g, b);

  // Grayscale covers -> clean charcoal gray; otherwise clamp saturation to [45%, 75%]
  const clampedS = s < 0.12 ? 0 : Math.min(0.75, Math.max(0.45, s));
  // Clamp lightness to [22%, 36%] for rich color + crisp white text contrast
  const clampedL = Math.min(0.36, Math.max(0.22, l));

  return hslToHex(h, clampedS, clampedL);
}

function generateGradient(dominantColor: string): GradientColors {
  const baseColor = normalizeToSpotifyHSL(dominantColor);

  return [
    baseColor,
    darkenColor(baseColor, 0.3),
    darkenColor(baseColor, 0.55),
    '#121212',
  ] as const;
}

// Validate hex color
function isValidHex(color: string): boolean {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(color);
}

// Ensure color is valid hex, fallback to default
function sanitizeColor(color: string | undefined | null, fallback: string): string {
  if (!color) return fallback;
  const sanitized = color.startsWith('#') ? color : `#${color}`;
  return isValidHex(sanitized) ? sanitized : fallback;
}

export const useColorStore = create<ColorState>((set, get) => ({
  trackColors: {},

  getTrackColors: (trackId: string): TrackColors => {
    const colors = get().trackColors[trackId];
    if (colors) return colors;

    // Return last used gradient instead of default
    const lastTrack = Object.values(get().trackColors).slice(-1)[0];
    return lastTrack || DEFAULT_COLORS;
  },

  extractColors: async (trackId: string, artworkUri: string) => {
    // Check if already cached or loading
    const existing = get().trackColors[trackId];
    if (existing?.isLoading) return;

    // Set loading state
    set((state) => ({
      trackColors: {
        ...state.trackColors,
        [trackId]: {
          ...(state.trackColors[trackId] || DEFAULT_COLORS),
          isLoading: true,
        },
      },
    }));

    try {
      const result = await getColors(artworkUri, {
        fallback: '#1a1a2e',
        cache: true,
        key: trackId,
      });

      let dominant: string = '#1a1a2e';
      // console.log('Color result for', trackId, result);

      if (Platform.OS === 'ios') {
        // iOS returns different color properties
        const iosResult = result as {
          background?: string;
          primary?: string;
          secondary?: string;
          detail?: string;
        };
        dominant = sanitizeColor(
          iosResult.background || iosResult.primary || iosResult.secondary,
          '#1a1a2e'
        );
      } else {
        // Android
        const androidResult = result as {
          vibrant?: string;
          darkVibrant?: string;
          dominant?: string;
          muted?: string;
          lightVibrant?: string;
          darkMuted?: string;
          lightMuted?: string;
          average?: string;
        };
        // Prioritize dominant/muted background mood over small vibrant accents
        const candidates = [
          { color: androidResult.dominant, weight: 1.0 },
          { color: androidResult.darkMuted, weight: 0.95 },
          { color: androidResult.muted, weight: 0.85 },
          { color: androidResult.average, weight: 0.75 },
          { color: androidResult.darkVibrant, weight: 0.65 },
          { color: androidResult.vibrant, weight: 0.55 },
          { color: androidResult.lightVibrant, weight: 0.45 },
        ].filter(c => c.color);

        let bestColor = '#1a1a2e';
        let bestScore = 0;

        for (const { color, weight } of candidates) {
          const sanitized = sanitizeColor(color, '#1a1a2e');
          const saturation = getSaturationScore(sanitized);
          const luminance = getLuminance(sanitized);

          // Reject very dark colors (< 8% luminance)
          if (luminance < 0.08) continue;

          // Reject very bright/washed out colors (> 92% luminance)
          if (luminance > 0.92) continue;

          // Reject grays (saturation < 12%)
          if (saturation < 0.12) continue;

          // Spotify-style scoring:
          // 1. Prioritize saturation (vivid colors)
          // 2. Prefer mid-range luminance (not too dark/bright)
          // 3. Apply candidate weight (vibrant > dominant > muted)
          const saturationScore = saturation; // 0-1
          const luminanceScore = 1 - Math.abs(luminance - 0.45); // peak at 45% luminance

          const score = (saturationScore * 0.65 + luminanceScore * 0.35) * weight;

          if (score > bestScore) {
            bestScore = score;
            bestColor = sanitized;
          }
        }

        // Fallback: if no good color found (all rejected), use dominant with normalization
        if (bestScore === 0 && androidResult.dominant) {
          bestColor = sanitizeColor(androidResult.dominant, '#1a1a2e');
        }

        dominant = bestColor;
      }

      const normalized = normalizeColor(dominant);
      const gradient = generateGradient(normalized);

      set((state) => ({
        trackColors: {
          ...state.trackColors,
          [trackId]: {
            gradient,
            dominant: normalized,
            isLoading: false,
          },
        },
      }));
    } catch (error) {
      console.warn('Color extraction failed:', error);
      // Set default colors on failure
      set((state) => ({
        trackColors: {
          ...state.trackColors,
          [trackId]: DEFAULT_COLORS,
        },
      }));
    }
  },
}));