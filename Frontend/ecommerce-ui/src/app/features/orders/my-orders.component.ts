import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { OrderService } from '../../core/services/order.service';
import { OrderListItem } from '../../core/models/order.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-my-orders',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="order-page">
      <section class="cart-heading">
        <p class="eyebrow">YOUR ACCOUNT</p>
        <h1>My Orders</h1>
        <p>View and manage your orders.</p>
      </section>

      @if (message()) {
        <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
          {{ message() }}
        </p>
      }

      @if (loading()) {
        <p class="status-message">Loading your orders...</p>
      } @else if (errorMessage()) {
        <p class="cart-error" role="alert">{{ errorMessage() }}</p>
        <div class="center-actions">
          <button type="button" class="cart-action" (click)="loadOrders()">Retry</button>
        </div>
      } @else if (orders().length === 0) {
        <section class="empty-cart">
          <h2>No orders yet</h2>
          <p>Your placed orders will appear here.</p>
          <a routerLink="/products" class="cart-action">Explore Products</a>
        </section>
      } @else {
        <section class="orders-list">
          @for (order of orders(); track order.orderId) {
            <article class="order-card">
              <div class="order-card-heading">
                <h2>Order #{{ order.orderId }}</h2>
                <span class="order-status" [class]="'order-status status-' + order.status.toLowerCase()">
                  {{ order.status }}
                </span>
              </div>

              <p>{{ order.orderDate | date:'medium' }}</p>
              <p>Items: {{ order.itemCount }}</p>
              @if (order.deliveryAddress) {
                <p>Delivery Address: {{ order.deliveryAddress }}</p>
              }
              <p>Payment Status: <strong>{{ order.paymentStatus || 'Not Paid Yet' }}</strong></p>
              <strong class="order-amount">
                &#8377;{{ order.totalAmount | number:'1.2-2' }}
              </strong>

              <div class="order-actions">
                <button
                  type="button"
                  class="cart-action"
                  (click)="viewOrder(order.orderId)">
                  View Details
                </button>

                @if (order.status === 'Pending') {
                  <button
                    type="button"
                    class="pay-order-button"
                    (click)="payNow(order.orderId)">
                    Pay Now
                  </button>

                  <button
                    type="button"
                    class="cancel-order-button"
                    [disabled]="cancellingOrderId() === order.orderId"
                    (click)="cancelOrder(order.orderId)">
                    {{ cancellingOrderId() === order.orderId ? 'Cancelling...' : 'Cancel Order' }}
                  </button>
                }
              </div>
            </article>
          }
        </section>
      }
    </main>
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

  cancelOrder(id: number): void {
    if (!confirm(`Are you sure you want to cancel order #${id}?`)) {
      return;
    }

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
