import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { apiFetch } from '../../../lib/api';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import {
  BarbellVisual,
  EmberHeroCard,
  PillButton,
  PlateIcon,
  RestTimerCard,
  WeekStrip,
} from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';
import {
  displayToKg,
  formatVolume,
  formatWeight,
  type WeightUnit,
} from '../../utils/units';

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  description?: string | null;
};

type LogItem = {
  id: string;
  exerciseId: string;
  exerciseNameSnapshot: string;
  setNumber: number;
  setType?: string;
  weightKg: string | null;
  repsCompleted: number | null;
};

type ActiveSession = {
  id: string;
  title: string;
  startedAt: string;
  notes?: string | null;
  logs: LogItem[];
};

type Routine = {
  id: string;
  name: string;
  description: string | null;
  exercises: {
    id: string;
    exerciseId: string;
    targetSets: number;
    targetReps: number | null;
    restSeconds: number;
    exercise: { id: string; name: string; muscleGroup: string };
  }[];
};

const QUICK_TITLES = [
  'Push Day',
  'Pull Day',
  'Leg Day',
  'Upper Body',
  'Full Body',
];
const MUSCLES = ['ALL', 'CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO', 'FULL_BODY'];
const SET_TYPES = ['WORKING', 'WARMUP', 'DROP', 'FAILURE'] as const;
const NOTE_TAGS = ['Felt strong', 'Form check', 'Too heavy', 'Great pump'];

function formatElapsed(startedAt: string, nowMs: number): string {
  const diff = Math.max(
    0,
    Math.floor((nowMs - new Date(startedAt).getTime()) / 1000),
  );
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function ElapsedClock({ startedAt }: { startedAt: string }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    let interval: ReturnType<typeof setInterval> | null = setInterval(
      () => setNowMs(Date.now()),
      1000,
    );

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNowMs(Date.now());
        if (!interval) {
          interval = setInterval(() => setNowMs(Date.now()), 1000);
        }
      } else if (interval) {
        clearInterval(interval);
        interval = null;
      }
    });

    return () => {
      sub.remove();
      if (interval) clearInterval(interval);
    };
  }, [startedAt]);

  return <>{formatElapsed(startedAt, nowMs)}</>;
}

export default function TrainTab() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [workoutTitle, setWorkoutTitle] = useState('Push Day');
  const [muscleFilter, setMuscleFilter] = useState('ALL');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(
    null,
  );
  const [setType, setSetType] = useState<(typeof SET_TYPES)[number]>('WORKING');
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [restSeconds, setRestSeconds] = useState(0);
  const [prModal, setPrModal] = useState<{
    exerciseName: string;
    weightKg: number;
    reps: number;
  } | null>(null);
  const [completeModal, setCompleteModal] = useState<{
    title: string;
    totalSets: number;
    totalVolumeKg: number;
    currentStreak: number;
    longestStreak: number;
  } | null>(null);

  useEffect(() => {
    if (restSeconds <= 0) return;
    const interval = setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [restSeconds > 0]);

  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });

  const { data: progress } = useQuery({
    queryKey: ['me-progress'],
    queryFn: () => apiFetch('/me/progress'),
  });

  const { data: routines = [] } = useQuery<Routine[]>({
    queryKey: ['me-routines'],
    queryFn: () => apiFetch('/me/routines'),
  });

  const { data: activeSession, isLoading: loadingSession } =
    useQuery<ActiveSession | null>({
      queryKey: ['me-active-session'],
      queryFn: () => apiFetch('/me/sessions/active'),
    });

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const unit: WeightUnit = profile?.weightUnit === 'lb' ? 'lb' : 'kg';
  const defaultRest = profile?.defaultRestSeconds ?? 60;

  useEffect(() => {
    if (!activeSession) return;
    setNotesDraft(activeSession.notes ?? '');
  }, [activeSession?.id]);

  const startMutation = useMutation({
    mutationFn: (payload: { title?: string; routineId?: string }) =>
      apiFetch('/me/sessions/start', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const deleteRoutineMutation = useMutation({
    mutationFn: (routineId: string) =>
      apiFetch(`/me/routines/${routineId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me-routines'] });
    },
  });

  const logSetMutation = useMutation({
    mutationFn: () => {
      const weightVal = weight ? Number(weight) : undefined;
      const weightKg = weightVal ? displayToKg(weightVal, unit) : undefined;
      return apiFetch(`/me/sessions/${activeSession!.id}/logs`, {
        method: 'POST',
        body: JSON.stringify({
          exerciseId: selectedExercise!.id,
          weightKg,
          repsCompleted: Number(reps),
          setType,
        }),
      });
    },
    onSuccess: (created) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestSeconds(defaultRest);
      if (created?.isNewPR && created?.weightKg) {
        setPrModal({
          exerciseName: created.exerciseNameSnapshot,
          weightKg: Number(created.weightKg),
          reps: created.repsCompleted ?? 0,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
    },
    onError: (err: Error) => Alert.alert('Could Not Log Set', err.message),
  });

  const deleteLogMutation = useMutation({
    mutationFn: (logId: string) =>
      apiFetch(`/me/sessions/${activeSession!.id}/logs/${logId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: (notes: string) =>
      apiFetch(`/me/sessions/${activeSession!.id}/notes`, {
        method: 'PATCH',
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Alert.alert('Saved', 'Workout notes saved.');
    },
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/me/sessions/${activeSession!.id}/complete`, {
        method: 'POST',
      }),
    onSuccess: (res) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestSeconds(0);
      setCompleteModal({
        title: activeSession?.title || 'Workout',
        totalSets: res.summary?.totalSets ?? activeSession?.logs.length ?? 0,
        totalVolumeKg: res.summary?.totalVolumeKg ?? 0,
        currentStreak: res.streak.currentStreak,
        longestStreak: res.streak.longestStreak,
      });
      setSelectedExercise(null);
      setWeight('');
      setReps('');
      setNotesDraft('');
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
      queryClient.invalidateQueries({ queryKey: ['me-progress'] });
      queryClient.invalidateQueries({ queryKey: ['me-profile'] });
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const memberProfileId =
    profile?.gymMemberships?.[0]?.memberProfiles?.[0]?.id;
  const linkedGymName = profile?.gymMemberships?.[0]?.gym?.name;
  const firstName = profile?.name ? profile.name.split(' ')[0] : '';
  const initial = (profile?.name?.[0] || 'G').toUpperCase();

  const filteredExercises =
    muscleFilter === 'ALL'
      ? exercises
      : exercises.filter((e) => e.muscleGroup === muscleFilter);

  if (loadingSession) {
    return (
      <SafeAreaView style={styles.centered}>
        <StatusBar style="dark" />
        <ActivityIndicator size="large" color={colors.ember} />
      </SafeAreaView>
    );
  }

  // --- NO ACTIVE WORKOUT: HOME / START SCREEN ---
  if (!activeSession) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <StatusBar style="dark" />
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Dark Ember Hero */}
          <EmberHeroCard intensity="normal">
            <View style={styles.heroHeaderRow}>
              <View style={styles.heroUserRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initial}</Text>
                </View>
                <View>
                  <Text style={styles.heroGreeting}>
                    {getGreeting()}
                    {firstName ? ` ${firstName}` : ''}
                  </Text>
                  <Text style={styles.heroSubLabel}>
                    {linkedGymName ? linkedGymName : 'Solo Mode'}
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.heroIconBtn}
                onPress={() => router.push('/calculator')}
              >
                <Ionicons name="calculator-outline" size={18} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.heroTag}>
              <Text style={styles.heroTagText}>
                {workoutTitle.toUpperCase()}
              </Text>
            </View>

            <Text style={styles.heroTitle}>{workoutTitle}</Text>
            <Text style={styles.heroSubtitle}>
              {progress?.readiness
                ? `Readiness ${progress.readiness.score}/100 · ${progress.readiness.headline}`
                : 'Log every set, stay on pace, and build your streak.'}
            </Text>

            <PillButton
              title={startMutation.isPending ? 'Starting...' : 'Start workout'}
              icon="play"
              variant="white"
              onPress={() => startMutation.mutate({ title: workoutTitle })}
              disabled={startMutation.isPending}
              style={{ marginTop: 6 }}
            />
          </EmberHeroCard>

          {/* Real Weekly Streak Strip */}
          <WeekStrip
            streakCount={profile?.currentStreak ?? 0}
            trainedDates={profile?.trainedDaysThisWeek}
            weeklyGoalDays={profile?.weeklyGoalDays ?? 4}
            label="This week"
          />

          {/* Partner Gym Live Floor Banner */}
          {memberProfileId && (
            <Pressable
              style={styles.gymBanner}
              onPress={() => router.push(`/workout/${memberProfileId}`)}
            >
              <PlateIcon size={40} variant="ember" />
              <View style={{ flex: 1 }}>
                <Text style={styles.gymBannerTag}>PARTNER GYM UNLOCKED</Text>
                <Text style={styles.gymBannerTitle}>
                  {linkedGymName} Live Floor
                </Text>
              </View>
              <View style={styles.gymBannerArrow}>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </View>
            </Pressable>
          )}

          {/* Saved Personal Routines & Templates */}
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Your routines</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  style={styles.templatesPill}
                  onPress={() => router.push('/routines/templates' as any)}
                >
                  <Ionicons
                    name="layers-outline"
                    size={13}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.templatesPillText}>Templates</Text>
                </Pressable>
                <Pressable
                  style={styles.addRoutinePill}
                  onPress={() => router.push('/routines/new' as any)}
                >
                  <Ionicons name="add" size={14} color="#FFFFFF" />
                  <Text style={styles.addRoutineText}>New</Text>
                </Pressable>
              </View>
            </View>

            {routines.length === 0 ? (
              <Pressable
                style={styles.browseTplCard}
                onPress={() => router.push('/routines/templates' as any)}
              >
                <PlateIcon size={36} variant="ember" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.routineName}>Browse 8 starter templates</Text>
                  <Text style={styles.routineMeta}>
                    Pick Push, Pull, Legs & more — customize and save.
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.textMuted}
                />
              </Pressable>
            ) : (
              routines.map((r) => (
                <View key={r.id} style={styles.routineRow}>
                  <PlateIcon size={36} variant="ember" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routineName} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text style={styles.routineMeta}>
                      {r.exercises.length} exercises
                    </Text>
                  </View>
                  <Pressable
                    style={styles.routineTrash}
                    onPress={() =>
                      router.push(`/routines/new?routineId=${r.id}` as any)
                    }
                  >
                    <Ionicons
                      name="create-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                  <Pressable
                    style={styles.routineTrash}
                    onPress={() =>
                      Alert.alert('Delete Routine?', `Remove "${r.name}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => deleteRoutineMutation.mutate(r.id),
                        },
                      ])
                    }
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={colors.textMuted}
                    />
                  </Pressable>
                  <Pressable
                    style={styles.routineStartBtn}
                    onPress={() => startMutation.mutate({ routineId: r.id })}
                  >
                    <Ionicons name="play" size={13} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))
            )}
          </View>

          {/* Quick Start Freestyle Card */}
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Quick start</Text>
              <Text style={styles.sectionMeta}>Freestyle</Text>
            </View>

            <View style={styles.inputRow}>
              <Ionicons
                name="create-outline"
                size={18}
                color={colors.textSecondary}
              />
              <TextInput
                style={styles.input}
                value={workoutTitle}
                onChangeText={setWorkoutTitle}
                placeholder="Workout name (e.g., Push Day)"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <View style={styles.chipWrap}>
              {QUICK_TITLES.map((t) => {
                const active = workoutTitle === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setWorkoutTitle(t)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <PillButton
              title={
                startMutation.isPending
                  ? 'Starting...'
                  : `Start ${workoutTitle.trim() || 'workout'}`
              }
              variant="dark"
              onPress={() => startMutation.mutate({ title: workoutTitle })}
              disabled={startMutation.isPending}
            />
          </View>
        </ScrollView>

        {/* Workout Complete Celebration Modal */}
        <Modal
          visible={!!completeModal}
          animationType="fade"
          transparent={false}
        >
          <View style={styles.fullDarkModal}>
            <StatusBar style="light" />
            <EmberHeroCard intensity="strong" style={styles.modalHero}>
              <SafeAreaView style={styles.modalInner}>
                <PlateIcon
                  size={84}
                  variant="ember"
                  label={`${completeModal?.currentStreak ?? 0}d`}
                />
                <Text style={styles.modalEyebrow}>WORKOUT COMPLETE</Text>
                <Text style={styles.modalTitle}>
                  {completeModal?.title || 'Strong session.'}
                </Text>
                <View style={styles.modalStatsGrid}>
                  <View style={styles.glassTile}>
                    <Text style={styles.glassLabel}>SETS</Text>
                    <Text style={[styles.glassValue, tabularNum]}>
                      {completeModal?.totalSets ?? 0}
                    </Text>
                  </View>
                  <View style={styles.glassTile}>
                    <Text style={styles.glassLabel}>VOLUME</Text>
                    <Text style={[styles.glassValue, tabularNum]}>
                      {formatVolume(completeModal?.totalVolumeKg ?? 0, unit)}
                    </Text>
                  </View>
                  <View style={styles.glassTile}>
                    <Text style={styles.glassLabel}>STREAK</Text>
                    <Text style={[styles.glassValue, tabularNum]}>
                      {completeModal?.currentStreak ?? 0}d
                    </Text>
                  </View>
                </View>
                <PillButton
                  title="Share summary"
                  icon="share-outline"
                  variant="white"
                  style={{ width: '100%', marginTop: 10 }}
                  onPress={() =>
                    Share.share({
                      message: `Completed ${completeModal?.title} on GYM RAT! ${completeModal?.totalSets} sets · ${formatVolume(completeModal?.totalVolumeKg ?? 0, unit)} lifted · ${completeModal?.currentStreak} day streak.`,
                    })
                  }
                />
                <Pressable
                  style={styles.modalCloseBtn}
                  onPress={() => setCompleteModal(null)}
                >
                  <Text style={styles.modalCloseText}>Done</Text>
                </Pressable>
              </SafeAreaView>
            </EmberHeroCard>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  // --- ACTIVE WORKOUT LOGGER ---
  const enteredWeightKg = weight ? displayToKg(Number(weight), unit) : 0;
  const nextSetNumber = selectedExercise
    ? activeSession.logs.filter((l) => l.exerciseId === selectedExercise.id)
        .length + 1
    : 1;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={[styles.liveTag, tabularNum]}>
                IN PROGRESS · <ElapsedClock startedAt={activeSession.startedAt} />
              </Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {activeSession.title}
            </Text>
          </View>
          <Pressable
            style={styles.finishBtn}
            onPress={() =>
              Alert.alert(
                'Finish Workout?',
                'Save this session and update your streak?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Finish', onPress: () => completeMutation.mutate() },
                ],
              )
            }
          >
            <Text style={styles.finishBtnText}>Finish</Text>
          </Pressable>
        </View>

        <RestTimerCard
          secondsLeft={restSeconds}
          onAdjust={(delta) =>
            setRestSeconds((prev) => Math.max(0, prev + delta))
          }
          onSet={(sec) => setRestSeconds(sec)}
          onStop={() => setRestSeconds(0)}
          compact
        />

        {/* Active Set Logger */}
        {selectedExercise && (
          <View style={styles.activeLoggerCard}>
            <View style={styles.loggerTopRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.nowEyebrow}>
                  SET {nextSetNumber} · {selectedExercise.muscleGroup}
                </Text>
                <Text style={styles.loggerTitle}>{selectedExercise.name}</Text>
              </View>
              <View style={styles.nowPill}>
                <Text style={styles.nowPillText}>NOW</Text>
              </View>
            </View>

            <BarbellVisual weightKg={enteredWeightKg} />

            {/* Set Type Selector */}
            <View style={styles.setTypeRow}>
              {SET_TYPES.map((st) => {
                const active = setType === st;
                return (
                  <Pressable
                    key={st}
                    style={[
                      styles.setTypeChip,
                      active && styles.setTypeChipActive,
                    ]}
                    onPress={() => setSetType(st)}
                  >
                    <Text
                      style={[
                        styles.setTypeText,
                        active && styles.setTypeTextActive,
                      ]}
                    >
                      {st === 'WORKING'
                        ? 'Work'
                        : st.charAt(0) + st.slice(1).toLowerCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.loggerRow}>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>{unit.toUpperCase()}</Text>
                <TextInput
                  style={[styles.numInput, tabularNum]}
                  placeholder={unit === 'lb' ? '135' : '60'}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  value={weight}
                  onChangeText={setWeight}
                />
              </View>
              <View style={styles.numField}>
                <Text style={styles.numLabel}>REPS</Text>
                <TextInput
                  style={[styles.numInput, tabularNum]}
                  placeholder="8"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                  value={reps}
                  onChangeText={setReps}
                />
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.logBtn,
                  pressed && { opacity: 0.85 },
                  logSetMutation.isPending && { opacity: 0.5 },
                ]}
                disabled={logSetMutation.isPending}
                onPress={() => {
                  if (!reps) {
                    Alert.alert(
                      'Enter Reps',
                      'Enter how many reps you completed.',
                    );
                    return;
                  }
                  logSetMutation.mutate();
                }}
              >
                <Ionicons name="checkmark" size={18} color="#FFFFFF" />
                <Text style={styles.logBtnText}>Log</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Exercise Picker */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pick exercise</Text>
            <Text style={[styles.sectionMeta, tabularNum]}>
              {filteredExercises.length} shown
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {MUSCLES.map((m) => {
                const active = muscleFilter === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMuscleFilter(m)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {m === 'ALL'
                        ? 'All'
                        : m === 'FULL_BODY'
                          ? 'Full Body'
                          : m.charAt(0) + m.slice(1).toLowerCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
            <View style={{ gap: 8 }}>
              {filteredExercises.map((ex) => {
                const isSelected = selectedExercise?.id === ex.id;
                const doneSets = activeSession.logs.filter(
                  (l) => l.exerciseId === ex.id,
                ).length;

                return (
                  <Pressable
                    key={ex.id}
                    onPress={() => setSelectedExercise(ex)}
                    style={[styles.exRow, isSelected && styles.exRowSelected]}
                  >
                    <ExerciseThumb
                      muscleGroup={ex.muscleGroup}
                      size={38}
                      highlighted={isSelected}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.exName,
                          isSelected && { color: '#FFFFFF' },
                        ]}
                      >
                        {ex.name}
                      </Text>
                      <Text
                        style={[
                          styles.exMuscle,
                          isSelected && { color: colors.heroMuted },
                        ]}
                      >
                        {ex.muscleGroup}
                        {doneSets > 0 ? ` · ${doneSets} logged` : ''}
                      </Text>
                    </View>
                    {isSelected ? (
                      <View style={styles.nowPill}>
                        <Text style={styles.nowPillText}>NOW</Text>
                      </View>
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.textMuted}
                      />
                    )}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Logged Sets Table with Delete */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Logged sets</Text>
            <Text style={[styles.sectionMeta, tabularNum]}>
              {activeSession.logs.length} total
            </Text>
          </View>

          {activeSession.logs.length === 0 ? (
            <View style={styles.emptyLogs}>
              <PlateIcon size={36} variant="outline" />
              <Text style={styles.muted}>
                Pick an exercise above and log your first set.
              </Text>
            </View>
          ) : (
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.th, { width: 32 }]}>SET</Text>
                <Text style={[styles.th, { flex: 1 }]}>EXERCISE</Text>
                <Text style={[styles.th, { width: 88, textAlign: 'right' }]}>
                  LOAD
                </Text>
                <View style={{ width: 28 }} />
              </View>
              {activeSession.logs.map((log) => (
                <View key={log.id} style={styles.logItem}>
                  <Text style={[styles.logSetNum, tabularNum]}>
                    {log.setNumber}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.logName} numberOfLines={1}>
                      {log.exerciseNameSnapshot}
                    </Text>
                    {log.setType && log.setType !== 'WORKING' && (
                      <Text style={styles.setTypeBadge}>{log.setType}</Text>
                    )}
                  </View>
                  <Text style={[styles.logStats, tabularNum]}>
                    {log.weightKg
                      ? `${formatWeight(Number(log.weightKg), unit)} × `
                      : ''}
                    {log.repsCompleted ?? 0}
                  </Text>
                  <Pressable
                    onPress={() => deleteLogMutation.mutate(log.id)}
                    style={styles.delBtn}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={18}
                      color={colors.textMuted}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Session Notes & Quick Tags */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Session notes</Text>
            <Pressable
              onPress={() => saveNotesMutation.mutate(notesDraft)}
              disabled={saveNotesMutation.isPending}
            >
              <Text style={styles.saveNoteText}>Save</Text>
            </Pressable>
          </View>
          <View style={styles.chipWrap}>
            {NOTE_TAGS.map((tag) => (
              <Pressable
                key={tag}
                style={styles.chip}
                onPress={() =>
                  setNotesDraft((prev) => (prev ? `${prev} · ${tag}` : tag))
                }
              >
                <Text style={styles.chipText}>{tag}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.notesInput}
            placeholder="How did the session feel?"
            placeholderTextColor={colors.textMuted}
            value={notesDraft}
            onChangeText={setNotesDraft}
            multiline
          />
        </View>
      </ScrollView>

      {/* Real PR Celebration Modal */}
      <Modal visible={!!prModal} animationType="fade" transparent={false}>
        <View style={styles.fullDarkModal}>
          <StatusBar style="light" />
          <EmberHeroCard intensity="strong" style={styles.modalHero}>
            <SafeAreaView style={styles.modalInner}>
              <PlateIcon size={96} variant="ember" label="PR" />
              <Text style={styles.modalEyebrow}>NEW PERSONAL RECORD</Text>
              <Text style={[styles.prBigValue, tabularNum]}>
                {prModal ? formatWeight(prModal.weightKg, unit) : ''}
              </Text>
              <Text style={styles.prSub}>
                {prModal?.exerciseName} · {prModal?.reps} reps
              </Text>
              {prModal && (
                <View style={{ width: '100%', marginVertical: 10 }}>
                  <BarbellVisual weightKg={prModal.weightKg} dark />
                </View>
              )}
              <PillButton
                title="Share PR"
                icon="share-outline"
                variant="white"
                style={{ width: '100%', marginTop: 8 }}
                onPress={() =>
                  Share.share({
                    message: `New PR on GYM RAT! ${prModal?.exerciseName}: ${formatWeight(prModal!.weightKg, unit)} × ${prModal?.reps} reps.`,
                  })
                }
              />
              <Pressable
                style={styles.modalCloseBtn}
                onPress={() => setPrModal(null)}
              >
                <Text style={styles.modalCloseText}>Keep training</Text>
              </Pressable>
            </SafeAreaView>
          </EmberHeroCard>
        </View>
      </Modal>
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
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  heroUserRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  heroGreeting: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  heroSubLabel: { color: colors.heroMuted, fontSize: 11, fontWeight: '600' },
  heroIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  heroTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  heroSubtitle: {
    fontSize: 13,
    color: colors.heroMuted,
    lineHeight: 19,
    marginTop: -4,
  },
  gymBanner: {
    backgroundColor: colors.buttonDark,
    borderRadius: radii.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  gymBannerTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F3B4AE',
    letterSpacing: 0.8,
  },
  gymBannerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 2,
  },
  gymBannerArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  sectionMeta: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  templatesPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.canvas,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  templatesPillText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  browseTplCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    padding: 12,
  },
  addRoutinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  addRoutineText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  mutedLeft: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  routineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    padding: 11,
  },
  routineName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  routineMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  routineTrash: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineStartBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.buttonDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    height: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#E5E2DD',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  chipActive: { backgroundColor: colors.buttonDark },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  livePill: {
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
  finishBtn: {
    backgroundColor: colors.buttonDark,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  finishBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  activeLoggerCard: {
    backgroundColor: colors.emberSoft,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.emberBorder,
    padding: 16,
    gap: 12,
  },
  loggerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  nowEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 0.8,
  },
  loggerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  nowPill: {
    backgroundColor: colors.ember,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  nowPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  setTypeRow: { flexDirection: 'row', gap: 6 },
  setTypeChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.canvas,
    alignItems: 'center',
  },
  setTypeChipActive: { backgroundColor: colors.buttonDark },
  setTypeText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  setTypeTextActive: { color: '#FFFFFF', fontWeight: '700' },
  loggerRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  numField: { flex: 1, gap: 4 },
  numLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.6,
    paddingLeft: 6,
  },
  numInput: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  logBtn: {
    backgroundColor: colors.ember,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  logBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.canvas,
    padding: 11,
    borderRadius: radii.md,
  },
  exRowSelected: { backgroundColor: colors.buttonDark },
  exName: { fontSize: 14, color: colors.textPrimary, fontWeight: '700' },
  exMuscle: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  emptyLogs: { alignItems: 'center', gap: 8, paddingVertical: 14 },
  table: { gap: 2 },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 8,
  },
  logSetNum: {
    width: 32,
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  logName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  setTypeBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.ember,
    marginTop: 1,
  },
  logStats: {
    width: 88,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  delBtn: { width: 28, alignItems: 'center', justifyContent: 'center' },
  saveNoteText: { fontSize: 13, fontWeight: '700', color: colors.ember },
  notesInput: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    padding: 12,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 13,
    color: colors.textPrimary,
  },
  muted: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  fullDarkModal: { flex: 1, backgroundColor: colors.heroBase },
  modalHero: {
    flex: 1,
    borderRadius: 0,
    borderWidth: 0,
    justifyContent: 'center',
  },
  modalInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 48,
    gap: 12,
  },
  modalEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F3B4AE',
    letterSpacing: 1.5,
    marginTop: 6,
  },
  modalTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  prBigValue: {
    fontSize: 48,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -1.4,
  },
  prSub: { fontSize: 15, color: colors.heroMuted, fontWeight: '600' },
  modalStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginTop: 8,
  },
  glassTile: {
    flex: 1,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.md,
    padding: 12,
    alignItems: 'center',
    gap: 3,
  },
  glassLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.heroMuted,
    letterSpacing: 0.8,
  },
  glassValue: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  modalCloseBtn: { paddingVertical: 12, paddingHorizontal: 24 },
  modalCloseText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.heroMuted,
  },
});
