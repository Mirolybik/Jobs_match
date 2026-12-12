import { Module } from '@nestjs/common';
import { ApplicationsModule } from '../applications/application.module';
import { CandidatesModule } from '../candidates/candidate.module';
import { CompaniesModule } from '../companies/company.module';
import { ApplicationConversationController } from './application-conversation.controller';
import { ChatRepository } from './chat.repository';
import { ChatService } from './chat.service';
import { ConversationController } from './conversation.controller';

@Module({
  imports: [ApplicationsModule, CandidatesModule, CompaniesModule],
  controllers: [ConversationController, ApplicationConversationController],
  providers: [ChatService, ChatRepository],
})
export class ChatModule {}
