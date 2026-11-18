const TIME_ZONE = 'America/La_Paz';

const dateFormatter = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium',
  timeZone: TIME_ZONE,
});

const moneyFormatter = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });

export function formatDate(isoDate: string): string {
  return dateFormatter.format(new Date(isoDate));
}

export function formatMoney(amount: number): string {
  return moneyFormatter.format(amount);
}
