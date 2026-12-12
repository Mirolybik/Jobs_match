import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/application.module';
import { CandidatesModule } from '../candidates/candidate.module';
import { CompaniesModule } from '../companies/company.module';
import { ApplicationReviewController } from './application-review.controller';
import { CandidateReviewController } from './candidate-review.controller';
import { CompanyReviewController } from './company-review.controller';
import { ReviewRepository } from './review.repository';
import { ReviewService } from './review.service';

@Module({
  imports: [ApplicationsModule, CandidatesModule, CompaniesModule],
  controllers: [
    ApplicationReviewController,
    CompanyReviewController,
    CandidateReviewController,
  ],
  providers: [ReviewService, ReviewRepository],
})
export class ReviewsModule {}
