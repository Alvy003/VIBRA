import Colors from '@/constants/Colors';
import { usePlayerStore } from '@/stores/usePlayerStore';
import { useRemoteConnectStore } from '@/stores/useRemoteConnectStore';
import React, { useCallback } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { State } from 'react-native-track-player';
import { SharpPause, SharpPlay } from './SharpIcons';

export function BottomPlaybackButton() {
  const isPlaying = usePlayerStore(s => s.isPlaying);
  const playbackState = usePlayerStore(s => s.playbackState);
  const togglePlay = usePlayerStore(s => s.togglePlay);
  const selectedDeviceId = useRemoteConnectStore(s => s.selectedDeviceId);
  const remoteDevice = useRemoteConnectStore(s =>
    s.devices.find(d => d.deviceId === s.selectedDeviceId)
  );
  const sendCommand = useRemoteConnectStore(s => s.sendCommand);

  const scale = useSharedValue(1);

  const handlePress = useCallback(() => {
    if (selectedDeviceId) {
      if (remoteDevice) {
        sendCommand(remoteDevice.isPlaying ? 'pause' : 'play');
      }
      return;
    }
    togglePlay();
  }, [selectedDeviceId, remoteDevice, sendCommand, togglePlay]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const showPause = selectedDeviceId
    ? Boolean(remoteDevice?.isPlaying)
    : isPlaying || playbackState === State.Buffering || playbackState === State.Loading;

  return (
    <TouchableOpacity
      onPress={handlePress}
      style={styles.controlButton}
      activeOpacity={1}
    >
      <Animated.View style={animatedStyle}>
        {showPause ? (
          <SharpPause size={24} color={Colors.textPrimary} />
        ) : (
          <SharpPlay size={24} color={Colors.textPrimary} style={{ marginLeft: 2 }} />
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  controlButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
