-- AlterTable
ALTER TABLE "User" ADD COLUMN     "currentStreak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastWorkoutDate" TIMESTAMP(3),
ADD COLUMN     "longestStreak" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PersonalWorkoutSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Freestyle Workout',
    "status" "SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "PersonalWorkoutSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalExerciseLog" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "exerciseNameSnapshot" TEXT NOT NULL,
    "setNumber" INTEGER NOT NULL,
    "weightKg" DECIMAL(6,2),
    "repsCompleted" INTEGER,
    "durationSeconds" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalExerciseLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PersonalWorkoutSession_userId_status_idx" ON "PersonalWorkoutSession"("userId", "status");

-- CreateIndex
CREATE INDEX "PersonalWorkoutSession_userId_startedAt_idx" ON "PersonalWorkoutSession"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "PersonalExerciseLog_sessionId_createdAt_idx" ON "PersonalExerciseLog"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "PersonalExerciseLog_exerciseId_idx" ON "PersonalExerciseLog"("exerciseId");

-- AddForeignKey
ALTER TABLE "PersonalWorkoutSession" ADD CONSTRAINT "PersonalWorkoutSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalExerciseLog" ADD CONSTRAINT "PersonalExerciseLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PersonalWorkoutSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalExerciseLog" ADD CONSTRAINT "PersonalExerciseLog_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
