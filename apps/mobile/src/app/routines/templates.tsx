import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { EmberHeroCard, PillButton, PlateIcon } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';
import {
  resolveLocalTemplates,
  type RoutineTemplate,
} from '../../utils/routineTemplates';

type SavedRoutine = {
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

const LEVELS = ['All', 'Beginner', 'Intermediate', 'All Levels'] as const;

export default function RoutineTemplatesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'starter' | 'saved'>('starter');
  const [levelFilter, setLevelFilter] = useState<string>('All');

  const { data: exercises = [], isLoading: loadingExercises } = useQuery<
    { id: string; name: string; muscleGroup: string }[]
  >({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  // Prefer server templates; fall back cleanly to local definitions matched to real DB exercises
  const { data: serverTemplates } = useQuery<RoutineTemplate[]>({
    queryKey: ['me-routine-templates'],
    queryFn: () => apiFetch('/me/routine-templates'),
    retry: false,
  });

  const { data: savedRoutines = [], isLoading: loadingSaved } = useQuery<
    SavedRoutine[]
  >({
    queryKey: ['me-routines'],
    queryFn: () => apiFetch('/me/routines'),
  });

  const templates = useMemo(() => {
    if (Array.isArray(serverTemplates) && serverTemplates.length > 0) {
      return serverTemplates;
    }
    if (Array.isArray(exercises) && exercises.length > 0) {
      return resolveLocalTemplates(exercises);
    }
    return [];
  }, [serverTemplates, exercises]);

  const filteredTemplates = useMemo(() => {
    if (levelFilter === 'All') return templates;
    return templates.filter((t) => t.level === levelFilter);
  }, [templates, levelFilter]);

  const saveCopyMutation = useMutation({
    mutationFn: (tpl: RoutineTemplate) =>
      apiFetch('/me/routines', {
        method: 'POST',
        body: JSON.stringify({
          name: tpl.name,
          description: tpl.focus,
          exercises: tpl.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            targetSets: e.targetSets,
            targetReps: e.targetReps,
            restSeconds: e.restSeconds,
          })),
        }),
      }),
    onSuccess: (_data, tpl) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ['me-routines'] });
      Alert.alert(
        'Saved to My Templates',
        `"${tpl.name}" is now in your saved routines. You can start or customize it anytime.`,
      );
      setTab('saved');
    },
    onError: (err: Error) => Alert.alert('Could Not Save', err.message),
  });

  const startRoutineMutation = useMutation({
    mutationFn: (routineId: string) =>
      apiFetch('/me/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ routineId }),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      queryClient.invalidateQueries({ queryKey: ['me-active-session'] });
      router.replace('/(tabs)');
    },
    onError: (err: Error) => Alert.alert('Could Not Start', err.message),
  });

  const deleteRoutineMutation = useMutation({
    mutationFn: (routineId: string) =>
      apiFetch(`/me/routines/${routineId}`, { method: 'DELETE' }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queryClient.invalidateQueries({ queryKey: ['me-routines'] });
    },
  });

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
          <Text style={styles.topTitle}>Templates</Text>
          <Pressable
            style={styles.newCircle}
            onPress={() => router.push('/routines/new' as any)}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Dark Ember CTA Header */}
        <EmberHeroCard intensity="normal">
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>WORKOUT TEMPLATES</Text>
          </View>
          <Text style={styles.heroTitle}>Pick, tweak, or build</Text>
          <Text style={styles.heroSub}>
            Start from a proven split, customize every set & rep, or create your
            own reusable template.
          </Text>
          <PillButton
            title="Create custom template"
            icon="add"
            variant="white"
            onPress={() => router.push('/routines/new' as any)}
            style={{ marginTop: 4 }}
          />
        </EmberHeroCard>

        {/* Segmented Control */}
        <View style={styles.segmentWrap}>
          <Pressable
            style={[styles.segmentBtn, tab === 'starter' && styles.segmentActive]}
            onPress={() => setTab('starter')}
          >
            <Text
              style={[
                styles.segmentText,
                tab === 'starter' && styles.segmentTextActive,
              ]}
            >
              Starter ({templates.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segmentBtn, tab === 'saved' && styles.segmentActive]}
            onPress={() => setTab('saved')}
          >
            <Text
              style={[
                styles.segmentText,
                tab === 'saved' && styles.segmentTextActive,
              ]}
            >
              My Saved ({savedRoutines.length})
            </Text>
          </Pressable>
        </View>

        {tab === 'starter' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {LEVELS.map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <Pressable
                      key={lvl}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setLevelFilter(lvl)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {lvl}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {loadingExercises && templates.length === 0 && (
              <ActivityIndicator
                color={colors.ember}
                style={{ marginVertical: 20 }}
              />
            )}

            <View style={{ gap: 12 }}>
              {filteredTemplates.map((tpl) => (
                <View key={tpl.key} style={styles.card}>
                  <View style={styles.cardMetaRow}>
                    <View style={styles.levelPill}>
                      <Text style={styles.levelText}>
                        {tpl.level.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[styles.metaSmall, tabularNum]}>
                      {tpl.exercises.length} exercises · ~{tpl.estimatedMinutes}{' '}
                      min
                    </Text>
                  </View>

                  <View>
                    <Text style={styles.tplTitle}>{tpl.name}</Text>
                    <Text style={styles.tplFocus}>{tpl.focus}</Text>
                  </View>

                  {/* Mini Exercise Thumbnail Preview Strip */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.previewStrip}
                  >
                    {tpl.exercises.map((ex) => (
                      <View key={ex.exerciseId} style={styles.previewItem}>
                        <ExerciseThumb muscleGroup={ex.muscleGroup} size={38} />
                        <Text style={styles.previewLabel} numberOfLines={1}>
                          {ex.name}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>

                  <View style={styles.actionRow}>
                    <Pressable
                      style={styles.customizeBtn}
                      onPress={() =>
                        router.push(`/routines/new?templateKey=${tpl.key}` as any)
                      }
                    >
                      <Ionicons
                        name="options-outline"
                        size={15}
                        color={colors.textPrimary}
                      />
                      <Text style={styles.customizeText}>Customize</Text>
                    </Pressable>

                    <Pressable
                      style={styles.saveBtn}
                      disabled={saveCopyMutation.isPending}
                      onPress={() => saveCopyMutation.mutate(tpl)}
                    >
                      <Ionicons
                        name="bookmark-outline"
                        size={15}
                        color="#FFFFFF"
                      />
                      <Text style={styles.saveText}>Save Template</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={{ gap: 12 }}>
            {loadingSaved && (
              <ActivityIndicator
                color={colors.ember}
                style={{ marginVertical: 20 }}
              />
            )}

            {!loadingSaved && savedRoutines.length === 0 && (
              <View style={styles.emptyCard}>
                <PlateIcon size={48} variant="outline" />
                <Text style={styles.emptyTitle}>No saved templates yet</Text>
                <Text style={styles.emptyDesc}>
                  Save or customize a starter template, or build your own from
                  scratch.
                </Text>
              </View>
            )}

            {savedRoutines.map((r) => (
              <View key={r.id} style={styles.card}>
                <View style={styles.savedHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tplTitle}>{r.name}</Text>
                    <Text style={styles.tplFocus}>
                      {r.description || `${r.exercises.length} exercises`}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.iconAction}
                    onPress={() =>
                      Alert.alert('Delete Template?', `Remove "${r.name}"?`, [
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
                      size={17}
                      color={colors.textMuted}
                    />
                  </Pressable>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.previewStrip}
                >
                  {r.exercises.map((ex) => (
                    <View key={ex.id} style={styles.previewItem}>
                      <ExerciseThumb
                        muscleGroup={ex.exercise.muscleGroup}
                        size={38}
                      />
                      <Text style={styles.previewLabel} numberOfLines={1}>
                        {ex.exercise.name}
                      </Text>
                    </View>
                  ))}
                </ScrollView>

                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.customizeBtn}
                    onPress={() =>
                      router.push(`/routines/new?routineId=${r.id}` as any)
                    }
                  >
                    <Ionicons
                      name="create-outline"
                      size={15}
                      color={colors.textPrimary}
                    />
                    <Text style={styles.customizeText}>Edit</Text>
                  </Pressable>

                  <Pressable
                    style={styles.customizeBtn}
                    onPress={() =>
                      router.push(`/routines/new?duplicateId=${r.id}` as any)
                    }
                  >
                    <Ionicons
                      name="copy-outline"
                      size={15}
                      color={colors.textPrimary}
                    />
                    <Text style={styles.customizeText}>Copy</Text>
                  </Pressable>

                  <Pressable
                    style={styles.saveBtn}
                    onPress={() => startRoutineMutation.mutate(r.id)}
                  >
                    <Ionicons name="play" size={14} color="#FFFFFF" />
                    <Text style={styles.saveText}>Start</Text>
                  </Pressable>
                </View>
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
  content: { padding: 18, gap: 14, paddingBottom: 48 },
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
  newCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.buttonDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  heroBadgeText: {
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
  heroSub: { fontSize: 13, color: colors.heroMuted, lineHeight: 19 },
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
  segmentActive: { backgroundColor: colors.canvas },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  segmentTextActive: { color: colors.textPrimary, fontWeight: '700' },
  chip: {
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  chipActive: { backgroundColor: colors.buttonDark },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 15,
    gap: 12,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  levelPill: {
    backgroundColor: colors.emberSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  levelText: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.ember,
    letterSpacing: 0.6,
  },
  metaSmall: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  tplTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  tplFocus: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },
  savedHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconAction: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewStrip: { gap: 10, paddingRight: 6 },
  previewItem: { width: 64, alignItems: 'center', gap: 4 },
  previewLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  actionRow: { flexDirection: 'row', gap: 8 },
  customizeBtn: {
    flex: 1,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  customizeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  saveBtn: {
    flex: 1.2,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.buttonDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  saveText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  emptyDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
