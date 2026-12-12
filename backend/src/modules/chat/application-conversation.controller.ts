import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ChatService } from './chat.service';

/** Открытие диалога по отклику: /applications/:id/conversation. */
@ApiTags('Чат')
@ApiBearerAuth()
@Roles(Role.CANDIDATE, Role.EMPLOYER)
@Controller('applications')
export class ApplicationConversationController {
  constructor(private readonly chat: ChatService) {}

  @Post(':id/conversation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Открыть или получить диалог по отклику',
    description: 'Создаёт диалог при первом обращении. Доступно участникам отклика.',
  })
  open(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.chat.openForApplication(user.id, id);
  }
}
