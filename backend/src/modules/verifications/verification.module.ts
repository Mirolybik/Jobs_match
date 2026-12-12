import { Module } from '@nestjs/common';
import { CompaniesModule } from '../companies/company.module';
import { AdminVerificationController } from './admin-verification.controller';
import { CompanyVerificationController } from './company-verification.controller';
import { VerificationRepository } from './verification.repository';
import { VerificationService } from './verification.service';

@Module({
  imports: [CompaniesModule],
  controllers: [CompanyVerificationController, AdminVerificationController],
  providers: [VerificationService, VerificationRepository],
})
export class VerificationsModule {}
