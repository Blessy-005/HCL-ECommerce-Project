import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  BehaviorSubject,
  Observable,
  Subject,
  catchError,
  combineLatest,
  filter,
  from,
  map,
  mergeMap,
  tap,
  throwError,
  toArray
} from 'rxjs';
import {
  CartResponse,
  AddCartItemRequest,
  UpdateCartItemRequest
} from '../models/cart.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/cart`;

  private cartSubject = new BehaviorSubject<CartResponse | null>(null);
  private cartActionErrorSubject = new Subject<string>();

  readonly cart$ = this.cartSubject.asObservable();
  readonly cartActionError$ = this.cartActionErrorSubject.asObservable();

  readonly cartItems$ = this.cart$.pipe(
    map(cart => cart?.items ?? [])
  );

  readonly cartItemCount$ = this.cartItems$.pipe(
    map(items => items.reduce((sum, item) => sum + item.quantity, 0))
  );

  readonly cartTotal$ = this.cart$.pipe(
    map(cart => cart?.totalAmount ?? 0)
  );

  readonly nonEmptyCart$ = this.cart$.pipe(
    filter((cart): cart is CartResponse => cart !== null && cart.items.length > 0)
  );

  readonly cartSummary$ = combineLatest([
    this.cartItems$,
    this.cartItemCount$,
    this.cartTotal$
  ]).pipe(
    map(([items, itemCount, totalAmount]) => ({
      items,
      itemCount,
      totalAmount
    }))
  );

  getCart(): Observable<CartResponse> {
    return this.http.get<CartResponse>(this.apiUrl).pipe(
      tap(cart => this.cartSubject.next(cart)),
      catchError(error => {
        this.emitError(error, 'Unable to load your cart.');
        return throwError(() => error);
      })
    );
  }

  addItem(productId: number, quantity: number = 1): Observable<CartResponse> {
    const request: AddCartItemRequest = { productId, quantity };

    return this.http
      .post<CartResponse>(`${this.apiUrl}/items`, request)
      .pipe(
        tap(cart => this.cartSubject.next(cart)),
        catchError(error => {
          this.emitError(error, 'Unable to add item to cart.');
          return throwError(() => error);
        })
      );
  }

  updateItem(cartItemId: number, quantity: number): Observable<CartResponse> {
    const request: UpdateCartItemRequest = { quantity };

    return this.http
      .put<CartResponse>(`${this.apiUrl}/items/${cartItemId}`, request)
      .pipe(
        tap(cart => this.cartSubject.next(cart)),
        catchError(error => {
          this.emitError(error, 'Unable to update cart item.');
          return throwError(() => error);
        })
      );
  }

  removeItem(cartItemId: number): Observable<string> {
    return this.http
      .delete(`${this.apiUrl}/items/${cartItemId}`, { responseType: 'text' })
      .pipe(
        tap(() => {
          const current = this.cartSubject.value;
          if (!current) {
            return;
          }
          const remaining = current.items.filter(item => item.cartItemId !== cartItemId);
          this.cartSubject.next({
            ...current,
            items: remaining,
            totalAmount: remaining.reduce((sum, item) => sum + item.subtotal, 0)
          });
        }),
        catchError(error => {
          this.emitError(error, 'Unable to remove cart item.');
          return throwError(() => error);
        })
      );
  }

  removeItemsBatch(cartItemIds: number[]): Observable<string[]> {
    return from(cartItemIds).pipe(
      mergeMap(id => this.removeItem(id)),
      toArray()
    );
  }

  clearCart(): Observable<string> {
    return this.http
      .delete(this.apiUrl, { responseType: 'text' })
      .pipe(
        tap(() => {
          const current = this.cartSubject.value;
          this.cartSubject.next({
            cartId: current?.cartId ?? 0,
            items: [],
            totalAmount: 0
          });
        }),
        catchError(error => {
          this.emitError(error, 'Unable to clear your cart.');
          return throwError(() => error);
        })
      );
  }

  resetCartState(): void {
    this.cartSubject.next(null);
  }

  private emitError(error: { error?: unknown }, fallback: string): void {
    const message = typeof error?.error === 'string' && error.error ? error.error : fallback;
    this.cartActionErrorSubject.next(message);
  }
}
