import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OrderService } from '../../core/services/order.service';
import { OrderResponse } from '../../core/models/order.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-order-confirmation',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="order-page">
      @if (loading()) {
        <p class="status-message">Loading order details...</p>
      } @else if (errorMessage()) {
        <p class="cart-error" role="alert">{{ errorMessage() }}</p>
        <div class="center-actions">
          <a routerLink="/orders" class="cart-action">View My Orders</a>
        </div>
      } @else if (order(); as currentOrder) {
        <section class="confirmation-card">
          <div class="success-symbol" aria-hidden="true">&#10003;</div>
          <p class="eyebrow">ORDER DETAILS</p>
          <h1>Order #{{ currentOrder.orderId }}</h1>
          <p>
            {{
              currentOrder.status === 'Cancelled'
                ? 'This order has been cancelled and stock was restored.'
                : currentOrder.status === 'Completed'
                  ? 'Thank you! Your order and demo payment are completed.'
                  : 'Your order has been successfully recorded.'
            }}
          </p>

          @if (actionMessage()) {
            <p [class]="actionError() ? 'cart-error' : 'cart-message'" role="status">
              {{ actionMessage() }}
            </p>
          }

          <div class="order-information">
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

          <h2>Order Items</h2>
          @for (item of currentOrder.items; track item.orderItemId) {
            <div class="summary-row">
              <div>
                <strong>{{ item.productName }}</strong>
                <div class="muted-meta">
                  {{ item.quantity }} &times; &#8377;{{ item.unitPrice | number:'1.2-2' }} each
                </div>
              </div>
              <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
            </div>
          }

          <div class="summary-row total-row">
            <strong>Total Amount</strong>
            <strong>&#8377;{{ currentOrder.totalAmount | number:'1.2-2' }}</strong>
          </div>

          @if (currentOrder.status === 'Pending') {
            <p class="checkout-note">
              Your order is currently Pending. You can complete simulated payment or cancel it while Pending.
            </p>
            <a [routerLink]="['/payment', currentOrder.orderId]" class="checkout-button pay-link-button">
              Proceed to Payment
            </a>
            <button
              type="button"
              class="cancel-order-button"
              [disabled]="cancelling()"
              (click)="cancelOrder(currentOrder.orderId)">
              {{ cancelling() ? 'Cancelling Order...' : 'Cancel Order' }}
            </button>
          }

          <a routerLink="/orders" class="cart-action">View My Orders</a>
          <a routerLink="/products" class="secondary-order-link">Continue Shopping</a>
        </section>
      }
    </main>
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

  cancelOrder(id: number): void {
    if (!confirm(`Are you sure you want to cancel order #${id}?`)) {
      return;
    }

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
