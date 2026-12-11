export interface DashboardSummary {
  totalSales: number;
  completedSales: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalProducts: number;
  activeProducts: number;
  totalCustomers: number;
  totalAvailableStock: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface ProductSalesSummary {
  productId: number;
  productName: string;
  categoryName: string;
  orderCount: number;
  unitsSold: number;
  totalRevenue: number;
}

export interface CategorySalesSummary {
  categoryId: number;
  categoryName: string;
  productCount: number;
  totalStock: number;
  unitsSold: number;
  totalRevenue: number;
}

export interface SalesSummaryResponse {
  totalSales: number;
  completedSales: number;
  totalUnitsSold: number;
  productSales: ProductSalesSummary[];
  categorySales: CategorySalesSummary[];
}
