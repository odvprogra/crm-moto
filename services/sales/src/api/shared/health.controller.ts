import { Controller, Get, Header, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { DataSource } from 'typeorm';
import { Public } from './auth.js';

/** GET /health: "Healthy" si la base responde, como los servicios .NET. Lo usa el healthcheck de Docker. */
@Controller('health')
export class HealthController {
  constructor(@Inject('motoflow:data-source') private readonly dataSource: DataSource) {}

  @Get()
  @Public()
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async health(@Res({ passthrough: true }) response: Response): Promise<string> {
    try {
      await this.dataSource.query('SELECT 1');
      return 'Healthy';
    } catch {
      response.status(503);
      return 'Unhealthy';
    }
  }
}
