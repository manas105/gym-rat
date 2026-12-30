import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, shadows } from '../../theme';

type TabRouteName = 'index' | 'guides' | 'progress' | 'profile';

const TAB_META: Record<
  TabRouteName,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  index: { label: 'Train', icon: 'barbell-outline', activeIcon: 'barbell' },
  guides: { label: 'Guides', icon: 'book-outline', activeIcon: 'book' },
  progress: {
    label: 'Progress',
    icon: 'stats-chart-outline',
    activeIcon: 'stats-chart',
  },
  profile: { label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
};

function FloatingPillTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
}: {
  state: { index: number; routes: { key: string; name: string }[] };
  emitter: {
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
}) {
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.barOuter, { paddingBottom: bottomOffset }]}
    >
      <View style={styles.barCapsule}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_META[route.name as TabRouteName];
          if (!meta) return null;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              style={[styles.tabItem, isFocused && styles.tabItemActive]}
            >
              <Ionicons
                name={isFocused ? meta.activeIcon : meta.icon}
                size={20}
                color={isFocused ? colors.textPrimary : colors.tabInactive}
              />
              <Text
                style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingPillTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
        animation: 'none',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Train' }} />
      <Tabs.Screen name="guides" options={{ title: 'Guides' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barOuter: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    alignItems: 'center',
  },
  barCapsule: {
    flexDirection: 'row',
    width: '100%',
    height: 64,
    padding: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    ...shadows.floatingBar,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabItemActive: {
    backgroundColor: colors.tabActiveBg,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.tabInactive,
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
});
