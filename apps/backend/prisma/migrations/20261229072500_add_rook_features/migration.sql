-- AlterTable
ALTER TABLE "User" ADD COLUMN     "defaultRestSeconds" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "fitnessGoal" TEXT,
ADD COLUMN     "weeklyGoalDays" INTEGER NOT NULL DEFAULT 4,
ADD COLUMN     "weightUnit" TEXT NOT NULL DEFAULT 'kg';

-- AlterTable
ALTER TABLE "PersonalExerciseLog" ADD COLUMN     "rpe" INTEGER,
ADD COLUMN     "setType" TEXT NOT NULL DEFAULT 'WORKING';

-- CreateTable
CREATE TABLE "PersonalRoutine" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonalRoutine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalRoutineExercise" (
    "id" TEXT NOT NULL,
    "routineId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "targetSets" INTEGER NOT NULL DEFAULT 3,
    "targetReps" INTEGER,
    "restSeconds" INTEGER NOT NULL DEFAULT 60,
    "order" INTEGER NOT NULL,

    CONSTRAINT "PersonalRoutineExercise_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalRoutine_userId_createdAt_idx" ON "PersonalRoutine"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PersonalRoutineExercise_routineId_idx" ON "PersonalRoutineExercise"("routineId");

-- CreateIndex
CREATE INDEX "PersonalRoutineExercise_exerciseId_idx" ON "PersonalRoutineExercise"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "PersonalRoutineExercise_routineId_order_key" ON "PersonalRoutineExercise"("routineId", "order");

-- AddForeignKey
ALTER TABLE "PersonalRoutine" ADD CONSTRAINT "PersonalRoutine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRoutineExercise" ADD CONSTRAINT "PersonalRoutineExercise_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "PersonalRoutine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalRoutineExercise" ADD CONSTRAINT "PersonalRoutineExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

