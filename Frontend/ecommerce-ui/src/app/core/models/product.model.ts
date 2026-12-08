export interface Product {
  productId: number;
  productName: string;
  description: string | null;
  price: number;
  categoryId: number;
  category?: {
    categoryId: number;
    categoryName: string;
  };
  isActive?: boolean;
}
