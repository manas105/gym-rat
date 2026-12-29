import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../../../lib/api';
import { PlateIcon } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  description: string | null;
  guideVideoUrl: string | null;
};

const MUSCLES = [
  'ALL',
  'CHEST',
  'BACK',
  'LEGS',
  'SHOULDERS',
  'ARMS',
  'CORE',
  'CARDIO',
];

export default function GuidesTab() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('ALL');

  const { data: exercises = [], isLoading } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const filtered = exercises.filter((ex) => {
    const matchesMuscle = muscle === 'ALL' || ex.muscleGroup === muscle;
    const matchesSearch = ex.name
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    return matchesMuscle && matchesSearch;
  });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>LIBRARY</Text>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Exercises</Text>
            <View style={styles.countPill}>
              <Text style={[styles.countText, tabularNum]}>
                {filtered.length}
              </Text>
            </View>
          </View>
        </View>

        {/* Pill Search Bar */}
        <View style={styles.searchRow}>
          <Ionicons
            name="search-outline"
            size={18}
            color={colors.textSecondary}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search exercises (e.g., Bench Press)"
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons
                name="close-circle"
                size={18}
                color={colors.textMuted}
              />
            </Pressable>
          )}
        </View>

        {/* Muscle Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {MUSCLES.map((m) => {
              const active = muscle === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMuscle(m)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {m === 'ALL'
                      ? 'All'
                      : m.charAt(0) + m.slice(1).toLowerCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {isLoading && (
          <ActivityIndicator
            color={colors.ember}
            style={{ marginVertical: 24 }}
          />
        )}

        {!isLoading && filtered.length === 0 && (
          <View style={styles.emptyCard}>
            <PlateIcon size={54} variant="outline" />
            <Text style={styles.emptyTitle}>No matches found</Text>
            <Text style={styles.emptyDesc}>
              Try another muscle filter or clear your search term.
            </Text>
          </View>
        )}

        <View style={{ gap: 10 }}>
          {filtered.map((ex) => (
            <Pressable
              key={ex.id}
              style={styles.card}
              onPress={() => router.push(`/exercise/${ex.id}`)}
            >
              <View style={styles.cardTop}>
                <PlateIcon size={38} variant="dark" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.exName}>{ex.name}</Text>
                  <Text style={styles.muscleLabel}>{ex.muscleGroup}</Text>
                </View>
                <View style={styles.pill}>
                  <Text style={styles.pillText}>GUIDE</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.textMuted}
                />
              </View>

              <Text style={styles.desc}>
                {ex.description ||
                  'Control the eccentric phase and maintain strict form throughout the movement.'}
              </Text>

              {ex.guideVideoUrl && (
                <Pressable
                  style={styles.videoBtn}
                  onPress={() => Linking.openURL(ex.guideVideoUrl!)}
                >
                  <Ionicons name="play-circle" size={16} color={colors.ember} />
                  <Text style={styles.videoLink}>Watch demo</Text>
                </Pressable>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 18, gap: 14, paddingBottom: 112 },
  header: { gap: 2 },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  countPill: {
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    height: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  chip: {
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  chipActive: { backgroundColor: colors.buttonDark },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 15,
    gap: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  exName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  muscleLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  pill: {
    backgroundColor: colors.emberSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  pillText: { fontSize: 9, fontWeight: '800', color: colors.ember, letterSpacing: 0.6 },
  desc: { fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  videoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  videoLink: { fontSize: 12, fontWeight: '700', color: colors.ember },
});
