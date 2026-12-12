import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/application.module';
import { AdminDisputeController } from './admin-dispute.controller';
import { DisputeController } from './dispute.controller';
import { DisputeRepository } from './dispute.repository';
import { DisputeService } from './dispute.service';

@Module({
  imports: [ApplicationsModule],
  controllers: [DisputeController, AdminDisputeController],
  providers: [DisputeService, DisputeRepository],
})
export class DisputesModule {}
