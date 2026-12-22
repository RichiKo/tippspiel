import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { RankingService } from './ranking.service';
import {
  ChampionshipAggregateStatisticsDto,
  PublicRanking,
  StandingsResponseDto,
  UserChampionshipStatisticsDto,
} from './ranking.service';
import { AuthGuard } from '../guards/auth.guard';
import { User } from '../user/decoratos/user.decorator';
import { UserEntity } from '../user/user.entity';

@Controller()
export class RankingController {
  constructor(private readonly rankingService: RankingService) {}

  @Get('rankings/championship/:championshipId')
  @UseGuards(AuthGuard)
  async findByChampionship(
    @Param('championshipId') championshipId: string,
    @User() user: UserEntity,
  ): Promise<PublicRanking[]> {
    return this.rankingService.findByChampionship(championshipId, user);
  }

  @Get('rankings/championship/:championshipId/standings')
  @UseGuards(AuthGuard)
  async getStandings(
    @Param('championshipId') championshipId: string,
    @User() user: UserEntity,
  ): Promise<StandingsResponseDto> {
    return this.rankingService.findStandingsByChampionship(
      championshipId,
      user,
    );
  }

  @Get('rankings/championship/:championshipId/statistics/me')
  @UseGuards(AuthGuard)
  async getMyStatistics(
    @Param('championshipId') championshipId: string,
    @User('id') userId: number,
  ): Promise<UserChampionshipStatisticsDto> {
    return this.rankingService.findUserStatisticsByChampionship(
      championshipId,
      userId,
    );
  }

  @Get('rankings/championship/:championshipId/statistics/championship')
  @UseGuards(AuthGuard)
  async getChampionshipStatistics(
    @Param('championshipId') championshipId: string,
    @User('id') userId: number,
  ): Promise<ChampionshipAggregateStatisticsDto> {
    return this.rankingService.findChampionshipStatisticsByChampionship(
      championshipId,
      userId,
    );
  }

  @Get('rankings/championship/:championshipId/statistics/round')
  @UseGuards(AuthGuard)
  async getRoundStatisticsLegacy(
    @Param('championshipId') championshipId: string,
    @User('id') userId: number,
  ): Promise<ChampionshipAggregateStatisticsDto> {
    return this.rankingService.findChampionshipStatisticsByChampionship(
      championshipId,
      userId,
    );
  }
}
