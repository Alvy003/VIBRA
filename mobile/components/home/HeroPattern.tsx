// components/home/HeroPattern.tsx
import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useMusicStore } from '@/stores/useMusicStore';
import { useColorStore } from '@/stores/useColorStore';
import { resolveAssetUrl } from '@/lib/url';
import Colors from '@/constants/Colors';

interface HeroPatternProps {
  height?: number;
}

// Convert vibrant artwork color into muted dark atmospheric top tone
function getMutedAtmosphereColor(hexColor: string | undefined, opacity: number = 0.45): string {
  if (!hexColor || hexColor === '#1a1a2e' || hexColor === '#000000') {
    return `rgba(58, 25, 88, ${opacity})`; // Subtle YT Music dark plum default
  }

  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2) || '0', 16);
  const g = parseInt(hex.substring(2, 4) || '0', 16);
  const b = parseInt(hex.substring(4, 6) || '0', 16);

  // Darken RGB values by scaling down 65%
  const mutedR = Math.round(r * 0.35);
  const mutedG = Math.round(g * 0.35);
  const mutedB = Math.round(b * 0.35);

  return `rgba(${mutedR}, ${mutedG}, ${mutedB}, ${opacity})`;
}

export const HeroPattern = React.memo(({ 
  height = 300,
}: HeroPatternProps) => {
  const quickPicks = useMusicStore(s => s.quickPicks);
  const firstSong = quickPicks && quickPicks.length > 0 ? (quickPicks[0] as any) : null;
  const firstSongId = firstSong?._id || firstSong?.id || 'none';
  const rawImage = firstSong?.imageUrl || firstSong?.artwork;
  const artworkUri = rawImage ? resolveAssetUrl(rawImage) : '';

  const extractColors = useColorStore(s => s.extractColors);
  const trackColors = useColorStore(s => s.getTrackColors(firstSongId));

  useEffect(() => {
    if (firstSongId && firstSongId !== 'none' && artworkUri) {
      extractColors(firstSongId, artworkUri);
    }
  }, [firstSongId, artworkUri, extractColors]);

  // Seamlessly blend into app dark theme Colors.background (#121212)
  const gradientColors: [string, string, string, string] = useMemo(() => {
    const rawColor = trackColors?.dominant;
    const topColor = getMutedAtmosphereColor(rawColor, 0.45);
    const midColor = getMutedAtmosphereColor(rawColor, 0.18);

    return [
      topColor,             // Subtle muted artwork theme
      midColor,             // Soft mid-fade
      'rgba(18, 18, 18, 0.70)',
      Colors.background,    // Perfect match to #121212 app background
    ];
  }, [trackColors]);

  return (
    <View style={[styles.container, { height }]}>
      {/* Dynamic Linear Gradient */}
      <LinearGradient
        colors={gradientColors}
        locations={[0, 0.35, 0.70, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
});

HeroPattern.displayName = 'HeroPattern';

const styles = StyleSheet.create({
  container: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: Colors.background,
  },
});
