// components/home/DiscoveryMixCard.tsx
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Lock, Sparkles } from 'lucide-react-native';
import { AnimatedCard } from '../AnimatedCard';
import { useStreamStore } from '@/stores/useStreamStore';
import { useToastStore } from '@/stores/useToastStore';
import { resolveAssetUrl } from '@/lib/url';
import Colors from '@/constants/Colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DEFAULT_CARD_WIDTH = SCREEN_WIDTH * 0.38;

interface DiscoveryMixCardProps {
  type: 'daily' | 'weekly';
  number?: string;
  width?: number;
}

export const DiscoveryMixCard = React.memo(({ type, number, width }: DiscoveryMixCardProps) => {
  const router = useRouter();
  const dailyMix = useStreamStore(s => s.dailyMix);
  const weeklyMix = useStreamStore(s => s.weeklyMix);

  const isWeekly = type === 'weekly';
  const mixData = isWeekly ? weeklyMix?.results : dailyMix;
  const isEligible = isWeekly ? weeklyMix?.eligible : !!(dailyMix && dailyMix.length > 0);

  const cardWidth = width || DEFAULT_CARD_WIDTH;

  // Extract first song artwork as cover image (Spotify style)
  const firstSong = mixData && mixData.length > 0 ? mixData[0] : null;
  const imageUrl = firstSong?.imageUrl || firstSong?.artwork || firstSong?.image;
  const resolvedUri = useMemo(() => resolveAssetUrl(imageUrl), [imageUrl]);

  // Extract top artists included in this mix for the 2-line subtitle
  const artistSubtext = useMemo(() => {
    if (!mixData || mixData.length === 0) return 'Personalized music mix';
    const artists = mixData
      .map((s: any) => s.artist)
      .filter((a: any) => typeof a === 'string' && a.trim().length > 0);
    const uniqueArtists = Array.from(new Set(artists)).slice(0, 3);
    if (uniqueArtists.length === 0) return 'Personalized music mix';
    return `${uniqueArtists.join(', ')} and more`;
  }, [mixData]);

  const badgeText = isWeekly ? 'Weekly Mix' : 'Daily Mix';
  const numberText = number || '01';
  const badgeBgColor = isWeekly ? '#F5D400' : '#00F5D4';

  const handlePress = () => {
    if (!isEligible) {
      useToastStore.getState().showToast({ message: `Keep listening to unlock ${badgeText}.` });
      return;
    }
    router.push({
      pathname: "/(tabs)/playlist/[id]" as any,
      params: { id: `${type}-mix`, from: 'home' }
    });
  };

  return (
    <AnimatedCard
      onPress={handlePress}
      scaleDown={0.97}
      enableHaptic={true}
      style={{ width: cardWidth, marginRight: 14 }}
    >
      {/* Artwork Container */}
      <View style={[styles.artworkContainer, { width: cardWidth, height: cardWidth }]}>
        {resolvedUri ? (
          <Image
            source={{ uri: resolvedUri, width: 250, height: 250 }}
            contentFit="cover"
            style={styles.artwork}
            cachePolicy="memory-disk"
            transition={150}
          />
        ) : (
          <View style={styles.fallbackContainer}>
            <Sparkles size={36} color={Colors.textSecondary} />
          </View>
        )}

        {/* Subtle Dark Vignette Overlay for Badge Contrast */}
        <View style={styles.vignetteOverlay} />

        {/* Spotify-Style Bottom Badges Overlay */}
        <View style={styles.badgeRow}>
          {/* Daily / Weekly Mix Pill */}
          <View style={[styles.mixPill, { backgroundColor: badgeBgColor }]}>
            <Text style={styles.mixPillText}>{badgeText}</Text>
          </View>

          {/* Number Box (01, 02) */}
          <View style={[styles.numberBox, { backgroundColor: badgeBgColor }]}>
            <Text style={styles.numberBoxText}>{numberText}</Text>
          </View>
        </View>

        {/* Lock Overlay if not unlocked yet */}
        {!isEligible && (
          <View style={styles.lockedOverlay}>
            <View style={styles.lockIconBox}>
              <Lock color="#FFFFFF" size={24} />
            </View>
            {isWeekly && (
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.min(((weeklyMix?.progress?.count || 0) / 20) * 100, 100)}%` }
                  ]}
                />
              </View>
            )}
          </View>
        )}
      </View>

      {/* Info Section Below Artwork */}
      <View style={styles.cardInfo}>
        <Text numberOfLines={2} style={styles.cardSubtitle}>
          {artistSubtext}
        </Text>
      </View>
    </AnimatedCard>
  );
});

DiscoveryMixCard.displayName = 'DiscoveryMixCard';

const styles = StyleSheet.create({
  artworkContainer: {
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: Colors.placeholderBg,
    position: 'relative',
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  fallbackContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.surfaceLighter,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vignetteOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  brandBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mixPill: {
    backgroundColor: '#00F5D4', // Spotify-style bright cyan pill
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 2,
  },
  mixPillText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  numberBox: {
    backgroundColor: '#00F5D4',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 2,
  },
  numberBoxText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '900',
  },
  cardInfo: {
    paddingTop: 6,
    paddingBottom: 2,
  },
  cardSubtitle: {
    color: Colors.textSecondary,
    fontSize: 11.5,
    fontWeight: '400',
    lineHeight: 15,
  },
  lockedOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBar: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.0)',
    borderRadius: 1.5,
    overflow: 'hidden',
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
});
