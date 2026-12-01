import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { PartErrors, type PartDetailDto, type PartQueries, PartService } from '../application/parts.js';
import { PageRequest, Roles } from '../application/shared/application.js';
import { RequireRoles } from './shared/auth.js';
import { JsonBody, query, routeId } from './shared/http.js';
import { TOKENS } from './tokens.js';

@Controller('api/v1/parts')
@RequireRoles(Roles.Admin, Roles.Technician, Roles.WorkshopManager)
export class PartsController {
  constructor(
    @Inject(TOKENS.parts) private readonly parts: PartService,
    @Inject(TOKENS.partQueries) private readonly queries: PartQueries,
  ) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.queries.list(
      PageRequest.of(query.int(q.page, 'page'), query.int(q.size, 'size')),
      query.text(q.search),
      query.bool(q.lowStock, 'lowStock') ?? false,
    );
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<PartDetailDto> {
    return this.detail(routeId(id));
  }

  @Post()
  @RequireRoles(Roles.Admin)
  async register(@Body() raw: unknown, @Res({ passthrough: true }) response: Response): Promise<PartDetailDto> {
    const body = JsonBody.of(raw);
    const id = await this.parts.register({
      code: body.text('code'),
      name: body.text('name'),
      unitPrice: body.number('unitPrice'),
      minimumStock: body.int('minimumStock'),
      initialStock: body.optionalInt('initialStock') ?? 0,
    });
    response.status(201).location(`/api/v1/parts/${id}`);
    return this.detail(id);
  }

  @Patch(':id')
  @RequireRoles(Roles.Admin)
  async update(@Param('id') id: string, @Body() raw: unknown): Promise<PartDetailDto> {
    const partId = routeId(id);
    const body = JsonBody.of(raw);
    await this.parts.update(partId, { name: body.text('name'), unitPrice: body.number('unitPrice'), minimumStock: body.int('minimumStock') });
    return this.detail(partId);
  }

  @Post(':id/replenish')
  @HttpCode(200)
  @RequireRoles(Roles.Admin, Roles.WorkshopManager)
  async replenish(@Param('id') id: string, @Body() raw: unknown): Promise<PartDetailDto> {
    const partId = routeId(id);
    const body = JsonBody.of(raw);
    await this.parts.replenish(partId, { quantity: body.int('quantity'), reference: body.text('reference') });
    return this.detail(partId);
  }

  private async detail(partId: string): Promise<PartDetailDto> {
    const part = await this.queries.get(partId);
    if (!part) {
      throw PartErrors.notFound();
    }
    return part;
  }
}
