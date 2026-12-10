import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  CreatePaymentRequest,
  PaymentResponse,
  UpdatePaymentStatusRequest
} from '../models/payment.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PaymentService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/payments`;

  createPayment(request: CreatePaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(this.apiUrl, request);
  }

  getPaymentByOrder(orderId: number): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(`${this.apiUrl}/order/${orderId}`);
  }

  updatePaymentStatus(
    paymentId: number,
    request: UpdatePaymentStatusRequest
  ): Observable<PaymentResponse> {
    return this.http.put<PaymentResponse>(
      `${this.apiUrl}/${paymentId}/status`,
      request
    );
  }
}
