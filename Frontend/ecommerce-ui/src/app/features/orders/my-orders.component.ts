import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../core/services/order.service';
import { OrderListItem } from '../../core/models/order.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent, ConfirmDialogComponent, SiteFooterComponent],
  template: `
    <app-navbar />

    <main class="order-page">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a routerLink="/">Home</a>
        <span aria-hidden="true">/</span>
        <span>My Orders</span>
      </nav>

      <section class="cart-heading">
        <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">YOUR ACCOUNT</p>
        <h1>My Orders</h1>
        <p>Track order statuses, simulate demo payments, or cancel eligible pending orders.</p>
      </section>

      @if (message()) {
        <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
          {{ message() }}
        </p>
      }

      @if (loading()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading your orders...</p>
        </div>
      } @else if (errorMessage()) {
        <div class="management-card">
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadOrders()">Retry</button>
          </div>
        </div>
      } @else if (orders().length === 0) {
        <section class="empty-cart">
          <div class="empty-cart-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <h2>No orders yet</h2>
          <p>Your placed orders will appear here.</p>
          <a routerLink="/products" class="primary-btn link-btn">Explore Products</a>
        </section>
      } @else {
        <section class="orders-list">
          @for (order of orders(); track order.orderId) {
            <article class="order-card">
              <div class="order-card-heading">
                <div>
                  <h2>Order #{{ order.orderId }}</h2>
                  <span class="muted-meta">{{ order.orderDate | date:'medium' }}</span>
                </div>
                <div style="display: flex; align-items: center; gap: 12px;">
                  <strong class="order-amount">&#8377;{{ order.totalAmount | number:'1.2-2' }}</strong>
                  <span class="order-status" [class]="'order-status status-' + order.status.toLowerCase()">
                    {{ order.status }}
                  </span>
                </div>
              </div>

              <div class="order-information">
                <p>Items: <strong>{{ order.itemCount }}</strong></p>
                @if (order.deliveryAddress) {
                  <p>Delivery Address: <strong>{{ order.deliveryAddress }}</strong></p>
                }
                <p>Payment Status: <strong>{{ order.paymentStatus || 'Not Paid Yet' }}</strong></p>
              </div>

              <div class="order-actions">
                <button
                  type="button"
                  class="primary-btn small-btn"
                  (click)="viewOrder(order.orderId)">
                  View Details
                </button>

                @if (order.status === 'Pending') {
                  <button
                    type="button"
                    class="pay-order-button small-btn"
                    (click)="payNow(order.orderId)">
                    Pay Now
                  </button>

                  <button
                    type="button"
                    class="cancel-order-button small-btn"
                    [disabled]="cancellingOrderId() === order.orderId"
                    (click)="requestCancel(order.orderId)">
                    {{ cancellingOrderId() === order.orderId ? 'Cancelling...' : 'Cancel Order' }}
                  </button>
                }
              </div>
            </article>
          }
        </section>
      }
    </main>

    <app-confirm-dialog
      [open]="pendingCancelId() !== null"
      [title]="'Cancel Order #' + pendingCancelId() + '?'"
      message="Cancelling this Pending order will restore item stock to inventory."
      confirmLabel="Yes, Cancel Order"
      cancelLabel="Keep Order"
      (confirmed)="confirmCancel()"
      (cancelled)="pendingCancelId.set(null)"
    />

    <app-site-footer />
  `
})
export class MyOrdersComponent implements OnInit {
  private orderService = inject(OrderService);
  private router = inject(Router);

  orders = signal<OrderListItem[]>([]);
  loading = signal(true);
  cancellingOrderId = signal<number | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);
  pendingCancelId = signal<number | null>(null);

  ngOnInit(): void {
    this.loadOrders();
  }

  loadOrders(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.orderService.getMyOrders().subscribe({
      next: response => {
        this.orders.set(response);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          error.status === 401
            ? 'Please log in to view your orders.'
            : typeof error.error === 'string'
              ? error.error
              : 'Unable to load your orders.'
        );
        this.loading.set(false);
      }
    });
  }

  viewOrder(id: number): void {
    void this.router.navigate(['/orders', id]);
  }

  payNow(id: number): void {
    void this.router.navigate(['/payment', id]);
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
    this.cancellingOrderId.set(id);
    this.message.set('');
    this.messageIsError.set(false);

    this.orderService.cancelOrder(id).subscribe({
      next: response => {
        this.cancellingOrderId.set(null);
        this.message.set(response.message);
        this.loadOrders();
      },
      error: error => {
        this.cancellingOrderId.set(null);
        this.messageIsError.set(true);
        this.message.set(
          typeof error.error === 'string'
            ? error.error
            : 'Unable to cancel this order.'
        );
      }
    });
  }
}
