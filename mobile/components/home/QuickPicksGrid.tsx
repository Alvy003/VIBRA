// components/home/QuickPicksGrid.tsx
import React, { useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  FadeIn,
} from 'react-native-reanimated';
import { Play } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useMusicStore } from '@/stores/useMusicStore';
import { usePlayerStore } from '@/stores/usePlayerStore';
import Colors from '@/constants/Colors';
import { RADIUS, COLORS } from '@/constants/design';
import { resolveAssetUrl } from '@/lib/url';
import SongOptions, { SongOptionsRef } from '@/components/SongOptions';

// Placeholder URL - resolveAudioUrl will replace this with a fresh redirector URL at play time
const DUMMY_URL = 'https://raw.githubusercontent.com/anars/blank-audio/master/1-second-of-silence.mp3';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 10;
const HORIZONTAL_PADDING = 16;
const CARD_WIDTH = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GRID_GAP) / 2;
const CARD_HEIGHT = 52;
const ARTWORK_SIZE = 52;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface QuickPickCardProps {
  item?: any;
  index: number;
  onPress?: (item: any) => void;
  onLongPress?: (item: any) => void;
  isPlaceholder?: boolean;
}

const QuickPickCard = React.memo(({
  item,
  index,
  onPress,
  onLongPress,
  isPlaceholder,
}: QuickPickCardProps) => {
  if (isPlaceholder) {
    return (
      <View style={styles.card}>
        <View style={styles.artworkContainerPlaceholder}>
          <Play size={18} color={Colors.placeholderGlyph} />
        </View>
        <View style={styles.textContainer}>
          <View style={styles.titlePlaceholder} />
          <View style={styles.artistPlaceholder} />
        </View>
      </View>
    );
  }

  const scale = useSharedValue(1);

  const resolvedUri = useMemo(() => resolveAssetUrl(item.imageUrl), [item.imageUrl]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const handlePress = () => {
    onPress?.(item);
  };

  return (
    <AnimatedPressable
      entering={FadeIn.delay(index * 40).duration(250)}
      onPress={handlePress}
      onLongPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        onLongPress?.(item);
      }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.card, animatedStyle]}
    >
      {/* Artwork */}
      <View style={styles.artworkContainer}>
        {resolvedUri ? (
          <Image
            source={{ uri: resolvedUri, width: 104, height: 104 }}
            style={styles.artwork}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
        ) : (
          <View style={styles.artworkContainerPlaceholder}>
            <Play size={18} color={Colors.placeholderGlyph} />
          </View>
        )}
      </View>

      {/* Text content */}
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {item.artist}
        </Text>
      </View>
    </AnimatedPressable>
  );
});

export const QuickPicksGrid = React.memo(() => {
  const quickPicks = useMusicStore(s => s.quickPicks);
  const fetchQuickPicks = useMusicStore(s => s.fetchQuickPicks);
  const refreshVersion = useMusicStore(s => s.refreshVersion);
  const isAuthReady = useMusicStore(s => s.isAuthReady);

  React.useEffect(() => {
    if (isAuthReady) {
      fetchQuickPicks(refreshVersion > 0);
    }
  }, [fetchQuickPicks, refreshVersion, isAuthReady]);

  const featuredSongs = useMusicStore(s => s.featuredSongs);
  const playTrack = usePlayerStore(s => s.playTrack);
  const optionsRef = React.useRef<SongOptionsRef>(null);

  const displayPicks = useMemo(() => {
    if (quickPicks.length > 0) return quickPicks.slice(0, 6);
    if (featuredSongs.length > 0) return featuredSongs.slice(0, 6);
    return Array(6).fill({ isPlaceholder: true });
  }, [quickPicks, featuredSongs]);

  const handlePlay = useCallback((song: any) => {
    const source = song.source || (song.videoId ? 'youtube' : 'jiosaavn');
    const rawId = song.externalId || song._id || song.videoId || song.id;
    const trackId = rawId
      ? (source === 'jiosaavn' && !String(rawId).startsWith('jiosaavn_')
          ? `jiosaavn_${rawId}`
          : String(rawId))
      : `${song.title}-${song.artist}`;

    playTrack({
      id: trackId,
      externalId: trackId,
      url: DUMMY_URL,
      title: song.title,
      artist: song.artist,
      artwork: song.imageUrl,
      duration: song.duration,
      source,
    } as any);
  }, [playTrack]);

  const handleLongPress = useCallback((song: any) => {
    optionsRef.current?.open(song);
  }, []);

  if (displayPicks.length === 0) return null;

  const rows = [];
  for (let i = 0; i < displayPicks.length; i += 2) {
    rows.push(displayPicks.slice(i, i + 2));
  }

  return (
    <View style={styles.container}>
      {/* Section header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Quick Picks</Text>
      </View>

      {/* Grid */}
      <View style={styles.grid}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.row}>
            {Array.isArray(row) && row.map((item, colIndex) => (
              <QuickPickCard
                key={item.isPlaceholder ? `placeholder-${rowIndex * 2 + colIndex}` : `${item._id || item.id}-${rowIndex * 2 + colIndex}`}
                item={item.isPlaceholder ? undefined : item}
                index={rowIndex * 2 + colIndex}
                onPress={handlePlay}
                onLongPress={handleLongPress}
                isPlaceholder={item.isPlaceholder}
              />
            ))}
            {Array.isArray(row) && row.length === 1 ? <View style={styles.cardPlaceholder} /> : null}
          </View>
        ))}
      </View>

      <SongOptions ref={optionsRef} />
    </View>
  );
});

QuickPicksGrid.displayName = 'QuickPicksGrid';

const styles = StyleSheet.create({
  container: {
    paddingTop: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: HORIZONTAL_PADDING,
    marginBottom: 12,
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  grid: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: GRID_GAP,
  },
  row: {
    flexDirection: 'row',
    gap: GRID_GAP,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.xs,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  cardPlaceholder: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  artworkContainer: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    overflow: 'hidden',
    backgroundColor: Colors.placeholderBg,
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    flex: 1,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  artworkContainerPlaceholder: {
    width: ARTWORK_SIZE,
    height: ARTWORK_SIZE,
    backgroundColor: Colors.placeholderBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  titlePlaceholder: {
    width: '70%',
    height: 11,
    backgroundColor: Colors.placeholderText,
    borderRadius: 4,
    marginBottom: 6,
  },
  artistPlaceholder: {
    width: '40%',
    height: 9,
    backgroundColor: Colors.placeholderSubtitleText,
    borderRadius: 3,
  },
});
