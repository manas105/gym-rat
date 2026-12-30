import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

const THUMBS: Record<string, ImageSourcePropType> = {
  CHEST: require('../../assets/exercises/chest.png'),
  BACK: require('../../assets/exercises/back.png'),
  LEGS: require('../../assets/exercises/legs.png'),
  SHOULDERS: require('../../assets/exercises/shoulders.png'),
  ARMS: require('../../assets/exercises/arms.png'),
  CORE: require('../../assets/exercises/core.png'),
  CARDIO: require('../../assets/exercises/cardio.png'),
  FULL_BODY: require('../../assets/exercises/full_body.png'),
};

export function ExerciseThumb({
  muscleGroup,
  size = 44,
  borderRadius,
  highlighted = false,
}: {
  muscleGroup?: string | null;
  size?: number;
  borderRadius?: number;
  highlighted?: boolean;
}) {
  const key = (muscleGroup ?? 'FULL_BODY').toUpperCase();
  const source = THUMBS[key] ?? THUMBS.FULL_BODY;
  const radius = borderRadius ?? Math.round(size * 0.28);
  const scaled = Math.round(size * 1.15);

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: highlighted ? 1.5 : 0,
          borderColor: highlighted ? '#C83B2E' : 'transparent',
        },
      ]}
    >
      <Image
        source={source}
        style={{ width: scaled, height: scaled }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: '#181615',
    overflow: 'hidden',
    flexShrink: 0,
  },
});
