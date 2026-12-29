import { useState } from 'react';
import {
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
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { apiFetch } from '../../../lib/api';
import { PillButton, PlateIcon } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';

type Exercise = {
  id: string;
  name: string;
  muscleGroup: string;
};

type SelectedItem = {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  targetReps: number;
  restSeconds: number;
};

export default function NewRoutineScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<SelectedItem[]>([]);

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ['me-exercises'],
    queryFn: () => apiFetch('/me/exercises'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/me/routines', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          exercises: selected.map((s) => ({
            exerciseId: s.exerciseId,
            targetSets: s.targetSets,
            targetReps: s.targetReps,
            restSeconds: s.restSeconds,
          })),
        }),
      }),
    onSuccess: () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      queryClient.invalidateQueries({ queryKey: ['me-routines'] });
      Alert.alert('Routine saved', `${name.trim()} is ready to start.`);
      router.back();
    },
    onError: (err: Error) => Alert.alert('Could Not Save', err.message),
  });

  const toggleExercise = (ex: Exercise) => {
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

  const adjustSets = (exerciseId: string, delta: number) => {
    setSelected((prev) =>
      prev.map((s) =>
        s.exerciseId === exerciseId
          ? { ...s, targetSets: Math.max(1, Math.min(10, s.targetSets + delta)) }
          : s,
      ),
    );
  };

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
          <Text style={styles.topTitle}>New Routine</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>ROUTINE NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Push Day A"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />
          <Text style={[styles.label, { marginTop: 4 }]}>NOTES (OPTIONAL)</Text>
          <TextInput
            style={styles.input}
            placeholder="Chest, shoulders & triceps focus"
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
          />
        </View>

        {selected.length > 0 && (
          <View style={styles.selectedCard}>
            <Text style={styles.sectionTitle}>
              Selected ({selected.length})
            </Text>
            {selected.map((s) => (
              <View key={s.exerciseId} style={styles.selRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.selName}>{s.name}</Text>
                  <Text style={[styles.selMeta, tabularNum]}>
                    {s.targetSets} sets · {s.targetReps} reps · {s.restSeconds}s
                  </Text>
                </View>
                <View style={styles.miniSteppers}>
                  <Pressable
                    style={styles.miniBtn}
                    onPress={() => adjustSets(s.exerciseId, -1)}
                  >
                    <Ionicons
                      name="remove"
                      size={14}
                      color={colors.textPrimary}
                    />
                  </Pressable>
                  <Text style={[styles.miniVal, tabularNum]}>
                    {s.targetSets}
                  </Text>
                  <Pressable
                    style={styles.miniBtn}
                    onPress={() => adjustSets(s.exerciseId, 1)}
                  >
                    <Ionicons name="add" size={14} color={colors.textPrimary} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Pick exercises</Text>
          {exercises.map((ex) => {
            const active = selected.some((s) => s.exerciseId === ex.id);
            return (
              <Pressable
                key={ex.id}
                onPress={() => toggleExercise(ex)}
                style={[styles.exRow, active && styles.exRowActive]}
              >
                <PlateIcon size={32} variant={active ? 'ember' : 'muted'} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.exName, active && { color: '#FFFFFF' }]}
                  >
                    {ex.name}
                  </Text>
                  <Text
                    style={[
                      styles.exMuscle,
                      active && { color: colors.heroMuted },
                    ]}
                  >
                    {ex.muscleGroup}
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

        <PillButton
          title={createMutation.isPending ? 'Saving...' : 'Save routine'}
          variant="dark"
          disabled={createMutation.isPending}
          onPress={() => {
            if (!name.trim()) {
              Alert.alert('Missing Name', 'Give your routine a name first.');
              return;
            }
            if (selected.length === 0) {
              Alert.alert(
                'No Exercises',
                'Pick at least one exercise to save this routine.',
              );
              return;
            }
            createMutation.mutate();
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 18, gap: 14, paddingBottom: 44 },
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
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  selectedCard: {
    backgroundColor: colors.emberSoft,
    borderColor: colors.ember,
    borderWidth: 1.5,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
  },
  selRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.canvas,
    padding: 11,
    borderRadius: radii.md,
  },
  selName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  selMeta: { fontSize: 11, color: colors.textSecondary, marginTop: 1 },
  miniSteppers: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniVal: {
    width: 18,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.canvas,
    padding: 11,
    borderRadius: radii.md,
  },
  exRowActive: { backgroundColor: colors.buttonDark },
  exName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  exMuscle: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 1,
  },
});
