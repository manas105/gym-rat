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
  // CHEST (7)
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
  {
    name: 'Dumbbell Chest Fly',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Maintain a soft bend in your elbows, open arms wide until you feel a chest stretch, and hug the weights back together.',
  },
  {
    name: 'Cable Crossover',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Step forward with a slight lean, sweep handles down and across your chest, squeeze for one second, and return slowly.',
  },
  {
    name: 'Decline Barbell Press',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Anchor legs securely, lower the bar cleanly to the lower chest line, and drive upward focusing on lower pec tension.',
  },
  {
    name: 'Machine Chest Press',
    muscleGroup: MuscleGroup.CHEST,
    description:
      'Adjust seat height so handles align with mid-chest, keep shoulders pinned back, and press smoothly without locking hard.',
  },

  // BACK (7)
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
  {
    name: 'Lat Pulldown',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Grip outside shoulder width, lean back slightly, drive elbows down toward your sides until the bar meets your upper chest.',
  },
  {
    name: 'One-Arm Dumbbell Row',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Brace one hand and knee on a bench, pull the dumbbell toward your hip pocket keeping your elbow tight, and lower fully.',
  },
  {
    name: 'Face Pull',
    muscleGroup: MuscleGroup.BACK,
    description:
      'Pull a rope attachment toward your forehead with elbows high, externally rotate shoulders at the finish, and control back.',
  },
  {
    name: 'Straight-Arm Pulldown',
    muscleGroup: MuscleGroup.BACK,
    description:
      'With arms nearly straight, sweep the bar from eye level down to your thighs using your lats while keeping torso steady.',
  },

  // LEGS (7)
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
  {
    name: 'Walking Dumbbell Lunge',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Step forward smoothly, lower back knee near the floor keeping torso tall, and drive through the front heel into the next step.',
  },
  {
    name: 'Bulgarian Split Squat',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Elevate your rear foot on a bench, drop hips straight down with front knee aligned, and drive up through mid-foot.',
  },
  {
    name: 'Leg Extension',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Align knees with the machine pivot, extend legs smoothly to full quad squeeze at the top, and lower slowly.',
  },
  {
    name: 'Seated Leg Curl',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Secure the thigh pad snugly, curl heels smoothly beneath you squeezing hamstrings, and resist the return phase.',
  },
  {
    name: 'Standing Calf Raise',
    muscleGroup: MuscleGroup.LEGS,
    description:
      'Pause briefly in the bottom stretch on the step, then rise fully onto the balls of your feet and hold for a beat.',
  },

  // SHOULDERS (6)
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
  {
    name: 'Arnold Press',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Start with palms facing you at chin level, rotate wrists outward as you press overhead, and reverse smoothly on the way down.',
  },
  {
    name: 'Seated Dumbbell Shoulder Press',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Brace upper back on an upright bench, press dumbbells overhead without overarching your lower back, and lower to ear level.',
  },
  {
    name: 'Rear Delt Reverse Fly',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Hinge forward or use a chest-supported bench, lift dumbbells wide squeezing the rear delts, and control the descent.',
  },
  {
    name: 'Cable Lateral Raise',
    muscleGroup: MuscleGroup.SHOULDERS,
    description:
      'Stand beside a low pulley, sweep your working arm out to shoulder height keeping steady tension across the entire range.',
  },

  // ARMS (6)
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
  {
    name: 'Dumbbell Hammer Curl',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Hold dumbbells with neutral palms facing each other, curl smoothly to shoulder height targeting biceps and forearms.',
  },
  {
    name: 'Incline Dumbbell Curl',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Sit back on a 45° bench letting arms hang straight down, curl up keeping elbows still for a deep bicep stretch.',
  },
  {
    name: 'Overhead Tricep Extension',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Keep elbows pointing upward beside your head, lower the weight smoothly behind your neck, and extend fully upward.',
  },
  {
    name: 'Skull Crusher (EZ Bar)',
    muscleGroup: MuscleGroup.ARMS,
    description:
      'Lie flat with arms vertical, hinge strictly at the elbows to lower the bar near your forehead, and press back up.',
  },

  // CORE (5)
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
  {
    name: 'Cable Crunch',
    muscleGroup: MuscleGroup.CORE,
    description:
      'Kneel below a high pulley holding the rope beside your head, curl ribs down toward your hips without pulling with arms.',
  },
  {
    name: 'Russian Twist',
    muscleGroup: MuscleGroup.CORE,
    description:
      'Lean back slightly with a neutral spine, rotate torso steadily side-to-side touching the weight gently beside each hip.',
  },
  {
    name: 'Ab Wheel Rollout',
    muscleGroup: MuscleGroup.CORE,
    description:
      'Keep glutes squeezed and hips tucked, roll out smoothly only as far as your lower back stays flat, then pull back.',
  },

  // CARDIO (4)
  {
    name: 'Treadmill Incline Walk',
    muscleGroup: MuscleGroup.CARDIO,
    description:
      'Set a steep incline with a brisk steady pace, stand tall without gripping handrails, and maintain smooth breathing.',
  },
  {
    name: 'Rowing Machine Sprint',
    muscleGroup: MuscleGroup.CARDIO,
    description:
      'Drive powerfully with legs first, hinge back slightly, then pull the handle to lower ribs; reverse smoothly on recovery.',
  },
  {
    name: 'Assault Bike Intervals',
    muscleGroup: MuscleGroup.CARDIO,
    description:
      'Alternate short all-out bursts using both arms and legs with easy recovery pedaling to build conditioning.',
  },
  {
    name: 'Jump Rope',
    muscleGroup: MuscleGroup.CARDIO,
    description:
      'Stay light on the balls of your feet, spin the rope strictly from your wrists, and keep jumps low and rhythmic.',
  },

  // FULL_BODY (4)
  {
    name: 'Conventional Deadlift',
    muscleGroup: MuscleGroup.FULL_BODY,
    description:
      'Set the bar over mid-foot, brace your lats and core with a flat spine, push the floor away, and stand tall to lockout.',
  },
  {
    name: 'Kettlebell Swing',
    muscleGroup: MuscleGroup.FULL_BODY,
    description:
      'Hinge hips back sharply and snap them forward powerfully to float the kettlebell to chest height with relaxed arms.',
  },
  {
    name: 'Thruster',
    muscleGroup: MuscleGroup.FULL_BODY,
    description:
      'Perform a front squat and use the upward drive smoothly to press the weight straight overhead in one fluid rep.',
  },
  {
    name: 'Burpee',
    muscleGroup: MuscleGroup.FULL_BODY,
    description:
      'Drop hands to the floor, kick feet back to a crisp plank/push-up, snap feet back under you, and jump vertically.',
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
