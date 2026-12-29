import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, tabularNum } from '../theme';

type PlateVariant = 'ember' | 'dark' | 'muted' | 'white' | 'outline';

export function PlateIcon({
  size = 40,
  variant = 'ember',
  label,
}: {
  size?: number;
  variant?: PlateVariant;
  label?: string;
}) {
  const palette = {
    ember: {
      outer: colors.ember,
      mid: 'rgba(255,255,255,0.28)',
      inner: colors.emberDeep,
      text: '#FFFFFF',
    },
    dark: {
      outer: colors.buttonDark,
      mid: 'rgba(255,255,255,0.2)',
      inner: '#2A2724',
      text: '#FFFFFF',
    },
    muted: {
      outer: '#D6D2CC',
      mid: 'rgba(255,255,255,0.55)',
      inner: '#B8B3AC',
      text: colors.textSecondary,
    },
    white: {
      outer: '#FFFFFF',
      mid: 'rgba(20,19,18,0.14)',
      inner: '#F0EEEB',
      text: colors.textPrimary,
    },
    outline: {
      outer: 'transparent',
      mid: '#D8D4CE',
      inner: 'transparent',
      text: colors.textMuted,
    },
  }[variant];

  const ringSize = Math.round(size * 0.7);
  const coreSize = Math.round(size * 0.34);

  return (
    <View
      style={[
        styles.plateOuter,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.outer,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          borderStyle: variant === 'outline' ? 'dashed' : 'solid',
          borderColor: palette.mid,
        },
      ]}
    >
      <View
        style={[
          styles.plateRing,
          {
            width: ringSize,
            height: ringSize,
            borderRadius: ringSize / 2,
            borderColor: palette.mid,
            borderWidth: Math.max(1.2, size * 0.035),
          },
        ]}
      >
        {label ? (
          <Text
            style={[
              styles.plateLabel,
              tabularNum,
              {
                color: palette.text,
                fontSize: Math.max(8, Math.round(size * 0.22)),
              },
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        ) : (
          <View
            style={{
              width: coreSize,
              height: coreSize,
              borderRadius: coreSize / 2,
              backgroundColor: palette.inner,
              borderWidth: variant === 'outline' ? 1 : 0,
              borderColor: palette.mid,
            }}
          />
        )}
      </View>
    </View>
  );
}

export function EmberHeroCard({
  children,
  style,
  intensity = 'normal',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: 'normal' | 'strong' | 'subtle';
}) {
  const glowOpacity =
    intensity === 'strong' ? 0.58 : intensity === 'subtle' ? 0.32 : 0.44;

  return (
    <View style={[styles.heroCard, style]}>
      {/* Layered radial-like ember glow built with pure RN views */}
      <View
        pointerEvents="none"
        style={[styles.heroGlowDeep, { opacity: glowOpacity }]}
      />
      <View
        pointerEvents="none"
        style={[styles.heroGlowBright, { opacity: glowOpacity * 0.85 }]}
      />
      <View pointerEvents="none" style={styles.heroGlowHighlight} />
      <View style={styles.heroContent}>{children}</View>
    </View>
  );
}

function getPlatesPerSide(totalKg: number): { kg: number; height: number; width: number; color: string }[] {
  const bar = 20;
  if (!Number.isFinite(totalKg) || totalKg <= bar) return [];

  let remaining = (totalKg - bar) / 2;
  const spec = [
    { kg: 25, height: 36, width: 9, color: colors.ember },
    { kg: 20, height: 34, width: 8, color: colors.emberGlow },
    { kg: 15, height: 30, width: 7, color: '#3F3A36' },
    { kg: 10, height: 26, width: 7, color: '#6F6B66' },
    { kg: 5, height: 22, width: 6, color: colors.ember },
    { kg: 2.5, height: 18, width: 5, color: '#A39E97' },
    { kg: 1.25, height: 15, width: 4, color: '#D0CCC6' },
  ];

  const plates: { kg: number; height: number; width: number; color: string }[] = [];
  for (const s of spec) {
    while (remaining >= s.kg - 0.01 && plates.length < 6) {
      plates.push(s);
      remaining -= s.kg;
    }
  }
  return plates;
}

export function BarbellVisual({
  weightKg,
  dark = false,
}: {
  weightKg: number;
  dark?: boolean;
}) {
  const plates = getPlatesPerSide(weightKg);
  const perSide = weightKg > 20 ? Number(((weightKg - 20) / 2).toFixed(2)) : 0;
  const barColor = dark ? 'rgba(245,243,240,0.45)' : '#5A5550';

  return (
    <View style={styles.barbellWrap}>
      <View style={styles.barbellRow}>
        {/* Left sleeve */}
        <View style={[styles.barbellEnd, { backgroundColor: barColor }]} />
        <View style={styles.plateStackLeft}>
          {[...plates].reverse().map((p, idx) => (
            <View
              key={`l-${idx}`}
              style={[
                styles.barPlate,
                {
                  height: p.height,
                  width: p.width,
                  backgroundColor: p.color,
                  borderColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(20,19,18,0.12)',
                },
              ]}
            />
          ))}
        </View>
        {/* Center shaft */}
        <View style={[styles.barbellShaft, { backgroundColor: barColor }]} />
        <View style={styles.plateStackRight}>
          {plates.map((p, idx) => (
            <View
              key={`r-${idx}`}
              style={[
                styles.barPlate,
                {
                  height: p.height,
                  width: p.width,
                  backgroundColor: p.color,
                  borderColor: dark ? 'rgba(255,255,255,0.18)' : 'rgba(20,19,18,0.12)',
                },
              ]}
            />
          ))}
        </View>
        <View style={[styles.barbellEnd, { backgroundColor: barColor }]} />
      </View>
      <Text
        style={[
          styles.barbellCaption,
          tabularNum,
          { color: dark ? colors.heroMuted : colors.textSecondary },
        ]}
      >
        {weightKg > 20
          ? `${weightKg} KG · ${perSide} KG PER SIDE (20 KG BAR)`
          : weightKg > 0
            ? `${weightKg} KG · LIGHT / DUMBBELL LOAD`
            : '20 KG EMPTY BAR · ENTER WEIGHT'}
      </Text>
    </View>
  );
}

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function WeekStrip({
  streakCount = 0,
  trainedDates,
  weeklyGoalDays = 4,
  label = 'This week',
}: {
  streakCount?: number;
  trainedDates?: string[];
  weeklyGoalDays?: number;
  label?: string;
}) {
  const now = new Date();
  const jsDay = now.getDay(); // 0 = Sun
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1; // 0 = Mon ... 6 = Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - todayIdx);

  const completedSet = new Set<number>();
  if (trainedDates && trainedDates.length > 0) {
    const trained = new Set(trainedDates);
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      if (trained.has(iso)) completedSet.add(i);
    }
  } else {
    const completedCount = Math.min(Math.max(streakCount, 0), todayIdx + 1);
    for (let i = 0; i < completedCount; i++) {
      const idx = todayIdx - i;
      if (idx >= 0) completedSet.add(idx);
    }
  }

  return (
    <View style={styles.weekCard}>
      <View style={styles.weekHeader}>
        <Text style={styles.weekTitle}>{label}</Text>
        <Text style={[styles.weekMeta, tabularNum]}>
          {trainedDates
            ? `${completedSet.size} of ${weeklyGoalDays}`
            : streakCount > 0
              ? `${streakCount} day streak`
              : 'Start today'}
        </Text>
      </View>
      <View style={styles.weekRow}>
        {WEEK_LABELS.map((day, idx) => {
          const isToday = idx === todayIdx;
          const isDone = completedSet.has(idx);
          return (
            <View key={`${day}-${idx}`} style={styles.weekDayCol}>
              <View
                style={[
                  styles.weekCircle,
                  isDone && styles.weekCircleDone,
                  isToday && !isDone && styles.weekCircleToday,
                  isToday && isDone && styles.weekCircleTodayDone,
                ]}
              >
                {isDone ? (
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                ) : (
                  <Text
                    style={[
                      styles.weekDayLetter,
                      isToday && styles.weekDayLetterToday,
                    ]}
                  >
                    {day}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.weekSubLabel,
                  isToday && { color: colors.textPrimary, fontWeight: '700' },
                ]}
              >
                {isToday ? 'Today' : day}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function RestTimerCard({
  secondsLeft,
  onAdjust,
  onSet,
  onStop,
  compact = false,
}: {
  secondsLeft: number;
  onAdjust?: (delta: number) => void;
  onSet?: (sec: number) => void;
  onStop: () => void;
  compact?: boolean;
}) {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const ticks = 24;
  const activeRatio = secondsLeft > 0 ? Math.min(1, secondsLeft / 120) : 0;

  return (
    <EmberHeroCard
      intensity={secondsLeft > 0 ? 'strong' : 'subtle'}
      style={compact ? styles.timerCardCompact : styles.timerCard}
    >
      <View style={styles.timerTopRow}>
        <View>
          <Text style={styles.timerEyebrow}>
            {secondsLeft > 0 ? 'REST TIMER' : 'REST READY'}
          </Text>
          <View style={styles.timerDialRow}>
            <View style={styles.tickDial}>
              {Array.from({ length: ticks }).map((_, i) => {
                const filled =
                  secondsLeft > 0 && i < Math.ceil(activeRatio * ticks);
                return (
                  <View
                    key={i}
                    style={[
                      styles.tickWrapper,
                      { transform: [{ rotate: `${(360 / ticks) * i}deg` }] },
                    ]}
                  >
                    <View
                      style={[
                        styles.tickMark,
                        filled
                          ? { backgroundColor: colors.emberBright }
                          : { backgroundColor: 'rgba(255,255,255,0.18)' },
                      ]}
                    />
                  </View>
                );
              })}
              <Text style={[styles.timerDigits, tabularNum]}>{formatted}</Text>
            </View>
          </View>
        </View>

        <View style={styles.timerControlsCol}>
          {secondsLeft > 0 && onAdjust && (
            <View style={styles.timerAdjustRow}>
              <Pressable
                style={styles.timerCircleBtn}
                onPress={() => onAdjust(-15)}
              >
                <Text style={[styles.timerCircleText, tabularNum]}>-15</Text>
              </Pressable>
              <Pressable
                style={styles.timerCircleBtn}
                onPress={() => onAdjust(15)}
              >
                <Text style={[styles.timerCircleText, tabularNum]}>+15</Text>
              </Pressable>
            </View>
          )}

          {onSet && (
            <View style={styles.timerPresetRow}>
              {[60, 90, 120].map((sec) => (
                <Pressable
                  key={sec}
                  style={styles.timerPresetBtn}
                  onPress={() => onSet(sec)}
                >
                  <Text style={[styles.timerPresetText, tabularNum]}>
                    {sec}s
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {secondsLeft > 0 && (
            <Pressable style={styles.timerSkipBtn} onPress={onStop}>
              <Text style={styles.timerSkipText}>Skip rest</Text>
            </Pressable>
          )}
        </View>
      </View>
    </EmberHeroCard>
  );
}

export function PillButton({
  title,
  onPress,
  variant = 'dark',
  disabled = false,
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'dark' | 'ember' | 'white' | 'stone';
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    dark: { bg: colors.buttonDark, text: '#FFFFFF' },
    ember: { bg: colors.ember, text: '#FFFFFF' },
    white: { bg: '#FFFFFF', text: colors.textPrimary },
    stone: { bg: colors.surface, text: colors.textPrimary },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.pillBtn,
        { backgroundColor: palette.bg },
        pressed && !disabled && { opacity: 0.85, transform: [{ scale: 0.985 }] },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={16} color={palette.text} />}
      <Text style={[styles.pillBtnText, { color: palette.text }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plateOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateLabel: {
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  heroCard: {
    backgroundColor: colors.heroBase,
    borderRadius: radii.xl,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  heroGlowDeep: {
    position: 'absolute',
    bottom: -90,
    right: -60,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: colors.emberDeep,
  },
  heroGlowBright: {
    position: 'absolute',
    bottom: -75,
    left: -30,
    width: 210,
    height: 170,
    borderRadius: 105,
    backgroundColor: colors.emberGlow,
  },
  heroGlowHighlight: {
    position: 'absolute',
    top: -40,
    right: 20,
    width: 140,
    height: 100,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  heroContent: {
    padding: 20,
    gap: 12,
  },
  barbellWrap: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  barbellRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'center',
    height: 40,
  },
  barbellEnd: {
    width: 14,
    height: 5,
    borderRadius: 2.5,
  },
  barbellShaft: {
    flex: 1,
    maxWidth: 130,
    height: 5,
  },
  plateStackLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginRight: 1,
  },
  plateStackRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: 1,
  },
  barPlate: {
    borderRadius: 3,
    borderWidth: 1,
  },
  barbellCaption: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
  },
  weekCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    gap: 14,
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  weekTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  weekMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekDayCol: {
    alignItems: 'center',
    gap: 6,
  },
  weekCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E5E2DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekCircleDone: {
    backgroundColor: colors.ember,
  },
  weekCircleToday: {
    backgroundColor: colors.buttonDark,
  },
  weekCircleTodayDone: {
    backgroundColor: colors.ember,
    borderWidth: 2,
    borderColor: colors.buttonDark,
  },
  weekDayLetter: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  weekDayLetterToday: {
    color: '#FFFFFF',
  },
  weekSubLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  timerCard: {
    borderRadius: radii.lg,
  },
  timerCardCompact: {
    borderRadius: radii.lg,
  },
  timerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  timerEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.heroMuted,
    letterSpacing: 1,
    marginBottom: 8,
  },
  timerDialRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickDial: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tickWrapper: {
    position: 'absolute',
    width: 96,
    height: 96,
    alignItems: 'center',
  },
  tickMark: {
    width: 2.5,
    height: 8,
    borderRadius: 2,
  },
  timerDigits: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  timerControlsCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 8,
  },
  timerAdjustRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timerCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerCircleText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  timerPresetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  timerPresetBtn: {
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  timerPresetText: {
    color: colors.heroText,
    fontSize: 11,
    fontWeight: '700',
  },
  timerSkipBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  timerSkipText: {
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  pillBtn: {
    height: 50,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 8,
  },
  pillBtnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
