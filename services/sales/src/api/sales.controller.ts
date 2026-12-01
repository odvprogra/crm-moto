import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DISCOUNT_TYPES } from '../domain/quotations.js';
import { PAYMENT_METHODS } from '../domain/sales.js';
import { SalesErrors } from '../application/customers.js';
import type { Actor } from '../application/ports.js';
import { PageRequest, Roles } from '../application/shared/application.js';
import type { SalesApp } from '../infrastructure/sales.js';
import { RequireRoles } from './shared/auth.js';
import { JsonBody, query, routeId } from './shared/http.js';
import { ActorParam, TOKENS } from './tokens.js';

const page = (q: Record<string, unknown>) => PageRequest.of(query.int(q.page, 'page'), query.int(q.size, 'size'));

@Controller('api/v1/quotations')
@RequireRoles(Roles.Admin, Roles.Sales)
export class QuotationsController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listQuotations(page(q), {
      status: query.text(q.status),
      customerId: query.uuid(q.customerId, 'customerId'),
      search: query.text(q.search),
      sellerId: query.uuid(q.sellerId, 'sellerId'),
      opportunityId: query.uuid(q.opportunityId, 'opportunityId'),
    });
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.quotation(routeId(id));
  }

  @Post()
  async create(@ActorParam() actor: Actor, @Body() raw: unknown, @Res({ passthrough: true }) response: Response) {
    const body = JsonBody.of(raw);
    const discount = body.child('discount');
    const id = await this.app.quotations.create(actor, {
      customerId: body.optionalUuid('customerId'),
      unitId: body.optionalUuid('unitId'),
      items: body.list('items').map((item) => ({
        description: item.text('description') ?? '',
        quantity: item.int('quantity'),
        unitPrice: item.number('unitPrice'),
      })),
      discountType: discount ? discount.enum('type', DISCOUNT_TYPES, 'none') : 'none',
      discountValue: discount ? discount.number('value') : 0,
      opportunityId: body.optionalUuid('opportunityId'),
      sellerId: body.optionalUuid('sellerId'),
    });
    response.status(201).location(`/api/v1/quotations/${id}`);
    return this.quotation(id);
  }

  @Post(':id/send')
  @HttpCode(200)
  async send(@ActorParam() actor: Actor, @Param('id') id: string) {
    const quotationId = routeId(id);
    await this.app.quotations.send(actor, quotationId);
    return this.quotation(quotationId);
  }

  @Post(':id/accept')
  @HttpCode(200)
  async accept(@ActorParam() actor: Actor, @Param('id') id: string) {
    const quotationId = routeId(id);
    await this.app.quotations.accept(actor, quotationId);
    return this.quotation(quotationId);
  }

  @Post(':id/reject')
  @HttpCode(200)
  async reject(@ActorParam() actor: Actor, @Param('id') id: string) {
    const quotationId = routeId(id);
    await this.app.quotations.reject(actor, quotationId);
    return this.quotation(quotationId);
  }

  private async quotation(id: string) {
    const quotation = await this.app.queries.getQuotation(id);
    if (!quotation) {
      throw SalesErrors.quotationNotFound();
    }
    return quotation;
  }
}

@Controller('api/v1/reservations')
@RequireRoles(Roles.Admin, Roles.Sales)
export class ReservationsController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listReservations(page(q), {
      status: query.text(q.status),
      customerId: query.uuid(q.customerId, 'customerId'),
      sellerId: query.uuid(q.sellerId, 'sellerId'),
    });
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.reservation(routeId(id));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const reservationId = routeId(id);
    await this.app.salesProcess.cancelReservation(actor, reservationId, JsonBody.optional(raw).text('reason'));
    return this.reservation(reservationId);
  }

  private async reservation(id: string) {
    const reservation = await this.app.queries.getReservation(id);
    if (!reservation) {
      throw SalesErrors.reservationNotFound();
    }
    return reservation;
  }
}

@Controller('api/v1/sales')
@RequireRoles(Roles.Admin, Roles.Sales)
export class SalesController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listSales(page(q), {
      status: query.text(q.status),
      customerId: query.uuid(q.customerId, 'customerId'),
      search: query.text(q.search),
      sellerId: query.uuid(q.sellerId, 'sellerId'),
    });
  }

  @Get('summary')
  summary(@Query() q: Record<string, unknown>) {
    return this.app.queries.salesSummary(query.uuid(q.sellerId, 'sellerId'));
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.sale(routeId(id));
  }

  @Post()
  async confirm(@ActorParam() actor: Actor, @Body() raw: unknown, @Res({ passthrough: true }) response: Response) {
    const body = JsonBody.of(raw);
    const id = await this.app.salesProcess.confirmSale(
      actor,
      body.optionalUuid('reservationId'),
      body.enum('paymentMethod', PAYMENT_METHODS, 'cash'),
      body.text('paymentReference'),
    );
    response.status(201).location(`/api/v1/sales/${id}`);
    return this.sale(id);
  }

  @Post(':id/deliver')
  @HttpCode(200)
  async deliver(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const saleId = routeId(id);
    await this.app.salesProcess.deliverSale(actor, saleId, JsonBody.optional(raw).text('notes'));
    return this.sale(saleId);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  async cancel(@ActorParam() actor: Actor, @Param('id') id: string, @Body() raw: unknown) {
    const saleId = routeId(id);
    await this.app.salesProcess.cancelSale(actor, saleId, JsonBody.of(raw).text('reason') ?? '');
    return this.sale(saleId);
  }

  private async sale(id: string) {
    const sale = await this.app.queries.getSale(id);
    if (!sale) {
      throw SalesErrors.saleNotFound();
    }
    return sale;
  }
}
