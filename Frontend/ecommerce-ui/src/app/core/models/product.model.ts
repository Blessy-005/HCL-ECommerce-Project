export interface Product {
  productId: number;
  productName: string;
  description: string | null;
  price: number;
  categoryId: number;
  categoryName?: string;
  category?: {
    categoryId: number;
    categoryName: string;
  };
  isActive?: boolean;
  createdAt?: string;
}

export interface ProductQueryParams {
  search?: string;
  categoryId?: number | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  sortBy?: 'name' | 'price';
  sortOrder?: 'asc' | 'desc';
  pageNumber?: number;
  pageSize?: number;
}

export interface PagedProductResponse {
  items: Product[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface ProductInventory {
  inventoryId: number;
  productId: number;
  productName: string;
  stockQuantity: number;
  lastUpdated: string;
}

export interface CreateProductRequest {
  productName: string;
  description: string | null;
  price: number;
  categoryId: number;
  isActive: boolean;
}

export interface UpdateProductRequest {
  productName: string;
  description: string | null;
  price: number;
  categoryId: number;
  isActive: boolean;
}
