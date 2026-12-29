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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { apiFetch, clearAuthSession } from '../../../lib/api';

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

    // 2. Poll live floor routing every 5 seconds while in a session
    const { data: routed, isLoading: loadingRoute } =
        useQuery<RoutedSessionResponse>({
            queryKey: ['session-route', sessionId],
            queryFn: () => apiFetch(`/sessions/${sessionId}/route`),
            enabled: !!sessionId,
            refetchInterval: 5000,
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

    // --- VIEW 1: STREAK CELEBRATION ---
    if (completedStreak) {
        return (
            <SafeAreaView style={styles.centeredContainer}>
                <View style={styles.celebrationCard}>
                    <Text style={styles.emoji}>🔥</Text>
                    <Text style={styles.title}>Workout Complete!</Text>
                    <Text style={styles.mutedText}>
                        All machines released and sets synced to your trainer.
                    </Text>

                    <View style={styles.streakRow}>
                        <View style={[styles.streakBox, styles.orangeBox]}>
                            <Text style={styles.orangeLabel}>Current Streak</Text>
                            <Text style={styles.orangeValue}>
                                {completedStreak.currentStreak} days
                            </Text>
                        </View>
                        <View style={[styles.streakBox, styles.blueBox]}>
                            <Text style={styles.blueLabel}>Longest Streak</Text>
                            <Text style={styles.blueValue}>
                                {completedStreak.longestStreak} days
                            </Text>
                        </View>
                    </View>

                    <Pressable
                        style={styles.darkButton}
                        onPress={() => setCompletedStreak(null)}
                    >
                        <Text style={styles.buttonText}>Back to Plan</Text>
                    </Pressable>
                </View>
            </SafeAreaView>
        );
    }

    // --- VIEW 2: PICK A WORKOUT DAY ---
    if (!sessionId) {
        const days = activePlan?.revisions?.[0]?.days ?? [];

        return (
            <SafeAreaView style={styles.screen}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.headerRow}>
                        <View>
                            <Text style={styles.brand}>GYM RAT</Text>
                            <Text style={styles.title}>
                                {activePlan?.name || 'Your Workout Plan'}
                            </Text>
                        </View>
                        <Pressable onPress={handleSignOut}>
                            <Text style={styles.signOutText}>Sign Out</Text>
                        </Pressable>
                    </View>

                    {loadingPlan && <ActivityIndicator style={{ marginTop: 24 }} />}

                    {!loadingPlan && days.length === 0 && (
                        <View style={styles.card}>
                            <Text style={styles.mutedText}>
                                No active published workout plan found yet. Ask your trainer to
                                publish a plan.
                            </Text>
                        </View>
                    )}

                    {days.map((day: any) => (
                        <View key={day.id} style={styles.dayCard}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.cardTitle}>{day.name}</Text>
                                <Text style={styles.mutedSmall}>
                                    {day.exercises?.length ?? 0} exercises
                                </Text>
                            </View>
                            <Pressable
                                style={styles.primaryButton}
                                onPress={() => startSessionMutation.mutate(day.id)}
                                disabled={startSessionMutation.isPending}
                            >
                                <Text style={styles.buttonText}>Start Day</Text>
                            </Pressable>
                        </View>
                    ))}
                </ScrollView>
            </SafeAreaView>
        );
    }

    // --- VIEW 3: LIVE ROUTED WORKOUT FLOOR ---
    return (
        <SafeAreaView style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.headerRow}>
                    <View>
                        <Text style={styles.liveTag}>● LIVE FLOOR ROUTING</Text>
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

                {/* Rest Timer Bar */}
                {restSecondsLeft > 0 && (
                    <View style={styles.restBanner}>
                        <View>
                            <Text style={styles.restLabel}>REST TIMER</Text>
                            <Text style={styles.restTime}>{restSecondsLeft}s remaining</Text>
                        </View>
                        <Pressable
                            style={styles.restSkipBtn}
                            onPress={() => setRestSecondsLeft(0)}
                        >
                            <Text style={styles.restSkipText}>Skip</Text>
                        </Pressable>
                    </View>
                )}

                {/* 409 Conflict Alert */}
                {conflictBanner && (
                    <View style={styles.warningBanner}>
                        <Text style={styles.warningText}>{conflictBanner}</Text>
                    </View>
                )}

                {/* Active Locked Machine Banner */}
                {routed?.activeMachine && (
                    <View style={styles.lockedBanner}>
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

                {loadingRoute && <ActivityIndicator style={{ marginTop: 24 }} />}

                {/* Exercise Cards */}
                {routed?.exercises.map((ex) => {
                    const isNext =
                        routed.recommendedNext?.workoutExerciseId === ex.workoutExerciseId;
                    const isLockedByMe =
                        !!routed.activeMachine &&
                        routed.activeMachine.id === ex.recommendedMachine?.id;
                    const form = inputs[ex.workoutExerciseId] ?? { weight: '', reps: '' };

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
                                        <Text style={styles.nextBadge}>RECOMMENDED NEXT</Text>
                                    )}
                                    <Text style={styles.cardTitle}>{ex.exerciseName}</Text>
                                    <Text style={styles.mutedSmall}>
                                        {ex.setsCompleted} / {ex.sets} sets ·{' '}
                                        {ex.minReps
                                            ? `${ex.minReps}-${ex.maxReps ?? ex.minReps} reps`
                                            : `${ex.targetDurationSeconds}s`}{' '}
                                        · {ex.restSeconds}s rest
                                    </Text>
                                </View>
                                <View style={styles.pill}>
                                    <Text style={styles.pillText}>
                                        {ex.isCompleted ? 'DONE' : ex.muscleGroup}
                                    </Text>
                                </View>
                            </View>

                            {ex.routingMessage && !ex.isCompleted && (
                                <View style={styles.warningBanner}>
                                    <Text style={styles.warningText}>⚡ {ex.routingMessage}</Text>
                                </View>
                            )}

                            {!ex.isCompleted && ex.recommendedMachine && (
                                <View style={styles.stationRow}>
                                    <Text style={styles.stationText}>
                                        Station: {ex.recommendedMachine.name}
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
                                        <Text style={styles.inUseText}>● In Use by You</Text>
                                    )}
                                </View>
                            )}

                            {!ex.isCompleted && (
                                <View style={styles.loggerRow}>
                                    <TextInput
                                        style={[styles.numInput, { width: 72 }]}
                                        placeholder="kg"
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
                                        style={[styles.numInput, { flex: 1 }]}
                                        placeholder="Reps"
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
                                        <Text style={styles.logBtnText}>
                                            Log Set {ex.setsCompleted + 1}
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
    screen: { flex: 1, backgroundColor: '#f9fafb' },
    centeredContainer: {
        flex: 1,
        backgroundColor: '#f9fafb',
        justifyContent: 'center',
        padding: 20,
    },
    scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    brand: { fontSize: 12, fontWeight: '700', color: '#2563eb', letterSpacing: 1 },
    liveTag: { fontSize: 11, fontWeight: '700', color: '#16a34a' },
    title: { fontSize: 22, fontWeight: '700', color: '#111827' },
    signOutText: { fontSize: 13, fontWeight: '600', color: '#dc2626' },
    dayCard: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        gap: 12,
    },
    recommendedCard: { borderColor: '#2563eb', borderWidth: 2 },
    completedCard: { opacity: 0.55 },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 8,
    },
    nextBadge: {
        alignSelf: 'flex-start',
        fontSize: 10,
        fontWeight: '700',
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
        marginBottom: 4,
        overflow: 'hidden',
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
    mutedText: { fontSize: 14, color: '#4b5563', textAlign: 'center' },
    mutedSmall: { fontSize: 12, color: '#6b7280', marginTop: 2 },
    pill: {
        backgroundColor: '#f3f4f6',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    pillText: { fontSize: 11, fontWeight: '600', color: '#374151' },
    primaryButton: {
        backgroundColor: '#2563eb',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
    },
    finishButton: {
        backgroundColor: '#111827',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
    },
    darkButton: {
        backgroundColor: '#111827',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        width: '100%',
        marginTop: 8,
    },
    buttonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
    restBanner: {
        backgroundColor: '#111827',
        borderRadius: 12,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    restLabel: { fontSize: 10, fontWeight: '700', color: '#9ca3af' },
    restTime: { fontSize: 18, fontWeight: '700', color: '#fff' },
    restSkipBtn: {
        backgroundColor: '#374151',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    restSkipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
    lockedBanner: {
        backgroundColor: '#2563eb',
        borderRadius: 12,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    lockedLabel: { fontSize: 10, fontWeight: '700', color: '#bfdbfe' },
    lockedName: { fontSize: 16, fontWeight: '700', color: '#fff' },
    releaseButton: {
        backgroundColor: '#fff',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
    },
    releaseButtonText: { color: '#1d4ed8', fontWeight: '700', fontSize: 12 },
    warningBanner: {
        backgroundColor: '#fffbeb',
        borderColor: '#fcd34d',
        borderWidth: 1,
        borderRadius: 10,
        padding: 10,
    },
    warningText: { fontSize: 12, color: '#92400e', fontWeight: '500' },
    stationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    stationText: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
    lockBtn: {
        backgroundColor: '#2563eb',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
    },
    lockBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
    inUseText: { fontSize: 12, fontWeight: '700', color: '#16a34a' },
    loggerRow: {
        flexDirection: 'row',
        gap: 8,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    numInput: {
        borderWidth: 1,
        borderColor: '#d1d5db',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        fontSize: 14,
        backgroundColor: '#fff',
    },
    logBtn: {
        backgroundColor: '#16a34a',
        paddingHorizontal: 14,
        justifyContent: 'center',
        borderRadius: 8,
    },
    logBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
    celebrationCard: {
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 24,
        alignItems: 'center',
        gap: 12,
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    emoji: { fontSize: 44 },
    streakRow: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 4 },
    streakBox: { flex: 1, padding: 14, borderRadius: 12, alignItems: 'center' },
    orangeBox: { backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fed7aa' },
    blueBox: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe' },
    orangeLabel: { fontSize: 11, fontWeight: '600', color: '#c2410c' },
    orangeValue: { fontSize: 20, fontWeight: '700', color: '#7c2d12', marginTop: 2 },
    blueLabel: { fontSize: 11, fontWeight: '600', color: '#1d4ed8' },
    blueValue: { fontSize: 20, fontWeight: '700', color: '#1e3a8a', marginTop: 2 },
});