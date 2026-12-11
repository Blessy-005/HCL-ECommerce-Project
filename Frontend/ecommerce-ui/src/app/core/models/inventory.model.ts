export type StockStatus = 'Normal' | 'LowStock' | 'OutOfStock';

export type StockViewFilter = 'all' | 'low-stock' | 'out-of-stock' | 'replenishment';

export interface InventoryItem {
  inventoryId: number;
  productId: number;
  productName: string;
  categoryName: string;
  price: number;
  isProductActive: boolean;
  stockQuantity: number;
  reorderLevel: number;
  stockStatus: StockStatus;
  needsReplenishment: boolean;
  lastUpdated: string;
}

export interface CreateInventoryRequest {
  productId: number;
  stockQuantity: number;
  reorderLevel: number;
}

export interface UpdateInventoryRequest {
  stockQuantity: number;
  reorderLevel?: number;
}

export interface AdjustStockRequest {
  quantity: number;
}
