import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GymsModule } from './gyms/gyms.module';
import { MachinesModule } from './machines/machines.module';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { BranchesModule } from './branches/branches.module';
import { ExercisesModule } from './exercises/exercises.module';
import { WorkoutsModule } from './workouts/workouts.module';
import { SessionsModule } from './sessions/sessions.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditModule } from './audit/audit.module';
import { JobsModule } from './jobs/jobs.module';
import { MeModule } from './me/me.module';
import { OwnerModule } from './owner/owner.module';

@Module({
  imports: [GymsModule, MachinesModule, PrismaModule, UsersModule, BranchesModule, ExercisesModule, WorkoutsModule, SessionsModule, AuthModule, BillingModule, ScheduleModule.forRoot(), AuditModule, JobsModule, MeModule, OwnerModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
