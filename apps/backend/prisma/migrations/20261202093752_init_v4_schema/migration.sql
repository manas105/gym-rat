-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "MembershipAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');

-- CreateEnum
CREATE TYPE "GymRole" AS ENUM ('OWNER', 'MANAGER', 'TRAINER');

-- CreateEnum
CREATE TYPE "GymOperationalStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SubscriptionTier" AS ENUM ('BASIC', 'PRO', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "MachineStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'RETIRED');

-- CreateEnum
CREATE TYPE "MuscleGroup" AS ENUM ('CHEST', 'BACK', 'LEGS', 'SHOULDERS', 'ARMS', 'CORE', 'CARDIO', 'FULL_BODY');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "MemberMembershipStatus" AS ENUM ('ACTIVE', 'FROZEN', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FeeStatus" AS ENUM ('PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('MANUAL', 'RAZORPAY', 'STRIPE');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD', 'NET_BANKING', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "PaymentTransactionStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('USER', 'SYSTEM', 'WEBHOOK');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "avatarUrl" TEXT,
    "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "emailVerifiedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GymMembership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "status" "MembershipAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GymMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GymMembershipRole" (
    "id" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "role" "GymRole" NOT NULL,
    "branchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GymMembershipRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "branchId" TEXT,
    "email" TEXT NOT NULL,
    "role" "GymRole" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gym" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "logoUrl" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "operationalStatus" "GymOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Gym_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainerProfile" (
    "id" TEXT NOT NULL,
    "gymMembershipId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "specialization" TEXT,
    "bio" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainerBranchAssignment" (
    "id" TEXT NOT NULL,
    "gymMembershipId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainerBranchAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberProfile" (
    "id" TEXT NOT NULL,
    "gymMembershipId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "assignedTrainerAssignmentId" TEXT,
    "fitnessGoal" TEXT,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "longestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastWorkoutDate" DATE,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Machine" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "muscleGroup" "MuscleGroup" NOT NULL,
    "status" "MachineStatus" NOT NULL DEFAULT 'ACTIVE',
    "qrToken" TEXT NOT NULL,
    "guideVideoUrl" TEXT,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Machine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MachineMaintenance" (
    "id" TEXT NOT NULL,
    "machineId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "issue" TEXT NOT NULL,
    "notes" TEXT,
    "reportedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MachineMaintenance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "gymId" TEXT,
    "name" TEXT NOT NULL,
    "muscleGroup" "MuscleGroup" NOT NULL,
    "description" TEXT,
    "guideVideoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutPlan" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "memberId" TEXT,
    "trainerAssignmentId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isTemplate" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkoutPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutPlanRevision" (
    "id" TEXT NOT NULL,
    "workoutPlanId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkoutPlanRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutDay" (
    "id" TEXT NOT NULL,
    "planRevisionId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "dayOrder" INTEGER NOT NULL,

    CONSTRAINT "WorkoutDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutExercise" (
    "id" TEXT NOT NULL,
    "workoutDayId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "primaryMachineId" TEXT,
    "sets" INTEGER NOT NULL,
    "minReps" INTEGER,
    "maxReps" INTEGER,
    "targetDurationSeconds" INTEGER,
    "restSeconds" INTEGER NOT NULL DEFAULT 60,
    "order" INTEGER NOT NULL,

    CONSTRAINT "WorkoutExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutExerciseAlternativeMachine" (
    "id" TEXT NOT NULL,
    "workoutExerciseId" TEXT NOT NULL,
    "machineId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "WorkoutExerciseAlternativeMachine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutSession" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "planRevisionId" TEXT,
    "workoutDayId" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkoutSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MachineUsage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "machineId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MachineUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseLog" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "workoutExerciseId" TEXT,
    "exerciseId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "exerciseNameSnapshot" TEXT NOT NULL,
    "machineNameSnapshot" TEXT,
    "setNumber" INTEGER NOT NULL,
    "weightKg" DECIMAL(6,2),
    "repsCompleted" INTEGER,
    "durationSeconds" INTEGER,
    "distanceMeters" INTEGER,
    "loggedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceCounter" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InvoiceCounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipPlan" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "durationDays" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MembershipPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberMembership" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "status" "MemberMembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipFreeze" (
    "id" TEXT NOT NULL,
    "memberMembershipId" TEXT NOT NULL,
    "startedAt" DATE NOT NULL,
    "endedAt" DATE,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MembershipFreeze_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberFee" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "memberMembershipId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "amountDue" DECIMAL(12,2) NOT NULL,
    "amountPaid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "FeeStatus" NOT NULL DEFAULT 'PENDING',
    "dueDate" DATE NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberFee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "memberFeeId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "gateway" "PaymentGateway" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "providerPaymentId" TEXT,
    "idempotencyKey" TEXT,
    "status" "PaymentTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "recordedById" TEXT,
    "updatedById" TEXT,
    "succeededAt" TIMESTAMP(3),
    "paymentDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Refund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "providerRefundId" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "processedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaasInvoiceCounter" (
    "id" TEXT NOT NULL,
    "financialYear" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SaasInvoiceCounter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GymSubscription" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "tier" "SubscriptionTier" NOT NULL DEFAULT 'BASIC',
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "price" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "maxBranches" INTEGER NOT NULL DEFAULT 1,
    "maxMembers" INTEGER NOT NULL DEFAULT 200,
    "billingGateway" "PaymentGateway",
    "externalSubscriptionId" TEXT,
    "autoRenew" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "trialEndsAt" TIMESTAMP(3),
    "nextBillingAt" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GymSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionInvoice" (
    "id" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "amountDue" DECIMAL(12,2) NOT NULL,
    "amountPaid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "FeeStatus" NOT NULL DEFAULT 'PENDING',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" DATE NOT NULL,
    "paidAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPayment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "gateway" "PaymentGateway" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "providerPaymentId" TEXT,
    "idempotencyKey" TEXT,
    "status" "PaymentTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionRefund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "providerRefundId" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'PENDING',
    "processedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionRefund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "gymId" TEXT,
    "actorType" "AuditActorType" NOT NULL DEFAULT 'USER',
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GymMembership_userId_idx" ON "GymMembership"("userId");

-- CreateIndex
CREATE INDEX "GymMembership_gymId_status_idx" ON "GymMembership"("gymId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "GymMembership_id_gymId_key" ON "GymMembership"("id", "gymId");

-- CreateIndex
CREATE INDEX "GymMembershipRole_branchId_idx" ON "GymMembershipRole"("branchId");

-- CreateIndex
CREATE INDEX "GymMembershipRole_gymId_role_idx" ON "GymMembershipRole"("gymId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "GymMembershipRole_membershipId_role_branchId_key" ON "GymMembershipRole"("membershipId", "role", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_gymId_email_idx" ON "Invitation"("gymId", "email");

-- CreateIndex
CREATE INDEX "Invitation_branchId_idx" ON "Invitation"("branchId");

-- CreateIndex
CREATE INDEX "Invitation_expiresAt_idx" ON "Invitation"("expiresAt");

-- CreateIndex
CREATE INDEX "Branch_gymId_idx" ON "Branch"("gymId");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_id_gymId_key" ON "Branch"("id", "gymId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerProfile_gymMembershipId_key" ON "TrainerProfile"("gymMembershipId");

-- CreateIndex
CREATE INDEX "TrainerProfile_gymId_idx" ON "TrainerProfile"("gymId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerProfile_gymMembershipId_gymId_key" ON "TrainerProfile"("gymMembershipId", "gymId");

-- CreateIndex
CREATE INDEX "TrainerBranchAssignment_gymMembershipId_idx" ON "TrainerBranchAssignment"("gymMembershipId");

-- CreateIndex
CREATE INDEX "TrainerBranchAssignment_gymId_idx" ON "TrainerBranchAssignment"("gymId");

-- CreateIndex
CREATE INDEX "TrainerBranchAssignment_branchId_isActive_idx" ON "TrainerBranchAssignment"("branchId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerBranchAssignment_gymMembershipId_branchId_key" ON "TrainerBranchAssignment"("gymMembershipId", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerBranchAssignment_id_branchId_key" ON "TrainerBranchAssignment"("id", "branchId");

-- CreateIndex
CREATE INDEX "MemberProfile_gymMembershipId_idx" ON "MemberProfile"("gymMembershipId");

-- CreateIndex
CREATE INDEX "MemberProfile_gymId_idx" ON "MemberProfile"("gymId");

-- CreateIndex
CREATE INDEX "MemberProfile_branchId_idx" ON "MemberProfile"("branchId");

-- CreateIndex
CREATE INDEX "MemberProfile_assignedTrainerAssignmentId_idx" ON "MemberProfile"("assignedTrainerAssignmentId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberProfile_id_branchId_key" ON "MemberProfile"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_qrToken_key" ON "Machine"("qrToken");

-- CreateIndex
CREATE INDEX "Machine_branchId_status_idx" ON "Machine"("branchId", "status");

-- CreateIndex
CREATE INDEX "Machine_branchId_muscleGroup_idx" ON "Machine"("branchId", "muscleGroup");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_id_branchId_key" ON "Machine"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Machine_branchId_name_key" ON "Machine"("branchId", "name");

-- CreateIndex
CREATE INDEX "MachineMaintenance_machineId_resolvedAt_idx" ON "MachineMaintenance"("machineId", "resolvedAt");

-- CreateIndex
CREATE INDEX "MachineMaintenance_reportedAt_idx" ON "MachineMaintenance"("reportedAt");

-- CreateIndex
CREATE INDEX "Exercise_gymId_muscleGroup_idx" ON "Exercise"("gymId", "muscleGroup");

-- CreateIndex
CREATE INDEX "WorkoutPlan_memberId_isActive_idx" ON "WorkoutPlan"("memberId", "isActive");

-- CreateIndex
CREATE INDEX "WorkoutPlan_trainerAssignmentId_branchId_idx" ON "WorkoutPlan"("trainerAssignmentId", "branchId");

-- CreateIndex
CREATE INDEX "WorkoutPlan_branchId_isTemplate_idx" ON "WorkoutPlan"("branchId", "isTemplate");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlan_id_branchId_gymId_key" ON "WorkoutPlan"("id", "branchId", "gymId");

-- CreateIndex
CREATE INDEX "WorkoutPlanRevision_createdById_idx" ON "WorkoutPlanRevision"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlanRevision_workoutPlanId_version_key" ON "WorkoutPlanRevision"("workoutPlanId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlanRevision_id_branchId_key" ON "WorkoutPlanRevision"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlanRevision_id_branchId_gymId_key" ON "WorkoutPlanRevision"("id", "branchId", "gymId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutDay_planRevisionId_dayOrder_key" ON "WorkoutDay"("planRevisionId", "dayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutDay_id_branchId_gymId_key" ON "WorkoutDay"("id", "branchId", "gymId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutDay_id_planRevisionId_branchId_key" ON "WorkoutDay"("id", "planRevisionId", "branchId");

-- CreateIndex
CREATE INDEX "WorkoutExercise_primaryMachineId_idx" ON "WorkoutExercise"("primaryMachineId");

-- CreateIndex
CREATE INDEX "WorkoutExercise_exerciseId_idx" ON "WorkoutExercise"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutExercise_workoutDayId_order_key" ON "WorkoutExercise"("workoutDayId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutExercise_id_branchId_key" ON "WorkoutExercise"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutExercise_id_exerciseId_branchId_key" ON "WorkoutExercise"("id", "exerciseId", "branchId");

-- CreateIndex
CREATE INDEX "WorkoutExerciseAlternativeMachine_machineId_idx" ON "WorkoutExerciseAlternativeMachine"("machineId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutExerciseAlternativeMachine_workoutExerciseId_machine_key" ON "WorkoutExerciseAlternativeMachine"("workoutExerciseId", "machineId");

-- CreateIndex
CREATE INDEX "WorkoutSession_branchId_status_idx" ON "WorkoutSession"("branchId", "status");

-- CreateIndex
CREATE INDEX "WorkoutSession_memberId_startedAt_idx" ON "WorkoutSession"("memberId", "startedAt");

-- CreateIndex
CREATE INDEX "WorkoutSession_planRevisionId_idx" ON "WorkoutSession"("planRevisionId");

-- CreateIndex
CREATE INDEX "WorkoutSession_workoutDayId_idx" ON "WorkoutSession"("workoutDayId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutSession_id_branchId_key" ON "WorkoutSession"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutSession_id_branchId_gymId_key" ON "WorkoutSession"("id", "branchId", "gymId");

-- CreateIndex
CREATE INDEX "MachineUsage_machineId_endedAt_idx" ON "MachineUsage"("machineId", "endedAt");

-- CreateIndex
CREATE INDEX "MachineUsage_branchId_endedAt_idx" ON "MachineUsage"("branchId", "endedAt");

-- CreateIndex
CREATE INDEX "MachineUsage_sessionId_branchId_idx" ON "MachineUsage"("sessionId", "branchId");

-- CreateIndex
CREATE INDEX "ExerciseLog_sessionId_idx" ON "ExerciseLog"("sessionId");

-- CreateIndex
CREATE INDEX "ExerciseLog_workoutExerciseId_idx" ON "ExerciseLog"("workoutExerciseId");

-- CreateIndex
CREATE INDEX "ExerciseLog_exerciseId_idx" ON "ExerciseLog"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "InvoiceCounter_gymId_financialYear_key" ON "InvoiceCounter"("gymId", "financialYear");

-- CreateIndex
CREATE INDEX "MembershipPlan_branchId_isActive_idx" ON "MembershipPlan"("branchId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MembershipPlan_id_branchId_key" ON "MembershipPlan"("id", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "MembershipPlan_branchId_name_key" ON "MembershipPlan"("branchId", "name");

-- CreateIndex
CREATE INDEX "MemberMembership_memberId_status_idx" ON "MemberMembership"("memberId", "status");

-- CreateIndex
CREATE INDEX "MemberMembership_branchId_endDate_idx" ON "MemberMembership"("branchId", "endDate");

-- CreateIndex
CREATE INDEX "MemberMembership_planId_branchId_idx" ON "MemberMembership"("planId", "branchId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberMembership_id_memberId_branchId_key" ON "MemberMembership"("id", "memberId", "branchId");

-- CreateIndex
CREATE INDEX "MembershipFreeze_memberMembershipId_idx" ON "MembershipFreeze"("memberMembershipId");

-- CreateIndex
CREATE INDEX "MemberFee_memberMembershipId_idx" ON "MemberFee"("memberMembershipId");

-- CreateIndex
CREATE INDEX "MemberFee_memberId_createdAt_idx" ON "MemberFee"("memberId", "createdAt");

-- CreateIndex
CREATE INDEX "MemberFee_branchId_status_idx" ON "MemberFee"("branchId", "status");

-- CreateIndex
CREATE INDEX "MemberFee_branchId_dueDate_idx" ON "MemberFee"("branchId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "MemberFee_gymId_invoiceNumber_key" ON "MemberFee"("gymId", "invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_memberFeeId_paymentDate_idx" ON "Payment"("memberFeeId", "paymentDate");

-- CreateIndex
CREATE INDEX "Payment_recordedById_idx" ON "Payment"("recordedById");

-- CreateIndex
CREATE INDEX "Payment_paymentDate_idx" ON "Payment"("paymentDate");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_gateway_providerPaymentId_key" ON "Payment"("gateway", "providerPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_providerRefundId_key" ON "Refund"("providerRefundId");

-- CreateIndex
CREATE INDEX "Refund_paymentId_idx" ON "Refund"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "SaasInvoiceCounter_financialYear_key" ON "SaasInvoiceCounter"("financialYear");

-- CreateIndex
CREATE UNIQUE INDEX "GymSubscription_externalSubscriptionId_key" ON "GymSubscription"("externalSubscriptionId");

-- CreateIndex
CREATE INDEX "GymSubscription_gymId_status_idx" ON "GymSubscription"("gymId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "GymSubscription_id_gymId_key" ON "GymSubscription"("id", "gymId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionInvoice_invoiceNumber_key" ON "SubscriptionInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "SubscriptionInvoice_gymId_status_idx" ON "SubscriptionInvoice"("gymId", "status");

-- CreateIndex
CREATE INDEX "SubscriptionInvoice_subscriptionId_status_idx" ON "SubscriptionInvoice"("subscriptionId", "status");

-- CreateIndex
CREATE INDEX "SubscriptionInvoice_dueDate_idx" ON "SubscriptionInvoice"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_idempotencyKey_key" ON "SubscriptionPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SubscriptionPayment_invoiceId_idx" ON "SubscriptionPayment"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_gateway_providerPaymentId_key" ON "SubscriptionPayment"("gateway", "providerPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionRefund_providerRefundId_key" ON "SubscriptionRefund"("providerRefundId");

-- CreateIndex
CREATE INDEX "SubscriptionRefund_paymentId_idx" ON "SubscriptionRefund"("paymentId");

-- CreateIndex
CREATE INDEX "AuditLog_gymId_createdAt_idx" ON "AuditLog"("gymId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "GymMembership" ADD CONSTRAINT "GymMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GymMembership" ADD CONSTRAINT "GymMembership_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GymMembershipRole" ADD CONSTRAINT "GymMembershipRole_membershipId_gymId_fkey" FOREIGN KEY ("membershipId", "gymId") REFERENCES "GymMembership"("id", "gymId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GymMembershipRole" ADD CONSTRAINT "GymMembershipRole_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerProfile" ADD CONSTRAINT "TrainerProfile_gymMembershipId_gymId_fkey" FOREIGN KEY ("gymMembershipId", "gymId") REFERENCES "GymMembership"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerBranchAssignment" ADD CONSTRAINT "TrainerBranchAssignment_gymMembershipId_gymId_fkey" FOREIGN KEY ("gymMembershipId", "gymId") REFERENCES "GymMembership"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainerBranchAssignment" ADD CONSTRAINT "TrainerBranchAssignment_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberProfile" ADD CONSTRAINT "MemberProfile_gymMembershipId_gymId_fkey" FOREIGN KEY ("gymMembershipId", "gymId") REFERENCES "GymMembership"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberProfile" ADD CONSTRAINT "MemberProfile_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberProfile" ADD CONSTRAINT "MemberProfile_assignedTrainerAssignmentId_fkey" FOREIGN KEY ("assignedTrainerAssignmentId") REFERENCES "TrainerBranchAssignment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Machine" ADD CONSTRAINT "Machine_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MachineMaintenance" ADD CONSTRAINT "MachineMaintenance_machineId_branchId_fkey" FOREIGN KEY ("machineId", "branchId") REFERENCES "Machine"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlan" ADD CONSTRAINT "WorkoutPlan_trainerAssignmentId_branchId_fkey" FOREIGN KEY ("trainerAssignmentId", "branchId") REFERENCES "TrainerBranchAssignment"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanRevision" ADD CONSTRAINT "WorkoutPlanRevision_workoutPlanId_branchId_gymId_fkey" FOREIGN KEY ("workoutPlanId", "branchId", "gymId") REFERENCES "WorkoutPlan"("id", "branchId", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanRevision" ADD CONSTRAINT "WorkoutPlanRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutDay" ADD CONSTRAINT "WorkoutDay_planRevisionId_branchId_gymId_fkey" FOREIGN KEY ("planRevisionId", "branchId", "gymId") REFERENCES "WorkoutPlanRevision"("id", "branchId", "gymId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_workoutDayId_branchId_gymId_fkey" FOREIGN KEY ("workoutDayId", "branchId", "gymId") REFERENCES "WorkoutDay"("id", "branchId", "gymId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_primaryMachineId_fkey" FOREIGN KEY ("primaryMachineId") REFERENCES "Machine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExerciseAlternativeMachine" ADD CONSTRAINT "WorkoutExerciseAlternativeMachine_workoutExerciseId_branch_fkey" FOREIGN KEY ("workoutExerciseId", "branchId") REFERENCES "WorkoutExercise"("id", "branchId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExerciseAlternativeMachine" ADD CONSTRAINT "WorkoutExerciseAlternativeMachine_machineId_branchId_fkey" FOREIGN KEY ("machineId", "branchId") REFERENCES "Machine"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSession" ADD CONSTRAINT "WorkoutSession_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSession" ADD CONSTRAINT "WorkoutSession_memberId_branchId_fkey" FOREIGN KEY ("memberId", "branchId") REFERENCES "MemberProfile"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSession" ADD CONSTRAINT "WorkoutSession_planRevisionId_fkey" FOREIGN KEY ("planRevisionId") REFERENCES "WorkoutPlanRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSession" ADD CONSTRAINT "WorkoutSession_workoutDayId_fkey" FOREIGN KEY ("workoutDayId") REFERENCES "WorkoutDay"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MachineUsage" ADD CONSTRAINT "MachineUsage_sessionId_branchId_fkey" FOREIGN KEY ("sessionId", "branchId") REFERENCES "WorkoutSession"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MachineUsage" ADD CONSTRAINT "MachineUsage_machineId_branchId_fkey" FOREIGN KEY ("machineId", "branchId") REFERENCES "Machine"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLog" ADD CONSTRAINT "ExerciseLog_sessionId_branchId_gymId_fkey" FOREIGN KEY ("sessionId", "branchId", "gymId") REFERENCES "WorkoutSession"("id", "branchId", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLog" ADD CONSTRAINT "ExerciseLog_workoutExerciseId_fkey" FOREIGN KEY ("workoutExerciseId") REFERENCES "WorkoutExercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseLog" ADD CONSTRAINT "ExerciseLog_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceCounter" ADD CONSTRAINT "InvoiceCounter_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPlan" ADD CONSTRAINT "MembershipPlan_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberMembership" ADD CONSTRAINT "MemberMembership_memberId_branchId_fkey" FOREIGN KEY ("memberId", "branchId") REFERENCES "MemberProfile"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberMembership" ADD CONSTRAINT "MemberMembership_planId_branchId_fkey" FOREIGN KEY ("planId", "branchId") REFERENCES "MembershipPlan"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipFreeze" ADD CONSTRAINT "MembershipFreeze_memberMembershipId_fkey" FOREIGN KEY ("memberMembershipId") REFERENCES "MemberMembership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberFee" ADD CONSTRAINT "MemberFee_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberFee" ADD CONSTRAINT "MemberFee_branchId_gymId_fkey" FOREIGN KEY ("branchId", "gymId") REFERENCES "Branch"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberFee" ADD CONSTRAINT "MemberFee_memberMembershipId_memberId_branchId_fkey" FOREIGN KEY ("memberMembershipId", "memberId", "branchId") REFERENCES "MemberMembership"("id", "memberId", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberFee" ADD CONSTRAINT "MemberFee_memberId_branchId_fkey" FOREIGN KEY ("memberId", "branchId") REFERENCES "MemberProfile"("id", "branchId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_memberFeeId_fkey" FOREIGN KEY ("memberFeeId") REFERENCES "MemberFee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GymSubscription" ADD CONSTRAINT "GymSubscription_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionInvoice" ADD CONSTRAINT "SubscriptionInvoice_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionInvoice" ADD CONSTRAINT "SubscriptionInvoice_subscriptionId_gymId_fkey" FOREIGN KEY ("subscriptionId", "gymId") REFERENCES "GymSubscription"("id", "gymId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SubscriptionInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionRefund" ADD CONSTRAINT "SubscriptionRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "SubscriptionPayment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionRefund" ADD CONSTRAINT "SubscriptionRefund_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
