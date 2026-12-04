// components/MarqueeText.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marquee } from '@animatereactnative/marquee';
import { LinearGradient } from 'expo-linear-gradient';
import MaskedView from '@react-native-masked-view/masked-view';

interface MarqueeTextProps {
  text: string;
  style?: any;
  duration?: number;
  delay?: number;
  fadeWidth?: number;
  disableFade?: boolean;
}

const MarqueeText = React.memo(({
  text,
  style,
  duration = 10000,
  delay = 2000,
  fadeWidth = 24,
  disableFade = false,
}: MarqueeTextProps) => {
  const flatStyle = StyleSheet.flatten(style) || {};
  const fontSize = flatStyle.fontSize || 16;
  const lineHeight = flatStyle.lineHeight || fontSize * 1.3;

  const [containerWidth, setContainerWidth] = React.useState(0);
  const [textWidth, setTextWidth] = React.useState(0);

  const [isReady, setIsReady] = React.useState(false);

  // Consider it overflowing only if it exceeds the animation threshold securely
  const isOverflowing = containerWidth > 0 && textWidth > containerWidth + 2;

  React.useEffect(() => {
    if (isOverflowing && !disableFade) {
      setIsReady(false);
      const timer = setTimeout(() => {
        setIsReady(true);
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [isOverflowing, delay, disableFade]);

  const ticker = (
    <Marquee
      spacing={50}
      speed={isReady ? 0.3 : 0}
      style={style}
    >
      <Text style={style}>{text}</Text>
    </Marquee>
  );

  return (
    <View
      pointerEvents="none"
      style={[styles.container, { height: lineHeight }]}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <Text
        pointerEvents="none"
        style={[style, { position: 'absolute', opacity: 0, width: 5000, left: -9999 }]}
        onTextLayout={(e) => {
          if (e.nativeEvent.lines.length > 0) {
            setTextWidth(e.nativeEvent.lines[0].width);
          }
        }}
      >
        {text}
      </Text>

      {/* Static text only when not overflowing or fade disabled */}
      {(!isOverflowing || disableFade) && (
        <View style={[styles.tickerWrapper, { height: lineHeight }]}>
          <Text style={style} numberOfLines={1} ellipsizeMode="clip">{text}</Text>
        </View>
      )}

      {/* Marquee stays visible from frame 1 (speed=0 during delay) so text clips cleanly at exact container edge */}
      {isOverflowing && !disableFade && (
        <View style={{ flex: 1 }}>
          <MaskedView
            style={styles.maskedView}
            maskElement={
              <LinearGradient
                colors={isReady ? ['transparent', '#000', '#000', 'transparent'] : ['#000', '#000', '#000', 'transparent']}
                locations={[0, 0.05, 0.95, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.maskRow}
              />
            }
          >
            <View style={[styles.tickerWrapper, { height: lineHeight }]}>
              {ticker}
            </View>
          </MaskedView>
        </View>
      )}
    </View>
  );
});

MarqueeText.displayName = 'MarqueeText';
export default MarqueeText;

const styles = StyleSheet.create({
  container: {
    width: '100%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  maskedView: {
    flex: 1,
  },
  maskRow: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  tickerWrapper: {
    justifyContent: 'center',
    width: '100%',
  },
});