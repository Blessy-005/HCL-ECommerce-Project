import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import {
  CreateProductRequest,
  PagedProductResponse,
  Product,
  ProductInventory,
  ProductQueryParams,
  UpdateProductRequest
} from '../models/product.model';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/products`;

  getProducts(): Observable<Product[]> {
    return this.http.get<PagedProductResponse | Product[]>(this.apiUrl).pipe(
      map(response => (Array.isArray(response) ? response : response.items))
    );
  }

  discoverProducts(query: ProductQueryParams = {}): Observable<PagedProductResponse> {
    let params = new HttpParams();

    const trimmedSearch = query.search?.trim();
    if (trimmedSearch) {
      params = params.set('search', trimmedSearch);
    }
    if (query.categoryId != null && query.categoryId > 0) {
      params = params.set('categoryId', query.categoryId);
    }
    if (query.minPrice != null) {
      params = params.set('minPrice', query.minPrice);
    }
    if (query.maxPrice != null) {
      params = params.set('maxPrice', query.maxPrice);
    }
    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }
    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }
    if (query.pageNumber != null) {
      params = params.set('pageNumber', query.pageNumber);
    }
    if (query.pageSize != null) {
      params = params.set('pageSize', query.pageSize);
    }

    return this.http
      .get<PagedProductResponse | Product[]>(this.apiUrl, { params })
      .pipe(
        map(response => {
          if (Array.isArray(response)) {
            return {
              items: response,
              totalCount: response.length,
              totalPages: response.length > 0 ? 1 : 0,
              currentPage: 1,
              pageSize: response.length || 10,
              hasPreviousPage: false,
              hasNextPage: false
            };
          }
          return response;
        }),
        catchError(error => throwError(() => error))
      );
  }

  getProductById(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/${id}`);
  }

  getProductStock(productId: number): Observable<ProductInventory> {
    return this.http.get<ProductInventory>(`${environment.apiUrl}/inventory/product/${productId}`);
  }

  createProduct(request: CreateProductRequest): Observable<Product> {
    return this.http.post<Product>(this.apiUrl, request);
  }

  updateProduct(id: number, request: UpdateProductRequest): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${id}`, request);
  }

  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
