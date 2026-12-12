import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ReviewVerificationDto, VerificationQueryDto } from './dto/verification.dto';
import { VerificationService } from './verification.service';

@ApiTags('Администратор: верификация')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin/verifications')
export class AdminVerificationController {
  constructor(private readonly verifications: VerificationService) {}

  @Get()
  @ApiOperation({ summary: 'Заявки на верификацию компаний' })
  list(@Query() query: VerificationQueryDto) {
    return this.verifications.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Карточка заявки на верификацию' })
  get(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.verifications.getById(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Подтвердить или отклонить верификацию' })
  review(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ReviewVerificationDto,
  ) {
    return this.verifications.review(user.id, id, dto);
  }
}
