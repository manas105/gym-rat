import { useEffect, useMemo, useRef, useState } from 'react';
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
import { apiFetch } from '../../../lib/api';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import { PillButton } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';
import {
  matchExercisesByMuscleInput,
  type MuscleGroupKey,
} from '../../utils/muscleMatcher';
import {
  resolveLocalTemplates,
  type RoutineTemplate,
} from '../../utils/routineTemplates';

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
  description?: string | null;
};

type SavedRoutine = {
  id: string;
  name: string;
  description: string | null;
  exercises: {
    exerciseId: string;
    targetSets: number;
    targetReps: number | null;
    restSeconds: number;
    exercise: { id: string; name: string; muscleGroup: string };
  }[];
};

type SelectedItem = {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: number;
  restSeconds: number;
};

const FOCUS_CHIPS = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Push',
  'Pull',
  'Cardio',
  'Full Body',
];

const FILTER_GROUPS = [
  'ALL',
  'CHEST',
  'BACK',
  'LEGS',
  'SHOULDERS',
  'ARMS',
  'CORE',
  'CARDIO',
  'FULL_BODY',
] as const;

const REST_STEPS = [60, 90, 120, 150];

export default function NewRoutineScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { templateKey, routineId, duplicateId } = useLocalSearchParams<{
    templateKey?: string;
    routineId?: string;
    duplicateId?: string;
  }>();

  const isEditing = Boolean(routineId);
  const prefillRef = useRef(false);

  const [name, setName] = useState('');
  const [muscleFocus, setMuscleFocus] = useState('');
  const [matchedGroups, setMatchedGroups] = useState<MuscleGroupKey[]>([]);
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<string>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selected, setSelected] = useState<SelectedItem[]>([]);

  const { data: rawExercises = [], isLoading } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const { data: serverTemplates } = useQuery<RoutineTemplate[]>({
    queryKey: ['me-routine-templates'],
    queryFn: () => apiFetch('/me/routine-templates'),
    enabled: Boolean(templateKey),
    retry: false,
  });

  const { data: savedRoutines = [] } = useQuery<SavedRoutine[]>({
    queryKey: ['me-routines'],
    queryFn: () => apiFetch('/me/routines'),
    enabled: Boolean(routineId || duplicateId),
  });

  const exercises = Array.isArray(rawExercises) ? rawExercises : [];

  // Prefill once from starter template, edit routine, or duplicated routine
  useEffect(() => {
    if (prefillRef.current) return;

    if (templateKey && exercises.length > 0) {
      const pool =
        Array.isArray(serverTemplates) && serverTemplates.length > 0
          ? serverTemplates
          : resolveLocalTemplates(exercises);
      const tpl = pool.find((t) => t.key === templateKey);
      if (tpl) {
        prefillRef.current = true;
        setName(tpl.name);
        setMuscleFocus(tpl.focus);
        setSelected(
          tpl.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            name: e.name,
            muscleGroup: e.muscleGroup,
            targetSets: e.targetSets,
            targetReps: e.targetReps,
            restSeconds: e.restSeconds,
          })),
        );
        setAutoNote(
          `Loaded "${tpl.name}" template — tweak anything and save your copy.`,
        );
      }
      return;
    }

    const sourceId = routineId || duplicateId;
    if (sourceId && savedRoutines.length > 0) {
      const existing = savedRoutines.find((r) => r.id === sourceId);
      if (existing) {
        prefillRef.current = true;
        setName(duplicateId ? `${existing.name} (Copy)` : existing.name);
        setMuscleFocus(existing.description ?? '');
        setSelected(
          existing.exercises.map((e) => ({
            exerciseId: e.exerciseId,
            name: e.exercise.name,
            muscleGroup: e.exercise.muscleGroup,
            targetSets: e.targetSets,
            targetReps: e.targetReps ?? 10,
            restSeconds: e.restSeconds,
          })),
        );
        setAutoNote(
          duplicateId
            ? `Duplicated "${existing.name}" — customize and save as a new template.`
            : `Editing "${existing.name}" — changes update your saved template.`,
        );
      }
    }
  }, [templateKey, routineId, duplicateId, exercises, serverTemplates, savedRoutines]);

  const applyMuscleAutoPick = (input: string) => {
    setMuscleFocus(input);
    const trimmed = input.trim();
    if (!trimmed) {
      setMatchedGroups([]);
      setAutoNote(null);
      return;
    }

    const result = matchExercisesByMuscleInput(trimmed, exercises);
    setMatchedGroups(result.matchedGroups);

    if (result.exercises.length === 0) {
      setAutoNote(
        'No close match yet — try "Chest", "Legs", "Push", or "Core".',
      );
      return;
    }

    setSelected(
      result.exercises.map((ex) => ({
        exerciseId: ex.id,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      })),
    );

    const groupText = result.matchedGroups
      .map((g) => g.replace('_', ' '))
      .join(', ');
    setAutoNote(
      `Auto-selected ${result.exercises.length} closest workout${result.exercises.length === 1 ? '' : 's'} for ${groupText}`,
    );

    if (!name.trim()) {
      const cap =
        trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
      setName(cap.endsWith('Day') ? cap : `${cap} Day`);
    }
  };

  const buildPayload = () => ({
    name: name.trim(),
    description: muscleFocus.trim() || undefined,
    exercises: selected.map((s) => ({
      exerciseId: s.exerciseId,
      targetSets: s.targetSets,
      targetReps: s.targetReps,
      restSeconds: s.restSeconds,
    })),
  });

  const saveMutation = useMutation({
    mutationFn: (asNew: boolean) => {
      if (isEditing && !asNew) {
        return apiFetch(`/me/routines/${routineId}`, {
          method: 'PATCH',
          body: JSON.stringify(buildPayload()),
        });
      }
      return apiFetch('/me/routines', {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      });
    },
    onSuccess: (_res, asNew) => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ['me-routines'] });
      Alert.alert(
        isEditing && !asNew ? 'Template updated' : 'Template saved',
        `${name.trim()} is ready to start.`,
      );
      router.back();
    },
    onError: (err: Error) => Alert.alert('Could Not Save', err.message),
  });

  const toggleExercise = (ex: Exercise) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelected((prev) => {
      const exists = prev.some((p) => p.exerciseId === ex.id);
      if (exists) return prev.filter((p) => p.exerciseId !== ex.id);
      return [
        ...prev,
        {
          exerciseId: ex.id,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          targetSets: 3,
          targetReps: 10,
          restSeconds: 90,
        },
      ];
    });
  };

  const updateSelected = (
    exerciseId: string,
    patch: Partial<Pick<SelectedItem, 'targetSets' | 'targetReps' | 'restSeconds'>>,
  ) => {
    setSelected((prev) =>
      prev.map((s) => (s.exerciseId === exerciseId ? { ...s, ...patch } : s)),
    );
  };

  const cycleRest = (exerciseId: string, current: number) => {
    const idx = REST_STEPS.indexOf(current);
    const next = REST_STEPS[(idx + 1) % REST_STEPS.length];
    updateSelected(exerciseId, { restSeconds: next });
  };

  const filteredExercises = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return exercises.filter((ex) => {
      const matchesGroup =
        listFilter === 'ALL' || ex.muscleGroup === listFilter;
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.muscleGroup.toLowerCase().replace('_', ' ').includes(q);
      return matchesGroup && matchesSearch;
    });
  }, [exercises, listFilter, searchText]);

  const validateAndSave = (asNew: boolean) => {
    if (!name.trim()) {
      Alert.alert('Missing Name', 'Give your template a name first.');
      return;
    }
    if (selected.length === 0) {
      Alert.alert(
        'No Exercises',
        'Type a target muscle above or tap exercises to add them.',
      );
      return;
    }
    saveMutation.mutate(asNew);
  };

  const headerTitle = isEditing
    ? 'Edit Template'
    : templateKey
      ? 'Customize Template'
      : duplicateId
        ? 'Copy Template'
        : 'New Template';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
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
          <Text style={styles.topTitle}>{headerTitle}</Text>
          <Pressable
            style={styles.tplCircle}
            onPress={() => router.push('/routines/templates' as any)}
          >
            <Ionicons
              name="layers-outline"
              size={18}
              color={colors.textPrimary}
            />
          </Pressable>
        </View>

        {/* Routine Name & Smart Muscle Focus */}
        <View style={styles.card}>
          <Text style={styles.label}>TEMPLATE NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Push Day A"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={[styles.label, { marginTop: 6 }]}>
            TARGET MUSCLE / FOCUS (AUTO-SELECTS)
          </Text>
          <View style={styles.focusRow}>
            <Ionicons name="sparkles" size={16} color={colors.ember} />
            <TextInput
              style={styles.focusInput}
              placeholder="Type e.g. Chest, Legs, Biceps, Push, Core..."
              placeholderTextColor={colors.textMuted}
              value={muscleFocus}
              onChangeText={applyMuscleAutoPick}
            />
            {muscleFocus.length > 0 && (
              <Pressable
                onPress={() => {
                  setMuscleFocus('');
                  setMatchedGroups([]);
                  setAutoNote(null);
                }}
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.textMuted}
                />
              </Pressable>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6, paddingTop: 2 }}>
              {FOCUS_CHIPS.map((chip) => {
                const active =
                  muscleFocus.trim().toLowerCase() === chip.toLowerCase();
                return (
                  <Pressable
                    key={chip}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      applyMuscleAutoPick(chip);
                      setListFilter('ALL');
                    }}
                    style={[
                      styles.focusChip,
                      active && styles.focusChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.focusChipText,
                        active && styles.focusChipTextActive,
                      ]}
                    >
                      {chip}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {autoNote && (
            <View
              style={[
                styles.autoBanner,
                matchedGroups.length === 0 &&
                  !templateKey &&
                  !routineId &&
                  !duplicateId &&
                  styles.autoBannerMuted,
              ]}
            >
              <Ionicons
                name="flash"
                size={14}
                color={colors.ember}
              />
              <Text style={styles.autoText}>{autoNote}</Text>
            </View>
          )}
        </View>

        {/* Selected Exercises with Full Set / Rep / Rest Customization */}
        {selected.length > 0 && (
          <View style={styles.selectedCard}>
            <View style={styles.selHeader}>
              <Text style={styles.sectionTitle}>
                Selected ({selected.length})
              </Text>
              <Pressable onPress={() => setSelected([])}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            </View>

            {selected.map((s) => (
              <View key={s.exerciseId} style={styles.selBlock}>
                <View style={styles.selRowTop}>
                  <ExerciseThumb muscleGroup={s.muscleGroup} size={42} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selName} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text style={styles.selGroup}>
                      {s.muscleGroup.replace('_', ' ')}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      setSelected((prev) =>
                        prev.filter((p) => p.exerciseId !== s.exerciseId),
                      )
                    }
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={20}
                      color={colors.textMuted}
                    />
                  </Pressable>
                </View>

                <View style={styles.controlsRow}>
                  {/* Sets stepper */}
                  <View style={styles.ctrlGroup}>
                    <Text style={styles.ctrlLabel}>SETS</Text>
                    <View style={styles.miniSteppers}>
                      <Pressable
                        style={styles.miniBtn}
                        onPress={() =>
                          updateSelected(s.exerciseId, {
                            targetSets: Math.max(1, s.targetSets - 1),
                          })
                        }
                      >
                        <Ionicons
                          name="remove"
                          size={13}
                          color={colors.textPrimary}
                        />
                      </Pressable>
                      <Text style={[styles.miniVal, tabularNum]}>
                        {s.targetSets}
                      </Text>
                      <Pressable
                        style={styles.miniBtn}
                        onPress={() =>
                          updateSelected(s.exerciseId, {
                            targetSets: Math.min(10, s.targetSets + 1),
                          })
                        }
                      >
                        <Ionicons
                          name="add"
                          size={13}
                          color={colors.textPrimary}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {/* Reps stepper */}
                  <View style={styles.ctrlGroup}>
                    <Text style={styles.ctrlLabel}>REPS</Text>
                    <View style={styles.miniSteppers}>
                      <Pressable
                        style={styles.miniBtn}
                        onPress={() =>
                          updateSelected(s.exerciseId, {
                            targetReps: Math.max(1, s.targetReps - 1),
                          })
                        }
                      >
                        <Ionicons
                          name="remove"
                          size={13}
                          color={colors.textPrimary}
                        />
                      </Pressable>
                      <Text style={[styles.miniVal, tabularNum]}>
                        {s.targetReps}
                      </Text>
                      <Pressable
                        style={styles.miniBtn}
                        onPress={() =>
                          updateSelected(s.exerciseId, {
                            targetReps: Math.min(60, s.targetReps + 1),
                          })
                        }
                      >
                        <Ionicons
                          name="add"
                          size={13}
                          color={colors.textPrimary}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {/* Rest cycle pill */}
                  <Pressable
                    style={styles.restPill}
                    onPress={() => cycleRest(s.exerciseId, s.restSeconds)}
                  >
                    <Ionicons
                      name="timer-outline"
                      size={12}
                      color={colors.textPrimary}
                    />
                    <Text style={[styles.restPillText, tabularNum]}>
                      {s.restSeconds}s
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Full Exercise Picker with Thumbnails */}
        <View style={styles.card}>
          <View style={styles.selHeader}>
            <Text style={styles.sectionTitle}>All exercises</Text>
            <Text style={[styles.filterMeta, tabularNum]}>
              {filteredExercises.length} shown
            </Text>
          </View>

          <View style={styles.searchRow}>
            <Ionicons
              name="search-outline"
              size={16}
              color={colors.textSecondary}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search exercise name..."
              placeholderTextColor={colors.textMuted}
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {FILTER_GROUPS.map((g) => {
                const active = listFilter === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setListFilter(g)}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {g === 'ALL'
                        ? 'All'
                        : g === 'FULL_BODY'
                          ? 'Full Body'
                          : g.charAt(0) + g.slice(1).toLowerCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {isLoading && (
            <ActivityIndicator
              color={colors.ember}
              style={{ marginVertical: 16 }}
            />
          )}

          <View style={{ gap: 8 }}>
            {filteredExercises.map((ex) => {
              const active = selected.some((s) => s.exerciseId === ex.id);
              return (
                <Pressable
                  key={ex.id}
                  onPress={() => toggleExercise(ex)}
                  style={[styles.exRow, active && styles.exRowActive]}
                >
                  <ExerciseThumb
                    muscleGroup={ex.muscleGroup}
                    size={42}
                    highlighted={active}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[styles.exName, active && { color: '#FFFFFF' }]}
                      numberOfLines={1}
                    >
                      {ex.name}
                    </Text>
                    <Text
                      style={[
                        styles.exMuscle,
                        active && { color: colors.heroMuted },
                      ]}
                    >
                      {ex.muscleGroup.replace('_', ' ')}
                    </Text>
                  </View>
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'add-circle-outline'}
                    size={22}
                    color={active ? colors.emberBright : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        <PillButton
          title={
            saveMutation.isPending
              ? 'Saving...'
              : isEditing
                ? `Save changes${selected.length ? ` (${selected.length})` : ''}`
                : `Save template${selected.length ? ` (${selected.length})` : ''}`
          }
          variant="dark"
          disabled={saveMutation.isPending}
          onPress={() => validateAndSave(false)}
        />

        {isEditing && (
          <PillButton
            title="Save as new copy"
            variant="stone"
            disabled={saveMutation.isPending}
            onPress={() => validateAndSave(true)}
          />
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
  tplCircle: {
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  input: {
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  focusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: colors.emberBorder,
  },
  focusInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  focusChip: {
    backgroundColor: colors.canvas,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  focusChipActive: { backgroundColor: colors.ember },
  focusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  focusChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  autoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emberSoft,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radii.md,
  },
  autoBannerMuted: { backgroundColor: colors.canvas },
  autoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.emberDeep,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  selHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearText: { fontSize: 12, fontWeight: '700', color: colors.ember },
  filterMeta: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  selectedCard: {
    backgroundColor: colors.emberSoft,
    borderColor: colors.ember,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
  },
  selBlock: {
    backgroundColor: colors.canvas,
    padding: 10,
    borderRadius: radii.md,
    gap: 8,
  },
  selRowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selName: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  selGroup: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.4,
    marginTop: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  ctrlGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ctrlLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  miniSteppers: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniVal: {
    width: 20,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surface,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  restPillText: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textPrimary },
  filterChip: {
    backgroundColor: colors.canvas,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  filterChipActive: { backgroundColor: colors.buttonDark },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.canvas,
    padding: 9,
    borderRadius: radii.md,
  },
  exRowActive: { backgroundColor: colors.buttonDark },
  exName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  exMuscle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
    marginTop: 2,
  },
});
