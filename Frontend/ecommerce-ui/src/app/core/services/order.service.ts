import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  OrderResponse,
  OrderListItem,
  CancelOrderResponse
} from '../models/order.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/orders`;

  placeOrder(): Observable<OrderResponse> {
    return this.http.post<OrderResponse>(this.apiUrl, {});
  }

  getMyOrders(): Observable<OrderListItem[]> {
    return this.http.get<OrderListItem[]>(this.apiUrl);
  }

  getOrderById(id: number): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(`${this.apiUrl}/${id}`);
  }

  cancelOrder(id: number): Observable<CancelOrderResponse> {
    return this.http.put<CancelOrderResponse>(
      `${this.apiUrl}/${id}/cancel`,
      {}
    );
  }
}
