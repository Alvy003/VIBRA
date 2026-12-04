import React, { useRef, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { SharpPlay, SharpPause, SharpSkipNext, SharpSkipBack, SharpShuffle, SharpRepeat } from '../SharpIcons';
import ControlButton from '../ControlButton';
import Colors from '@/constants/Colors';
import { State } from 'react-native-track-player';
import { usePlayerStore } from '@/stores/usePlayerStore';
import { useRemoteConnectStore } from '@/stores/useRemoteConnectStore';

interface PlaybackControlsProps {
  isTinyScreen: boolean;
  isSmallScreen: boolean;
  controlsStageStyle: any;
}

const ACCENT_COLOR = Colors.accent;

const PlaybackControls = React.memo(({
  isTinyScreen,
  isSmallScreen,
  controlsStageStyle,
}: PlaybackControlsProps) => {
  // Atomic Store Subscriptions
  const isPlaying = usePlayerStore(s => s.isPlaying);
  const playbackState = usePlayerStore(s => s.playbackState);
  const shuffleMode = usePlayerStore(s => s.shuffleMode);
  const repeatMode = usePlayerStore(s => s.repeatMode);

  const togglePlay = usePlayerStore(s => s.togglePlay);
  const playNext = usePlayerStore(s => s.playNext);
  const playPrevious = usePlayerStore(s => s.playPrevious);
  const toggleShuffle = usePlayerStore(s => s.toggleShuffle);
  const toggleRepeat = usePlayerStore(s => s.toggleRepeat);

  const selectedDeviceId = useRemoteConnectStore(s => s.selectedDeviceId);
  const remoteDevice = useRemoteConnectStore(s =>
    s.devices.find(d => d.deviceId === s.selectedDeviceId)
  );
  const sendCommand = useRemoteConnectStore(s => s.sendCommand);
  const isRemote = Boolean(selectedDeviceId && remoteDevice);

  const handleTogglePlay = () => {
    if (selectedDeviceId) {
      if (remoteDevice) sendCommand(remoteDevice.isPlaying ? 'pause' : 'play');
      return;
    }
    togglePlay();
  };

  const handleNext = () => {
    if (selectedDeviceId) {
      if (remoteDevice) sendCommand('next');
      return;
    }
    playNext();
  };

  const handlePrevious = () => {
    if (selectedDeviceId) {
      if (remoteDevice) sendCommand('previous');
      return;
    }
    playPrevious();
  };



  return (
    <Animated.View style={[styles.mainControls, isTinyScreen && { marginTop: 8, marginBottom: 16 }, { marginBottom: isTinyScreen ? 10 : (isSmallScreen ? 15 : 25) }, controlsStageStyle]}>
      <ControlButton onPress={isRemote ? () => {} : toggleShuffle} size="medium">
        <View style={{ alignItems: 'center', opacity: isRemote ? 0.3 : 1 }}>
          <SharpShuffle
            size={22}
            color={shuffleMode ? ACCENT_COLOR : 'rgba(218, 214, 214, 1)'}
          />
          {shuffleMode && (
            <View style={{
              width: 4,
              height: 4,
              borderRadius: 2,
              backgroundColor: ACCENT_COLOR,
              marginTop: 2,
              position: 'absolute',
              bottom: -6
            }} />
          )}
        </View>
      </ControlButton>

      <ControlButton onPress={handlePrevious} size="large">
        <SharpSkipBack size={23} color={Colors.textPrimary} />
      </ControlButton>

      <ControlButton onPress={handleTogglePlay} size="xl" variant="solid">
        {(isRemote ? Boolean(remoteDevice?.isPlaying) : (isPlaying || playbackState === State.Buffering || playbackState === State.Loading)) ? (
          <SharpPause size={30} color={Colors.background} />
        ) : (
          <SharpPlay size={30} color={Colors.background} style={{ marginLeft: 3 }} />
        )}
      </ControlButton>

      <ControlButton onPress={handleNext} size="large">
        <SharpSkipNext size={23} color={Colors.textPrimary} />
      </ControlButton>

      <ControlButton onPress={isRemote ? () => {} : toggleRepeat} size="medium">
        <View style={{ alignItems: 'center', opacity: isRemote ? 0.3 : 1 }}>
          <SharpRepeat
            size={24}
            color={repeatMode !== 'off' ? ACCENT_COLOR : 'rgba(218, 214, 214, 1)'}
          />
          {repeatMode !== 'off' && (
            <View style={{
              width: 4,
              height: 4,
              borderRadius: 2,
              backgroundColor: ACCENT_COLOR,
              marginTop: 2,
              position: 'absolute',
              bottom: -6
            }} />
          )}
        </View>
      </ControlButton>
    </Animated.View>
  );
});

PlaybackControls.displayName = 'PlaybackControls';

const styles = StyleSheet.create({
  mainControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    marginTop: 8,
  },
});

export default PlaybackControls;
