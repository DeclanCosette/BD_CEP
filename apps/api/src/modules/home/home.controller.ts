import { Controller, Get } from '@nestjs/common';
import type { HomeSummary } from '@bd/shared';
import { CurrentUser, Permissions } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { HomeService } from './home.service';

@Controller('home')
export class HomeController {
  constructor(private readonly home: HomeService) {}

  @Get('summary')
  @Permissions('home.view')
  summary(@CurrentUser() user: JwtPayload): Promise<HomeSummary> {
    return this.home.summary(user.sub);
  }
}
