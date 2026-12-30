export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('gymrat_token');
}

export function setAuthSession(token: string, user: unknown) {
  localStorage.setItem('gymrat_token', token);
  localStorage.setItem('gymrat_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('gymrat_token');
  localStorage.removeItem('gymrat_user');
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== 'undefined') {
    clearAuthSession();
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
    throw new Error('Session expired. Please log in again.');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Request failed (${res.status})`);
  }

  // Handle empty 204 responses safely
  const text = await res.text();
  return text ? JSON.parse(text) : (null as T);
}

// Centralized API endpoints grouped by domain so URLs live in one place
export const api = {
  auth: {
    login: <T = any>(email: string, password: string) =>
      apiFetch<T>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    me: <T = any>() => apiFetch<T>('/auth/me'),
  },
  gyms: {
    overview: <T = any>() => apiFetch<T>('/gyms/overview'),
    list: <T = any>() => apiFetch<T>('/gyms'),
    create: <T = any>(body: Record<string, unknown>) =>
      apiFetch<T>('/gyms', { method: 'POST', body: JSON.stringify(body) }),
    updateStatus: <T = any>(gymId: string, status: string) =>
      apiFetch<T>(`/gyms/${gymId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    updateSubscription: <T = any>(
      gymId: string,
      body: Record<string, unknown>,
    ) =>
      apiFetch<T>(`/gyms/${gymId}/subscription`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    auditLogs: <T = any>(gymId?: string, limit = 100) => {
      const qs = new URLSearchParams({ limit: String(limit) });
      if (gymId) qs.set('gymId', gymId);
      return apiFetch<T>(`/gyms/audit-logs?${qs.toString()}`);
    },
  },
  owner: {
    overview: <T = any>(gymId: string) =>
      apiFetch<T>(`/owner/gyms/${gymId}/overview`),
    createBranch: <T = any>(gymId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/owner/gyms/${gymId}/branches`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    updateBranch: <T = any>(
      gymId: string,
      branchId: string,
      body: Record<string, unknown>,
    ) =>
      apiFetch<T>(`/owner/gyms/${gymId}/branches/${branchId}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    staff: <T = any>(gymId: string) =>
      apiFetch<T>(`/owner/gyms/${gymId}/staff`),
    addStaff: <T = any>(gymId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/owner/gyms/${gymId}/staff`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
  branches: {
    machines: <T = any>(branchId: string) =>
      apiFetch<T>(`/branches/${branchId}/machines`),
    addMachines: <T = any>(branchId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/branches/${branchId}/machines`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    floor: <T = any>(branchId: string) =>
      apiFetch<T>(`/branches/${branchId}/floor`),
    users: <T = any>(branchId: string, type?: 'TRAINER' | 'MEMBER') =>
      apiFetch<T>(
        type
          ? `/branches/${branchId}/users?type=${type}`
          : `/branches/${branchId}/users`,
      ),
    addUser: <T = any>(branchId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/branches/${branchId}/users`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    clientsProgress: <T = any>(branchId: string) =>
      apiFetch<T>(`/branches/${branchId}/clients/progress`),
    clientDetail: <T = any>(branchId: string, memberId: string) =>
      apiFetch<T>(`/branches/${branchId}/clients/${memberId}/progress`),
  },
  machines: {
    updateStatus: <T = any>(machineId: string, status: string, notes?: string) =>
      apiFetch<T>(`/machines/${machineId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      }),
    forceRelease: <T = any>(machineId: string) =>
      apiFetch<T>(`/machines/${machineId}/force-release`, { method: 'POST' }),
    regenerateQr: <T = any>(machineId: string) =>
      apiFetch<T>(`/machines/${machineId}/regenerate-qr`, { method: 'POST' }),
  },
  exercises: {
    list: <T = any>(gymId: string) => apiFetch<T>(`/gyms/${gymId}/exercises`),
    create: <T = any>(gymId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/gyms/${gymId}/exercises`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
  workouts: {
    createPlan: <T = any>(branchId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/branches/${branchId}/workout-plans`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    activePlan: <T = any>(memberId: string) =>
      apiFetch<T>(`/members/${memberId}/active-plan`),
  },
  sessions: {
    start: <T = any>(memberId: string, workoutDayId?: string) =>
      apiFetch<T>('/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ memberId, workoutDayId }),
      }),
    route: <T = any>(sessionId: string) =>
      apiFetch<T>(`/sessions/${sessionId}/route`),
    startMachine: <T = any>(sessionId: string, machineId: string) =>
      apiFetch<T>(`/sessions/${sessionId}/machines/${machineId}/start`, {
        method: 'POST',
      }),
    finishMachine: <T = any>(sessionId: string, machineId: string) =>
      apiFetch<T>(`/sessions/${sessionId}/machines/${machineId}/finish`, {
        method: 'POST',
      }),
    logSet: <T = any>(sessionId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/sessions/${sessionId}/logs`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    complete: <T = any>(sessionId: string) =>
      apiFetch<T>(`/sessions/${sessionId}/complete`, { method: 'POST' }),
  },
  billing: {
    plans: <T = any>(branchId: string) =>
      apiFetch<T>(`/branches/${branchId}/billing/plans`),
    createPlan: <T = any>(branchId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/branches/${branchId}/billing/plans`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    invoices: <T = any>(branchId: string) =>
      apiFetch<T>(`/branches/${branchId}/billing/invoices`),
    enroll: <T = any>(branchId: string, body: Record<string, unknown>) =>
      apiFetch<T>(`/branches/${branchId}/billing/enroll`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    recordPayment: <T = any>(
      branchId: string,
      feeId: string,
      body: Record<string, unknown>,
    ) =>
      apiFetch<T>(`/branches/${branchId}/billing/invoices/${feeId}/payments`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    createRazorpayOrder: <T = any>(branchId: string, feeId: string) =>
      apiFetch<T>(
        `/branches/${branchId}/billing/invoices/${feeId}/razorpay-order`,
        { method: 'POST' },
      ),
    verifyRazorpayPayment: <T = any>(
      branchId: string,
      feeId: string,
      body: {
        razorpayOrderId: string;
        razorpayPaymentId: string;
        razorpaySignature: string;
      },
    ) =>
      apiFetch<T>(
        `/branches/${branchId}/billing/invoices/${feeId}/razorpay-verify`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
      ),
    issueRefund: <T = any>(
      branchId: string,
      paymentId: string,
      body: Record<string, unknown>,
    ) =>
      apiFetch<T>(
        `/branches/${branchId}/billing/payments/${paymentId}/refunds`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        },
      ),
  },
};