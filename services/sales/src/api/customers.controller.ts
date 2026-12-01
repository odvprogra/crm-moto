import { Body, Controller, Get, HttpCode, Inject, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SalesErrors } from '../application/customers.js';
import { PageRequest, Roles } from '../application/shared/application.js';
import type { SalesApp } from '../infrastructure/sales.js';
import { RequireRoles } from './shared/auth.js';
import { JsonBody, query, routeId } from './shared/http.js';
import { TOKENS } from './tokens.js';

@Controller('api/v1/customers')
@RequireRoles(Roles.Admin, Roles.Sales, Roles.Receptionist)
export class CustomersController {
  constructor(@Inject(TOKENS.sales) private readonly app: SalesApp) {}

  @Get()
  list(@Query() q: Record<string, unknown>) {
    return this.app.queries.listCustomers(PageRequest.of(query.int(q.page, 'page'), query.int(q.size, 'size')), {
      search: query.text(q.search),
      type: query.text(q.type),
    });
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.customer(routeId(id));
  }

  @Get(':id/history')
  async history(@Param('id') id: string) {
    const history = await this.app.queries.getCustomerHistory(routeId(id));
    if (!history) {
      throw SalesErrors.customerNotFound();
    }
    return history;
  }

  @Post()
  async register(@Body() raw: unknown, @Res({ passthrough: true }) response: Response) {
    const body = JsonBody.of(raw);
    const id = await this.app.customers.registerCustomer({
      fullName: body.text('fullName'),
      documentId: body.text('documentId'),
      phone: body.text('phone'),
      email: body.text('email'),
      interest: body.text('interest'),
    });
    response.status(201).location(`/api/v1/customers/${id}`);
    return this.customer(id);
  }

  @Post('prospects')
  @RequireRoles(Roles.Admin, Roles.Sales)
  async registerProspect(@Body() raw: unknown, @Res({ passthrough: true }) response: Response) {
    const body = JsonBody.of(raw);
    const id = await this.app.customers.registerProspect({
      fullName: body.text('fullName'),
      phone: body.text('phone'),
      email: body.text('email'),
      interest: body.text('interest'),
    });
    response.status(201).location(`/api/v1/customers/${id}`);
    return this.customer(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() raw: unknown) {
    const customerId = routeId(id);
    const body = JsonBody.of(raw);
    await this.app.customers.updateContact(customerId, {
      fullName: body.text('fullName'),
      phone: body.text('phone'),
      email: body.text('email'),
      interest: body.text('interest'),
    });
    return this.customer(customerId);
  }

  @Post(':id/convert')
  @HttpCode(200)
  @RequireRoles(Roles.Admin, Roles.Sales)
  async convert(@Param('id') id: string, @Body() raw: unknown) {
    const customerId = routeId(id);
    await this.app.customers.convertProspect(customerId, JsonBody.of(raw).text('documentId'));
    return this.customer(customerId);
  }

  private async customer(id: string) {
    const customer = await this.app.queries.getCustomer(id);
    if (!customer) {
      throw SalesErrors.customerNotFound();
    }
    return customer;
  }
}
