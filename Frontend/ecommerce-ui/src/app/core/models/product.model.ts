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
