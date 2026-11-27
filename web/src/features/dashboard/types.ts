export type SalesSummary = {
  salesThisMonth: number;
  revenueThisMonth: number;
  deliveredThisMonth: number;
  activeReservations: number;
  openQuotations: number;
  openOpportunities: number;
};

export type RecentOrder = {
  id: string;
  number: string;
  motorcycleDescription: string;
  ownerName: string;
  reason: string;
  status: string;
  createdAt: string;
};

export type WorkshopSummary = {
  activeOrders: number;
  byStatus: { status: string; count: number }[];
  recentOrders: RecentOrder[];
};
