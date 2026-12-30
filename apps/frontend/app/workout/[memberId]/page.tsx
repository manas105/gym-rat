'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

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

export default function MemberWorkoutPage() {
  const { memberId } = useParams<{ memberId: string }>();
  const queryClient = useQueryClient();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);
  const [completedStreak, setCompletedStreak] = useState<{
    currentStreak: number;
    longestStreak: number;
  } | null>(null);

  // Set logger inputs keyed by workoutExerciseId
  const [inputs, setInputs] = useState<Record<string, { weight: string; reps: string }>>({});

  // 1. Fetch member's active published workout plan
  const { data: activePlan, isLoading: loadingPlan } = useQuery({
    queryKey: ['active-plan', memberId],
    queryFn: () => apiFetch(`/members/${memberId}/active-plan`),
    enabled: !!memberId && !sessionId,
  });

  // 2. Poll live routed workout every 5 seconds while session is active
  const { data: routed, isLoading: loadingRoute } = useQuery<RoutedSessionResponse>({
    queryKey: ['session-route', sessionId],
    queryFn: () => apiFetch<RoutedSessionResponse>(`/sessions/${sessionId}/route`),
    enabled: !!sessionId,
    refetchInterval: 5000,
  });

  // 3. Start workout session
  const startSessionMutation = useMutation({
    mutationFn: (workoutDayId: string) =>
      apiFetch<{ id: string }>('/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ memberId, workoutDayId }),
      }),
    onSuccess: (session) => {
      setSessionId(session.id);
      setCompletedStreak(null);
      setConflictBanner(null);
    },
  });

  // 4. Lock a machine atomically (handles 409 Conflict if another member grabbed it)
  const lockMachineMutation = useMutation({
    mutationFn: (machineId: string) =>
      apiFetch(`/sessions/${sessionId}/machines/${machineId}/start`, {
        method: 'POST',
      }),
    onSuccess: () => {
      setConflictBanner(null);
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
    onError: (err: Error) => {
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
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
  });

  // 6. Log a completed set
  const logSetMutation = useMutation({
    mutationFn: (payload: {
      workoutExerciseId: string;
      exerciseId: string;
      machineId?: string;
      setNumber: number;
      weightKg?: number;
      repsCompleted?: number;
    }) =>
      apiFetch(`/sessions/${sessionId}/logs`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['session-route', sessionId] });
    },
  });

  // 7. Complete workout & show streak celebration
  const completeSessionMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/sessions/${sessionId}/complete`, {
        method: 'POST',
      }),
    onSuccess: (result) => {
      setCompletedStreak(result.streak);
      setSessionId(null);
    },
  });

  // --- VIEW 1: WORKOUT COMPLETE CELEBRATION ---
  if (completedStreak) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white border rounded-2xl p-8 max-w-md w-full text-center shadow-sm space-y-4">
          <p className="text-4xl">🔥</p>
          <h1 className="text-2xl font-bold">Workout Complete!</h1>
          <p className="text-gray-600">
            All machines released and your progress has been synced to your trainer.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-4 rounded-xl bg-orange-50 border border-orange-200">
              <p className="text-xs text-orange-700 font-medium">Current Streak</p>
              <p className="text-2xl font-bold text-orange-900">
                {completedStreak.currentStreak} days
              </p>
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
              <p className="text-xs text-blue-700 font-medium">Longest Streak</p>
              <p className="text-2xl font-bold text-blue-900">
                {completedStreak.longestStreak} days
              </p>
            </div>
          </div>
          <button
            onClick={() => setCompletedStreak(null)}
            className="w-full mt-4 bg-black text-white py-3 rounded-xl font-medium"
          >
            Back to Plan
          </button>
        </div>
      </div>
    );
  }

  // --- VIEW 2: PICK A WORKOUT DAY ---
  if (!sessionId) {
    const latestRevision = activePlan?.revisions?.[0];
    const days = latestRevision?.days ?? [];

    return (
      <div className="min-h-screen bg-gray-50 p-4 max-w-md mx-auto space-y-6">
        <header className="pt-4 flex items-center gap-3">
          <img
            src="/logo.png"
            alt="GYM RAT"
            className="h-10 w-10 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold">GYM RAT</p>
            <h1 className="text-2xl font-bold truncate">{activePlan?.name || 'Your Workout Plan'}</h1>
          </div>
        </header>

        {loadingPlan && <p className="text-gray-500">Loading your plan...</p>}

        {!loadingPlan && days.length === 0 && (
          <div className="p-6 bg-white border rounded-xl text-center text-gray-500">
            No active published workout plan found for this member.
          </div>
        )}

        <div className="space-y-3">
          {days.map((day: any) => (
            <div
              key={day.id}
              className="bg-white border rounded-xl p-4 shadow-sm flex items-center justify-between"
            >
              <div>
                <h2 className="font-semibold text-lg">{day.name}</h2>
                <p className="text-xs text-gray-500">{day.exercises?.length ?? 0} exercises</p>
              </div>
              <button
                onClick={() => startSessionMutation.mutate(day.id)}
                disabled={startSessionMutation.isPending}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
              >
                {startSessionMutation.isPending ? 'Starting...' : 'Start Day'}
              </button>
            </div>
          ))}
        </div>

        {startSessionMutation.isError && (
          <p className="text-sm text-red-600">{(startSessionMutation.error as Error).message}</p>
        )}
      </div>
    );
  }

  // --- VIEW 3: LIVE ROUTED WORKOUT FLOOR ---
  return (
    <div className="min-h-screen bg-gray-50 p-4 pb-24 max-w-md mx-auto space-y-5">
      <header className="flex items-center justify-between pt-2">
        <div>
          <p className="text-xs text-green-600 font-semibold">● LIVE FLOOR ROUTING</p>
          <h1 className="text-xl font-bold">Active Session</h1>
        </div>
        <button
          onClick={() => completeSessionMutation.mutate()}
          disabled={completeSessionMutation.isPending}
          className="bg-black text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          Finish Workout
        </button>
      </header>

      {/* Conflict Alert */}
      {conflictBanner && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm">
          {conflictBanner}
        </div>
      )}

      {/* Currently Locked Machine Bar */}
      {routed?.activeMachine && (
        <div className="p-3.5 rounded-xl bg-blue-600 text-white flex items-center justify-between shadow-sm">
          <div>
            <p className="text-xs opacity-80">Currently Locked By You</p>
            <p className="font-semibold">{routed.activeMachine.name}</p>
          </div>
          <button
            onClick={() => releaseMachineMutation.mutate(routed.activeMachine!.id)}
            disabled={releaseMachineMutation.isPending}
            className="bg-white text-blue-700 px-3 py-1.5 rounded-lg text-xs font-semibold"
          >
            Release
          </button>
        </div>
      )}

      {loadingRoute && <p className="text-gray-500">Checking live gym floor...</p>}

      {/* Exercise Cards */}
      <div className="space-y-4">
        {routed?.exercises.map((ex) => {
          const isNext = routed.recommendedNext?.workoutExerciseId === ex.workoutExerciseId;
          const isLockedByMe =
            !!routed.activeMachine &&
            routed.activeMachine.id === ex.recommendedMachine?.id;
          const form = inputs[ex.workoutExerciseId] ?? { weight: '', reps: '' };

          return (
            <div
              key={ex.workoutExerciseId}
              className={`bg-white rounded-xl p-4 border shadow-sm space-y-3 ${
                isNext ? 'border-blue-500 ring-1 ring-blue-500' : ''
              } ${ex.isCompleted ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  {isNext && !ex.isCompleted && (
                    <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700 mb-1">
                      Recommended Next
                    </span>
                  )}
                  <h2 className="font-semibold text-base">{ex.exerciseName}</h2>
                  <p className="text-xs text-gray-500">
                    {ex.setsCompleted} / {ex.sets} sets ·{' '}
                    {ex.minReps ? `${ex.minReps}-${ex.maxReps ?? ex.minReps} reps` : `${ex.targetDurationSeconds}s`}
                  </p>
                </div>
                <span className="text-xs font-medium px-2 py-1 rounded bg-gray-100">
                  {ex.isCompleted ? 'Done' : ex.muscleGroup}
                </span>
              </div>

              {/* Dynamic Routing Banner */}
              {ex.routingMessage && !ex.isCompleted && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  ⚡ {ex.routingMessage}
                </div>
              )}

              {/* Recommended Machine + Lock Action */}
              {!ex.isCompleted && ex.recommendedMachine && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-medium text-gray-800">
                    Station: {ex.recommendedMachine.name}
                  </span>
                  {!isLockedByMe ? (
                    <button
                      onClick={() => lockMachineMutation.mutate(ex.recommendedMachine!.id)}
                      disabled={lockMachineMutation.isPending}
                      className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-medium"
                    >
                      Start & Lock
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-green-600">● In Use by You</span>
                  )}
                </div>
              )}

              {/* Quick Set Logger */}
              {!ex.isCompleted && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    logSetMutation.mutate({
                      workoutExerciseId: ex.workoutExerciseId,
                      exerciseId: ex.exerciseId,
                      machineId: routed.activeMachine?.id ?? ex.recommendedMachine?.id,
                      setNumber: ex.setsCompleted + 1,
                      weightKg: form.weight ? Number(form.weight) : undefined,
                      repsCompleted: form.reps ? Number(form.reps) : undefined,
                    });
                  }}
                  className="flex gap-2 pt-2 border-t"
                >
                  <input
                    type="number"
                    step="0.5"
                    placeholder="kg"
                    value={form.weight}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [ex.workoutExerciseId]: { ...form, weight: e.target.value },
                      }))
                    }
                    className="border rounded-lg p-2 text-sm w-20"
                  />
                  <input
                    type="number"
                    placeholder="Reps"
                    value={form.reps}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [ex.workoutExerciseId]: { ...form, reps: e.target.value },
                      }))
                    }
                    className="border rounded-lg p-2 text-sm flex-1"
                    required
                  />
                  <button
                    type="submit"
                    disabled={logSetMutation.isPending}
                    className="bg-green-600 text-white px-3 py-2 rounded-lg text-xs font-semibold"
                  >
                    Log Set {ex.setsCompleted + 1}
                  </button>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}