import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../lib/api';
import {
  BarbellVisual,
  EmberHeroCard,
  PlateIcon,
} from '../components/RookMotifs';
import { colors, radii, tabularNum } from '../theme';
import {
  displayToKg,
  estimate1RM,
  kgToDisplay,
  type WeightUnit,
} from '../utils/units';

const PERCENTAGES = [
  { pct: 95, reps: '2' },
  { pct: 90, reps: '4' },
  { pct: 85, reps: '6' },
  { pct: 80, reps: '8' },
  { pct: 75, reps: '10' },
  { pct: 70, reps: '12' },
  { pct: 65, reps: '15' },
  { pct: 60, reps: '18' },
];

export default function CalculatorScreen() {
  const router = useRouter();
  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });

  const unit: WeightUnit = profile?.weightUnit === 'lb' ? 'lb' : 'kg';
  const step = unit === 'lb' ? 5 : 2.5;

  const [weight, setWeight] = useState(unit === 'lb' ? 185 : 80);
  const [reps, setReps] = useState(5);

  const oneRepMax = estimate1RM(weight, reps);
  const oneRepMaxKg = displayToKg(oneRepMax, unit);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Pressable style={styles.backCircle} onPress={() => router.back()}>
            <Ionicons
              name="chevron-back"
              size={20}
              color={colors.textPrimary}
            />
          </Pressable>
          <Text style={styles.topTitle}>1RM Calculator</Text>
          <View style={styles.unitBadge}>
            <Text style={styles.unitText}>{unit.toUpperCase()}</Text>
          </View>
        </View>

        {/* Dramatic Dark Ember Output Card */}
        <EmberHeroCard intensity="strong">
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.eyebrow}>ESTIMATED 1RM</Text>
              <Text style={[styles.heroValue, tabularNum]}>
                {oneRepMax}{' '}
                <Text style={styles.heroUnit}>{unit}</Text>
              </Text>
              <Text style={styles.formulaNote}>
                Epley formula · based on {weight} {unit} × {reps}
              </Text>
            </View>
            <PlateIcon size={58} variant="ember" label="1RM" />
          </View>
          <BarbellVisual weightKg={oneRepMaxKg} dark />
        </EmberHeroCard>

        {/* Stepper Cards */}
        <View style={styles.stepperRow}>
          <View style={styles.stepperCard}>
            <Text style={styles.stepperLabel}>WEIGHT ({unit.toUpperCase()})</Text>
            <Text style={[styles.stepperValue, tabularNum]}>{weight}</Text>
            <View style={styles.stepperBtns}>
              <Pressable
                style={styles.circleBtn}
                onPress={() => setWeight((w) => Math.max(0, w - step))}
              >
                <Ionicons name="remove" size={18} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                style={styles.circleBtn}
                onPress={() => setWeight((w) => w + step)}
              >
                <Ionicons name="add" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.stepperCard}>
            <Text style={styles.stepperLabel}>REPS</Text>
            <Text style={[styles.stepperValue, tabularNum]}>{reps}</Text>
            <View style={styles.stepperBtns}>
              <Pressable
                style={styles.circleBtn}
                onPress={() => setReps((r) => Math.max(1, r - 1))}
              >
                <Ionicons name="remove" size={18} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                style={styles.circleBtn}
                onPress={() => setReps((r) => Math.min(20, r + 1))}
              >
                <Ionicons name="add" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Training Percentage Table */}
        <View style={styles.card}>
          <View style={styles.tableHead}>
            <Text style={[styles.th, { width: 64 }]}>% 1RM</Text>
            <Text style={[styles.th, { flex: 1 }]}>TRAINING LOAD</Text>
            <Text style={[styles.th, { width: 64, textAlign: 'right' }]}>
              EST. REPS
            </Text>
          </View>
          {PERCENTAGES.map((row) => {
            const loadKg = oneRepMaxKg * (row.pct / 100);
            const displayVal = kgToDisplay(loadKg, unit);
            return (
              <View key={row.pct} style={styles.tableRow}>
                <Text style={[styles.pctText, tabularNum]}>{row.pct}%</Text>
                <View style={styles.barWrap}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${row.pct}%`,
                        backgroundColor:
                          row.pct >= 90 ? colors.ember : colors.buttonDark,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.loadText, tabularNum]}>
                  {displayVal} {unit}
                </Text>
                <Text style={[styles.repsText, tabularNum]}>{row.reps}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 18, gap: 16, paddingBottom: 40 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  unitBadge: {
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  unitText: { fontSize: 11, fontWeight: '800', color: colors.textPrimary },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F3B4AE',
    letterSpacing: 1,
  },
  heroValue: {
    fontSize: 44,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.2,
    marginTop: 2,
  },
  heroUnit: { fontSize: 18, fontWeight: '600', color: colors.heroMuted },
  formulaNote: { fontSize: 12, color: colors.heroMuted, marginTop: 2 },
  stepperRow: { flexDirection: 'row', gap: 12 },
  stepperCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  stepperLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  stepperValue: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  stepperBtns: { flexDirection: 'row', gap: 12 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 4,
  },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pctText: {
    width: 42,
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  barWrap: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfacePressed,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 3 },
  loadText: {
    width: 72,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  repsText: {
    width: 34,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
