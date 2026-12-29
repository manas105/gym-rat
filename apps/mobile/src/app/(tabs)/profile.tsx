import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, clearAuthSession } from '../../../lib/api';

export default function ProfileTab() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['me-profile'],
    queryFn: () => apiFetch('/me/profile'),
  });

  const handleSignOut = async () => {
    await clearAuthSession();
    queryClient.clear();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Profile</Text>

        <View style={styles.card}>
          <Text style={styles.name}>{profile?.name || 'GYM rat User'}</Text>
          <Text style={styles.email}>{profile?.email}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Connected Gyms</Text>
          {!profile?.gymMemberships?.length ? (
            <Text style={styles.muted}>
              You are in Solo Mode. When a partner gym adds your email, live
              equipment routing and trainer plans unlock here automatically.
            </Text>
          ) : (
            profile.gymMemberships.map((m: any) => {
              const memberProfileId = m.memberProfiles?.[0]?.id;
              return (
                <View key={m.id} style={styles.gymRow}>
                  <Text style={styles.gymName}>{m.gym.name}</Text>
                  {memberProfileId && (
                    <Pressable
                      onPress={() => router.push(`/workout/${memberProfileId}`)}
                    >
                      <Text style={styles.linkText}>Open Floor →</Text>
                    </Pressable>
                  )}
                </View>
              );
            })
          )}
        </View>

        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f9fafb' },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 22, fontWeight: '700', color: '#111827' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    gap: 8,
  },
  name: { fontSize: 18, fontWeight: '700', color: '#111827' },
  email: { fontSize: 14, color: '#6b7280' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827' },
  muted: { fontSize: 13, color: '#6b7280', lineHeight: 19 },
  gymRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  gymName: { fontSize: 15, fontWeight: '600', color: '#1f2937' },
  linkText: { fontSize: 13, fontWeight: '700', color: '#2563eb' },
  signOutBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  signOutText: { color: '#dc2626', fontWeight: '700', fontSize: 14 },
});
