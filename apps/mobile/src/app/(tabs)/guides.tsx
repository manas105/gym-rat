import { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../../lib/api';

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  description: string | null;
  guideVideoUrl: string | null;
};

const MUSCLES = ['ALL', 'CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO'];

export default function GuidesTab() {
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('ALL');

  const { data: exercises = [], isLoading } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const filtered = exercises.filter((ex) => {
    const matchesMuscle = muscle === 'ALL' || ex.muscleGroup === muscle;
    const matchesSearch = ex.name.toLowerCase().includes(search.trim().toLowerCase());
    return matchesMuscle && matchesSearch;
  });

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Exercise Guides</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search exercises (e.g., Bench Press)"
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MUSCLES.map((m) => (
              <Pressable
                key={m}
                onPress={() => setMuscle(m)}
                style={[styles.chip, muscle === m && styles.chipActive]}
              >
                <Text style={[styles.chipText, muscle === m && styles.chipTextActive]}>
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {isLoading && <Text style={styles.muted}>Loading exercises...</Text>}

        {filtered.map((ex) => (
          <View key={ex.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.exName}>{ex.name}</Text>
              <View style={styles.pill}>
                <Text style={styles.pillText}>{ex.muscleGroup}</Text>
              </View>
            </View>
            <Text style={styles.desc}>
              {ex.description || 'Control the eccentric phase and maintain strict form.'}
            </Text>
            {ex.guideVideoUrl && (
              <Pressable onPress={() => Linking.openURL(ex.guideVideoUrl!)}>
                <Text style={styles.videoLink}>Watch Form Video →</Text>
              </Pressable>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f9fafb' },
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  searchInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    fontSize: 14,
  },
  chip: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  chipActive: { backgroundColor: '#2563eb' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#fff' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  exName: { fontSize: 15, fontWeight: '700', color: '#111827', flex: 1 },
  pill: { backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pillText: { fontSize: 10, fontWeight: '700', color: '#1d4ed8' },
  desc: { fontSize: 13, color: '#4b5563', lineHeight: 19 },
  videoLink: { fontSize: 13, fontWeight: '600', color: '#2563eb' },
  muted: { fontSize: 13, color: '#6b7280' },
});
