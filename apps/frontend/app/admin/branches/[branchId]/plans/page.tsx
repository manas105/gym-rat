'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

type Machine = { id: string; gymId: string; name: string; muscleGroup: string };
type BranchUser = { id: string; profileId: string; name: string; type: 'TRAINER' | 'MEMBER' };
type Exercise = { id: string; name: string; muscleGroup: string };

type DraftExercise = {
  exerciseId: string;
  primaryMachineId: string;
  alternativeMachineId: string;
  sets: number;
  minReps: number;
  maxReps: number;
};

const MUSCLE_GROUPS = ['CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO', 'FULL_BODY'];

export default function WorkoutPlanBuilderPage() {
  const { branchId } = useParams<{ branchId: string }>();
  const queryClient = useQueryClient();

  // Quick-add exercise catalog state
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('CHEST');

  // Plan builder state
  const [planName, setPlanName] = useState('');
  const [dayName, setDayName] = useState('Push Day A');
  const [memberId, setMemberId] = useState('');
  const [trainerAssignmentId, setTrainerAssignmentId] = useState('');
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([
    { exerciseId: '', primaryMachineId: '', alternativeMachineId: '', sets: 3, minReps: 8, maxReps: 12 },
  ]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data: machines = [] } = useQuery<Machine[]>({
    queryKey: ['machines', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/machines`),
    enabled: !!branchId,
  });

  const { data: users = [] } = useQuery<BranchUser[]>({
    queryKey: ['users', branchId],
    queryFn: () => apiFetch(`/branches/${branchId}/users`),
    enabled: !!branchId,
  });

  const gymId = machines[0]?.gymId;

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ['exercises', gymId],
    queryFn: () => apiFetch(`/gyms/${gymId}/exercises`),
    enabled: !!gymId,
  });

  const members = users.filter((u) => u.type === 'MEMBER');
  const trainers = users.filter((u) => u.type === 'TRAINER');

  const addExerciseMutation = useMutation({
    mutationFn: (payload: { name: string; muscleGroup: string }) =>
      apiFetch(`/gyms/${gymId}/exercises`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exercises', gymId] });
      setNewExName('');
    },
  });

  const createPlanMutation = useMutation({
    mutationFn: () => {
      const storedUser = JSON.parse(localStorage.getItem('gymrat_user') || '{}');
      return apiFetch(`/branches/${branchId}/workout-plans`, {
        method: 'POST',
        body: JSON.stringify({
          memberId,
          trainerAssignmentId,
          createdById: storedUser.id,
          name: planName,
          publishImmediately: true,
          days: [
            {
              name: dayName,
              dayOrder: 1,
              exercises: draftExercises.map((ex, idx) => ({
                exerciseId: ex.exerciseId,
                primaryMachineId: ex.primaryMachineId || undefined,
                alternativeMachineIds: ex.alternativeMachineId ? [ex.alternativeMachineId] : [],
                sets: ex.sets,
                minReps: ex.minReps,
                maxReps: ex.maxReps,
                order: idx + 1,
              })),
            },
          ],
        }),
      });
    },
    onSuccess: () => {
      setStatusMsg('Workout plan published! The member can now start it live.');
      setPlanName('');
    },
    onError: (err: Error) => setStatusMsg(`Error: ${err.message}`),
  });

  const updateRow = (index: number, patch: Partial<DraftExercise>) => {
    setDraftExercises((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Workout Plan Builder</h1>
        <Link href={`/admin/branches/${branchId}`} className="text-sm text-blue-600 hover:underline">
          ← Back to Branch
        </Link>
      </div>

      {/* 1. QUICK-ADD TO EXERCISE CATALOG */}
      <section className="p-4 border rounded-xl bg-gray-50 space-y-3">
        <h2 className="font-semibold text-sm">1. Add Exercise to Gym Catalog</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!gymId) return;
            addExerciseMutation.mutate({ name: newExName, muscleGroup: newExMuscle });
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Exercise Name (e.g., Barbell Bench Press)"
            value={newExName}
            onChange={(e) => setNewExName(e.target.value)}
            className="border p-2 rounded flex-1 bg-white text-sm"
            required
          />
          <select
            value={newExMuscle}
            onChange={(e) => setNewExMuscle(e.target.value)}
            className="border p-2 rounded bg-white text-sm"
          >
            {MUSCLE_GROUPS.map((mg) => (
              <option key={mg} value={mg}>{mg}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!gymId || addExerciseMutation.isPending}
            className="bg-black text-white px-4 py-2 rounded text-sm disabled:opacity-50"
          >
            Add Exercise
          </button>
        </form>
      </section>

      {/* 2. BUILD & PUBLISH PLAN */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setStatusMsg(null);
          createPlanMutation.mutate();
        }}
        className="space-y-5 border rounded-xl p-6"
      >
        <h2 className="font-semibold text-lg">2. Assign Published Plan to Member</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Plan Name (e.g., Hypertrophy Split)"
            value={planName}
            onChange={(e) => setPlanName(e.target.value)}
            className="border p-2 rounded text-sm"
            required
          />
          <input
            type="text"
            placeholder="Day Name (e.g., Push Day A)"
            value={dayName}
            onChange={(e) => setDayName(e.target.value)}
            className="border p-2 rounded text-sm"
            required
          />
          <select
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
            className="border p-2 rounded text-sm"
            required
          >
            <option value="">Select Member</option>
            {members.map((m) => (
              <option key={m.profileId} value={m.profileId}>{m.name}</option>
            ))}
          </select>
          <select
            value={trainerAssignmentId}
            onChange={(e) => setTrainerAssignmentId(e.target.value)}
            className="border p-2 rounded text-sm"
            required
          >
            <option value="">Select Trainer</option>
            {trainers.map((t) => (
              <option key={t.profileId} value={t.profileId}>{t.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="font-medium text-sm">Exercises & Machine Routing</h3>
            <button
              type="button"
              onClick={() =>
                setDraftExercises((prev) => [
                  ...prev,
                  { exerciseId: '', primaryMachineId: '', alternativeMachineId: '', sets: 3, minReps: 8, maxReps: 12 },
                ])
              }
              className="text-xs text-blue-600 font-medium"
            >
              + Add Exercise Row
            </button>
          </div>

          {draftExercises.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-2 p-3 border rounded-lg bg-gray-50">
              <select
                value={row.exerciseId}
                onChange={(e) => updateRow(idx, { exerciseId: e.target.value })}
                className="border p-1.5 rounded text-xs bg-white md:col-span-2"
                required
              >
                <option value="">Exercise</option>
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>{ex.name}</option>
                ))}
              </select>

              <select
                value={row.primaryMachineId}
                onChange={(e) => updateRow(idx, { primaryMachineId: e.target.value })}
                className="border p-1.5 rounded text-xs bg-white"
              >
                <option value="">Primary Machine</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>

              <select
                value={row.alternativeMachineId}
                onChange={(e) => updateRow(idx, { alternativeMachineId: e.target.value })}
                className="border p-1.5 rounded text-xs bg-white"
              >
                <option value="">Alt Machine</option>
                {machines
                  .filter((m) => m.id !== row.primaryMachineId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
              </select>

              <input
                type="number"
                min={1}
                value={row.sets}
                onChange={(e) => updateRow(idx, { sets: Number(e.target.value) })}
                placeholder="Sets"
                className="border p-1.5 rounded text-xs bg-white"
              />

              <div className="flex gap-1">
                <input
                  type="number"
                  min={1}
                  value={row.minReps}
                  onChange={(e) => updateRow(idx, { minReps: Number(e.target.value) })}
                  className="border p-1.5 rounded text-xs bg-white w-1/2"
                />
                <input
                  type="number"
                  min={1}
                  value={row.maxReps}
                  onChange={(e) => updateRow(idx, { maxReps: Number(e.target.value) })}
                  className="border p-1.5 rounded text-xs bg-white w-1/2"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={createPlanMutation.isPending}
          className="bg-blue-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium disabled:opacity-50"
        >
          {createPlanMutation.isPending ? 'Publishing...' : 'Publish Workout Plan'}
        </button>

        {statusMsg && <p className="text-sm font-medium text-green-700">{statusMsg}</p>}
      </form>
    </div>
  );
}