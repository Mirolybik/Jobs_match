import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CreateReviewDto } from './dto/review.dto';
import { ReviewService } from './review.service';

@ApiTags('Отзывы')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Post(':id/reviews')
  @Roles(Role.CANDIDATE, Role.EMPLOYER)
  @ApiOperation({
    summary: 'Оставить отзыв по завершённой работе',
    description: 'Доступно обеим сторонам после перевода отклика в статус COMPLETED. Один отзыв от каждой стороны.',
  })
  create(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviews.create(user.id, user.role, id, dto);
  }

  @Get(':id/reviews')
  @Roles(Role.CANDIDATE, Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Отзывы по отклику (участник или администратор)' })
  list(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.reviews.listForApplication(user.id, user.role, id);
  }
}
