'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

type StoredUser = {
    id: string;
    name: string;
    email: string;
    isSuperAdmin?: boolean;
    memberships?: {
        gymId: string;
        gym?: { name: string; branches?: { id: string; name: string }[] };
        roles?: { role: 'OWNER' | 'MANAGER' | 'TRAINER'; branchId: string | null }[];
        trainerAssignments?: { branchId: string }[];
    }[];
};

export function AdminShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const [user, setUser] = useState<StoredUser | null>(null);

    useEffect(() => {
        const raw = localStorage.getItem('gymrat_user');
        if (!raw) {
            router.replace('/login');
            return;
        }
        try {
            setUser(JSON.parse(raw));
        } catch {
            router.replace('/login');
        }
    }, [router]);

    const primaryMembership = user?.memberships?.[0];
    const roles = primaryMembership?.roles ?? [];

    // Extract active branchId from URL or fall back to user's assigned/default branch
    const branchMatch = pathname.match(/\/admin\/branches\/([^/]+)/);
    const activeBranchId =
        branchMatch?.[1] ??
        primaryMembership?.trainerAssignments?.[0]?.branchId ??
        roles.find((r) => r.branchId)?.branchId ??
        primaryMembership?.gym?.branches?.[0]?.id ??
        null;

    const isSuperAdmin = Boolean(user?.isSuperAdmin);
    const hasRole = (role: 'OWNER' | 'MANAGER' | 'TRAINER') =>
        roles.some((r) => r.role === role);
    const primaryRole = isSuperAdmin
        ? 'SUPER ADMIN'
        : hasRole('OWNER')
          ? 'OWNER'
          : hasRole('MANAGER')
            ? 'MANAGER'
            : hasRole('TRAINER')
              ? 'TRAINER'
              : 'STAFF';

    const handleLogout = () => {
        localStorage.removeItem('gymrat_token');
        localStorage.removeItem('gymrat_user');
        router.replace('/login');
    };

    const navLinkClass = (href: string, exact = false) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return `block px-3 py-2 rounded-lg text-sm font-medium transition ${active
                ? 'bg-blue-600 text-white'
                : 'text-gray-700 hover:bg-gray-100'
            }`;
    };

    return (
        <div className="min-h-screen flex bg-gray-50">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r flex flex-col justify-between p-4 print:hidden">
                <div className="space-y-6">
                    <div className="flex items-start gap-2.5">
                        <img
                            src="/logo.png"
                            alt="GYM RAT"
                            className="h-10 w-10 rounded-lg object-contain shrink-0"
                        />
                        <div className="min-w-0">
                            <p className="text-xs font-bold tracking-wider text-blue-600 uppercase">
                                GYM RAT SaaS
                            </p>
                            <p className="text-sm font-semibold text-gray-900 mt-0.5 truncate">
                                {user?.memberships?.[0]?.gym?.name || 'Platform Control'}
                            </p>
                            <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                {primaryRole}
                            </span>
                        </div>
                    </div>

                    <nav className="space-y-1">
                        {isSuperAdmin && (
                            <>
                                <Link href="/admin/gyms" className={navLinkClass('/admin/gyms')}>
                                    All Gyms (Tenants)
                                </Link>
                                <Link href="/admin/audit-logs" className={navLinkClass('/admin/audit-logs')}>
                                    Audit Logs
                                </Link>
                            </>
                        )}

                        {hasRole('OWNER') && primaryMembership?.gymId && (
                            <Link href={`/admin/owner?gymId=${primaryMembership.gymId}`} className={navLinkClass('/admin/owner')}>
                                Owner Dashboard
                            </Link>
                        )}

                        {activeBranchId && (
                            <>
                                <p className="text-[11px] font-semibold text-gray-400 uppercase px-3 pt-3">
                                    Branch Operations
                                </p>
                                <Link
                                    href={`/admin/branches/${activeBranchId}`}
                                    className={navLinkClass(`/admin/branches/${activeBranchId}`, true)}
                                >
                                    Equipment & Staff
                                </Link>
                                <Link
                                    href={`/admin/branches/${activeBranchId}/floor`}
                                    className={navLinkClass(`/admin/branches/${activeBranchId}/floor`)}
                                >
                                    Live Floor Monitor
                                </Link>
                                <Link
                                    href={`/admin/branches/${activeBranchId}/qr-stickers`}
                                    className={navLinkClass(`/admin/branches/${activeBranchId}/qr-stickers`)}
                                >
                                    QR Stickers
                                </Link>
                                <Link
                                    href={`/admin/branches/${activeBranchId}/plans`}
                                    className={navLinkClass(`/admin/branches/${activeBranchId}/plans`)}
                                >
                                    Workout Plans
                                </Link>
                                <Link
                                    href={`/admin/branches/${activeBranchId}/clients`}
                                    className={navLinkClass(`/admin/branches/${activeBranchId}/clients`)}
                                >
                                    Client Progress
                                </Link>
                                {(isSuperAdmin || primaryRole === 'OWNER' || primaryRole === 'MANAGER') && (
                                    <Link
                                        href={`/admin/branches/${activeBranchId}/billing`}
                                        className={navLinkClass(`/admin/branches/${activeBranchId}/billing`)}
                                    >
                                        Billing & GST Invoices
                                    </Link>
                                )}
                            </>
                        )}
                    </nav>
                </div>

                <div className="pt-4 border-t space-y-2">
                    <div className="px-2">
                        <p className="text-xs font-semibold text-gray-900 truncate">
                            {user?.name}
                        </p>
                        <p className="text-[11px] text-gray-500 truncate">{user?.email}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">{children}</main>
        </div>
    );
}