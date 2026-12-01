import { Sale, type PaymentMethod } from '../domain/sales.js';
import { SalesErrors } from './customers.js';
import type {
  Actor,
  CustomerRepository,
  PaymentSimulator,
  QuotationRepository,
  ReservationRepository,
  SaleRepository,
  SalesSettings,
  SellerRepository,
} from './ports.js';
import { SellerResolver } from './sellers.js';
import { Validator, isBlank, type Clock, type UnitOfWork } from './shared/application.js';

const HOUR_MS = 60 * 60 * 1000;

/** Reservas y ventas: la saga de venta que orquesta Sales con Motorcycle (§6.1). */
export class SalesProcessService {
  constructor(
    private readonly reservations: ReservationRepository,
    private readonly quotations: QuotationRepository,
    private readonly customers: CustomerRepository,
    private readonly sales: SaleRepository,
    private readonly sellers: SellerRepository,
    private readonly payments: PaymentSimulator,
    private readonly unitOfWork: UnitOfWork,
    private readonly settings: SalesSettings,
    private readonly clock: Clock,
  ) {}

  // Respuestas de Motorcycle

  async activateReservation(reservationId: string): Promise<void> {
    await this.unitOfWork.run(async () => {
      const reservation = await this.reservations.get(reservationId);
      if (!reservation) {
        throw SalesErrors.reservationNotFound();
      }
      reservation.activate(this.clock.now(), this.settings.reservationExpirationHours * HOUR_MS);
    });
  }

  async rejectReservation(reservationId: string, reason: string): Promise<void> {
    await this.unitOfWork.run(async () => {
      const reservation = await this.reservations.get(reservationId);
      if (!reservation) {
        throw SalesErrors.reservationNotFound();
      }
      reservation.reject(reason, this.clock.now());
      const quotation = await this.quotations.get(reservation.quotationId);
      quotation?.reopenAfterReservationRejected(reservation.id, this.clock.now());
    });
  }

  async recordUnitReleased(reservationId: string | null, saleId: string | null): Promise<void> {
    await this.unitOfWork.run(async () => {
      const sale = saleId ? await this.sales.get(saleId) : null;
      if (sale) {
        sale.recordUnitReleased(this.clock.now());
        return;
      }
      const reservation = reservationId ? await this.reservations.get(reservationId) : null;
      reservation?.recordUnitReleased(this.clock.now());
    });
  }

  async registerUnitSold(saleId: string): Promise<void> {
    await this.changeSale(null, saleId, (sale) => sale.registerUnitSold(this.clock.now()));
  }

  async recordOwnerAssigned(saleId: string): Promise<void> {
    await this.changeSale(null, saleId, (sale) => sale.recordOwnerAssigned(this.clock.now()));
  }

  // Acciones del asesor

  async cancelReservation(actor: Actor, reservationId: string, reason: string | null): Promise<void> {
    await this.unitOfWork.run(async () => {
      const reservation = await this.reservations.get(reservationId);
      if (!reservation) {
        throw SalesErrors.reservationNotFound();
      }
      new SellerResolver(this.sellers, actor, this.clock).ensureCanManage(reservation.seller.id);
      reservation.cancel(reason, this.clock.now());
    });
  }

  async confirmSale(actor: Actor, reservationId: string | null, method: PaymentMethod, reference: string | null): Promise<string> {
    new Validator().check(reservationId !== null, 'reservationId', 'Indica la reserva.').throwIfInvalid();
    return this.unitOfWork.run(async () => {
      const reservation = await this.reservations.get(reservationId!);
      if (!reservation) {
        throw SalesErrors.reservationNotFound();
      }
      new SellerResolver(this.sellers, actor, this.clock).ensureCanManage(reservation.seller.id);
      const customer = await this.customers.get(reservation.customerId);
      if (!customer) {
        throw SalesErrors.customerNotFound();
      }
      const quotation = await this.quotations.get(reservation.quotationId);
      if (!quotation) {
        throw SalesErrors.quotationNotFound();
      }
      const payment = this.payments.process(method, reference, quotation.total);
      const sale = Sale.confirm(await this.sales.nextNumber(), reservation, customer, quotation, payment, this.clock.now());
      this.sales.add(sale);
      return sale.id;
    });
  }

  async deliverSale(actor: Actor, saleId: string, notes: string | null): Promise<void> {
    await this.changeSale(actor, saleId, (sale) => sale.deliver(notes, this.clock.now()));
  }

  async cancelSale(actor: Actor, saleId: string, reason: string): Promise<void> {
    new Validator()
      .check(!isBlank(reason) && reason.length <= 300, 'reason', 'Indica el motivo de la cancelación (máximo 300 caracteres).')
      .throwIfInvalid();
    await this.changeSale(actor, saleId, (sale) => sale.cancel(reason, this.clock.now()));
  }

  /** Reservas activas que pasaron sus 48 h (R5). */
  async expireDueReservations(): Promise<number> {
    return this.unitOfWork.run(async () => {
      const due = await this.reservations.listActivePastExpiration(this.clock.now());
      return due.filter((reservation) => reservation.expireIfDue(this.clock.now())).length;
    });
  }

  private async changeSale(actor: Actor | null, saleId: string, action: (sale: Sale) => void): Promise<void> {
    await this.unitOfWork.run(async () => {
      const sale = await this.sales.get(saleId);
      if (!sale) {
        throw SalesErrors.saleNotFound();
      }
      if (actor) {
        new SellerResolver(this.sellers, actor, this.clock).ensureCanManage(sale.seller.id);
      }
      action(sale);
    });
  }
}
