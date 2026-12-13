import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { PaymentService } from '../../core/services/payment.service';
import { PaymentResponse } from '../../core/models/payment.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, SiteFooterComponent],
  template: `
    <app-navbar />

    <main class="order-page">
      <div class="payment-shell">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a routerLink="/">Home</a>
          <span aria-hidden="true">/</span>
          <a routerLink="/orders">My Orders</a>
          @if (orderId > 0) {
            <span aria-hidden="true">/</span>
            <a [routerLink]="['/orders', orderId]">Order #{{ orderId }}</a>
          }
          <span aria-hidden="true">/</span>
          <span>Payment</span>
        </nav>

        <section class="confirmation-card payment-card-grid">
          @if (initializing()) {
            <div class="loading-panel" style="border: 0; box-shadow: none; padding: 24px 0;" role="status">
              <div class="spinner" aria-hidden="true"></div>
              <p class="muted-meta" style="margin: 0; font-size: 15px;">Checking payment status for Order #{{ orderId }}...</p>
            </div>
          } @else if (!payment()) {
            <div>
              <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">SIMULATED PAYMENT</p>
              <h1 style="margin: 0 0 6px;">Complete Your Payment</h1>
              <p class="subtitle" style="margin: 0;">Choose a simulated payment method for Order #{{ orderId }}.</p>
            </div>

            <div class="form-field" style="margin-bottom: 0;">
              <label for="paymentMethod">Payment Method</label>
              <select
                id="paymentMethod"
                class="category-select"
                [value]="paymentMethod()"
                (change)="paymentMethod.set($any($event.target).value)">
                <option value="UPI">UPI</option>
                <option value="Card">Card</option>
                <option value="CashOnDelivery">Cash on Delivery</option>
              </select>
            </div>

            <p class="dashboard-alert-banner" style="margin: 0;">
              Demo simulation only: no real payment gateway is connected and no real money will be charged.
              Submitting creates a Pending demo payment record that you can simulate completing or failing.
            </p>

            @if (errorMessage()) {
              <p class="cart-error" style="margin: 0;" role="alert">{{ errorMessage() }}</p>
            }

            <div class="form-actions">
              <button type="button" class="primary-btn" (click)="submitPayment()" [disabled]="loading() || !orderId">
                {{ loading() ? 'Creating...' : 'Create Payment' }}
              </button>
              @if (orderId > 0) {
                <a [routerLink]="['/orders', orderId]" class="secondary-btn link-btn">Back to Order Details</a>
              }
              <a routerLink="/orders" class="secondary-btn link-btn">Back to My Orders</a>
            </div>
          } @else if (payment(); as currentPayment) {
            <div style="text-align: center;">
              <div
                class="success-symbol"
                [style.background]="currentPayment.paymentStatus === 'Failed' ? 'var(--danger-soft)' : currentPayment.paymentStatus === 'Pending' ? 'var(--warning-soft)' : 'var(--success-soft)'"
                [style.color]="currentPayment.paymentStatus === 'Failed' ? 'var(--danger)' : currentPayment.paymentStatus === 'Pending' ? 'var(--warning)' : 'var(--success)'"
                aria-hidden="true">
                {{ currentPayment.paymentStatus === 'Failed' ? '!' : '✓' }}
              </div>
              <h1 style="margin: 0 0 6px;">
                {{
                  currentPayment.paymentStatus === 'Completed'
                    ? 'Simulated Payment Completed'
                    : currentPayment.paymentStatus === 'Failed'
                      ? 'Simulated Payment Failed'
                      : 'Payment Record Created'
                }}
              </h1>
              <p class="muted-meta" style="margin: 0; font-size: 14px;">
                Demo payment record details for Order #{{ currentPayment.orderId }}.
              </p>
            </div>

            <div class="order-information" style="padding: 16px; background: var(--surface-subtle); border-radius: var(--radius-sm); border: 1px solid var(--border); margin: 0;">
              <p><strong>Payment ID:</strong> #{{ currentPayment.paymentId }}</p>
              <p><strong>Order ID:</strong> #{{ currentPayment.orderId }}</p>
              <p><strong>Amount:</strong> &#8377;{{ currentPayment.amount.toFixed(2) }}</p>
              <p><strong>Method:</strong> {{ currentPayment.paymentMethod }}</p>
              <p>
                <strong>Status:</strong>
                <span
                  class="order-status"
                  [class]="currentPayment.paymentStatus === 'Completed' ? 'status-completed' : currentPayment.paymentStatus === 'Failed' ? 'status-cancelled' : 'status-pending'">
                  {{ currentPayment.paymentStatus }}
                </span>
              </p>
              @if (currentPayment.paymentDate) {
                <p><strong>Updated On:</strong> {{ currentPayment.paymentDate | date:'medium' }}</p>
              }
            </div>

            @if (statusMessage()) {
              <p class="cart-message" style="margin: 0;" role="status">{{ statusMessage() }}</p>
            }

            @if (errorMessage()) {
              <p class="cart-error" style="margin: 0;" role="alert">{{ errorMessage() }}</p>
            }

            @if (currentPayment.paymentStatus !== 'Completed') {
              <p class="dashboard-alert-banner" style="margin: 0;">
                Use the demo controls below to simulate completing or failing this payment.
                No real money is charged.
              </p>

              <div class="form-actions">
                <button
                  type="button"
                  class="primary-btn"
                  (click)="simulateStatus('Completed')"
                  [disabled]="updatingStatus()">
                  {{ updatingStatus() ? 'Updating...' : 'Simulate Payment Success' }}
                </button>

                <button
                  type="button"
                  class="danger-button"
                  (click)="simulateStatus('Failed')"
                  [disabled]="updatingStatus()">
                  {{ updatingStatus() ? 'Updating...' : 'Simulate Payment Failure' }}
                </button>
              </div>
            } @else {
              <p class="cart-message" style="margin: 0;">
                This demo payment has been marked Completed. No real money was transferred.
              </p>
            }

            <div class="form-actions" style="border-top: 1px solid var(--border); padding-top: 16px;">
              <a [routerLink]="['/orders', currentPayment.orderId]" class="secondary-btn link-btn">View Order Details</a>
              <a routerLink="/orders" class="secondary-btn link-btn">View My Orders</a>
              <a routerLink="/products" class="secondary-btn link-btn">Continue Shopping</a>
            </div>
          }
        </section>
      </div>
    </main>

    <app-site-footer />
  `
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
