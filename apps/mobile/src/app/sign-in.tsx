import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Field, Notice, Txt } from '@/components';
import { errorMessage, publicApi } from '@/lib/api/client';
import { useAuth } from '@/lib/auth';
import { brand } from '@/lib/brand';
import { toE164 } from '@/lib/phone';
import { useTheme } from '@/theme';

const OFFLINE = { error: { message: 'Cannot reach Voclara. Check your internet.' } };

export default function SignIn() {
  const t = useTheme();
  const { signInWith, onboarded } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const e164 = toE164(phone);

  async function sendCode() {
    setBusy(true);
    setError(null);
    const { error: e } = await publicApi
      .POST('/api/v1/auth/otp/send', { body: { phone: e164 } })
      .catch(() => ({ error: OFFLINE }));
    setBusy(false);
    if (e) return setError(errorMessage(e));
    setStep('code');
  }

  async function verify() {
    setBusy(true);
    setError(null);
    const { data, error: e } = await publicApi
      .POST('/api/v1/auth/otp/verify', { body: { phone: e164, code: code.trim() } })
      .catch(() => ({ data: undefined, error: OFFLINE }));
    if (e || !data) {
      setBusy(false);
      return setError(errorMessage(e));
    }
    await signInWith(data);
  }

  // First launch: show the intro before asking for a number.
  if (onboarded === false) return <Redirect href="/onboarding" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.colors.bg }}>
      <Image source={brand.waves} pointerEvents="none" resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.55 }]} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, padding: t.space.xl, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', gap: t.space.md, marginTop: t.space.lg }}>
          <Image
            source={brand.logo}
            accessibilityLabel="Voclara voice coach emblem"
            style={{ width: 80, height: 80, borderRadius: t.radius.xl, borderWidth: 2, borderColor: t.colors.border }}
          />
          <Txt variant="title" align="center" accessibilityRole="header">
            {step === 'phone' ? 'Welcome to Voclara' : 'Enter your 6-digit code'}
          </Txt>
          <Txt tone="muted" align="center">
            {step === 'phone'
              ? 'Sign in or create your account in seconds. No password needed.'
              : `We sent an SMS verification code to ${e164}.`}
          </Txt>
        </View>

        <Card style={{ gap: t.space.lg }}>
          {step === 'phone' ? (
            <Field
              label="Mobile number"
              icon="call-outline"
              placeholder="0300 1234567"
              keyboardType="phone-pad"
              autoComplete="tel"
              value={phone}
              onChangeText={setPhone}
              onSubmitEditing={sendCode}
              hint="Pakistan numbers work as 03xx. Abroad? Start with +country code."
            />
          ) : (
            <Field
              label="6-digit code"
              icon="keypad-outline"
              placeholder="••••••"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              value={code}
              onChangeText={setCode}
              onSubmitEditing={verify}
              style={{ letterSpacing: 8, fontSize: 22 }}
            />
          )}
          <Notice>{error}</Notice>
          {step === 'phone' ? (
            <Button
              title="Send OTP code"
              size="lg"
              icon="chatbubble-ellipses"
              loading={busy}
              disabled={phone.replace(/\D/g, '').length < 8}
              onPress={sendCode}
            />
          ) : (
            <>
              <Button title="Verify & Sign in" size="lg" icon="checkmark-circle" loading={busy} disabled={code.trim().length !== 6} onPress={verify} />
              <Button
                title="Edit number"
                variant="ghost"
                onPress={() => {
                  setStep('phone');
                  setCode('');
                  setError(null);
                }}
              />
            </>
          )}
        </Card>

        <Txt variant="small" tone="muted" align="center">
          IELTS-style practice. Voclara is not affiliated with IELTS. By continuing you agree to our Terms & Privacy.
        </Txt>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
