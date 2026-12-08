import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFiles,
  UnauthorizedException,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/guards/authentication.guard';
import { downloadSignal, streamDownload } from '../common/files/download-response';
import type { UploadedFile } from '../common/files/uploaded-file';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateListingDto } from '../dto/marketplace/create-listing.dto';
import {
  ListMarketplaceDto,
  MarketplacePageDto,
  UpdateListingDto,
} from '../dto/marketplace/marketplace.dto';
import { ListingsService } from '../services/listings.service';
import { MarketplaceConversationsService } from '../services/marketplace-conversations.service';

const images = FilesInterceptor('images', 3, {
  limits: { fileSize: 10 * 1024 * 1024, files: 3, fields: 10, fieldSize: 8192 },
});

@ApiTags('Marketplace')
@Controller('marketplace')
export class MarketplaceController {
  constructor(
    private readonly marketplace: ListingsService,
    private readonly conversations: MarketplaceConversationsService,
  ) {}

  private payload(req: AuthenticatedRequest) {
    if (!req.user)
      throw new UnauthorizedException('É necessário iniciar sessão.');
    return req.user;
  }

  @Post('listings')
  @ApiOperation({ summary: 'Criar oferta ou pedido' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['kind', 'type', 'title', 'description', 'category'],
      properties: {
        kind: { type: 'string', enum: ['offer', 'request'], example: 'offer' },
        type: {
          type: 'string',
          enum: ['sale', 'donation', 'loan'],
          example: 'sale',
        },
        title: { type: 'string', example: 'Calculadora científica' },
        description: { type: 'string', example: 'Calculadora em bom estado.' },
        category: { type: 'string', example: 'electronics' },
        condition: { type: 'string', example: 'good' },
        priceCents: { type: 'integer', example: 2500 },
        images: { type: 'array', items: { type: 'string', format: 'binary' } },
      },
    },
  })
  @UseInterceptors(images)
  createListing(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateListingDto,
    @UploadedFiles() files: UploadedFile[] = [],
  ) {
    return this.marketplace.createMarketplaceListing(
      this.payload(req),
      dto,
      files,
    );
  }

  @Get('listings')
  listListings(@Query() query: ListMarketplaceDto) {
    return this.marketplace.listMarketplaceListings(query);
  }

  @Get('listings/me')
  listOwnListings(
    @Query() query: ListMarketplaceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketplace.listMarketplaceListings(query, this.payload(req));
  }

  @Get('listings/:id')
  findListing(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketplace.findMarketplaceListing(id, this.payload(req));
  }

  @Patch('listings/:id')
  updateListing(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateListingDto,
  ) {
    return this.marketplace.updateMarketplaceListing(
      id,
      this.payload(req),
      dto,
    );
  }

  @Put('listings/:id/images')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['images'],
      properties: {
        images: {
          type: 'array',
          minItems: 1,
          maxItems: 3,
          items: { type: 'string', format: 'binary' },
        },
      },
    },
  })
  @UseInterceptors(images)
  replaceImages(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @UploadedFiles() files: UploadedFile[] = [],
  ) {
    return this.marketplace.replaceMarketplaceImages(
      id,
      this.payload(req),
      files,
    );
  }

  @Get('listings/:id/images/:index')
  async readImage(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const image = await this.marketplace.readMarketplaceImage(
      id,
      index,
      this.payload(req),
      downloadSignal(res),
    );
    return streamDownload(res, image.stream, {
      type: image.mime,
      length: image.size,
    });
  }

  @Post('listings/:id/complete')
  @HttpCode(204)
  completeListing(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketplace.closeMarketplaceListing(
      id,
      this.payload(req),
      'completed',
    );
  }

  @Delete('listings/:id')
  @HttpCode(204)
  removeListing(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.marketplace.closeMarketplaceListing(
      id,
      this.payload(req),
      'removed',
    );
  }

  @Post('listings/:id/conversations')
  openConversation(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversations.openMarketplaceConversation(
      id,
      this.payload(req),
    );
  }

  @Get('conversations')
  listConversations(
    @Req() req: AuthenticatedRequest,
    @Query() query: MarketplacePageDto,
  ) {
    return this.conversations.listMarketplaceConversations(
      this.payload(req),
      query,
    );
  }

  @Get('conversations/:id')
  findConversation(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.conversations.findMarketplaceConversation(
      id,
      this.payload(req),
    );
  }

  @Get('conversations/:id/messages')
  listMessages(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Query() query: MarketplacePageDto,
  ) {
    return this.conversations.listMarketplaceMessages(
      id,
      this.payload(req),
      query,
    );
  }
}
