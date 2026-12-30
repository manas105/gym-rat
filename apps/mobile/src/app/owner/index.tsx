import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { apiFetch, getStoredUser } from '../../../lib/api';
import { EmberHeroCard } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';

type BranchSummary = {
  id: string;
  name: string;
  city: string | null;
  isActive: boolean;
  memberCount: number;
  machineCount: number;
  trainerCount: number;
  revenueCollected: number;
  outstandingDue: number;
};

type OwnerOverview = {
  gym: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    operationalStatus: string;
  };
  subscription: {
    tier: string;
    status: string;
    maxBranches: number;
    maxMembers: number;
    endsAt: string;
  } | null;
  stats: {
    branchCount: number;
    totalMembers: number;
    activeMemberships: number;
    totalTrainers: number;
    totalMachines: number;
    machinesInUse: number;
    revenueCollected: number;
    outstandingDue: number;
  };
  branches: BranchSummary[];
};

type StaffMember = {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  roles: { role: string; branchName: string | null }[];
  trainerBranches: { branchId: string; branchName: string }[];
};

export default function OwnerMobileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ gymId?: string }>();
  const queryClient = useQueryClient();
  const [gymId, setGymId] = useState<string | null>(params.gymId ?? null);

  useEffect(() => {
    if (params.gymId) {
      setGymId(params.gymId);
      return;
    }
    (async () => {
      const user = await getStoredUser<any>();
      const ownerMembership = user?.memberships?.find((m: any) =>
        m.roles?.some((r: any) => r.role === 'OWNER'),
      );
      setGymId(ownerMembership?.gymId ?? user?.memberships?.[0]?.gymId ?? null);
    })();
  }, [params.gymId]);

  const {
    data: overview,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<OwnerOverview>({
    queryKey: ['owner-overview', gymId],
    queryFn: () => apiFetch<OwnerOverview>(`/owner/gyms/${gymId}/overview`),
    enabled: !!gymId,
  });

  const { data: staff = [], refetch: refetchStaff } = useQuery<StaffMember[]>({
    queryKey: ['owner-staff', gymId],
    queryFn: () => apiFetch<StaffMember[]>(`/owner/gyms/${gymId}/staff`),
    enabled: !!gymId,
  });

  const toggleBranchMutation = useMutation({
    mutationFn: ({
      branchId,
      isActive,
    }: {
      branchId: string;
      isActive: boolean;
    }) =>
      apiFetch(`/owner/gyms/${gymId}/branches/${branchId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queryClient.invalidateQueries({ queryKey: ['owner-overview', gymId] });
    },
    onError: (err: Error) => Alert.alert('Update Failed', err.message),
  });

  const onRefresh = () => {
    refetch();
    refetchStaff();
  };

  const currency = overview?.gym.currency === 'INR' ? '₹' : `${overview?.gym.currency ?? ''} `;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>Owner Command</Text>
        <View style={{ width: 38 }} />
      </View>

      {isLoading || !gymId ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.ember} />
          <Text style={styles.muted}>Loading gym overview...</Text>
        </View>
      ) : !overview ? (
        <View style={styles.center}>
          <Text style={styles.muted}>
            Could not load gym overview. Owner access required.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={onRefresh}
              tintColor={colors.ember}
            />
          }
        >
          <EmberHeroCard intensity="strong">
            <Text style={styles.eyebrow}>GYM OWNER</Text>
            <Text style={styles.gymName}>{overview.gym.name}</Text>
            {overview.subscription && (
              <View style={styles.subRow}>
                <View style={styles.subBadge}>
                  <Text style={styles.subBadgeText}>
                    {overview.subscription.tier} · {overview.subscription.status}
                  </Text>
                </View>
                <Text style={styles.subMeta}>
                  {overview.stats.branchCount}/{overview.subscription.maxBranches}{' '}
                  branches · {overview.stats.totalMembers}/
                  {overview.subscription.maxMembers} members
                </Text>
              </View>
            )}
          </EmberHeroCard>

          {/* 2x2 KPI Grid */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>COLLECTED</Text>
              <Text style={[styles.kpiValue, tabularNum]}>
                {currency}
                {overview.stats.revenueCollected.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>OUTSTANDING</Text>
              <Text
                style={[styles.kpiValue, tabularNum, { color: colors.ember }]}
              >
                {currency}
                {overview.stats.outstandingDue.toLocaleString('en-IN')}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>ACTIVE MEMBERS</Text>
              <Text style={[styles.kpiValue, tabularNum]}>
                {overview.stats.activeMemberships}
              </Text>
              <Text style={styles.kpiSub}>
                {overview.stats.totalMembers} total
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>FLOOR IN USE</Text>
              <Text style={[styles.kpiValue, tabularNum]}>
                {overview.stats.machinesInUse}/{overview.stats.totalMachines}
              </Text>
              <Text style={styles.kpiSub}>
                {overview.stats.totalTrainers} trainers
              </Text>
            </View>
          </View>

          {/* Branches */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Branches ({overview.branches.length})
            </Text>
            {overview.branches.map((branch) => (
              <View key={branch.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.branchName}>{branch.name}</Text>
                    <Text style={styles.muted}>
                      {branch.city || 'No city'} · {branch.memberCount} members ·{' '}
                      {branch.machineCount} machines
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: branch.isActive
                          ? colors.sageBg
                          : colors.surface,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: branch.isActive
                            ? colors.sageText
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {branch.isActive ? 'ACTIVE' : 'PAUSED'}
                    </Text>
                  </View>
                </View>

                <View style={styles.branchFinance}>
                  <Text style={styles.financeText}>
                    Collected:{' '}
                    <Text style={styles.financeStrong}>
                      {currency}
                      {branch.revenueCollected.toLocaleString('en-IN')}
                    </Text>
                  </Text>
                  <Text style={styles.financeText}>
                    Due:{' '}
                    <Text style={[styles.financeStrong, { color: colors.ember }]}>
                      {currency}
                      {branch.outstandingDue.toLocaleString('en-IN')}
                    </Text>
                  </Text>
                </View>

                <Pressable
                  style={styles.toggleBtn}
                  disabled={toggleBranchMutation.isPending}
                  onPress={() =>
                    toggleBranchMutation.mutate({
                      branchId: branch.id,
                      isActive: !branch.isActive,
                    })
                  }
                >
                  <Text style={styles.toggleBtnText}>
                    {branch.isActive ? 'Pause Branch' : 'Activate Branch'}
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>

          {/* Staff */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Managers & Trainers ({staff.length})
            </Text>
            <View style={styles.card}>
              {staff.map((person, idx) => (
                <View
                  key={person.membershipId}
                  style={[
                    styles.staffRow,
                    idx > 0 && styles.staffDivider,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.staffName}>{person.name}</Text>
                    <Text style={styles.muted}>{person.email}</Text>
                  </View>
                  <View style={styles.roleWrap}>
                    {person.roles.map((r, i) => (
                      <View key={i} style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>
                          {r.role}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
              {staff.length === 0 && (
                <Text style={styles.muted}>No staff members yet.</Text>
              )}
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
    gap: 18,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
    color: colors.emberBright,
  },
  gymName: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  subRow: {
    marginTop: 12,
    gap: 6,
  },
  subBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.ember,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  subBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  subMeta: {
    fontSize: 12,
    color: colors.heroMuted,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 14,
    gap: 4,
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.8,
  },
  kpiValue: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  kpiSub: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  card: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  branchName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  muted: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  branchFinance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  financeText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  financeStrong: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  toggleBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  toggleBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  staffDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  roleWrap: {
    flexDirection: 'row',
    gap: 4,
  },
  roleBadge: {
    backgroundColor: colors.emberSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
  },
});
