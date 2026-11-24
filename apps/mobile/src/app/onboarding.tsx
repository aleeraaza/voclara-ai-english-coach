import { useRef, useState, type ComponentRef } from 'react';
import { Image, ScrollView, StyleSheet, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Icon, Txt, type IconName } from '@/components';
import { useOnboarding } from '@/lib/auth';
import { brand } from '@/lib/brand';
import { useTheme } from '@/theme';

function Frame({ source, label }: { source: ImageSourcePropType; label: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: '100%',
        maxHeight: 220,
        aspectRatio: 1.4,
        borderRadius: t.radius.xl,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: t.colors.border,
        backgroundColor: t.colors.surface,
      }}
    >
      <Image source={source} accessibilityLabel={label} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
    </View>
  );
}

function SlideTalk() {
  const t = useTheme();
  return (
    <View style={{ width: '100%', gap: t.space.md }}>
      <Frame source={brand.talk} label="Glowing green and gold AI voice orb with sound waves" />
      <View style={{ backgroundColor: t.colors.surface, borderWidth: 2, borderColor: t.colors.border, borderRadius: t.radius.lg, padding: t.space.lg, gap: t.space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pulse" size={18} color={t.colors.primary} />
          </View>
          <View style={{ flex: 1, backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.md, paddingHorizontal: t.space.md, paddingVertical: t.space.sm }}>
            <Txt variant="small">Hi! I&apos;m Maya. Tell me about your day.</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: t.space.sm }}>
          <View style={{ backgroundColor: t.colors.primary, borderRadius: t.radius.md, paddingHorizontal: t.space.md, paddingVertical: t.space.sm }}>
            <Txt variant="small" tone="onPrimary">
              I went to university and...
            </Txt>
          </View>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="mic" size={18} color={t.colors.onAccent} />
          </View>
        </View>
      </View>
    </View>
  );
}

function SlideBand() {
  const t = useTheme();
  return (
    <View style={{ width: '100%', gap: t.space.md }}>
      <Frame source={brand.band} label="Golden band medallion with rising green progress bars" />
      <View style={{ backgroundColor: t.colors.surface, borderWidth: 2, borderColor: t.colors.border, borderRadius: t.radius.lg, padding: t.space.lg, gap: t.space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="ribbon" size={18} color={t.colors.onAccent} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="label" tone="muted">
              Estimated band
            </Txt>
            <Txt variant="caption" tone="muted">
              IELTS-style practice
            </Txt>
          </View>
          <Txt variant="title" tone="primary">
            6.5
          </Txt>
        </View>
      </View>
    </View>
  );
}

function SlideUrdu() {
  const t = useTheme();
  return (
    <View style={{ width: '100%', gap: t.space.md }}>
      <Frame source={brand.urdu} label="Two overlapping speech cards connected by a glowing translation arc" />
      <View style={{ backgroundColor: t.colors.surface, borderWidth: 2, borderColor: t.colors.border, borderRadius: t.radius.lg, padding: t.space.lg, gap: t.space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <Icon name="close-circle" color={t.colors.danger} />
          <Txt style={{ textDecorationLine: 'line-through', color: t.colors.danger }}>I go yesterday</Txt>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <Icon name="checkmark-circle" color={t.colors.primary} />
          <Txt variant="bodyStrong" tone="primary">
            I went yesterday
          </Txt>
        </View>
        <View style={{ backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.colors.border, padding: t.space.md }}>
          <Txt style={{ fontSize: 16, lineHeight: 26, writingDirection: 'rtl', textAlign: 'right' }}>
            “کل” ماضی ہے، اس لیے go کی جگہ went بولیں۔
          </Txt>
        </View>
      </View>
    </View>
  );
}

function Chip({ icon, label, color }: { icon: IconName; label: string; color: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: t.space.xs,
        backgroundColor: t.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: t.colors.border,
        borderRadius: t.radius.pill,
        paddingHorizontal: t.space.md,
        paddingVertical: t.space.xs,
      }}
    >
      <Icon name={icon} size={16} color={color} />
      <Txt variant="caption" style={{ fontFamily: t.fonts.bold }}>
        {label}
      </Txt>
    </View>
  );
}

function SlideInterview() {
  const t = useTheme();
  return (
    <View style={{ width: '100%', gap: t.space.md }}>
      <Frame source={brand.interview} label="Career briefcase, golden studio microphone, and rising star badge" />
      <View style={{ backgroundColor: t.colors.surface, borderWidth: 2, borderColor: t.colors.border, borderRadius: t.radius.lg, padding: t.space.lg, gap: t.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: t.colors.violetSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="briefcase" size={18} color={t.colors.violet} />
          </View>
          <Txt variant="heading" style={{ flex: 1 }}>
            Field Interview
          </Txt>
          <View style={{ backgroundColor: t.colors.primarySoft, borderRadius: t.radius.pill, paddingHorizontal: t.space.sm, paddingVertical: 2 }}>
            <Txt variant="caption" tone="primary" style={{ fontFamily: t.fonts.bold }}>
              8–10 Qs
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm }}>
          <Chip icon="laptop-outline" label="Software" color={t.colors.primary} />
          <Chip icon="business-outline" label="Banking" color={t.colors.info} />
          <Chip icon="medkit-outline" label="Nursing" color={t.colors.violet} />
        </View>
      </View>
    </View>
  );
}

const SLIDES = [
  {
    art: <SlideTalk />,
    title: "Talk, don't type.",
    body: 'Have real spoken conversations with Maya, your AI English coach, any time.',
  },
  {
    art: <SlideBand />,
    title: 'Ace IELTS & speaking exams.',
    body: 'IELTS-style mocks give you an estimated band and the 3 fixes that matter most.',
  },
  {
    art: <SlideUrdu />,
    title: 'Explained in Urdu.',
    body: 'Every correction comes with a simple explanation in your own language.',
  },
  {
    art: <SlideInterview />,
    title: 'Practise for your field interview.',
    body: 'Answer realistic role-specific questions with Maya and get clear feedback before the real day.',
  },
];

export default function Onboarding() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { finishOnboarding } = useOnboarding();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  const go = (i: number) => {
    scroller.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <Image source={brand.waves} pointerEvents="none" resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.55 }]} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: t.space.xl, paddingTop: t.space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
          <Image
            source={brand.logo}
            accessibilityLabel="Voclara logo"
            style={{ width: 36, height: 36, borderRadius: t.radius.sm, borderWidth: 1, borderColor: t.colors.border }}
          />
          <Txt variant="heading">Voclara</Txt>
        </View>
        <Button title="Skip" variant="ghost" onPress={finishOnboarding} />
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => (
          <View key={i} style={{ width, paddingHorizontal: t.space.xl, justifyContent: 'center', gap: t.space.xl }}>
            {s.art}
            <View style={{ gap: t.space.sm }}>
              <Txt variant="title" align="center" accessibilityRole="header">
                {s.title}
              </Txt>
              <Txt tone="muted" align="center">
                {s.body}
              </Txt>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: t.space.xl, paddingBottom: t.space.xl, gap: t.space.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: t.space.sm }} accessibilityLabel={`Onboarding step ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === index ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === index ? t.colors.primary : t.colors.border,
              }}
            />
          ))}
        </View>
        <Button
          title={last ? 'Get started' : 'Next'}
          size="lg"
          icon={last ? 'rocket-outline' : 'arrow-forward'}
          onPress={() => (last ? finishOnboarding() : go(index + 1))}
        />
      </View>
    </SafeAreaView>
  );
}
