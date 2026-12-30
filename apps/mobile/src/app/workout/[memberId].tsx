import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { apiFetch, clearAuthSession } from '../../../lib/api';
import {
  BarbellVisual,
  EmberHeroCard,
  PillButton,
  PlateIcon,
  RestTimerCard,
} from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';

type MachineSummary = {
  id: string;
  name: string;
  muscleGroup: string;
};

type RoutedExercise = {
  workoutExerciseId: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  sets: number;
  setsCompleted: number;
  isCompleted: boolean;
  minReps: number | null;
  maxReps: number | null;
  targetDurationSeconds: number | null;
  restSeconds: number;
  routingStatus:
    | 'PRIMARY_AVAILABLE'
    | 'REROUTED_ALTERNATIVE'
    | 'REROUTED_FALLBACK'
    | 'NO_MACHINE_REQUIRED'
    | 'ALL_BUSY';
  recommendedMachine: MachineSummary | null;
  routingMessage: string | null;
};

type RoutedSessionResponse = {
  sessionId: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  startedAt: string;
  activeMachine: MachineSummary | null;
  recommendedNext: RoutedExercise | null;
  exercises: RoutedExercise[];
};

export default function MemberWorkoutScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [completedStreak, setCompletedStreak] = useState<{
    currentStreak: number;
    longestStreak: number;
  } | null>(null);
  const [inputs, setInputs] = useState<
    Record<string, { weight: string; reps: string }>
  >({});

  // Countdown rest timer with haptic alert when rest finishes
  useEffect(() => {
    if (restSecondsLeft <= 0) return;

    const timer = setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev <= 1) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [restSecondsLeft > 0]);

  const handleSignOut = async () => {
    await clearAuthSession();
    router.replace('/');
  };

  // 1. Load active published workout plan
  const { data: activePlan, isLoading: loadingPlan } = useQuery({
    queryKey: ['active-plan', memberId],
    queryFn: () => apiFetch(`/members/${memberId}/active-plan`),
    enabled: !!memberId && !sessionId,
  });

  // 2. Poll live floor routing every 10 seconds while active (pauses in background via focusManager)
  const { data: routed, isLoading: loadingRoute } =
    useQuery<RoutedSessionResponse>({
      queryKey: ['session-route', sessionId],
      queryFn: () => apiFetch(`/sessions/${sessionId}/route`),
      enabled: !!sessionId,
      refetchInterval: 10000,
      refetchIntervalInBackground: false,
    });

  // 3. Start session
  const startSessionMutation = useMutation({
    mutationFn: (workoutDayId: string) =>
      apiFetch('/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ memberId, workoutDayId }),
      }),
    onSuccess: (session) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setSessionId(session.id);
      setCompletedStreak(null);
      setConflictBanner(null);
    },
    onError: (err: Error) => Alert.alert('Cannot Start Session', err.message),
  });

  // 4. Lock machine atomically
  const lockMachineMutation = useMutation({
    mutationFn: (machineId: string) =>
      apiFetch(`/sessions/${sessionId}/machines/${machineId}/start`, {
        method: 'POST',
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setConflictBanner(null);
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
    onError: (err: Error) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setConflictBanner(err.message);
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
  });

  // 5. Release active machine
  const releaseMachineMutation = useMutation({
    mutationFn: (machineId: string) =>
      apiFetch(`/sessions/${sessionId}/machines/${machineId}/finish`, {
        method: 'POST',
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
  });

  // 6. Log a completed set & auto-start rest timer
  const logSetMutation = useMutation({
    mutationFn: (payload: {
      workoutExerciseId: string;
      exerciseId: string;
      machineId?: string;
      setNumber: number;
      weightKg?: number;
      repsCompleted?: number;
      restSeconds: number;
    }) => {
      const { restSeconds: _, ...body } = payload;
      return apiFetch(`/sessions/${sessionId}/logs`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: (_data, variables) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (variables.restSeconds > 0) {
        setRestSecondsLeft(variables.restSeconds);
      }
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
    onError: (err: Error) => Alert.alert('Could Not Log Set', err.message),
  });

  // 7. Complete workout
  const completeSessionMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/sessions/${sessionId}/complete`, { method: 'POST' }),
    onSuccess: (result) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestSecondsLeft(0);
      setCompletedStreak(result.streak);
      setSessionId(null);
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  // --- VIEW 1: DARK EMBER STREAK CELEBRATION ---
  if (completedStreak) {
    return (
      <View style={styles.celebrationScreen}>
        <StatusBar style="light" />
        <EmberHeroCard intensity="strong" style={styles.celebrationHero}>
          <SafeAreaView style={styles.celebrationInner}>
            <PlateIcon
              size={84}
              variant="ember"
              label={`${completedStreak.currentStreak}d`}
            />
            <Text style={styles.celebrationEyebrow}>WORKOUT COMPLETE</Text>
            <Text style={styles.celebrationTitle}>Strong session.</Text>
            <Text style={styles.celebrationDesc}>
              All machines released and sets synced to your trainer.
            </Text>

            <View style={styles.streakRow}>
              <View style={styles.glassTile}>
                <Text style={styles.glassLabel}>CURRENT STREAK</Text>
                <Text style={[styles.glassValue, tabularNum]}>
                  {completedStreak.currentStreak} days
                </Text>
              </View>
              <View style={styles.glassTile}>
                <Text style={styles.glassLabel}>LONGEST STREAK</Text>
                <Text style={[styles.glassValue, tabularNum]}>
                  {completedStreak.longestStreak} days
                </Text>
              </View>
            </View>

            <PillButton
              title="Back to plan"
              variant="white"
              onPress={() => setCompletedStreak(null)}
              style={{ width: '100%', marginTop: 12 }}
            />
          </SafeAreaView>
        </EmberHeroCard>
      </View>
    );
  }

  // --- VIEW 2: PICK A WORKOUT DAY ---
  if (!sessionId) {
    const days = activePlan?.revisions?.[0]?.days ?? [];

    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topNavRow}>
            <Pressable
              style={styles.iconCircle}
              onPress={() => router.back()}
            >
              <Ionicons
                name="chevron-back"
                size={20}
                color={colors.textPrimary}
              />
            </Pressable>
            <Pressable onPress={handleSignOut}>
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </View>

          <EmberHeroCard intensity="normal">
            <View style={styles.floorTag}>
              <Text style={styles.floorTagText}>LIVE FLOOR ROUTING</Text>
            </View>
            <Text style={styles.heroTitle}>
              {activePlan?.name || 'Your Workout Plan'}
            </Text>
            <Text style={styles.heroSub}>
              Pick today&apos;s session. Busy machines automatically reroute you
              to open alternatives.
            </Text>
          </EmberHeroCard>

          {loadingPlan && (
            <ActivityIndicator color={colors.ember} style={{ marginTop: 20 }} />
          )}

          {!loadingPlan && days.length === 0 && (
            <View style={styles.emptyCard}>
              <PlateIcon size={48} variant="outline" />
              <Text style={styles.emptyText}>
                No active published workout plan found yet. Ask your trainer to
                publish a plan.
              </Text>
            </View>
          )}

          {days.map((day: any) => (
            <View key={day.id} style={styles.dayCard}>
              <PlateIcon size={38} variant="ember" />
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{day.name}</Text>
                <Text style={[styles.mutedSmall, tabularNum]}>
                  {day.exercises?.length ?? 0} exercises
                </Text>
              </View>
              <Pressable
                style={styles.startDayBtn}
                onPress={() => startSessionMutation.mutate(day.id)}
                disabled={startSessionMutation.isPending}
              >
                <Ionicons name="play" size={14} color="#FFFFFF" />
                <Text style={styles.startDayText}>Start</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- VIEW 3: LIVE ROUTED WORKOUT FLOOR ---
  const completedExercises =
    routed?.exercises.filter((e) => e.isCompleted).length ?? 0;
  const totalExercises = routed?.exercises.length ?? 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.liveRow}>
              <View style={styles.liveDot} />
              <Text style={[styles.liveTag, tabularNum]}>
                LIVE FLOOR · {completedExercises}/{totalExercises} DONE
              </Text>
            </View>
            <Text style={styles.title}>Active Session</Text>
          </View>
          <Pressable
            style={styles.finishButton}
            onPress={() =>
              Alert.alert(
                'Finish Workout?',
                'This will release any locked machine and update your streak.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Finish',
                    onPress: () => completeSessionMutation.mutate(),
                  },
                ],
              )
            }
          >
            <Text style={styles.buttonText}>Finish</Text>
          </Pressable>
        </View>

        {/* Segmented Progress Bar */}
        {totalExercises > 0 && (
          <View style={styles.progressBarRow}>
            {routed?.exercises.map((e) => (
              <View
                key={e.workoutExerciseId}
                style={[
                  styles.progressSegment,
                  e.isCompleted && { backgroundColor: colors.ember },
                ]}
              />
            ))}
          </View>
        )}

        {/* Rest Timer */}
        {restSecondsLeft > 0 && (
          <RestTimerCard
            secondsLeft={restSecondsLeft}
            onAdjust={(delta) =>
              setRestSecondsLeft((prev) => Math.max(0, prev + delta))
            }
            onStop={() => setRestSecondsLeft(0)}
            compact
          />
        )}

        {/* 409 Conflict Alert */}
        {conflictBanner && (
          <View style={styles.warningBanner}>
            <Ionicons name="warning-outline" size={16} color={colors.ember} />
            <Text style={styles.warningText}>{conflictBanner}</Text>
          </View>
        )}

        {/* Active Locked Machine Bar */}
        {routed?.activeMachine && (
          <View style={styles.lockedBanner}>
            <PlateIcon size={36} variant="ember" />
            <View style={{ flex: 1 }}>
              <Text style={styles.lockedLabel}>LOCKED BY YOU</Text>
              <Text style={styles.lockedName}>{routed.activeMachine.name}</Text>
            </View>
            <Pressable
              style={styles.releaseButton}
              onPress={() =>
                releaseMachineMutation.mutate(routed.activeMachine!.id)
              }
            >
              <Text style={styles.releaseButtonText}>Release</Text>
            </Pressable>
          </View>
        )}

        {loadingRoute && (
          <ActivityIndicator color={colors.ember} style={{ marginTop: 20 }} />
        )}

        {/* Exercise Cards */}
        {routed?.exercises.map((ex) => {
          const isNext =
            routed.recommendedNext?.workoutExerciseId === ex.workoutExerciseId;
          const isLockedByMe =
            !!routed.activeMachine &&
            routed.activeMachine.id === ex.recommendedMachine?.id;
          const form = inputs[ex.workoutExerciseId] ?? { weight: '', reps: '' };
          const enteredWeight = Number(form.weight) || 0;

          return (
            <View
              key={ex.workoutExerciseId}
              style={[
                styles.card,
                isNext && !ex.isCompleted && styles.recommendedCard,
                ex.isCompleted && styles.completedCard,
              ]}
            >
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  {isNext && !ex.isCompleted && (
                    <View style={styles.nextBadge}>
                      <Text style={styles.nextBadgeText}>NOW</Text>
                    </View>
                  )}
                  <Text style={styles.cardTitle}>{ex.exerciseName}</Text>
                  <Text style={[styles.mutedSmall, tabularNum]}>
                    {ex.setsCompleted} / {ex.sets} sets ·{' '}
                    {ex.minReps
                      ? `${ex.minReps}-${ex.maxReps ?? ex.minReps} reps`
                      : `${ex.targetDurationSeconds}s`}{' '}
                    · {ex.restSeconds}s rest
                  </Text>
                </View>
                <View
                  style={[
                    styles.pill,
                    ex.isCompleted && { backgroundColor: colors.sageBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      ex.isCompleted && { color: colors.sageText },
                    ]}
                  >
                    {ex.isCompleted ? 'DONE' : ex.muscleGroup}
                  </Text>
                </View>
              </View>

              {ex.routingMessage && !ex.isCompleted && (
                <View style={styles.warningBanner}>
                  <Ionicons name="flash" size={14} color={colors.ember} />
                  <Text style={styles.warningText}>{ex.routingMessage}</Text>
                </View>
              )}

              {!ex.isCompleted && ex.recommendedMachine && (
                <View style={styles.stationRow}>
                  <Text style={styles.stationText} numberOfLines={1}>
                    {ex.recommendedMachine.name}
                  </Text>
                  {!isLockedByMe ? (
                    <Pressable
                      style={styles.lockBtn}
                      onPress={() =>
                        lockMachineMutation.mutate(ex.recommendedMachine!.id)
                      }
                      disabled={lockMachineMutation.isPending}
                    >
                      <Text style={styles.lockBtnText}>Start & Lock</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.inUsePill}>
                      <Text style={styles.inUseText}>● In Use</Text>
                    </View>
                  )}
                </View>
              )}

              {isNext && !ex.isCompleted && enteredWeight > 0 && (
                <BarbellVisual weightKg={enteredWeight} />
              )}

              {!ex.isCompleted && (
                <View style={styles.loggerRow}>
                  <TextInput
                    style={[styles.numInput, tabularNum, { width: 76 }]}
                    placeholder="kg"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    value={form.weight}
                    onChangeText={(val) =>
                      setInputs((prev) => ({
                        ...prev,
                        [ex.workoutExerciseId]: { ...form, weight: val },
                      }))
                    }
                  />
                  <TextInput
                    style={[styles.numInput, tabularNum, { flex: 1 }]}
                    placeholder="Reps"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="number-pad"
                    value={form.reps}
                    onChangeText={(val) =>
                      setInputs((prev) => ({
                        ...prev,
                        [ex.workoutExerciseId]: { ...form, reps: val },
                      }))
                    }
                  />
                  <Pressable
                    style={styles.logBtn}
                    disabled={logSetMutation.isPending}
                    onPress={() => {
                      if (!form.reps) {
                        Alert.alert('Enter Reps', 'Add completed reps first.');
                        return;
                      }
                      logSetMutation.mutate({
                        workoutExerciseId: ex.workoutExerciseId,
                        exerciseId: ex.exerciseId,
                        machineId:
                          routed.activeMachine?.id ?? ex.recommendedMachine?.id,
                        setNumber: ex.setsCompleted + 1,
                        weightKg: form.weight ? Number(form.weight) : undefined,
                        repsCompleted: Number(form.reps),
                        restSeconds: ex.restSeconds,
                      });
                    }}
                  >
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    <Text style={styles.logBtnText}>
                      Set {ex.setsCompleted + 1}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { padding: 18, gap: 14, paddingBottom: 44 },
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: { fontSize: 13, fontWeight: '700', color: colors.ember },
  floorTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  floorTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: 13,
    color: colors.heroMuted,
    lineHeight: 19,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  dayCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  startDayBtn: {
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  startDayText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.ember,
  },
  liveTag: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 0.7,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  finishButton: {
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  progressBarRow: {
    flexDirection: 'row',
    gap: 4,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfacePressed,
  },
  lockedBanner: {
    backgroundColor: colors.buttonDark,
    borderRadius: radii.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lockedLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F3B4AE',
    letterSpacing: 0.7,
  },
  lockedName: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  releaseButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  releaseButtonText: {
    color: colors.textPrimary,
    fontWeight: '700',
    fontSize: 12,
  },
  warningBanner: {
    backgroundColor: colors.emberSoft,
    borderColor: colors.ember,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: colors.emberDeep,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 12,
  },
  recommendedCard: {
    backgroundColor: colors.emberSoft,
    borderColor: colors.ember,
    borderWidth: 1.5,
  },
  completedCard: { opacity: 0.55 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  nextBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    marginBottom: 5,
  },
  nextBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.7,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  mutedSmall: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  pill: {
    backgroundColor: colors.canvas,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  pillText: { fontSize: 10, fontWeight: '700', color: colors.textSecondary },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  stationText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  lockBtn: {
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  lockBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  inUsePill: {
    backgroundColor: colors.sageBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  inUseText: { fontSize: 11, fontWeight: '700', color: colors.sageText },
  loggerRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  numInput: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  logBtn: {
    backgroundColor: colors.ember,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  logBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  celebrationScreen: {
    flex: 1,
    backgroundColor: colors.heroBase,
  },
  celebrationHero: {
    flex: 1,
    borderRadius: 0,
    borderWidth: 0,
    justifyContent: 'center',
  },
  celebrationInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 60,
    gap: 12,
  },
  celebrationEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F3B4AE',
    letterSpacing: 1.5,
    marginTop: 8,
  },
  celebrationTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  celebrationDesc: {
    fontSize: 14,
    color: colors.heroMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  streakRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 8,
  },
  glassTile: {
    flex: 1,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.lg,
    padding: 16,
    alignItems: 'center',
    gap: 4,
  },
  glassLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.heroMuted,
    letterSpacing: 0.8,
  },
  glassValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
