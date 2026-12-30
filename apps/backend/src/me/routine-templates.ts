export type StarterTemplateDefinition = {
  key: string;
  name: string;
  focus: string;
  level: 'Beginner' | 'Intermediate' | 'All Levels';
  estimatedMinutes: number;
  exercises: {
    name: string;
    targetSets: number;
    targetReps: number;
    restSeconds: number;
  }[];
};

export const STARTER_ROUTINE_TEMPLATES: StarterTemplateDefinition[] = [
  {
    key: 'push-day',
    name: 'Push Day',
    focus: 'Chest · Shoulders · Triceps',
    level: 'Intermediate',
    estimatedMinutes: 55,
    exercises: [
      {
        name: 'Barbell Bench Press',
        targetSets: 4,
        targetReps: 8,
        restSeconds: 120,
      },
      {
        name: 'Incline Dumbbell Press',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      },
      {
        name: 'Seated Dumbbell Shoulder Press',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      },
      {
        name: 'Dumbbell Lateral Raise',
        targetSets: 3,
        targetReps: 15,
        restSeconds: 60,
      },
      {
        name: 'Cable Crossover',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Tricep Rope Pushdown',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'pull-day',
    name: 'Pull Day',
    focus: 'Back · Rear Delts · Biceps',
    level: 'Intermediate',
    estimatedMinutes: 55,
    exercises: [
      { name: 'Pull-Up', targetSets: 3, targetReps: 8, restSeconds: 120 },
      {
        name: 'Barbell Bent-Over Row',
        targetSets: 4,
        targetReps: 8,
        restSeconds: 120,
      },
      { name: 'Lat Pulldown', targetSets: 3, targetReps: 10, restSeconds: 90 },
      {
        name: 'Seated Cable Row',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 90,
      },
      { name: 'Face Pull', targetSets: 3, targetReps: 15, restSeconds: 60 },
      {
        name: 'Barbell Bicep Curl',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'leg-day',
    name: 'Leg Day',
    focus: 'Quads · Hamstrings · Calves',
    level: 'Intermediate',
    estimatedMinutes: 60,
    exercises: [
      {
        name: 'Barbell Back Squat',
        targetSets: 4,
        targetReps: 8,
        restSeconds: 150,
      },
      {
        name: 'Romanian Deadlift',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 120,
      },
      { name: 'Leg Press', targetSets: 3, targetReps: 12, restSeconds: 90 },
      {
        name: 'Seated Leg Curl',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      { name: 'Leg Extension', targetSets: 3, targetReps: 15, restSeconds: 60 },
      {
        name: 'Standing Calf Raise',
        targetSets: 4,
        targetReps: 15,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'upper-strength',
    name: 'Upper Body Strength',
    focus: 'Chest · Back · Shoulders · Arms',
    level: 'Intermediate',
    estimatedMinutes: 55,
    exercises: [
      {
        name: 'Barbell Bench Press',
        targetSets: 4,
        targetReps: 6,
        restSeconds: 150,
      },
      {
        name: 'Barbell Bent-Over Row',
        targetSets: 4,
        targetReps: 6,
        restSeconds: 150,
      },
      {
        name: 'Overhead Barbell Press',
        targetSets: 3,
        targetReps: 8,
        restSeconds: 120,
      },
      { name: 'Lat Pulldown', targetSets: 3, targetReps: 10, restSeconds: 90 },
      {
        name: 'Dumbbell Hammer Curl',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Overhead Tricep Extension',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'full-body-starter',
    name: 'Full Body Starter',
    focus: 'Full Body Foundations',
    level: 'Beginner',
    estimatedMinutes: 45,
    exercises: [
      {
        name: 'Barbell Back Squat',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 120,
      },
      {
        name: 'Machine Chest Press',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      },
      {
        name: 'Seated Cable Row',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 90,
      },
      {
        name: 'Seated Dumbbell Shoulder Press',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      },
      {
        name: 'Walking Dumbbell Lunge',
        targetSets: 2,
        targetReps: 12,
        restSeconds: 60,
      },
      { name: 'Plank', targetSets: 3, targetReps: 45, restSeconds: 60 },
    ],
  },
  {
    key: 'arms-blaster',
    name: 'Arms Blaster',
    focus: 'Biceps · Triceps Pump',
    level: 'Intermediate',
    estimatedMinutes: 40,
    exercises: [
      {
        name: 'Barbell Bicep Curl',
        targetSets: 4,
        targetReps: 10,
        restSeconds: 60,
      },
      {
        name: 'Skull Crusher (EZ Bar)',
        targetSets: 4,
        targetReps: 10,
        restSeconds: 60,
      },
      {
        name: 'Incline Dumbbell Curl',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Tricep Rope Pushdown',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Dumbbell Hammer Curl',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Overhead Tricep Extension',
        targetSets: 3,
        targetReps: 15,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'chest-back-split',
    name: 'Chest & Back Split',
    focus: 'Chest · Back Antagonist',
    level: 'Intermediate',
    estimatedMinutes: 55,
    exercises: [
      {
        name: 'Barbell Bench Press',
        targetSets: 4,
        targetReps: 8,
        restSeconds: 120,
      },
      {
        name: 'One-Arm Dumbbell Row',
        targetSets: 4,
        targetReps: 10,
        restSeconds: 90,
      },
      {
        name: 'Incline Dumbbell Press',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 90,
      },
      { name: 'Lat Pulldown', targetSets: 3, targetReps: 12, restSeconds: 90 },
      {
        name: 'Dumbbell Chest Fly',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      {
        name: 'Straight-Arm Pulldown',
        targetSets: 3,
        targetReps: 15,
        restSeconds: 60,
      },
    ],
  },
  {
    key: 'core-conditioning',
    name: 'Core & Conditioning',
    focus: 'Core · Cardio · Full Body',
    level: 'All Levels',
    estimatedMinutes: 35,
    exercises: [
      {
        name: 'Kettlebell Swing',
        targetSets: 3,
        targetReps: 15,
        restSeconds: 60,
      },
      {
        name: 'Hanging Leg Raise',
        targetSets: 3,
        targetReps: 12,
        restSeconds: 60,
      },
      { name: 'Cable Crunch', targetSets: 3, targetReps: 15, restSeconds: 60 },
      {
        name: 'Ab Wheel Rollout',
        targetSets: 3,
        targetReps: 10,
        restSeconds: 60,
      },
      {
        name: 'Rowing Machine Sprint',
        targetSets: 4,
        targetReps: 1,
        restSeconds: 90,
      },
    ],
  },
];
