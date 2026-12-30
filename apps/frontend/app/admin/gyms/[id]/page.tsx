'use client';

import { Suspense, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

type Machine = {
  id: string;
  name: string;
  status: 'AVAILABLE' | 'IN_USE' | 'OUT_OF_ORDER';
};

function GymEquipmentContent() {
  const { id: branchId } = useParams<{ id: string }>();
  const [machineName, setMachineName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const queryClient = useQueryClient();

  // Fetch all equipment for this branch
  const { data: machines, isLoading } = useQuery<Machine[]>({
    queryKey: ['machines', branchId],
    queryFn: () => api.branches.machines<Machine[]>(branchId),
    enabled: !!branchId,
  });

  // Add new equipment
  const addMutation = useMutation({
    mutationFn: (payload: { name: string; quantity: number }) =>
      api.branches.addMachines(branchId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
      setMachineName('');
      setQuantity(1);
    },
  });

  // Update machine status (e.g., mark Out of Order)
  const statusMutation = useMutation({
    mutationFn: ({ machineId, status }: { machineId: string; status: Machine['status'] }) =>
      api.machines.updateStatus(machineId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines', branchId] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMutation.mutate({ name: machineName, quantity });
  };

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Gym Equipment Inventory</h1>

      <form onSubmit={handleSubmit} className="mb-8 flex gap-3">
        <input
          type="text"
          placeholder="Equipment Name (e.g., Flat Bench Press)"
          value={machineName}
          onChange={(e) => setMachineName(e.target.value)}
          className="border p-2 rounded flex-1"
          required
        />
        <input
          type="number"
          min={1}
          max={20}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="border p-2 rounded w-20"
        />
        <button
          type="submit"
          disabled={addMutation.isPending}
          className="bg-blue-600 text-white px-4 py-2 rounded"
        >
          {addMutation.isPending ? 'Adding...' : 'Add Equipment'}
        </button>
      </form>

      {isLoading ? (
        <p>Loading inventory...</p>
      ) : (
        <div className="space-y-3">
          {machines?.map((machine) => (
            <div
              key={machine.id}
              className="p-4 border rounded flex items-center justify-between"
            >
              <span className="font-medium">{machine.name}</span>
              <select
                value={machine.status}
                onChange={(e) =>
                  statusMutation.mutate({
                    machineId: machine.id,
                    status: e.target.value as Machine['status'],
                  })
                }
                className="border rounded p-1.5 text-sm"
              >
                <option value="AVAILABLE">Available</option>
                <option value="IN_USE">In Use</option>
                <option value="OUT_OF_ORDER">Out of Order</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function GymEquipmentPage() {
  return (
    <Suspense fallback={<p>Loading inventory...</p>}>
      <GymEquipmentContent />
    </Suspense>
  );
}