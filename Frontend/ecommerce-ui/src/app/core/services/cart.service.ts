import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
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

  getCart(): Observable<CartResponse> {
    return this.http.get<CartResponse>(this.apiUrl);
  }

  addItem(productId: number, quantity: number = 1): Observable<CartResponse> {
    const request: AddCartItemRequest = { productId, quantity };

    return this.http.post<CartResponse>(
      `${this.apiUrl}/items`,
      request
    );
  }

  updateItem(cartItemId: number, quantity: number): Observable<CartResponse> {
    const request: UpdateCartItemRequest = { quantity };

    return this.http.put<CartResponse>(
      `${this.apiUrl}/items/${cartItemId}`,
      request
    );
  }

  removeItem(cartItemId: number): Observable<string> {
    return this.http.delete(
      `${this.apiUrl}/items/${cartItemId}`,
      { responseType: 'text' }
    );
  }

  clearCart(): Observable<string> {
    return this.http.delete(
      this.apiUrl,
      { responseType: 'text' }
    );
  }
}
