import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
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
import { apiFetch, clearAuthSession, getStoredUser } from '../../../lib/api';
import { EmberHeroCard, PlateIcon } from '../../components/RookMotifs';
import { colors, radii, tabularNum } from '../../theme';

const REST_OPTIONS = [60, 90, 120, 180];

export default function ProfileTab() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [ownerGymId, setOwnerGymId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const user = await getStoredUser<any>();
      const ownerMembership = user?.memberships?.find((m: any) =>
        m.roles?.some((r: any) => r.role === 'OWNER'),
      );
      if (ownerMembership?.gymId) {
        setOwnerGymId(ownerMembership.gymId);
      } else if (user?.isSuperAdmin && user?.memberships?.[0]?.gymId) {
        setOwnerGymId(user.memberships[0].gymId);
      }
    })();
  }, []);

  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });

  const { data: progress } = useQuery({
    queryKey: ['me-progress'],
    queryFn: () => apiFetch('/me/progress'),
  });

  const updatePrefsMutation = useMutation({
    mutationFn: (payload: {
      weightUnit?: 'kg' | 'lb';
      defaultRestSeconds?: number;
      weeklyGoalDays?: number;
    }) =>
      apiFetch('/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      queryClient.invalidateQueries({ queryKey: ['me-profile'] });
      queryClient.invalidateQueries({ queryKey: ['me-progress'] });
    },
    onError: (err: Error) => Alert.alert('Could Not Update', err.message),
  });

  const handleExport = async () => {
    try {
      const data = await apiFetch('/me/export');
      await Share.share({
        title: data.filename,
        message: data.csv,
      });
    } catch (err) {
      Alert.alert('Export Failed', (err as Error).message);
    }
  };

  const handleSignOut = async () => {
    await clearAuthSession();
    queryClient.clear();
    router.replace('/');
  };

  const initial = (profile?.name?.[0] || 'G').toUpperCase();
  const hasGym = !!profile?.gymMemberships?.length;
  const unit = profile?.weightUnit === 'lb' ? 'lb' : 'kg';
  const defaultRest = profile?.defaultRestSeconds ?? 60;
  const weeklyGoal = profile?.weeklyGoalDays ?? 4;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>ACCOUNT</Text>
          <Text style={styles.title}>Profile</Text>
        </View>

        <EmberHeroCard intensity="normal">
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {profile?.name || 'GYM RAT Member'}
              </Text>
              <Text style={styles.email}>{profile?.email}</Text>
            </View>
          </View>

          <View style={styles.heroStats}>
            <View style={styles.heroStatItem}>
              <Text style={[styles.heroStatVal, tabularNum]}>
                {progress?.totalWorkouts ?? 0}
              </Text>
              <Text style={styles.heroStatLabel}>Workouts</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={[styles.heroStatVal, tabularNum]}>
                {profile?.currentStreak ?? 0}d
              </Text>
              <Text style={styles.heroStatLabel}>Streak</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={[styles.heroStatVal, tabularNum]}>
                {profile?.longestStreak ?? 0}d
              </Text>
              <Text style={styles.heroStatLabel}>Best</Text>
            </View>
          </View>
        </EmberHeroCard>

        {/* Owner Command Center (visible only to gym OWNER / Super Admin) */}
        {ownerGymId && (
          <Pressable
            style={styles.ownerCard}
            onPress={() => router.push(`/owner?gymId=${ownerGymId}` as any)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.ownerEyebrow}>OWNER ACCESS</Text>
              <Text style={styles.ownerTitle}>Owner Command Center</Text>
              <Text style={styles.ownerSub}>
                Revenue, dues, branches, and staff overview
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </Pressable>
        )}

        {/* Units & Training Preferences (Persisted) */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Units & preferences</Text>

          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Weight unit</Text>
            <View style={styles.toggleWrap}>
              {(['kg', 'lb'] as const).map((u) => (
                <Pressable
                  key={u}
                  style={[styles.toggleBtn, unit === u && styles.toggleActive]}
                  onPress={() => updatePrefsMutation.mutate({ weightUnit: u })}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      unit === u && styles.toggleTextActive,
                    ]}
                  >
                    {u.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.menuDivider} />

          <View style={styles.prefCol}>
            <Text style={styles.prefLabel}>Default rest timer</Text>
            <View style={styles.restRow}>
              {REST_OPTIONS.map((sec) => {
                const active = defaultRest === sec;
                return (
                  <Pressable
                    key={sec}
                    style={[styles.restChip, active && styles.restChipActive]}
                    onPress={() =>
                      updatePrefsMutation.mutate({ defaultRestSeconds: sec })
                    }
                  >
                    <Text
                      style={[
                        styles.restChipText,
                        tabularNum,
                        active && { color: '#FFFFFF' },
                      ]}
                    >
                      {sec}s
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.menuDivider} />

          <View style={styles.prefRow}>
            <Text style={styles.prefLabel}>Weekly goal</Text>
            <View style={styles.goalStep}>
              <Pressable
                style={styles.goalBtn}
                onPress={() =>
                  updatePrefsMutation.mutate({
                    weeklyGoalDays: Math.max(1, weeklyGoal - 1),
                  })
                }
              >
                <Ionicons name="remove" size={14} color={colors.textPrimary} />
              </Pressable>
              <Text style={[styles.goalVal, tabularNum]}>
                {weeklyGoal} days
              </Text>
              <Pressable
                style={styles.goalBtn}
                onPress={() =>
                  updatePrefsMutation.mutate({
                    weeklyGoalDays: Math.min(7, weeklyGoal + 1),
                  })
                }
              >
                <Ionicons name="add" size={14} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Connected Gyms / Solo Mode */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Connected gyms</Text>
          {!hasGym ? (
            <View style={styles.soloBox}>
              <PlateIcon size={40} variant="ember" />
              <View style={{ flex: 1 }}>
                <Text style={styles.soloTitle}>Solo Mode Active</Text>
                <Text style={styles.muted}>
                  When a partner gym adds your email, live equipment routing and
                  trainer plans unlock here automatically.
                </Text>
              </View>
            </View>
          ) : (
            profile.gymMemberships.map((m: any) => {
              const memberProfileId = m.memberProfiles?.[0]?.id;
              return (
                <View key={m.id} style={styles.gymRow}>
                  <PlateIcon size={36} variant="ember" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gymName}>{m.gym.name}</Text>
                    <Text style={styles.gymSub}>Partner Gym Connected</Text>
                  </View>
                  {memberProfileId && (
                    <Pressable
                      style={styles.openFloorPill}
                      onPress={() => router.push(`/workout/${memberProfileId}`)}
                    >
                      <Text style={styles.openFloorText}>Floor</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={13}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* Tools & Data */}
        <View style={styles.card}>
          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/calculator')}
          >
            <View style={styles.menuIcon}>
              <Ionicons
                name="calculator-outline"
                size={18}
                color={colors.textPrimary}
              />
            </View>
            <Text style={styles.menuLabel}>1RM Calculator</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <View style={styles.menuDivider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/routines/templates' as any)}
          >
            <View style={styles.menuIcon}>
              <Ionicons
                name="layers-outline"
                size={18}
                color={colors.textPrimary}
              />
            </View>
            <Text style={styles.menuLabel}>Workout templates</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <View style={styles.menuDivider} />

          <Pressable
            style={styles.menuRow}
            onPress={() => router.push('/routines/new' as any)}
          >
            <View style={styles.menuIcon}>
              <Ionicons
                name="list-outline"
                size={18}
                color={colors.textPrimary}
              />
            </View>
            <Text style={styles.menuLabel}>Create routine</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <View style={styles.menuDivider} />

          <Pressable style={styles.menuRow} onPress={handleExport}>
            <View style={styles.menuIcon}>
              <Ionicons
                name="download-outline"
                size={18}
                color={colors.textPrimary}
              />
            </View>
            <Text style={styles.menuLabel}>Export workouts (CSV)</Text>
            <Ionicons
              name="share-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.signOutBtn,
            pressed && { opacity: 0.8 },
          ]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.ember} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ownerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.heroBase,
    borderRadius: radii.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.ember,
  },
  ownerEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: colors.emberBright,
  },
  ownerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  ownerSub: {
    fontSize: 12,
    color: colors.heroMuted,
    marginTop: 2,
  },
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: 18, gap: 16, paddingBottom: 112 },
  header: { gap: 2 },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.ember,
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.ember,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  avatarText: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  email: { fontSize: 13, color: colors.heroMuted, marginTop: 2 },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: radii.md,
    paddingVertical: 12,
    marginTop: 6,
  },
  heroStatItem: { flex: 1, alignItems: 'center', gap: 2 },
  heroStatVal: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroStatLabel: { fontSize: 10, fontWeight: '600', color: colors.heroMuted },
  heroStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.glassBorder,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  prefCol: { gap: 8 },
  prefLabel: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    padding: 3,
    gap: 3,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  toggleActive: { backgroundColor: colors.buttonDark },
  toggleText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
  toggleTextActive: { color: '#FFFFFF' },
  restRow: { flexDirection: 'row', gap: 8 },
  restChip: {
    flex: 1,
    backgroundColor: colors.canvas,
    paddingVertical: 8,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  restChipActive: { backgroundColor: colors.buttonDark },
  restChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  goalStep: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalVal: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  soloBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  soloTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  muted: { fontSize: 12, color: colors.textSecondary, lineHeight: 18 },
  gymRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.canvas,
    borderRadius: radii.md,
    padding: 12,
  },
  gymName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  gymSub: {
    fontSize: 11,
    color: colors.sageText,
    fontWeight: '600',
    marginTop: 1,
  },
  openFloorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.ember,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  openFloorText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  menuDivider: { height: 1, backgroundColor: colors.border },
  signOutBtn: {
    backgroundColor: colors.emberSoft,
    borderRadius: radii.pill,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  signOutText: { color: colors.ember, fontWeight: '700', fontSize: 14 },
});
