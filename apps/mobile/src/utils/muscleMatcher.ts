export type MuscleGroupKey =
  | 'CHEST'
  | 'BACK'
  | 'LEGS'
  | 'SHOULDERS'
  | 'ARMS'
  | 'CORE'
  | 'CARDIO'
  | 'FULL_BODY';

export type ExerciseLike = {
  id: string;
  name: string;
  muscleGroup: string;
  description?: string | null;
};

const MUSCLE_KEYWORDS: {
  groups: MuscleGroupKey[];
  keywords: string[];
  nameBoost?: string[];
  limit?: number;
}[] = [
  {
    groups: ['CHEST', 'SHOULDERS', 'ARMS'],
    keywords: ['push'],
    nameBoost: ['bench', 'incline', 'press', 'fly', 'lateral', 'tricep', 'pushdown', 'dip'],
    limit: 6,
  },
  {
    groups: ['BACK', 'ARMS'],
    keywords: ['pull'],
    nameBoost: ['pull-up', 'row', 'pulldown', 'face pull', 'curl', 'bicep'],
    limit: 6,
  },
  {
    groups: ['CHEST'],
    keywords: ['chest', 'pec', 'pecs', 'pectoral', 'upper chest', 'lower chest', 'bench'],
    nameBoost: ['bench', 'incline', 'fly', 'crossover', 'push-up'],
    limit: 5,
  },
  {
    groups: ['BACK'],
    keywords: ['back', 'lat', 'lats', 'rhomboid', 'trap', 'traps', 'row', 'pullup', 'upper back'],
    nameBoost: ['pull-up', 'row', 'pulldown', 'face pull'],
    limit: 5,
  },
  {
    groups: ['LEGS'],
    keywords: ['leg', 'legs', 'quad', 'quads', 'hamstring', 'hamstrings', 'glute', 'glutes', 'calf', 'calves', 'thigh', 'squat', 'lower body'],
    nameBoost: ['squat', 'deadlift', 'leg press', 'lunge', 'curl', 'extension', 'calf'],
    limit: 6,
  },
  {
    groups: ['SHOULDERS'],
    keywords: ['shoulder', 'shoulders', 'delt', 'delts', 'deltoid', 'overhead', 'ohp'],
    nameBoost: ['overhead', 'lateral', 'arnold', 'shoulder', 'rear delt'],
    limit: 5,
  },
  {
    groups: ['ARMS'],
    keywords: ['bicep', 'biceps', 'curl'],
    nameBoost: ['bicep', 'curl', 'hammer', 'incline'],
    limit: 4,
  },
  {
    groups: ['ARMS'],
    keywords: ['tricep', 'triceps', 'pushdown', 'skull'],
    nameBoost: ['tricep', 'pushdown', 'extension', 'skull'],
    limit: 4,
  },
  {
    groups: ['ARMS'],
    keywords: ['arm', 'arms', 'forearm', 'forearms'],
    nameBoost: ['curl', 'tricep', 'pushdown', 'hammer', 'extension'],
    limit: 5,
  },
  {
    groups: ['CORE'],
    keywords: ['core', 'abs', 'ab', 'abdominal', 'stomach', 'six pack', 'oblique', 'plank'],
    nameBoost: ['plank', 'leg raise', 'crunch', 'twist', 'rollout'],
    limit: 5,
  },
  {
    groups: ['CARDIO'],
    keywords: ['cardio', 'hiit', 'endurance', 'stamina', 'fat loss', 'conditioning', 'run', 'sprint', 'bike', 'jump'],
    nameBoost: ['treadmill', 'rowing', 'assault', 'jump rope'],
    limit: 4,
  },
  {
    groups: ['FULL_BODY'],
    keywords: ['full body', 'fullbody', 'total body', 'compound', 'athletic', 'functional', 'upper body'],
    nameBoost: ['deadlift', 'squat', 'bench', 'overhead', 'row', 'kettlebell', 'thruster', 'burpee'],
    limit: 6,
  },
];

export type MatchResult<T extends ExerciseLike> = {
  matchedGroups: MuscleGroupKey[];
  exercises: T[];
};

export function matchExercisesByMuscleInput<T extends ExerciseLike>(
  query: string,
  allExercises: T[],
): MatchResult<T> {
  const q = query.trim().toLowerCase();
  if (!q || allExercises.length === 0) {
    return { matchedGroups: [], exercises: [] };
  }

  // Handle "upper body" explicitly across chest/back/shoulders/arms
  if (q.includes('upper body') || q === 'upper') {
    const groups: MuscleGroupKey[] = ['CHEST', 'BACK', 'SHOULDERS', 'ARMS'];
    const picks: T[] = [];
    for (const g of groups) {
      const items = allExercises.filter((e) => e.muscleGroup === g);
      picks.push(...items.slice(0, g === 'CHEST' || g === 'BACK' ? 2 : 1));
    }
    return { matchedGroups: groups, exercises: picks };
  }

  // Support comma / slash / "and" separated multi-muscle queries (e.g. "chest, triceps")
  const tokens = q
    .split(/[,/&+]+|\band\b/)
    .map((t) => t.trim())
    .filter(Boolean);

  const matchedGroups = new Set<MuscleGroupKey>();
  const scored = new Map<string, { ex: T; score: number }>();

  const bump = (ex: T, delta: number) => {
    const cur = scored.get(ex.id);
    if (cur) {
      cur.score += delta;
    } else {
      scored.set(ex.id, { ex, score: delta });
    }
  };

  let maxLimit = 5;

  for (const token of tokens) {
    let matchedRule = false;
    for (const rule of MUSCLE_KEYWORDS) {
      const hit = rule.keywords.some(
        (kw) => token.includes(kw) || kw.startsWith(token),
      );
      if (!hit) continue;

      matchedRule = true;
      if (rule.limit && rule.limit > maxLimit) maxLimit = rule.limit;
      for (const g of rule.groups) matchedGroups.add(g);

      for (const ex of allExercises) {
        const lowerName = ex.name.toLowerCase();
        const lowerDesc = (ex.description ?? '').toLowerCase();
        if (rule.groups.includes(ex.muscleGroup as MuscleGroupKey)) {
          let score = 10;
          if (rule.nameBoost?.some((b) => lowerName.includes(b))) score += 8;
          if (lowerName.includes(token)) score += 6;
          if (lowerDesc.includes(token)) score += 2;
          bump(ex, score);
        } else if (
          rule.nameBoost?.some((b) => lowerName.includes(b)) ||
          lowerName.includes(token)
        ) {
          bump(ex, 6);
        }
      }
    }

    // Fallback fuzzy text search on exercise name, muscle group & description
    if (!matchedRule) {
      for (const ex of allExercises) {
        const lowerName = ex.name.toLowerCase();
        const lowerGroup = ex.muscleGroup.toLowerCase().replace('_', ' ');
        const lowerDesc = (ex.description ?? '').toLowerCase();
        if (lowerGroup.includes(token)) {
          matchedGroups.add(ex.muscleGroup as MuscleGroupKey);
          bump(ex, 10);
        } else if (lowerName.includes(token)) {
          matchedGroups.add(ex.muscleGroup as MuscleGroupKey);
          bump(ex, 8);
        } else if (lowerDesc.includes(token)) {
          bump(ex, 3);
        }
      }
    }
  }

  const ranked = Array.from(scored.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxLimit)
    .map((entry) => entry.ex);

  return {
    matchedGroups: Array.from(matchedGroups),
    exercises: ranked,
  };
}
