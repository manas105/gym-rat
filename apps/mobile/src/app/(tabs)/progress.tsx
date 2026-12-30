import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../../lib/api';
import { EmberHeroCard, PlateIcon } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';
import {
  formatDayNumber,
  formatMonthYear,
  formatVolume,
  formatWeekdayShort,
  formatWeight,
  type WeightUnit,
} from '../../utils/units';

type ProgressData = {
  streak: { currentStreak: number; longestStreak: number };
  totalWorkouts: number;
  personalRecords: {
    exerciseName: string;
    maxWeightKg: number;
    reps: number | null;
    estimated1RM: number;
    achievedAt: string;
  }[];
  muscleBreakdown?: {
    muscleGroup: string;
    sets: number;
    volumeKg: number;
    percent: number;
  }[];
  calendarDays?: {
    date: string;
    sessions: number;
    hadPR: boolean;
  }[];
  recentSessions: {
    id: string;
    title: string;
    startedAt: string;
    totalSets: number;
    totalVolumeKg: number;
  }[];
  readiness?: {
    score: number;
    headline: string;
    insight: string;
    consistency: number;
    recovery: number;
    trainingLoad: number;
  };
};

const WEEK_HEAD = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function ProgressTab() {
  const router = useRouter();
  const [view, setView] = useState<'overview' | 'calendar'>('overview');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });
  const unit: WeightUnit = profile?.weightUnit === 'lb' ? 'lb' : 'kg';

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<ProgressData>({
    queryKey: ['me-progress'],
    queryFn: () => apiFetch('/me/progress'),
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={colors.ember} />
      </SafeAreaView>
    );
  }

  if (isError) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style="dark" />
        <PlateIcon size={50} variant="outline" />
        <Text style={[styles.sectionTitle, { marginTop: 10 }]}>
          Could not load progress
        </Text>
        <Text style={[styles.muted, { marginTop: 4 }]}>
          {(error as Error)?.message || 'Check your connection and try again.'}
        </Text>
        <Pressable
          style={[styles.calcBtn, { marginTop: 14, backgroundColor: colors.buttonDark }]}
          onPress={() => refetch()}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
            Retry
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const recent = Array.isArray(data?.recentSessions) ? data.recentSessions : [];
  const personalRecords = Array.isArray(data?.personalRecords)
    ? data.personalRecords
    : [];
  const totalRecentVolume = recent.reduce(
    (acc, s) => acc + (Number(s?.totalVolumeKg) || 0),
    0,
  );
  const chartBars = [...recent].slice(0, 6).reverse();
  const maxVol = Math.max(
    1,
    ...chartBars.map((s) => Number(s?.totalVolumeKg) || 0),
  );
  const muscleBreakdown = Array.isArray(data?.muscleBreakdown)
    ? data.muscleBreakdown
    : [];
  const readiness = data?.readiness;

  // Build current month calendar grid (pure JS, no Intl dependency)
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthName = formatMonthYear(year, month);
  const firstDayJs = new Date(year, month, 1).getDay(); // 0=Sun
  const leadingBlanks = firstDayJs === 0 ? 6 : firstDayJs - 1;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calList = Array.isArray(data?.calendarDays) ? data.calendarDays : [];
  const calMap = new Map(calList.map((d) => [d.date, d]));

  const monthCells: (null | {
    day: number;
    iso: string;
    sessions: number;
    hadPR: boolean;
  })[] = [];
  for (let i = 0; i < leadingBlanks; i++) monthCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const info = calMap.get(iso);
    monthCells.push({
      day: d,
      iso,
      sessions: info?.sessions ?? 0,
      hadPR: info?.hadPR ?? false,
    });
  }

  const selectedDayInfo = selectedDate ? calMap.get(selectedDate) : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>ANALYTICS</Text>
            <Text style={styles.title}>Progress</Text>
          </View>
          <Pressable
            style={styles.calcBtn}
            onPress={() => router.push('/calculator' as any)}
          >
            <Ionicons
              name="calculator-outline"
              size={16}
              color={colors.textPrimary}
            />
            <Text style={styles.calcBtnText}>1RM</Text>
          </Pressable>
        </View>

        {/* Overview / Calendar Segmented Pill */}
        <View style={styles.segmentWrap}>
          <Pressable
            style={[
              styles.segmentBtn,
              view === 'overview' && styles.segmentActive,
            ]}
            onPress={() => setView('overview')}
          >
            <Text
              style={[
                styles.segmentText,
                view === 'overview' && styles.segmentTextActive,
              ]}
            >
              Overview
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.segmentBtn,
              view === 'calendar' && styles.segmentActive,
            ]}
            onPress={() => setView('calendar')}
          >
            <Text
              style={[
                styles.segmentText,
                view === 'calendar' && styles.segmentTextActive,
              ]}
            >
              Calendar
            </Text>
          </Pressable>
        </View>

        {view === 'calendar' ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{monthName}</Text>
              <View style={styles.calHeadRow}>
                {WEEK_HEAD.map((h, i) => (
                  <Text key={`${h}-${i}`} style={styles.calHead}>
                    {h}
                  </Text>
                ))}
              </View>
              <View style={styles.calGrid}>
                {monthCells.map((cell, idx) => {
                  if (!cell) {
                    return <View key={`b-${idx}`} style={styles.calCell} />;
                  }
                  const active = selectedDate === cell.iso;
                  return (
                    <Pressable
                      key={cell.iso}
                      style={styles.calCell}
                      onPress={() => setSelectedDate(cell.iso)}
                    >
                      <View
                        style={[
                          styles.calCircle,
                          cell.sessions > 0 && styles.calTrained,
                          cell.hadPR && styles.calPR,
                          active && styles.calSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.calNum,
                            tabularNum,
                            (cell.sessions > 0 || cell.hadPR) && {
                              color: '#FFFFFF',
                            },
                          ]}
                        >
                          {cell.day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: colors.buttonDark },
                    ]}
                  />
                  <Text style={styles.legendText}>Trained</Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: colors.ember }]}
                  />
                  <Text style={styles.legendText}>New PR</Text>
                </View>
              </View>
            </View>

            {selectedDate && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>{selectedDate}</Text>
                <Text style={styles.mutedLeft}>
                  {selectedDayInfo
                    ? `${selectedDayInfo.sessions} workout(s) completed${selectedDayInfo.hadPR ? ' · Included a new PR!' : ''}`
                    : 'Rest day — no workout logged.'}
                </Text>
              </View>
            )}

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>WORKOUTS</Text>
                <Text style={[styles.statVal, tabularNum]}>
                  {data?.totalWorkouts ?? 0}
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>BEST STREAK</Text>
                <Text style={[styles.statVal, tabularNum, { color: colors.ember }]}>
                  {data?.streak?.longestStreak ?? 0}d
                </Text>
              </View>
            </View>
          </>
        ) : (
          <>
            {/* Dark Ember Volume Hero Card */}
            <EmberHeroCard intensity="normal">
              <View style={styles.heroTopRow}>
                <View>
                  <Text style={styles.heroLabel}>RECENT VOLUME</Text>
                  <Text style={[styles.heroVolume, tabularNum]}>
                    {formatVolume(totalRecentVolume, unit)}
                  </Text>
                </View>
                <View style={styles.deltaPill}>
                  <Text style={[styles.deltaText, tabularNum]}>
                    {data?.totalWorkouts ?? 0} workouts
                  </Text>
                </View>
              </View>

              {chartBars.length > 0 ? (
                <View style={styles.chartRow}>
                  {chartBars.map((s, idx) => {
                    const isLatest = idx === chartBars.length - 1;
                    const heightPct = Math.max(
                      14,
                      Math.round((s.totalVolumeKg / maxVol) * 100),
                    );
                    return (
                      <View key={s.id} style={styles.barCol}>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: `${heightPct}%`,
                                backgroundColor: isLatest
                                  ? colors.emberBright
                                  : 'rgba(245, 243, 240, 0.28)',
                              },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.barLabel,
                            isLatest && { color: '#FFFFFF', fontWeight: '700' },
                          ]}
                        >
                          {formatDayNumber(s.startedAt)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={styles.heroEmpty}>
                  Complete sessions to see your lifting volume chart.
                </Text>
              )}
            </EmberHeroCard>

            {/* Readiness Breakdown Card */}
            {readiness && (
              <View style={styles.card}>
                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.readinessEyebrow}>
                      READINESS SCORE
                    </Text>
                    <Text style={styles.sectionTitle}>
                      {readiness.headline}
                    </Text>
                  </View>
                  <View style={styles.scoreBadge}>
                    <Text style={[styles.scoreText, tabularNum]}>
                      {readiness.score}
                    </Text>
                  </View>
                </View>
                <Text style={styles.mutedLeft}>{readiness.insight}</Text>
                {[
                  { label: 'Recovery', val: readiness.recovery, color: colors.ember },
                  {
                    label: 'Training load',
                    val: readiness.trainingLoad,
                    color: colors.buttonDark,
                  },
                  {
                    label: 'Consistency',
                    val: readiness.consistency,
                    color: colors.sageText,
                  },
                ].map((m) => (
                  <View key={m.label} style={styles.meterRow}>
                    <Text style={styles.meterLabel}>{m.label}</Text>
                    <View style={styles.meterTrack}>
                      <View
                        style={[
                          styles.meterFill,
                          { width: `${m.val}%`, backgroundColor: m.color },
                        ]}
                      />
                    </View>
                    <Text style={[styles.meterVal, tabularNum]}>{m.val}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* 3 KPI Tiles */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>CURRENT</Text>
                <Text
                  style={[styles.statVal, tabularNum, { color: colors.ember }]}
                >
                  {data?.streak?.currentStreak ?? 0}d
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>BEST</Text>
                <Text style={[styles.statVal, tabularNum]}>
                  {data?.streak?.longestStreak ?? 0}d
                </Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statLabel}>PRs</Text>
                <Text style={[styles.statVal, tabularNum]}>
                  {personalRecords.length}
                </Text>
              </View>
            </View>

            {/* Muscle Split Bars */}
            {muscleBreakdown.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Muscle split</Text>
                {muscleBreakdown.map((m, idx) => (
                  <View key={m.muscleGroup} style={styles.meterRow}>
                    <Text style={[styles.meterLabel, { width: 88 }]}>
                      {m.muscleGroup.charAt(0) +
                        m.muscleGroup.slice(1).toLowerCase()}
                    </Text>
                    <View style={styles.meterTrack}>
                      <View
                        style={[
                          styles.meterFill,
                          {
                            width: `${Math.max(4, Math.min(100, Number(m.percent) || 0))}%`,
                            backgroundColor:
                              idx === 0 ? colors.ember : colors.buttonDark,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.meterVal, tabularNum]}>
                      {m.percent}%
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Personal Records 2-Column Grid */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Personal records</Text>
                <Text style={[styles.sectionMeta, tabularNum]}>
                  {personalRecords.length} lifts
                </Text>
              </View>

              {!personalRecords.length ? (
                <View style={styles.emptyCard}>
                  <PlateIcon size={48} variant="outline" />
                  <Text style={styles.muted}>
                    Complete a workout with weights to unlock PR plates.
                  </Text>
                </View>
              ) : (
                <View style={styles.prGrid}>
                  {personalRecords.map((pr, idx) => (
                    <View key={pr.exerciseName} style={styles.prCard}>
                      <View style={styles.prCardTop}>
                        <PlateIcon
                          size={42}
                          variant={idx < 2 ? 'ember' : 'dark'}
                          label="PR"
                        />
                        {idx === 0 && (
                          <View style={styles.newBadge}>
                            <Text style={styles.newBadgeText}>TOP</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.prWeight} numberOfLines={1}>
                        {formatWeight(pr.maxWeightKg, unit)}
                      </Text>
                      <Text style={styles.prExercise} numberOfLines={1}>
                        {pr.exerciseName}
                      </Text>
                      <Text style={[styles.prReps, tabularNum]}>
                        {pr.reps ? `${pr.reps} reps` : 'Best'}
                        {pr.estimated1RM
                          ? ` · 1RM ${formatWeight(pr.estimated1RM, unit)}`
                          : ''}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Recent Sessions */}
            <View style={styles.card}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent workouts</Text>
                <Text style={[styles.sectionMeta, tabularNum]}>
                  {recent.length} shown
                </Text>
              </View>

              {!recent.length ? (
                <View style={styles.emptyInline}>
                  <PlateIcon size={36} variant="outline" />
                  <Text style={styles.muted}>No completed workouts yet.</Text>
                </View>
              ) : (
                recent.map((s) => {
                  const dayNum = formatDayNumber(s.startedAt);
                  const weekday = formatWeekdayShort(s.startedAt);
                  return (
                    <View key={s.id} style={styles.row}>
                      <View style={styles.dateBadge}>
                        <Text style={[styles.dateDay, tabularNum]}>
                          {dayNum}
                        </Text>
                        <Text style={styles.dateWeekday}>{weekday}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {s.title}
                        </Text>
                        <Text style={[styles.rowSub, tabularNum]}>
                          {s.totalSets} sets logged
                        </Text>
                      </View>
                      <View style={styles.volPill}>
                        <Text style={[styles.volumeText, tabularNum]}>
                          {formatVolume(s.totalVolumeKg, unit)}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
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
  content: { padding: 18, gap: 16, paddingBottom: 112 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  calcBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  calcBtnText: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: colors.canvas },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  segmentTextActive: { color: colors.textPrimary, fontWeight: '700' },
  calHeadRow: { flexDirection: 'row' },
  calHead: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calTrained: { backgroundColor: colors.buttonDark },
  calPR: { backgroundColor: colors.ember },
  calSelected: { borderWidth: 2, borderColor: colors.ember },
  calNum: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  legendRow: { flexDirection: 'row', gap: 16, paddingTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.heroMuted,
    letterSpacing: 1,
  },
  heroVolume: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1,
    marginTop: 2,
  },
  deltaPill: {
    backgroundColor: colors.sageBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  deltaText: { color: colors.sageText, fontSize: 11, fontWeight: '700' },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    height: 76,
    marginTop: 6,
  },
  barCol: { flex: 1, height: '100%', alignItems: 'center', gap: 6 },
  barTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  barFill: { width: '100%', borderRadius: 8 },
  barLabel: { fontSize: 10, color: colors.heroMuted, fontWeight: '600' },
  heroEmpty: { fontSize: 12, color: colors.heroMuted, marginTop: 4 },
  readinessEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 0.8,
  },
  scoreBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.buttonDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  meterRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meterLabel: {
    width: 82,
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  meterTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  meterFill: { height: '100%', borderRadius: 4 },
  meterVal: {
    width: 34,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  statVal: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  section: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  sectionMeta: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  prGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  prCard: {
    width: '48.4%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 14,
    gap: 4,
  },
  prCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  newBadge: {
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  newBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  prWeight: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  prExercise: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  prReps: { fontSize: 10, fontWeight: '600', color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
  },
  emptyInline: { alignItems: 'center', gap: 8, paddingVertical: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  dateBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
    lineHeight: 17,
  },
  dateWeekday: { fontSize: 9, fontWeight: '700', color: colors.textSecondary },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  rowSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  volPill: {
    backgroundColor: colors.sageBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  volumeText: { fontSize: 11, fontWeight: '700', color: colors.sageText },
  muted: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  mutedLeft: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
});
