import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, getAccessToken, setAuthSession } from '../../lib/api';
import { EmberHeroCard, PillButton } from '../components/RookMotifs';
import { colors, radii } from '../theme';

const BRAND_LOGO = require('../../assets/logo.png');

export default function AuthScreen() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const token = await getAccessToken();
      if (!token) {
        if (active) setCheckingSession(false);
        return;
      }

      // Open immediately from cached session; API 401 handling validates in background
      if (active) router.replace('/(tabs)');
    })();

    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async () => {
    if (!email.trim() || !password || (mode === 'register' && !name.trim())) {
      Alert.alert('Missing Fields', 'Please fill in all required fields.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password };

      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });

      await setAuthSession(data.accessToken, data.user ?? { email: email.trim() });
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert(
        mode === 'login' ? 'Login Failed' : 'Sign Up Failed',
        (err as Error).message,
      );
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <EmberHeroCard intensity="strong" style={styles.splashGlow}>
          <View style={styles.splashInner}>
            <Image
              source={BRAND_LOGO}
              style={styles.splashLogo}
              resizeMode="contain"
              accessibilityLabel="GYM RAT logo"
            />
            <Text style={styles.splashTagline}>STRENGTH TRAINING LOG</Text>
            <ActivityIndicator
              size="small"
              color={colors.heroText}
              style={{ marginTop: 18 }}
            />
          </View>
        </EmberHeroCard>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Dark Ember Editorial Hero */}
          <EmberHeroCard intensity="normal" style={styles.hero}>
            <View style={styles.heroTopRow}>
              <Image
                source={BRAND_LOGO}
                style={styles.heroLogo}
                resizeMode="contain"
                accessibilityLabel="GYM RAT logo"
              />
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>STRENGTH LOG</Text>
              </View>
            </View>
            <Text style={styles.heroSubtitle}>
              Precision logging, live gym floor routing, streaks, and PRs.
            </Text>
          </EmberHeroCard>

          {/* Form Section */}
          <View style={styles.formSection}>
            <Text style={styles.title}>
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </Text>
            <Text style={styles.subtitle}>
              {mode === 'login'
                ? 'Sign in to pick up your training where you left off.'
                : 'Start tracking workouts in solo mode or at a partner gym.'}
            </Text>

            {/* Mode Segmented Pill */}
            <View style={styles.segmentWrap}>
              <Pressable
                style={[styles.segmentBtn, mode === 'login' && styles.segmentActive]}
                onPress={() => setMode('login')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'login' && styles.segmentTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.segmentBtn,
                  mode === 'register' && styles.segmentActive,
                ]}
                onPress={() => setMode('register')}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'register' && styles.segmentTextActive,
                  ]}
                >
                  Sign Up
                </Text>
              </Pressable>
            </View>

            <View style={styles.fields}>
              {mode === 'register' && (
                <View style={styles.inputRow}>
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={colors.textSecondary}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Full name"
                    placeholderTextColor={colors.textMuted}
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              )}

              <View style={styles.inputRow}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={colors.textSecondary}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Email address"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.inputRow}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={colors.textSecondary}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Password"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            </View>

            <PillButton
              title={
                loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create account'
              }
              onPress={handleSubmit}
              disabled={loading}
              variant="dark"
              style={{ marginTop: 4 }}
            />

            <Pressable
              onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
              style={styles.switchBtn}
            >
              <Text style={styles.switchMuted}>
                {mode === 'login' ? 'New here? ' : 'Already have an account? '}
                <Text style={styles.switchAccent}>
                  {mode === 'login' ? 'Create account' : 'Sign in'}
                </Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.heroBase,
    padding: 0,
  },
  splashGlow: {
    flex: 1,
    borderRadius: 0,
    borderWidth: 0,
    justifyContent: 'center',
  },
  splashInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 140,
    gap: 10,
  },
  splashLogo: {
    width: 220,
    height: 220,
  },
  splashTagline: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.heroMuted,
    letterSpacing: 2.2,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scroll: {
    padding: 18,
    gap: 24,
    paddingBottom: 32,
  },
  hero: {
    borderRadius: radii.xl,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroLogo: {
    width: 108,
    height: 108,
  },
  heroBadge: {
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    color: colors.heroMuted,
    lineHeight: 20,
  },
  formSection: {
    gap: 14,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginTop: -6,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.canvas,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  segmentTextActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  fields: {
    gap: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    height: 52,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  switchBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchMuted: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  switchAccent: {
    color: colors.ember,
    fontWeight: '700',
  },
});
