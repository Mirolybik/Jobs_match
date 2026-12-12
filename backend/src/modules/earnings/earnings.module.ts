import { Module } from '@nestjs/common';
import { CandidatesModule } from '../candidates/candidate.module';
import { EarningsController } from './earnings.controller';
import { EarningsRepository } from './earnings.repository';
import { EarningsService } from './earnings.service';

@Module({
  imports: [CandidatesModule],
  controllers: [EarningsController],
  providers: [EarningsService, EarningsRepository],
})
export class EarningsModule {}
