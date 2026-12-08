import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
        <p class="status-message">Loading order confirmation...</p>
      } @else if (errorMessage()) {
        <p class="cart-error" role="alert">{{ errorMessage() }}</p>
        <div class="center-actions">
          <a routerLink="/orders" class="cart-action">View My Orders</a>
        </div>
      } @else if (order(); as currentOrder) {
        <section class="confirmation-card">
          <div class="success-symbol" aria-hidden="true">&#10003;</div>
          <p class="eyebrow">ORDER DETAILS</p>
          <h1>Thank you for your order!</h1>
          <p>Your order has been successfully recorded.</p>

          <div class="order-information">
            <p>Order ID: <strong>#{{ currentOrder.orderId }}</strong></p>
            <p>Status: <strong>{{ currentOrder.status }}</strong></p>
            <p>Date: <strong>{{ currentOrder.orderDate | date:'medium' }}</strong></p>
          </div>

          <h2>Order Items</h2>
          @for (item of currentOrder.items; track item.orderItemId) {
            <div class="summary-row">
              <span>{{ item.productName }} &times; {{ item.quantity }}</span>
              <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
            </div>
          }

          <div class="summary-row total-row">
            <strong>Total Amount</strong>
            <strong>&#8377;{{ currentOrder.totalAmount | number:'1.2-2' }}</strong>
          </div>

          @if (currentOrder.status === 'Pending') {
            <p class="checkout-note">
              Payment is not processed yet. Your order is currently Pending.
            </p>
            <a [routerLink]="['/payment', currentOrder.orderId]" class="checkout-button pay-link-button">
              Proceed to Payment
            </a>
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

  order = signal<OrderResponse | null>(null);
  loading = signal(true);
  errorMessage = signal('');

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.errorMessage.set('Invalid order ID.');
      this.loading.set(false);
      return;
    }

    this.orderService.getOrderById(id).subscribe({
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
}
