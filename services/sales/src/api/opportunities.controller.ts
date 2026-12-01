import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  ACTIVITY_TYPES,
  LEAD_SOURCES,
  OPPORTUNITY_STAGES,
  PAYMENT_PREFERENCES,
  type OpportunityProfile,
} from '../domain/opportunities.js';
import { SalesErrors } from '../application/customers.js';
import type { Actor } from '../application/ports.js';
import { PageRequest, Roles } from '../application/shared/application.js';
import type { SalesApp } from '../infrastructure/sales.js';
import { RequireRoles } from './shared/auth.js';
import { JsonBody, query, routeId } from './shared/http.js';
import { ActorParam, TOKENS } from './tokens.js';

function profileOf(body: JsonBody): OpportunityProfile {
  return {
    source: body.enum('source', LEAD_SOURCES, 'walk_in'),
    interest: body.text('interest') ?? '',
    budget: body.optionalNumber('budget'),
    paymentPreference: body.enum('paymentPreference', PAYMENT_PREFERENCES, 'undecided'),
  };
}

@Controller('api/v1/opportunities')
@RequireRoles(Roles.Admin, Roles.Sales)
export class OpportunitiesController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listOpportunities(PageRequest.of(query.int(q.page, 'page'), query.int(q.size, 'size')), {
      stage: query.text(q.stage),
      sellerId: query.uuid(q.sellerId, 'sellerId'),
      customerId: query.uuid(q.customerId, 'customerId'),
      openOnly: query.bool(q.open, 'open') ?? false,
      search: query.text(q.search),
    });
  }

  @Get('pipeline')
  pipeline(@Query() q: Record<string, unknown>) {
    return this.app.queries.pipeline(query.uuid(q.sellerId, 'sellerId'));
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.opportunity(routeId(id));
  }

  @Post()
  async open(@ActorParam() actor: Actor, @Body() raw: unknown, @Res({ passthrough: true }) response: Response) {
    const body = JsonBody.of(raw);
    const id = await this.app.opportunities.open(actor, body.optionalUuid('customerId'), body.optionalUuid('sellerId'), profileOf(body));
    response.status(201).location(`/api/v1/opportunities/${id}`);
    return this.opportunity(id);
  }

  @Patch(':id')
  async update(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const opportunityId = routeId(id);
    await this.app.opportunities.update(actor, opportunityId, profileOf(JsonBody.of(raw)));
    return this.opportunity(opportunityId);
  }

  @Post(':id/stage')
  @HttpCode(200)
  async move(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const opportunityId = routeId(id);
    await this.app.opportunities.move(actor, opportunityId, JsonBody.of(raw).enum('stage', OPPORTUNITY_STAGES, 'new'));
    return this.opportunity(opportunityId);
  }

  @Post(':id/activities')
  @HttpCode(200)
  async logActivity(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const opportunityId = routeId(id);
    const body = JsonBody.of(raw);
    await this.app.opportunities.logActivity(
      actor,
      opportunityId,
      body.enum('type', ACTIVITY_TYPES, 'call'),
      body.text('notes'),
      body.optionalDate('occurredAt'),
    );
    return this.opportunity(opportunityId);
  }

  @Post(':id/reassign')
  @HttpCode(200)
  @RequireRoles(Roles.Admin)
  async reassign(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const opportunityId = routeId(id);
    await this.app.opportunities.reassign(actor, opportunityId, JsonBody.of(raw).optionalUuid('sellerId'));
    return this.opportunity(opportunityId);
  }

  @Post(':id/lose')
  @HttpCode(200)
  async lose(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const opportunityId = routeId(id);
    await this.app.opportunities.lose(actor, opportunityId, JsonBody.of(raw).text('reason') ?? '');
    return this.opportunity(opportunityId);
  }

  private async opportunity(id: string) {
    const opportunity = await this.app.queries.getOpportunity(id);
    if (!opportunity) {
      throw SalesErrors.opportunityNotFound();
    }
    return opportunity;
  }
}

@Controller('api/v1/sellers')
@RequireRoles(Roles.Admin, Roles.Sales)
export class SellersController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listSellers(query.bool(q.includeInactive, 'includeInactive') ?? false);
  }
}
