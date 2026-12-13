import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OrderService } from '../../core/services/order.service';
import { OrderResponse } from '../../core/models/order.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

@Component({
  selector: 'app-order-confirmation',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, ConfirmDialogComponent, SiteFooterComponent],
  template: `
    <app-navbar />

    <main class="order-page">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a routerLink="/">Home</a>
        <span aria-hidden="true">/</span>
        <a routerLink="/orders">My Orders</a>
        @if (order(); as currentOrder) {
          <span aria-hidden="true">/</span>
          <span>Order #{{ currentOrder.orderId }}</span>
        }
      </nav>

      @if (loading()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading order details...</p>
        </div>
      } @else if (errorMessage()) {
        <section class="confirmation-card">
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <a routerLink="/orders" class="primary-btn link-btn">View My Orders</a>
          </div>
        </section>
      } @else if (order(); as currentOrder) {
        <section class="confirmation-card">
          <div style="text-align: center; margin-bottom: 20px;">
            <div
              class="success-symbol"
              [style.background]="currentOrder.status === 'Cancelled' ? 'var(--danger-soft)' : 'var(--success-soft)'"
              [style.color]="currentOrder.status === 'Cancelled' ? 'var(--danger)' : 'var(--success)'"
              aria-hidden="true">
              {{ currentOrder.status === 'Cancelled' ? '!' : '✓' }}
            </div>
            <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">ORDER DETAILS</p>
            <h1 style="margin: 0 0 6px;">Order #{{ currentOrder.orderId }}</h1>
            <p class="muted-meta" style="margin: 0; font-size: 14px;">
              {{
                currentOrder.status === 'Cancelled'
                  ? 'This order has been cancelled and stock was restored.'
                  : currentOrder.status === 'Completed'
                    ? 'Thank you! Your order and demo payment are completed.'
                    : 'Your order has been successfully recorded.'
              }}
            </p>
          </div>

          @if (actionMessage()) {
            <p [class]="actionError() ? 'cart-error' : 'cart-message'" role="status">
              {{ actionMessage() }}
            </p>
          }

          <div class="order-information" style="padding: 16px; background: var(--surface-subtle); border-radius: var(--radius-sm); border: 1px solid var(--border); margin-bottom: 22px;">
            <p>Order ID: <strong>#{{ currentOrder.orderId }}</strong></p>
            <p>
              Order Status:
              <strong class="order-status" [class]="'order-status status-' + currentOrder.status.toLowerCase()">
                {{ currentOrder.status }}
              </strong>
            </p>
            <p>
              Payment Status:
              <strong>{{ currentOrder.paymentStatus || 'Not Paid Yet' }}</strong>
            </p>
            <p>Date: <strong>{{ currentOrder.orderDate | date:'medium' }}</strong></p>
            @if (currentOrder.deliveryAddress) {
              <p>Delivery Address: <strong>{{ currentOrder.deliveryAddress }}</strong></p>
            }
          </div>

          <h2 style="margin: 0 0 12px; font-size: 18px;">Order Items</h2>
          <div style="border-top: 1px solid var(--border); margin-bottom: 14px;">
            @for (item of currentOrder.items; track item.orderItemId) {
              <div class="summary-row" style="border-bottom: 1px solid var(--border); padding: 12px 0;">
                <div>
                  <strong>{{ item.productName }}</strong>
                  <div class="muted-meta">
                    {{ item.quantity }} &times; &#8377;{{ item.unitPrice | number:'1.2-2' }} each
                  </div>
                </div>
                <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
              </div>
            }
          </div>

          <div class="summary-row total-row" style="margin-bottom: 18px;">
            <strong>Total Amount</strong>
            <strong>&#8377;{{ currentOrder.totalAmount | number:'1.2-2' }}</strong>
          </div>

          @if (currentOrder.status === 'Pending') {
            <p class="dashboard-alert-banner">
              Your order is currently Pending. You can complete simulated payment or cancel it while Pending.
            </p>
          }

          <div class="form-actions">
            @if (currentOrder.status === 'Pending') {
              <a [routerLink]="['/payment', currentOrder.orderId]" class="pay-order-button link-btn">
                Proceed to Payment
              </a>
              <button
                type="button"
                class="cancel-order-button"
                [disabled]="cancelling()"
                (click)="requestCancel(currentOrder.orderId)">
                {{ cancelling() ? 'Cancelling Order...' : 'Cancel Order' }}
              </button>
            }

            <a routerLink="/orders" class="secondary-btn link-btn">View My Orders</a>
            <a routerLink="/products" class="secondary-btn link-btn">Continue Shopping</a>
          </div>
        </section>
      }
    </main>

    <app-confirm-dialog
      [open]="pendingCancelId() !== null"
      [title]="'Cancel Order #' + pendingCancelId() + '?'"
      message="Cancelling this Pending order will immediately restore item stock to inventory."
      confirmLabel="Yes, Cancel Order"
      cancelLabel="Keep Order"
      (confirmed)="confirmCancel()"
      (cancelled)="pendingCancelId.set(null)"
    />

    <app-site-footer />
  `
})
export class OrderConfirmationComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private orderService = inject(OrderService);
  private destroyRef = inject(DestroyRef);

  order = signal<OrderResponse | null>(null);
  loading = signal(true);
  cancelling = signal(false);
  errorMessage = signal('');
  actionMessage = signal('');
  actionError = signal(false);
  pendingCancelId = signal<number | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.errorMessage.set('Invalid order ID.');
      this.loading.set(false);
      return;
    }

    this.loadOrder(id);
  }

  loadOrder(id: number): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.orderService
      .getOrderById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.order.set(response);
          this.loading.set(false);
        },
        error: error => {
          this.errorMessage.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to load order details.'
          );
          this.loading.set(false);
        }
      });
  }

  requestCancel(id: number): void {
    this.pendingCancelId.set(id);
  }

  confirmCancel(): void {
    const id = this.pendingCancelId();
    this.pendingCancelId.set(null);
    if (id !== null) {
      this.executeCancel(id);
    }
  }

  cancelOrder(id: number): void {
    if (!confirm(`Are you sure you want to cancel order #${id}?`)) {
      return;
    }
    this.executeCancel(id);
  }

  private executeCancel(id: number): void {
    this.cancelling.set(true);
    this.actionMessage.set('');
    this.actionError.set(false);

    this.orderService
      .cancelOrder(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.cancelling.set(false);
          this.actionMessage.set(response.message);
          const current = this.order();
          if (current) {
            this.order.set({ ...current, status: response.status });
          }
        },
        error: error => {
          this.cancelling.set(false);
          this.actionError.set(true);
          this.actionMessage.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to cancel this order.'
          );
        }
      });
  }
}
