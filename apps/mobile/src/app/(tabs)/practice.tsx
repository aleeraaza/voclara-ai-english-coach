import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, ModeTile, Screen, SectionTitle, Txt } from '@/components';
import { useTheme } from '@/theme';

const STEPS: { title: string; tone: 'primary' | 'accent' | 'info' }[] = [
  { title: 'Pick a speaking mode or exam goal', tone: 'primary' },
  { title: 'Speak naturally with Maya', tone: 'accent' },
  { title: 'Get your estimated band and Urdu fixes', tone: 'info' },
];

export default function Practice() {
  const t = useTheme();
  return (
    <Screen edges={['top', 'left', 'right']} title="Practice" subtitle="Choose how you want to speak today." wash>
      <ModeTile
        gradient="talk"
        icon="chatbubbles"
        title="Talk with Maya"
        subtitle="Relaxed English conversation on a topic you choose"
        badge="10 min"
        onPress={() => router.push('/practice/talk')}
      />
      <ModeTile
        gradient="mock"
        icon="document-text"
        title="IELTS mock"
        subtitle="Parts 1, 2 and 3 with an examiner, then your estimated band"
        badge="15 min"
        onPress={() => router.push('/practice/mock')}
      />
      <ModeTile
        gradient="interview"
        icon="briefcase"
        title="Field interview"
        subtitle="Software, sales, banking, nursing or call centre"
        badge="15 min"
        onPress={() => router.push('/practice/interview')}
      />
      <ModeTile
        gradient="drill"
        icon="musical-notes"
        title="Sound drills"
        subtitle="v / w, th, short vowels and word stress"
        badge="Soon"
        disabled
      />

      <SectionTitle>How it works</SectionTitle>
      <Card>
        {STEPS.map((s, i) => (
          <View key={s.title} style={{ flexDirection: 'row', gap: t.space.md, alignItems: 'center' }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: s.tone === 'accent' ? t.colors.accentSoft : s.tone === 'info' ? t.colors.infoSoft : t.colors.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Txt
                variant="bodyStrong"
                style={{ color: s.tone === 'accent' ? t.colors.onAccent : s.tone === 'info' ? t.colors.info : t.colors.primary }}
              >
                {i + 1}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{s.title}</Txt>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
