import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { PaymentService } from '../../core/services/payment.service';
import { PaymentResponse } from '../../core/models/payment.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="payment-page">
      <section class="payment-card">
        @if (initializing()) {
          <p class="subtitle">Checking payment status for Order #{{ orderId }}...</p>
        } @else if (!payment()) {
          <h1>Complete Your Payment</h1>
          <p class="subtitle">Choose a simulated payment method for Order #{{ orderId }}.</p>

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
            Demo simulation only: no real payment gateway is connected and no real money will be charged.
            Submitting creates a Pending demo payment record that you can simulate completing or failing.
          </p>

          @if (errorMessage()) {
            <p class="error" role="alert">{{ errorMessage() }}</p>
          }

          <button type="button" (click)="submitPayment()" [disabled]="loading() || !orderId">
            {{ loading() ? 'Creating...' : 'Create Payment' }}
          </button>

          <a [routerLink]="['/orders', orderId]" *ngIf="orderId > 0">Back to Order Details</a>
          <a routerLink="/orders">Back to My Orders</a>
        } @else if (payment(); as currentPayment) {
          <div class="success-icon" aria-hidden="true">&#10003;</div>
          <h1>
            {{
              currentPayment.paymentStatus === 'Completed'
                ? 'Simulated Payment Completed'
                : currentPayment.paymentStatus === 'Failed'
                  ? 'Simulated Payment Failed'
                  : 'Payment Record Created'
            }}
          </h1>
          <p class="subtitle">Demo payment record details for Order #{{ currentPayment.orderId }}.</p>

          <div class="payment-details">
            <p><strong>Payment ID:</strong> #{{ currentPayment.paymentId }}</p>
            <p><strong>Order ID:</strong> #{{ currentPayment.orderId }}</p>
            <p><strong>Amount:</strong> &#8377;{{ currentPayment.amount.toFixed(2) }}</p>
            <p><strong>Method:</strong> {{ currentPayment.paymentMethod }}</p>
            <p><strong>Status:</strong> {{ currentPayment.paymentStatus }}</p>
            @if (currentPayment.paymentDate) {
              <p><strong>Updated On:</strong> {{ currentPayment.paymentDate | date:'medium' }}</p>
            }
          </div>

          @if (statusMessage()) {
            <p class="notice" role="status">{{ statusMessage() }}</p>
          }

          @if (errorMessage()) {
            <p class="error" role="alert">{{ errorMessage() }}</p>
          }

          @if (currentPayment.paymentStatus !== 'Completed') {
            <p class="notice">
              Use the demo controls below to simulate completing or failing this payment.
              No real money is charged.
            </p>

            <button
              type="button"
              (click)="simulateStatus('Completed')"
              [disabled]="updatingStatus()">
              {{ updatingStatus() ? 'Updating...' : 'Simulate Payment Success' }}
            </button>

            <button
              type="button"
              class="fail-sim-btn"
              (click)="simulateStatus('Failed')"
              [disabled]="updatingStatus()">
              {{ updatingStatus() ? 'Updating...' : 'Simulate Payment Failure' }}
            </button>
          } @else {
            <p class="notice">
              This demo payment has been marked Completed. No real money was transferred.
            </p>
          }

          <a [routerLink]="['/orders', currentPayment.orderId]">View Order Details</a>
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
    button.fail-sim-btn {
      background: #dc2626;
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
      margin: 0;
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
  private destroyRef = inject(DestroyRef);

  orderId = 0;
  paymentMethod = signal<'UPI' | 'Card' | 'CashOnDelivery'>('UPI');
  payment = signal<PaymentResponse | null>(null);
  initializing = signal(false);
  errorMessage = signal('');
  statusMessage = signal('');
  loading = signal(false);
  updatingStatus = signal(false);

  ngOnInit(): void {
    this.orderId = Number(this.route.snapshot.paramMap.get('orderId'));

    if (!Number.isInteger(this.orderId) || this.orderId < 1) {
      this.errorMessage.set('Invalid order ID. Open payment from a valid order.');
      return;
    }

    this.initializing.set(true);
    this.paymentService
      .getPaymentByOrder(this.orderId)
      .pipe(
        catchError(err => {
          if (err.status === 401) {
            void this.router.navigate(['/login']);
          }
          return of(null);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(existing => {
        if (existing) {
          this.payment.set(existing);
        }
        this.initializing.set(false);
      });
  }

  submitPayment(): void {
    if (!this.orderId || this.loading()) return;

    this.loading.set(true);
    this.errorMessage.set('');
    this.statusMessage.set('');

    this.paymentService
      .createPayment({
        orderId: this.orderId,
        paymentMethod: this.paymentMethod()
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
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
              typeof error.error === 'string'
                ? error.error
                : error.error?.message || error.error?.title ||
                  'Unable to create payment. Please check the API and try again.'
            );
          }
        }
      });
  }

  simulateStatus(targetStatus: 'Completed' | 'Failed'): void {
    const current = this.payment();
    if (!current || this.updatingStatus()) return;

    this.updatingStatus.set(true);
    this.errorMessage.set('');
    this.statusMessage.set('');

    this.paymentService
      .updatePaymentStatus(current.paymentId, { paymentStatus: targetStatus })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: updated => {
          this.payment.set(updated);
          this.updatingStatus.set(false);
          this.statusMessage.set(
            targetStatus === 'Completed'
              ? 'Demo payment marked as Completed and order confirmed.'
              : 'Demo payment marked as Failed. You can retry payment simulation.'
          );
        },
        error: error => {
          this.updatingStatus.set(false);
          this.errorMessage.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to update simulated payment status.'
          );
        }
      });
  }
}
