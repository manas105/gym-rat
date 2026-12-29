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
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { apiFetch } from '../../../lib/api';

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
  weightKg: string | null;
  repsCompleted: number | null;
};

type ActiveSession = {
  id: string;
  title: string;
  startedAt: string;
  logs: LogItem[];
};

const QUICK_TITLES = ['Push Day', 'Pull Day', 'Leg Day', 'Upper Body', 'Full Body'];
const MUSCLES = ['ALL', 'CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE'];

export default function TrainTab() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [workoutTitle, setWorkoutTitle] = useState('Push Day');
  const [muscleFilter, setMuscleFilter] = useState('ALL');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [restSeconds, setRestSeconds] = useState(0);

  // Rest countdown timer with haptic ping when rest ends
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

  const { data: activeSession, isLoading: loadingSession } =
    useQuery<ActiveSession | null>({
      queryKey: ['me-active-session'],
      queryFn: () => apiFetch('/me/sessions/active'),
    });

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const startMutation = useMutation({
    mutationFn: (title: string) =>
      apiFetch('/me/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ title }),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const logSetMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/me/sessions/${activeSession!.id}/logs`, {
        method: 'POST',
        body: JSON.stringify({
          exerciseId: selectedExercise!.id,
          weightKg: weight ? Number(weight) : undefined,
          repsCompleted: Number(reps),
        }),
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestSeconds(60); // Auto-start 60s rest timer
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
    },
    onError: (err: Error) => Alert.alert('Could Not Log Set', err.message),
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/me/sessions/${activeSession!.id}/complete`, { method: 'POST' }),
    onSuccess: (res) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setRestSeconds(0);
      setSelectedExercise(null);
      setWeight('');
      setReps('');
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
      queryClient.invalidateQueries({ queryKey: ['me-progress'] });
      queryClient.invalidateQueries({ queryKey: ['me-profile'] });
      Alert.alert(
        'Workout Complete! 🔥',
        `Current streak: ${res.streak.currentStreak} day(s)\nLongest streak: ${res.streak.longestStreak} day(s)`,
      );
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const memberProfileId =
    profile?.gymMemberships?.[0]?.memberProfiles?.[0]?.id;
  const linkedGymName = profile?.gymMemberships?.[0]?.gym?.name;

  const filteredExercises =
    muscleFilter === 'ALL'
      ? exercises
      : exercises.filter((e) => e.muscleGroup === muscleFilter);

  if (loadingSession) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </SafeAreaView>
    );
  }

  // --- NO ACTIVE WORKOUT: START SCREEN ---
  if (!activeSession) {
    return (
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.brand}>GYM RAT</Text>
          <Text style={styles.title}>
            Ready to train{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}?
          </Text>

          {memberProfileId && (
            <Pressable
              style={styles.gymBanner}
              onPress={() => router.push(`/workout/${memberProfileId}`)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.gymBannerTag}>PARTNER GYM UNLOCKED</Text>
                <Text style={styles.gymBannerTitle}>
                  Open {linkedGymName} Live Floor →
                </Text>
              </View>
            </Pressable>
          )}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Start Freestyle Workout</Text>
            <TextInput
              style={styles.input}
              value={workoutTitle}
              onChangeText={setWorkoutTitle}
              placeholder="Workout name (e.g., Push Day)"
            />

            <View style={styles.chipWrap}>
              {QUICK_TITLES.map((t) => (
                <Pressable
                  key={t}
                  onPress={() => setWorkoutTitle(t)}
                  style={[styles.chip, workoutTitle === t && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      workoutTitle === t && styles.chipTextActive,
                    ]}
                  >
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Pressable
              style={styles.primaryBtn}
              onPress={() => startMutation.mutate(workoutTitle)}
              disabled={startMutation.isPending}
            >
              <Text style={styles.btnText}>
                {startMutation.isPending ? 'Starting...' : 'Start Workout'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // --- ACTIVE WORKOUT LOGGER ---
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.liveTag}>● IN PROGRESS</Text>
            <Text style={styles.title}>{activeSession.title}</Text>
          </View>
          <Pressable
            style={styles.finishBtn}
            onPress={() =>
              Alert.alert('Finish Workout?', 'Save this session and update your streak?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Finish', onPress: () => completeMutation.mutate() },
              ])
            }
          >
            <Text style={styles.btnText}>Finish</Text>
          </Pressable>
        </View>

        {/* Rest Timer Bar */}
        <View style={styles.restBar}>
          <View>
            <Text style={styles.restLabel}>REST TIMER</Text>
            <Text style={styles.restValue}>
              {restSeconds > 0 ? `${restSeconds}s left` : 'Ready'}
            </Text>
          </View>
          <View style={styles.restActions}>
            {[60, 90, 120].map((sec) => (
              <Pressable
                key={sec}
                style={styles.restQuickBtn}
                onPress={() => setRestSeconds(sec)}
              >
                <Text style={styles.restQuickText}>{sec}s</Text>
              </Pressable>
            ))}
            {restSeconds > 0 && (
              <Pressable
                style={[styles.restQuickBtn, { backgroundColor: '#dc2626' }]}
                onPress={() => setRestSeconds(0)}
              >
                <Text style={styles.restQuickText}>Stop</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Exercise Picker */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Pick Exercise</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {MUSCLES.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setMuscleFilter(m)}
                  style={[styles.chip, muscleFilter === m && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      muscleFilter === m && styles.chipTextActive,
                    ]}
                  >
                    {m}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
            <View style={{ gap: 6 }}>
              {filteredExercises.map((ex) => {
                const isSelected = selectedExercise?.id === ex.id;
                return (
                  <Pressable
                    key={ex.id}
                    onPress={() => setSelectedExercise(ex)}
                    style={[styles.exRow, isSelected && styles.exRowSelected]}
                  >
                    <Text
                      style={[
                        styles.exName,
                        isSelected && { color: '#1d4ed8', fontWeight: '700' },
                      ]}
                    >
                      {ex.name}
                    </Text>
                    <Text style={styles.exMuscle}>{ex.muscleGroup}</Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Set Logger */}
        {selectedExercise && (
          <View style={[styles.card, { borderColor: '#2563eb', borderWidth: 1.5 }]}>
            <Text style={styles.sectionTitle}>
              2. Log Set — {selectedExercise.name}
            </Text>
            <View style={styles.loggerRow}>
              <TextInput
                style={[styles.input, { width: 88 }]}
                placeholder="kg"
                keyboardType="decimal-pad"
                value={weight}
                onChangeText={setWeight}
              />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="Reps"
                keyboardType="number-pad"
                value={reps}
                onChangeText={setReps}
              />
              <Pressable
                style={styles.logBtn}
                disabled={logSetMutation.isPending}
                onPress={() => {
                  if (!reps) {
                    Alert.alert('Enter Reps', 'Enter how many reps you completed.');
                    return;
                  }
                  logSetMutation.mutate();
                }}
              >
                <Text style={styles.btnText}>Log Set</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Logged Sets Today */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Logged Sets ({activeSession.logs.length})
          </Text>
          {activeSession.logs.length === 0 ? (
            <Text style={styles.muted}>No sets logged yet. Pick an exercise above.</Text>
          ) : (
            activeSession.logs.map((log) => (
              <View key={log.id} style={styles.logItem}>
                <Text style={styles.logName}>
                  {log.exerciseNameSnapshot} · Set {log.setNumber}
                </Text>
                <Text style={styles.logStats}>
                  {log.weightKg ? `${log.weightKg} kg × ` : ''}
                  {log.repsCompleted ?? 0} reps
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f9fafb' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f9fafb' },
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 12, fontWeight: '700', color: '#2563eb', letterSpacing: 1 },
  liveTag: { fontSize: 11, fontWeight: '700', color: '#16a34a' },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  gymBanner: {
    backgroundColor: '#1d4ed8',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  gymBannerTag: { fontSize: 10, fontWeight: '700', color: '#bfdbfe', letterSpacing: 0.8 },
  gymBannerTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 12,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  chipActive: { backgroundColor: '#2563eb' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#fff' },
  primaryBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  finishBtn: {
    backgroundColor: '#111827',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  logBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  restBar: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  restLabel: { fontSize: 10, fontWeight: '700', color: '#9ca3af' },
  restValue: { fontSize: 17, fontWeight: '700', color: '#fff' },
  restActions: { flexDirection: 'row', gap: 6 },
  restQuickBtn: {
    backgroundColor: '#374151',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  restQuickText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  exRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  exRowSelected: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  exName: { fontSize: 14, color: '#111827', fontWeight: '500' },
  exMuscle: { fontSize: 11, color: '#6b7280', fontWeight: '600' },
  loggerRow: { flexDirection: 'row', gap: 8 },
  logItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  logName: { fontSize: 13, fontWeight: '600', color: '#1f2937' },
  logStats: { fontSize: 13, fontWeight: '700', color: '#16a34a' },
  muted: { fontSize: 13, color: '#6b7280' },
});
