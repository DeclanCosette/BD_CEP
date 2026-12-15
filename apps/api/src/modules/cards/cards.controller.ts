import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { CardsService } from './cards.service';
import {
  AdminCardListQueryDto,
  CardListQueryDto,
  CreateCardDto,
  ExpireCardsDto,
  RecipientsQueryDto,
  RedeemCardDto,
  UpdateCardThemeDto,
  VerifyCardDto,
} from './dto';

@Controller('cards')
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Get()
  @Permissions('cards.read')
  list(@Query() query: CardListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.cards.listCards(query, user);
  }

  @Get('themes')
  @Permissions('cards.read')
  themes(@CurrentUser() user: JwtPayload) {
    return this.cards.listThemes(user);
  }

  @Get('recipients')
  @Permissions('cards.issue')
  recipients(@Query() query: RecipientsQueryDto, @CurrentUser() user: JwtPayload) {
    return this.cards.searchRecipients(query, user);
  }

  @Post('verify')
  @HttpCode(200)
  @Permissions('cards.redeem')
  verify(@Body() dto: VerifyCardDto, @CurrentUser() user: JwtPayload) {
    return this.cards.verify(dto, user);
  }

  @Get(':id')
  @Permissions('cards.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.cards.getCard(id, user);
  }

  @Post()
  @Permissions('cards.issue')
  create(@Body() dto: CreateCardDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.cards.createCard(dto, user, meta);
  }

  /** 自助核销仅需登录 + 本人校验；柜台核销在 Service 内校验 `cards.redeem`。 */
  @Post(':id/redeem')
  @HttpCode(200)
  redeem(
    @Param('id') id: string,
    @Body() dto: RedeemCardDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.cards.redeem(id, dto, user, meta);
  }
}

@Controller('admin/cards')
export class AdminCardsController {
  constructor(private readonly cards: CardsService) {}

  @Get()
  @Permissions('cards.manage')
  list(@Query() query: AdminCardListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.cards.adminListCards(query, user);
  }

  @Post(':id/expire')
  @HttpCode(200)
  @Permissions('cards.manage')
  expire(
    @Param('id') id: string,
    @Body() dto: ExpireCardsDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.cards.expireCards(id, dto, user, meta);
  }
}

@Controller('admin/card-themes')
export class AdminCardThemesController {
  constructor(private readonly cards: CardsService) {}

  @Get()
  @Permissions('cards.manage')
  list(@CurrentUser() user: JwtPayload) {
    return this.cards.adminListThemes(user);
  }

  @Patch(':id')
  @Permissions('cards.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCardThemeDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.cards.updateTheme(id, dto, user, meta);
  }
}
