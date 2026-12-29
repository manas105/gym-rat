import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { MuscleGroup, PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const GLOBAL_EXERCISES: {
  name: string;
  muscleGroup: MuscleGroup;
  description: string;
}[] = [
  // CHEST
  {
    name: 'Barbell Bench Press',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Lie flat with feet planted, retract shoulder blades, lower the bar to mid-chest under control, and press straight up.',
  },
  {
    name: 'Incline Dumbbell Press',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Set the bench to 30–45°, lower dumbbells beside your upper chest, and press upward without flaring elbows excessively.',
  },
  {
    name: 'Push-Up',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Keep a straight line from head to heels, brace your core, lower your chest near the floor, and push back to lockout.',
  },
  // BACK
  {
    name: 'Pull-Up',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Grip slightly wider than shoulder width, depress your shoulder blades, pull your chest toward the bar, and lower fully.',
  },
  {
    name: 'Barbell Bent-Over Row',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Hinge at the hips with a flat back, pull the bar toward your lower ribs squeezing your lats, then lower slowly.',
  },
  {
    name: 'Seated Cable Row',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Sit tall with a neutral spine, draw the handle to your lower abdomen, squeeze your upper back, and avoid swinging.',
  },
  // LEGS
  {
    name: 'Barbell Back Squat',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Brace your core, sit back and down until thighs are at least parallel with knees tracking over toes, then drive up.',
  },
  {
    name: 'Romanian Deadlift',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Keep a slight bend in the knees and hinge hips straight back while gliding the bar down your legs until hamstrings stretch.',
  },
  {
    name: 'Leg Press',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Place feet shoulder-width on the sled, lower until knees reach roughly 90° without lifting your hips, then press up.',
  },
  // SHOULDERS
  {
    name: 'Overhead Barbell Press',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Squeeze glutes and core, press the bar vertically from your upper chest past your face, and lock out over mid-foot.',
  },
  {
    name: 'Dumbbell Lateral Raise',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Keep a slight elbow bend and raise dumbbells out to shoulder height leading with your elbows, then lower slowly.',
  },
  // ARMS
  {
    name: 'Barbell Bicep Curl',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Pin elbows close to your sides, curl the bar up without leaning back, squeeze at the top, and lower with control.',
  },
  {
    name: 'Tricep Rope Pushdown',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Keep elbows tucked beside your ribs, extend forearms down and spread the rope slightly at the bottom.',
  },
  // CORE
  {
    name: 'Plank',
    muscleGroup: MuscleGroup.CORE,
    description:
      'Rest on forearms with elbows under shoulders, tighten glutes and abs to keep your body straight, and breathe steadily.',
  },
  {
    name: 'Hanging Leg Raise',
    muscleGroup: MuscleGroup.CORE,
    description:
      'Hang from a bar without swinging, tilt your pelvis upward to raise legs toward hip height or higher, and lower slowly.',
  },
];

async function main() {
  let created = 0;

  for (const exercise of GLOBAL_EXERCISES) {
    const existing = await prisma.exercise.findFirst({
      where: {
        gymId: null,
        name: exercise.name,
      },
      select: { id: true },
    });

    if (existing) {
      continue;
    }

    await prisma.exercise.create({
      data: {
        gymId: null,
        name: exercise.name,
        muscleGroup: exercise.muscleGroup,
        description: exercise.description,
      },
    });
    created += 1;
  }

  console.log(
    `Global exercises seed complete: created ${created}, skipped ${GLOBAL_EXERCISES.length - created}.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
