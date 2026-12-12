import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuthenticatedUser } from '../../common/types/authenticated-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ReviewService } from './review.service';

@ApiTags('Отзывы')
@ApiBearerAuth()
@Controller('candidates')
export class CandidateReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Get('me/reviews')
  @Roles(Role.CANDIDATE)
  @ApiOperation({ summary: 'Отзывы, которые я получил как соискатель' })
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.reviews.listForMeCandidate(user.id, query);
  }

  @Get(':id/reviews')
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Отзывы о соискателе (работодатель или администратор)' })
  list(@Param('id', new ParseUUIDPipe()) id: string, @Query() query: PaginationQueryDto) {
    return this.reviews.listForCandidate(id, query);
  }
}
