import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../../lib/api';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import {
  BarbellVisual,
  EmberHeroCard,
  PlateIcon,
} from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';
import {
  formatDayMonth,
  formatDayNumber,
  formatVolume,
  formatWeight,
  type WeightUnit,
} from '../../utils/units';

type ExerciseDetailResponse = {
  exercise: {
    id: string;
    name: string;
    muscleGroup: string;
    description: string | null;
    guideVideoUrl: string | null;
  };
  bestSet: {
    weightKg: number;
    reps: number | null;
    achievedAt: string;
  } | null;
  estimated1RM: number;
  totalSetsLogged: number;
  history: {
    sessionId: string;
    title: string;
    date: string;
    sets: number;
    topWeightKg: number;
    topReps: number | null;
    estimated1RM: number;
    volumeKg: number;
  }[];
};

export default function ExerciseDetailScreen() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const router = useRouter();

  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });
  const unit: WeightUnit = profile?.weightUnit === 'lb' ? 'lb' : 'kg';

  const { data, isLoading } = useQuery<ExerciseDetailResponse>({
    queryKey: ['exercise-detail', exerciseId],
    queryFn: () => apiFetch(`/me/exercises/${exerciseId}`),
    enabled: !!exerciseId,
  });

  if (isLoading || !data) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={colors.ember} />
      </SafeAreaView>
    );
  }

  const { exercise, bestSet, estimated1RM, totalSetsLogged, history } = data;
  const chartItems = [...history].slice(0, 8).reverse();
  const max1RM = Math.max(1, ...chartItems.map((h) => h.estimated1RM));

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
          <View style={styles.musclePill}>
            <Text style={styles.musclePillText}>{exercise.muscleGroup}</Text>
          </View>
          <Pressable
            style={styles.calcCircle}
            onPress={() => router.push('/calculator')}
          >
            <Ionicons
              name="calculator-outline"
              size={18}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>

        <EmberHeroCard intensity="normal">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <ExerciseThumb
              muscleGroup={exercise.muscleGroup}
              size={64}
              borderRadius={16}
            />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>EXERCISE GUIDE</Text>
              </View>
              <Text style={styles.heroTitle}>{exercise.name}</Text>
              <Text style={styles.heroMeta}>
                {totalSetsLogged} total sets logged
              </Text>
            </View>
          </View>
          {exercise.guideVideoUrl && (
            <Pressable
              style={styles.watchBtn}
              onPress={() => Linking.openURL(exercise.guideVideoUrl!)}
            >
              <Ionicons name="play" size={14} color={colors.textPrimary} />
              <Text style={styles.watchText}>Watch demo</Text>
            </Pressable>
          )}
        </EmberHeroCard>

        {/* KPI Duo */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>BEST SET</Text>
            <Text style={[styles.kpiVal, tabularNum]}>
              {bestSet ? formatWeight(bestSet.weightKg, unit) : '—'}
            </Text>
            <Text style={styles.kpiSub}>
              {bestSet?.reps ? `${bestSet.reps} reps` : 'Log a weighted set'}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>EST. 1RM</Text>
            <Text style={[styles.kpiVal, tabularNum, { color: colors.ember }]}>
              {estimated1RM > 0 ? formatWeight(estimated1RM, unit) : '—'}
            </Text>
            <Text style={styles.kpiSub}>Epley peak</Text>
          </View>
        </View>

        {bestSet && bestSet.weightKg > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Best set barbell load</Text>
            <BarbellVisual weightKg={bestSet.weightKg} />
          </View>
        )}

        {/* How To Form Card */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>How to</Text>
          <Text style={styles.desc}>
            {exercise.description ||
              'Control the eccentric phase, keep your core braced, and maintain consistent form throughout the full range of motion.'}
          </Text>
        </View>

        {/* Estimated 1RM History Chart */}
        <View style={styles.card}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Estimated 1RM trend</Text>
            <Text style={styles.sectionMeta}>{history.length} sessions</Text>
          </View>

          {chartItems.length === 0 ? (
            <View style={styles.emptyBox}>
              <PlateIcon size={40} variant="outline" />
              <Text style={styles.emptyText}>
                Log this exercise in a completed workout to see your trend.
              </Text>
            </View>
          ) : (
            <View style={styles.chart}>
              {chartItems.map((h, idx) => {
                const isLast = idx === chartItems.length - 1;
                const pct = Math.max(
                  14,
                  Math.round((h.estimated1RM / max1RM) * 100),
                );
                return (
                  <View key={h.sessionId} style={styles.chartCol}>
                    <View style={styles.chartTrack}>
                      <View
                        style={[
                          styles.chartBar,
                          {
                            height: `${pct}%`,
                            backgroundColor: isLast
                              ? colors.ember
                              : colors.buttonDark,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.chartLabel}>
                      {formatDayNumber(h.date)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Session History */}
        {history.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>History</Text>
            {history.map((h) => (
              <View key={h.sessionId} style={styles.histRow}>
                <PlateIcon size={34} variant="dark" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.histTitle} numberOfLines={1}>
                    {h.title}
                  </Text>
                  <Text style={[styles.histSub, tabularNum]}>
                    {formatDayMonth(h.date)} · {h.sets} sets · Top{' '}
                    {formatWeight(h.topWeightKg, unit)}
                    {h.topReps ? ` × ${h.topReps}` : ''}
                  </Text>
                </View>
                <Text style={[styles.histVol, tabularNum]}>
                  {formatVolume(h.volumeKg, unit)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.canvas,
  },
  content: { padding: 18, gap: 14, paddingBottom: 40 },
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
  calcCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  musclePill: {
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  musclePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroMeta: { fontSize: 13, color: colors.heroMuted },
  watchBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  watchText: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  kpiRow: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 15,
    gap: 2,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  kpiSub: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  sectionMeta: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  desc: { fontSize: 14, color: colors.textSecondary, lineHeight: 21 },
  emptyBox: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  emptyText: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    height: 90,
    paddingTop: 4,
  },
  chartCol: { flex: 1, height: '100%', alignItems: 'center', gap: 4 },
  chartTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    backgroundColor: colors.canvas,
    borderRadius: 8,
    overflow: 'hidden',
  },
  chartBar: { width: '100%', borderRadius: 8 },
  chartLabel: { fontSize: 10, fontWeight: '600', color: colors.textSecondary },
  histRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  histTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  histSub: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  histVol: { fontSize: 12, fontWeight: '700', color: colors.sageText },
});
