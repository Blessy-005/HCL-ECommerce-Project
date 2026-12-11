import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import {
  AdjustStockRequest,
  CreateInventoryRequest,
  InventoryItem,
  UpdateInventoryRequest
} from '../models/inventory.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class InventoryService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/inventory`;

  private readonly _items = signal<InventoryItem[]>([]);
  private readonly _shortageItems = signal<InventoryItem[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string>('');

  readonly items = this._items.asReadonly();
  readonly shortageItems = this._shortageItems.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly totalAvailableStock = computed(() =>
    this._items().reduce((total, item) => total + item.stockQuantity, 0)
  );

  readonly lowStockCount = computed(
    () =>
      this._items().filter(
        (item) => item.stockQuantity > 0 && item.stockQuantity <= item.reorderLevel
      ).length
  );

  readonly outOfStockCount = computed(
    () => this._items().filter((item) => item.stockQuantity === 0).length
  );

  readonly replenishmentCount = computed(
    () => this._items().filter((item) => item.stockQuantity <= item.reorderLevel).length
  );

  getAll(search?: string): Observable<InventoryItem[]> {
    this._loading.set(true);
    this._error.set('');

    let params = new HttpParams();
    const trimmed = search?.trim();
    if (trimmed) {
      params = params.set('search', trimmed);
    }

    return this.http.get<InventoryItem[]>(this.apiUrl, { params }).pipe(
      tap({
        next: (list) => {
          this._items.set(list);
          this._loading.set(false);
        },
        error: () => {
          this._error.set('Failed to load inventory.');
          this._loading.set(false);
        }
      })
    );
  }

  getById(inventoryId: number): Observable<InventoryItem> {
    return this.http.get<InventoryItem>(`${this.apiUrl}/${inventoryId}`);
  }

  getByProductId(productId: number): Observable<InventoryItem> {
    return this.http.get<InventoryItem>(`${this.apiUrl}/product/${productId}`);
  }

  getLowStock(): Observable<InventoryItem[]> {
    this._loading.set(true);
    this._error.set('');
    return this.http.get<InventoryItem[]>(`${this.apiUrl}/low-stock`).pipe(
      tap({
        next: (list) => {
          this._shortageItems.set(list);
          this._loading.set(false);
        },
        error: () => {
          this._error.set('Failed to load low-stock items.');
          this._loading.set(false);
        }
      })
    );
  }

  getOutOfStock(): Observable<InventoryItem[]> {
    this._loading.set(true);
    this._error.set('');
    return this.http.get<InventoryItem[]>(`${this.apiUrl}/out-of-stock`).pipe(
      tap({
        next: (list) => {
          this._shortageItems.set(list);
          this._loading.set(false);
        },
        error: () => {
          this._error.set('Failed to load out-of-stock items.');
          this._loading.set(false);
        }
      })
    );
  }

  getReplenishmentNeeded(): Observable<InventoryItem[]> {
    this._loading.set(true);
    this._error.set('');
    return this.http.get<InventoryItem[]>(`${this.apiUrl}/replenishment`).pipe(
      tap({
        next: (list) => {
          this._shortageItems.set(list);
          this._loading.set(false);
        },
        error: () => {
          this._error.set('Failed to load replenishment items.');
          this._loading.set(false);
        }
      })
    );
  }

  createInventory(request: CreateInventoryRequest): Observable<InventoryItem> {
    return this.http.post<InventoryItem>(this.apiUrl, request).pipe(
      tap((created) => {
        const next = [...this._items(), created].sort((a, b) =>
          a.productName.localeCompare(b.productName)
        );
        this._items.set(next);
      })
    );
  }

  updateInventory(
    productId: number,
    request: UpdateInventoryRequest
  ): Observable<InventoryItem> {
    return this.http
      .put<InventoryItem>(`${this.apiUrl}/product/${productId}`, request)
      .pipe(tap((updated) => this.syncUpdatedItem(updated)));
  }

  increaseStock(productId: number, quantity: number): Observable<InventoryItem> {
    const payload: AdjustStockRequest = { quantity };
    return this.http
      .put<InventoryItem>(`${this.apiUrl}/product/${productId}/increase`, payload)
      .pipe(tap((updated) => this.syncUpdatedItem(updated)));
  }

  decreaseStock(productId: number, quantity: number): Observable<InventoryItem> {
    const payload: AdjustStockRequest = { quantity };
    return this.http
      .put<InventoryItem>(`${this.apiUrl}/product/${productId}/decrease`, payload)
      .pipe(tap((updated) => this.syncUpdatedItem(updated)));
  }

  resetState(): void {
    this._items.set([]);
    this._shortageItems.set([]);
    this._loading.set(false);
    this._error.set('');
  }

  private syncUpdatedItem(updated: InventoryItem): void {
    this._items.update((list) => {
      const exists = list.some((i) => i.productId === updated.productId);
      if (!exists) {
        return [...list, updated].sort((a, b) =>
          a.productName.localeCompare(b.productName)
        );
      }
      return list.map((i) => (i.productId === updated.productId ? updated : i));
    });

    this._shortageItems.update((list) =>
      list.map((i) => (i.productId === updated.productId ? updated : i))
    );
  }
}
