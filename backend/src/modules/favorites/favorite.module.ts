import { Module } from '@nestjs/common';
import { CandidatesModule } from '../candidates/candidate.module';
import { VacanciesModule } from '../vacancies/vacancy.module';
import { FavoriteController } from './favorite.controller';
import { FavoriteRepository } from './favorite.repository';
import { FavoriteService } from './favorite.service';
import { VacancyFavoriteController } from './vacancy-favorite.controller';

@Module({
  imports: [CandidatesModule, VacanciesModule],
  controllers: [FavoriteController, VacancyFavoriteController],
  providers: [FavoriteService, FavoriteRepository],
})
export class FavoritesModule {}
