// components/home/MixSection.tsx
import React from 'react';
import { View, StyleSheet, FlatList, Dimensions } from 'react-native';
import { useUser } from '@clerk/clerk-expo';
import { DiscoveryMixCard } from './DiscoveryMixCard';
import { SectionHeader } from './SectionHeader';
import { useStreamStore } from '@/stores/useStreamStore';
import { useMusicStore } from '@/stores/useMusicStore';
import Colors from '@/constants/Colors';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH * 0.40;

export const MixSection = React.memo(() => {
  const { user } = useUser();
  const fetchDailyMix = useStreamStore(s => s.fetchDailyMix);
  const fetchWeeklyMix = useStreamStore(s => s.fetchWeeklyMix);
  const refreshVersion = useStreamStore(s => s.refreshVersion);
  const isAuthReady = useMusicStore(s => s.isAuthReady);

  React.useEffect(() => {
    if (isAuthReady) {
      fetchDailyMix(refreshVersion > 0);
      fetchWeeklyMix(refreshVersion > 0);
    }
  }, [fetchDailyMix, fetchWeeklyMix, refreshVersion, isAuthReady]);

  const userName = user?.firstName || user?.username || 'You';
  const sectionTitle = `Made For ${userName}`;

  const mixes: Array<{ type: 'daily' | 'weekly'; number: string }> = [
    { type: 'daily', number: '01' },
    { type: 'weekly', number: '01' },
  ];

  return (
    <View style={styles.sectionContainer}>
      <SectionHeader
        title={sectionTitle}
        accentColor={Colors.accent}
      />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        data={mixes}
        keyExtractor={(item) => item.type}
        renderItem={({ item }) => (
          <DiscoveryMixCard type={item.type} number={item.number} width={CARD_WIDTH} />
        )}
      />
    </View>
  );
});

MixSection.displayName = 'MixSection';

const styles = StyleSheet.create({
  sectionContainer: {
    marginTop: 24,
  },
});
