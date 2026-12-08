export interface Category {
  categoryId: number;
  categoryName: string;
  description: string | null;
  isActive: boolean;
}

export interface CreateCategoryRequest {
  categoryName: string;
  description: string | null;
  isActive: boolean;
}

export interface UpdateCategoryRequest {
  categoryName: string;
  description: string | null;
  isActive: boolean;
}
