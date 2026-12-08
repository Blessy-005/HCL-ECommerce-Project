import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PaymentService } from '../../core/services/payment.service';
import { PaymentResponse } from '../../core/models/payment.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="payment-page">
      <section class="payment-card">
        @if (!payment()) {
          <h1>Complete Your Payment</h1>
          <p class="subtitle">Choose a payment method for Order #{{ orderId }}.</p>

          <label for="paymentMethod">Payment Method</label>
          <select
            id="paymentMethod"
            [value]="paymentMethod()"
            (change)="paymentMethod.set($any($event.target).value)">
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="CashOnDelivery">Cash on Delivery</option>
          </select>

          <p class="notice">
            This is a demo payment flow. No real money will be charged.
            The backend creates a Pending payment record.
          </p>

          @if (errorMessage()) {
            <p class="error" role="alert">{{ errorMessage() }}</p>
          }

          <button type="button" (click)="submitPayment()" [disabled]="loading() || !orderId">
            {{ loading() ? 'Processing...' : 'Create Payment' }}
          </button>

          <a routerLink="/orders">Back to My Orders</a>
        } @else {
          <div class="success-icon" aria-hidden="true">&#10003;</div>
          <h1>Payment Record Created</h1>
          <p class="subtitle">Your payment record was successfully created.</p>

          <div class="payment-details">
            <p><strong>Payment ID:</strong> #{{ payment()!.paymentId }}</p>
            <p><strong>Order ID:</strong> #{{ payment()!.orderId }}</p>
            <p><strong>Amount:</strong> &#8377;{{ payment()!.amount.toFixed(2) }}</p>
            <p><strong>Method:</strong> {{ payment()!.paymentMethod }}</p>
            <p><strong>Status:</strong> {{ payment()!.paymentStatus }}</p>
          </div>

          <p class="notice">
            This demo does not process an actual payment. Your payment status
            remains Pending until a real payment gateway is integrated.
          </p>

          <a routerLink="/orders">View My Orders</a>
          <a routerLink="/products">Continue Shopping</a>
        }
      </section>
    </main>
  `,
  styles: [`
    .payment-page {
      min-height: calc(100vh - 68px);
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 32px 16px;
      background: #f5f7fb;
    }
    .payment-card {
      width: 100%;
      max-width: 480px;
      padding: 32px;
      background: white;
      border-radius: 14px;
      box-shadow: 0 5px 24px rgba(0,0,0,.08);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    h1 { margin: 0; color: #172554; }
    .subtitle { color: #64748b; margin: 0; }
    label { font-weight: 600; }
    select {
      padding: 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 15px;
      background: white;
    }
    button {
      padding: 13px;
      border: 0;
      border-radius: 8px;
      background: #2563eb;
      color: white;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled { opacity: .6; cursor: not-allowed; }
    a { color: #2563eb; text-align: center; text-decoration: none; }
    .notice {
      padding: 12px;
      background: #eff6ff;
      color: #1e40af;
      border-radius: 8px;
      font-size: 13px;
      line-height: 1.5;
    }
    .error { color: #dc2626; margin: 0; }
    .success-icon {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: #dcfce7;
      color: #15803d;
      font-size: 30px;
      font-weight: 700;
    }
    .payment-details {
      padding: 14px;
      background: #f8fafc;
      border-radius: 8px;
    }
    .payment-details p { margin: 9px 0; }
  `]
})
export class PaymentComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private paymentService = inject(PaymentService);

  orderId = 0;
  paymentMethod = signal<'UPI' | 'Card' | 'CashOnDelivery'>('UPI');
  payment = signal<PaymentResponse | null>(null);
  errorMessage = signal('');
  loading = signal(false);

  ngOnInit(): void {
    this.orderId = Number(this.route.snapshot.paramMap.get('orderId'));

    if (!Number.isInteger(this.orderId) || this.orderId < 1) {
      this.errorMessage.set('Invalid order ID. Open payment from a valid order.');
    }
  }

  submitPayment(): void {
    if (!this.orderId || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set('');

    this.paymentService.createPayment({
      orderId: this.orderId,
      paymentMethod: this.paymentMethod()
    }).subscribe({
      next: response => {
        this.payment.set(response);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);

        if (error.status === 409) {
          this.errorMessage.set(
            'Payment cannot be created. This order may already have a payment or may be cancelled.'
          );
        } else if (error.status === 401) {
          this.errorMessage.set('Please log in again to continue.');
          void this.router.navigate(['/login']);
        } else {
          this.errorMessage.set(
            error.error?.message || error.error?.title ||
            'Unable to create payment. Please check the API and try again.'
          );
        }
      }
    });
  }
}
