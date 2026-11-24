import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Image, Pressable, View } from 'react-native';

import {
  Button,
  Card,
  Icon,
  ModeTile,
  Notice,
  Screen,
  SectionTitle,
  StatWidget,
  Txt,
} from '@/components';
import { brand } from '@/lib/brand';
import { useAuth } from '@/lib/auth';
import { formatMinutes, greeting } from '@/lib/format';
import { useProgress } from '@/lib/useProgress';
import { useTheme } from '@/theme';

const TIPS = [
  'Answer in full sentences. "Yes" is easy; "Yes, because…" shows real fluency.',
  'Pausing is fine. Say "Let me think…" instead of "umm".',
  'Use past tense for anything that already happened: "yesterday I went", not "I go".',
  'Give one example for every opinion. Examiners love specifics.',
  'Record a 2-minute talk daily. Small, regular practice beats one long session.',
  'Learn phrases, not single words: "make a decision", "take a break".',
  'Speak a little slower than feels natural. Clear beats fast.',
];

function tipOfTheDay(): string {
  const day = Math.floor(Date.now() / 86_400_000);
  return TIPS[day % TIPS.length]!;
}

export default function Home() {
  const t = useTheme();
  const { me, refreshMe } = useAuth();
  const progress = useProgress();

  useFocusEffect(
    useCallback(() => {
      refreshMe().catch(() => null);
    }, [refreshMe]),
  );

  const balance = me?.minutes.balance_secs ?? 0;
  const lowOnMinutes = me !== null && balance < 30;
  const firstName = me?.name?.split(' ')[0];
  const latest = progress?.recent.find((r) => !r.demo) ?? progress?.recent[0];
  const initial = (me?.name ?? 'V').trim().charAt(0).toUpperCase();

  return (
    <Screen edges={['top', 'left', 'right']} wash>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md }}>
        <View style={{ flex: 1 }}>
          <Txt variant="small" tone="muted">
            {firstName ? `${greeting()}, ${firstName}` : greeting()}
          </Txt>
          <Txt variant="title" accessibilityRole="header">
            Ready to speak?
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.navigate('/profile')}
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: t.colors.primary,
            borderWidth: 2,
            borderColor: t.colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Txt variant="heading" tone="onPrimary">
            {initial}
          </Txt>
        </Pressable>
      </View>

      {/* Hero */}
      <View
        style={{
          borderRadius: t.radius.xl,
          padding: t.space.xl,
          backgroundColor: t.colors.primary,
          borderBottomWidth: 4,
          borderBottomColor: t.colors.depth,
          gap: t.space.lg,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.space.md }}>
          <View style={{ flex: 1, gap: t.space.xs }}>
            <Txt variant="label" tone="onBrandMuted">
              Daily conversation
            </Txt>
            <Txt variant="title" tone="onBrand">
              Talk with Maya
            </Txt>
            <Txt variant="small" tone="onBrandMuted">
              A friendly 10-minute chat on any topic. She fixes one mistake at a time.
            </Txt>
          </View>
          <Image
            source={brand.maya}
            accessibilityLabel="Maya AI voice orb"
            style={{ width: 64, height: 64, borderRadius: t.radius.lg, borderWidth: 2, borderColor: 'rgba(255,255,255,0.2)' }}
          />
        </View>
        <Button title="Start talking" variant="cta" icon="mic" disabled={lowOnMinutes} onPress={() => router.push('/practice/talk')} />
      </View>

      {lowOnMinutes && <Notice tone="info">You have used your free minutes. Plans and top-ups are coming soon.</Notice>}

      {/* Widgets */}
      <View style={{ flexDirection: 'row', gap: t.space.md }}>
        <StatWidget icon="time" value={formatMinutes(balance)} label="Practice left" tone="primary" onPress={() => router.navigate('/profile')} />
        <StatWidget icon="flame" value={`${me?.streak.current_days ?? 0}`} label="Day streak" tone="accent" onPress={() => router.navigate('/progress')} />
        <StatWidget
          icon="ribbon"
          value={latest ? latest.overall.toFixed(1) : '–'}
          label="Latest band"
          tone="info"
          onPress={() => router.navigate('/progress')}
        />
      </View>

      {/* Quick practice */}
      <SectionTitle
        action={
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/practice')} hitSlop={8}>
            <Txt variant="small" tone="primary" style={{ fontFamily: t.fonts.bold }}>
              See all
            </Txt>
          </Pressable>
        }
      >
        Practise for a goal
      </SectionTitle>
      <View style={{ flexDirection: 'row', gap: t.space.md }}>
        <ModeTile
          compact
          gradient="mock"
          icon="document-text"
          title="IELTS Mock"
          subtitle="Parts 1–3 test"
          onPress={() => router.push('/practice/mock')}
        />
        <ModeTile
          compact
          gradient="interview"
          icon="briefcase"
          title="Interview"
          subtitle="In your field"
          onPress={() => router.push('/practice/interview')}
        />
      </View>

      {/* Tip */}
      <Card tone="soft" style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'flex-start' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bulb" color={t.colors.accent} />
        </View>
        <View style={{ flex: 1, gap: t.space.xxs }}>
          <Txt variant="label" tone="primary">
            Tip of the day
          </Txt>
          <Txt variant="small">{tipOfTheDay()}</Txt>
        </View>
      </Card>
    </Screen>
  );
}
