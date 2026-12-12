import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { SubmitVerificationDto } from './dto/verification.dto';
import { VerificationService } from './verification.service';

@ApiTags('Верификация')
@ApiBearerAuth()
@Roles(Role.EMPLOYER)
@Controller('companies')
export class CompanyVerificationController {
  constructor(private readonly verifications: VerificationService) {}

  @Get('me/verification')
  @ApiOperation({ summary: 'Статус верификации компании и последняя заявка' })
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.verifications.getMine(user.id);
  }

  @Post('me/verification')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Подать заявку на верификацию',
    description: 'Повторная подача доступна после отклонения заявки.',
  })
  submit(@CurrentUser() user: AuthenticatedUser, @Body() dto: SubmitVerificationDto) {
    return this.verifications.submit(user.id, dto);
  }
}
