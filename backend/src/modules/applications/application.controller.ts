import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApplicationStatus, Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ApplicationService } from './application.service';
import { ApplicationFilterQueryDto } from './dto/application.dto';

@ApiTags('Отклики')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationController {
  constructor(private readonly applicationService: ApplicationService) {}

  @Get('me')
  @Roles(Role.CANDIDATE)
  @ApiOperation({ summary: 'История моих откликов' })
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: ApplicationFilterQueryDto) {
    return this.applicationService.listMine(user.id, query);
  }

  @Get('inbox')
  @Roles(Role.EMPLOYER)
  @ApiOperation({ summary: 'Все отклики на вакансии компании' })
  inbox(@CurrentUser() user: AuthenticatedUser, @Query() query: ApplicationFilterQueryDto) {
    return this.applicationService.listForEmployer(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка отклика (участник или администратор)' })
  getById(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.getById(user.id, user.role, id);
  }

  @Get(':id/history')
  @ApiOperation({ summary: 'История статусов отклика' })
  getHistory(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.getHistory(user.id, user.role, id);
  }

  @Post(':id/withdraw')
  @Roles(Role.CANDIDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Отозвать отклик' })
  withdraw(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.withdraw(user.id, id);
  }

  @Post(':id/invite')
  @Roles(Role.EMPLOYER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Пригласить соискателя' })
  invite(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.decide(user.id, id, ApplicationStatus.INVITED);
  }

  @Post(':id/reject')
  @Roles(Role.EMPLOYER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Отказать соискателю' })
  reject(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.decide(user.id, id, ApplicationStatus.REJECTED);
  }

  @Post(':id/complete')
  @Roles(Role.EMPLOYER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Отметить работу выполненной',
    description: 'После этого обе стороны могут оставить отзыв.',
  })
  complete(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.applicationService.complete(user.id, id);
  }
}
