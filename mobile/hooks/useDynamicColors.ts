import { useEffect, useState } from 'react';
import { getColors } from 'react-native-image-colors';
import { normalizeToSpotifyHSL } from '@/stores/useColorStore';
import { resolveAssetUrl } from '@/lib/url';
import Colors from '@/constants/Colors';

export interface DynamicColors {
  primary: string;
  darkened: string;
  isDark: boolean;
}

const DEFAULT_COLORS: DynamicColors = {
  primary: Colors.background,
  darkened: Colors.background,
  isDark: true,
};

export function useDynamicColors(imageUrl?: string): DynamicColors {
  const [colors, setColors] = useState<DynamicColors>(DEFAULT_COLORS);

  useEffect(() => {
    if (!imageUrl) return;

    const resolvedUrl = resolveAssetUrl(imageUrl);
    if (!resolvedUrl) return;

    const fetchColors = async () => {
      try {
        const result = await getColors(resolvedUrl, {
          fallback: Colors.background,
          cache: true,
          key: resolvedUrl,
        });

        switch (result.platform) {
          case 'android': {
            const raw = result.vibrant || result.darkVibrant || result.dominant || result.darkMuted || result.muted || DEFAULT_COLORS.primary;
            setColors({
              primary: normalizeToSpotifyHSL(raw),
              darkened: '#121212',
              isDark: true,
            });
            break;
          }
          case 'ios': {
            const raw = result.background || DEFAULT_COLORS.primary;
            setColors({
              primary: normalizeToSpotifyHSL(raw),
              darkened: '#121212',
              isDark: true,
            });
            break;
          }
          case 'web': {
            const raw = result.dominant || result.vibrant || DEFAULT_COLORS.primary;
            setColors({
              primary: normalizeToSpotifyHSL(raw),
              darkened: '#121212',
              isDark: true,
            });
            break;
          }
          default:
            setColors(DEFAULT_COLORS);
        }
      } catch (error) {
        setColors(DEFAULT_COLORS);
      }
    };

    fetchColors();
  }, [imageUrl]);

  return colors;
}
