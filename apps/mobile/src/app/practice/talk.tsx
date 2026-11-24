import { useState } from 'react';
import { Image, View } from 'react-native';

import { ChipGroup, Field, Screen, SectionTitle, Txt } from '@/components';
import { StartPanel } from '@/components/StartPanel';
import { brand } from '@/lib/brand';
import { useTheme } from '@/theme';

const TOPICS = [
  { value: 'my day', label: 'My day', icon: 'sunny' },
  { value: 'work and studies', label: 'Work & study', icon: 'school' },
  { value: 'my hometown', label: 'Hometown', icon: 'home' },
  { value: 'cricket and sports', label: 'Cricket', icon: 'trophy' },
  { value: 'food and cooking', label: 'Food', icon: 'restaurant' },
  { value: 'travel', label: 'Travel', icon: 'airplane' },
  { value: 'technology', label: 'Technology', icon: 'phone-portrait' },
  { value: 'future plans', label: 'Future plans', icon: 'rocket' },
] as const;

export default function TalkSetup() {
  const t = useTheme();
  const [picked, setPicked] = useState<string>('my day');
  const [custom, setCustom] = useState('');
  const topic = custom.trim() || picked;

  return (
    <Screen wash>
      <View
        style={{
          borderRadius: t.radius.xl,
          padding: t.space.xl,
          backgroundColor: t.colors.primary,
          borderBottomWidth: 4,
          borderBottomColor: t.colors.depth,
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.space.md,
        }}
      >
        <View style={{ flex: 1, gap: t.space.xs }}>
          <Txt variant="title" tone="onBrand">
            Talk with Maya
          </Txt>
          <Txt variant="small" tone="onBrandMuted">
            Choose a topic or let Maya pick one for you.
          </Txt>
        </View>
        <Image
          source={brand.maya}
          accessibilityLabel="Maya orb"
          style={{ width: 56, height: 56, borderRadius: t.radius.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }}
        />
      </View>

      <SectionTitle>Pick a topic</SectionTitle>
      <ChipGroup
        options={TOPICS}
        value={custom.trim() ? null : picked}
        onChange={(v) => {
          setPicked(v);
          setCustom('');
        }}
      />
      <Field
        label="Or type your own topic"
        icon="create-outline"
        placeholder="e.g. Preparing for my UK visa interview"
        value={custom}
        onChangeText={setCustom}
        maxLength={120}
      />

      <StartPanel mode="talk" topic={topic} limitMins={10} />
    </Screen>
  );
}
