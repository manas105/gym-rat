import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../../lib/api';

type ProgressData = {
  streak: { currentStreak: number; longestStreak: number };
  totalWorkouts: number;
  personalRecords: {
    exerciseName: string;
    maxWeightKg: number;
    reps: number | null;
    achievedAt: string;
  }[];
  recentSessions: {
    id: string;
    title: string;
    startedAt: string;
    totalSets: number;
    totalVolumeKg: number;
  }[];
};

export default function ProgressTab() {
  const { data, isLoading } = useQuery<ProgressData>({
    queryKey: ['me-progress'],
    queryFn: () => apiFetch('/me/progress'),
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#2563eb" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Your Progress</Text>

        <View style={styles.statsRow}>
          <View style={[styles.statBox, styles.orangeBox]}>
            <Text style={styles.orangeLabel}>Current Streak</Text>
            <Text style={styles.orangeVal}>🔥 {data?.streak.currentStreak ?? 0}d</Text>
          </View>
          <View style={[styles.statBox, styles.blueBox]}>
            <Text style={styles.blueLabel}>Best Streak</Text>
            <Text style={styles.blueVal}>{data?.streak.longestStreak ?? 0}d</Text>
          </View>
          <View style={[styles.statBox, styles.grayBox]}>
            <Text style={styles.grayLabel}>Workouts</Text>
            <Text style={styles.grayVal}>{data?.totalWorkouts ?? 0}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Personal Records (PRs)</Text>
          {!data?.personalRecords.length ? (
            <Text style={styles.muted}>Complete a workout with weights to unlock PRs.</Text>
          ) : (
            data.personalRecords.map((pr) => (
              <View key={pr.exerciseName} style={styles.row}>
                <Text style={styles.rowTitle}>{pr.exerciseName}</Text>
                <Text style={styles.prValue}>
                  {pr.maxWeightKg} kg{pr.reps ? ` × ${pr.reps}` : ''}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recent Workouts</Text>
          {!data?.recentSessions.length ? (
            <Text style={styles.muted}>No completed workouts yet.</Text>
          ) : (
            data.recentSessions.map((s) => (
              <View key={s.id} style={styles.row}>
                <View>
                  <Text style={styles.rowTitle}>{s.title}</Text>
                  <Text style={styles.rowSub}>
                    {new Date(s.startedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    · {s.totalSets} sets
                  </Text>
                </View>
                <Text style={styles.volumeText}>
                  {Math.round(s.totalVolumeKg).toLocaleString('en-IN')} kg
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
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statBox: { flex: 1, padding: 12, borderRadius: 12, alignItems: 'center' },
  orangeBox: { backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa' },
  blueBox: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe' },
  grayBox: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb' },
  orangeLabel: { fontSize: 11, fontWeight: '600', color: '#c2410c' },
  orangeVal: { fontSize: 18, fontWeight: '700', color: '#7c2d12', marginTop: 2 },
  blueLabel: { fontSize: 11, fontWeight: '600', color: '#1d4ed8' },
  blueVal: { fontSize: 18, fontWeight: '700', color: '#1e3a8a', marginTop: 2 },
  grayLabel: { fontSize: 11, fontWeight: '600', color: '#4b5563' },
  grayVal: { fontSize: 18, fontWeight: '700', color: '#111827', marginTop: 2 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowTitle: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
  rowSub: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  prValue: { fontSize: 14, fontWeight: '700', color: '#2563eb' },
  volumeText: { fontSize: 13, fontWeight: '700', color: '#16a34a' },
  muted: { fontSize: 13, color: '#6b7280' },
});
