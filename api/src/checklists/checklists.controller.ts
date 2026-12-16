import { CsrfGuard } from '../sessions/scrf.guard.js';
import { SessionGuard } from '../sessions/session.guard.js';
import {
  Controller,
  UseGuards,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Put,
  Query,
  Req,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../types/authenticated-request.js';
import { ChecklistsService } from './checklists.service.js';
import {
  ChecklistTitleDto,
  CopyChecklistDto,
  CreateChecklistDto,
  GetChecklistsQueryDto,
  ReorderChecklistItemsDto,
  UpdateChecklistItemDto,
} from './dto/create-checklist.dto.js';
import { UpdateChecklistDto } from './dto/update-checklist.dto.js';

@Controller('checklists')
@UseGuards(SessionGuard)
export class ChecklistsController {
  constructor(private readonly checklistsService: ChecklistsService) {}

  @Post()
  @UseGuards(CsrfGuard)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateChecklistDto) {
    return this.checklistsService.create(req.user.id, dto);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest, @Query() query: GetChecklistsQueryDto) {
    return this.checklistsService.findAll(req.user.id, query);
  }

  @Get(':checklistId')
  findOne(@Req() req: AuthenticatedRequest, @Param('checklistId', ParseUUIDPipe) id: string) {
    return this.checklistsService.findOne(req.user.id, id);
  }

  @Patch(':checklistId')
  @UseGuards(CsrfGuard)
  update(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChecklistDto,
  ) {
    return this.checklistsService.update(req.user.id, id, dto);
  }

  @Delete(':checklistId')
  @UseGuards(CsrfGuard)
  @HttpCode(204)
  async remove(@Req() req: AuthenticatedRequest, @Param('checklistId', ParseUUIDPipe) id: string) {
    await this.checklistsService.remove(req.user.id, id);
  }

  @Post(':checklistId/copy')
  @UseGuards(CsrfGuard)
  copy(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Body() dto: CopyChecklistDto,
  ) {
    return this.checklistsService.copy(req.user.id, id, dto);
  }

  @Post(':checklistId/items')
  @UseGuards(CsrfGuard)
  createItem(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Body() dto: ChecklistTitleDto,
  ) {
    return this.checklistsService.createItem(req.user.id, id, dto);
  }

  @Patch(':checklistId/items/:itemId')
  @UseGuards(CsrfGuard)
  updateItem(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.checklistsService.updateItem(req.user.id, id, itemId, dto);
  }

  @Delete(':checklistId/items/:itemId')
  @UseGuards(CsrfGuard)
  @HttpCode(204)
  async removeItem(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
  ) {
    await this.checklistsService.removeItem(req.user.id, id, itemId);
  }

  @Put(':checklistId/item-order')
  @UseGuards(CsrfGuard)
  reorderItems(
    @Req() req: AuthenticatedRequest,
    @Param('checklistId', ParseUUIDPipe) id: string,
    @Body() dto: ReorderChecklistItemsDto,
  ) {
    return this.checklistsService.reorderItems(req.user.id, id, dto);
  }
}
