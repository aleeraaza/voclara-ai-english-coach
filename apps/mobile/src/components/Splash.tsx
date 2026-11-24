/**
 * Animated launch screen, shown over the app while fonts and the session
 * load. Stays at least `motion.splashMin` so it never flickers, then fades.
 *
 * Matches the Stitch Splash: green field, Maya orb, wordmark, sound bars,
 * and a "Powered by Maya" footer.
 *
 * (The very first native splash is configured in app.json and changes only
 * with a new build; this screen takes over as soon as JavaScript runs.)
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { useAnimatedValue } from './anim';

import { brand } from '@/lib/brand';
import { useTheme } from '@/theme';

import { Gradient, Icon, Txt } from './core';
import { SoundWave } from './voice';

interface SplashProps {
  /** Fonts loaded and auth state known. */
  ready: boolean;
  /** Fonts are usable (the wordmark waits for them). */
  fontsReady: boolean;
  onDone: () => void;
}

export function Splash({ ready, fontsReady, onDone }: SplashProps) {
  const t = useTheme();
  const orb = useAnimatedValue(0);
  const words = useAnimatedValue(0);
  const tagline = useAnimatedValue(0);
  const exit = useAnimatedValue(1);
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    Animated.spring(orb, { toValue: 1, useNativeDriver: true, speed: 6, bounciness: 8 }).start();
    const id = setTimeout(() => setMinElapsed(true), t.motion.splashMin);
    return () => clearTimeout(id);
  }, [orb, t.motion.splashMin]);

  useEffect(() => {
    if (!fontsReady) return;
    Animated.stagger(180, [
      Animated.timing(words, { toValue: 1, duration: t.motion.intro, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(tagline, { toValue: 1, duration: t.motion.intro, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [fontsReady, tagline, words, t.motion.intro]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(exit, { toValue: 0, duration: t.motion.slow, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(
      ({ finished }) => finished && onDone(),
    );
  }, [exit, minElapsed, onDone, ready, t.motion.slow]);

  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: exit, zIndex: 100 }]} accessibilityLabel="Voclara is loading">
      <Gradient name="brand" style={styles.fill}>
        <View style={{ flex: 1 }} />
        <Animated.View
          style={{
            alignItems: 'center',
            gap: t.space.xl,
            opacity: orb,
            transform: [{ scale: orb.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
          }}
        >
          <Image
            source={brand.maya}
            accessibilityLabel="Maya glowing voice orb"
            style={{
              width: 144,
              height: 144,
              borderRadius: t.radius.xl,
              borderWidth: 2,
              borderColor: 'rgba(255,255,255,0.2)',
            }}
          />
          <SoundWave bars={6} height={32} color={t.colors.accent} />
          {fontsReady && (
            <View style={{ alignItems: 'center', gap: t.space.sm }}>
              <Animated.View style={rise(words)}>
                <Txt variant="display" tone="onBrand" align="center">
                  Voclara
                </Txt>
              </Animated.View>
              <Animated.View style={rise(tagline)}>
                <Txt tone="onBrandMuted" align="center">
                  Speak English with confidence
                </Txt>
              </Animated.View>
            </View>
          )}
        </Animated.View>
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: t.space.xxxl }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
            <Icon name="pulse" size={16} color={t.colors.onBrandMuted} />
            <Txt variant="caption" tone="onBrandMuted" style={{ fontFamily: t.fonts.bold, letterSpacing: 0.4 }}>
              Powered by Maya AI Coach
            </Txt>
          </View>
        </View>
      </Gradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 32 },
});
