import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { CartResponse, CartItem } from '../../core/models/cart.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="cart-page">
      <section class="cart-heading">
        <p class="eyebrow">YOUR SHOPPING</p>
        <h1>Shopping Cart</h1>
        <p>Review your selected products before checkout.</p>
      </section>

      @if (loading()) {
        <p class="cart-status">Loading your cart...</p>
      } @else if (errorMessage()) {
        <p class="cart-error" role="alert">{{ errorMessage() }}</p>
        <div class="center-actions">
          <button type="button" class="cart-action" (click)="loadCart()">Retry</button>
          <a routerLink="/login" class="cart-action secondary-link">Go to Login</a>
        </div>
      } @else if (cart(); as currentCart) {
        @if (currentCart.items.length === 0) {
          <section class="empty-cart">
            <h2>Your cart is empty</h2>
            <p>Explore our products and add something you like.</p>
            <a routerLink="/products" class="cart-action">Explore Products</a>
          </section>
        } @else {
          @if (message()) {
            <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
              {{ message() }}
            </p>
          }

          <section class="cart-layout">
            <div class="cart-items">
              @for (item of currentCart.items; track item.cartItemId) {
                <article class="cart-item">
                  <div class="cart-product-icon" aria-hidden="true">
                    {{ item.productName.slice(0, 1).toUpperCase() }}
                  </div>

                  <div class="cart-product-info">
                    <h2>
                      <a [routerLink]="['/products', item.productId]" class="product-title-link">
                        {{ item.productName }}
                      </a>
                    </h2>
                    <p>Unit Price: &#8377;{{ item.price | number:'1.2-2' }}</p>

                    <div class="quantity-controls">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        (click)="updateQuantity(item, item.quantity - 1)"
                        [disabled]="item.quantity <= 1 || updatingItemId() === item.cartItemId">
                        &#8722;
                      </button>
                      <strong>{{ item.quantity }}</strong>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        (click)="updateQuantity(item, item.quantity + 1)"
                        [disabled]="updatingItemId() === item.cartItemId">
                        +
                      </button>
                    </div>
                  </div>

                  <div class="cart-item-end">
                    <span>Subtotal</span>
                    <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
                    <button
                      type="button"
                      class="remove-button"
                      [disabled]="updatingItemId() === item.cartItemId"
                      (click)="removeItem(item.cartItemId)">
                      Remove
                    </button>
                  </div>
                </article>
              }
            </div>

            <aside class="cart-summary">
              <h2>Order Summary</h2>
              @if (cartSummary$ | async; as summary) {
                <div class="summary-row">
                  <span>Products</span>
                  <strong>{{ summary.items.length }}</strong>
                </div>
                <div class="summary-row">
                  <span>Total Units</span>
                  <strong>{{ summary.itemCount }}</strong>
                </div>
                <div class="summary-row total-row">
                  <span>Total</span>
                  <strong>&#8377;{{ summary.totalAmount | number:'1.2-2' }}</strong>
                </div>
              }

              <button
                type="button"
                class="checkout-button"
                [disabled]="placingOrder() || clearingCart()"
                (click)="placeOrder()">
                {{ placingOrder() ? 'Placing Order...' : 'Place Order' }}
              </button>

              <button
                type="button"
                class="clear-cart-button"
                [disabled]="placingOrder() || clearingCart()"
                (click)="clearCart()">
                {{ clearingCart() ? 'Clearing...' : 'Clear Cart' }}
              </button>

              <p class="checkout-note">
                Your order will be created with Pending status.
              </p>
            </aside>
          </section>
        }
      }
    </main>
  `
})
export class CartComponent implements OnInit {
  private cartService = inject(CartService);
  private orderService = inject(OrderService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  cart = signal<CartResponse | null>(null);
  cartSummary$ = this.cartService.cartSummary$;
  loading = signal(true);
  placingOrder = signal(false);
  clearingCart = signal(false);
  updatingItemId = signal<number | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);

  ngOnInit(): void {
    this.cartService.cart$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(sharedCart => {
        if (sharedCart) {
          this.cart.set(sharedCart);
        }
      });

    this.loadCart();
  }

  loadCart(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.cartService
      .getCart()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.cart.set(response);
          this.loading.set(false);
        },
        error: error => {
          this.errorMessage.set(
            error.status === 401
              ? 'Please log in to view your cart.'
              : 'Unable to load your cart. Please check whether the API is running.'
          );
          this.loading.set(false);
        }
      });
  }

  updateQuantity(item: CartItem, quantity: number): void {
    if (quantity < 1) {
      this.messageIsError.set(true);
      this.message.set('Quantity must be at least 1.');
      return;
    }

    this.updatingItemId.set(item.cartItemId);
    this.message.set('');
    this.messageIsError.set(false);

    this.cartService
      .updateItem(item.cartItemId, quantity)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.updatingItemId.set(null);
          this.cart.set(response);
          this.message.set('Cart quantity updated.');
        },
        error: error => {
          this.updatingItemId.set(null);
          this.messageIsError.set(true);
          this.message.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to update quantity.'
          );
        }
      });
  }

  removeItem(cartItemId: number): void {
    this.updatingItemId.set(cartItemId);
    this.message.set('');
    this.messageIsError.set(false);

    this.cartService
      .removeItem(cartItemId)
      .pipe(
        switchMap(() => this.cartService.getCart()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: updatedCart => {
          this.updatingItemId.set(null);
          this.cart.set(updatedCart);
          this.message.set('Product removed from cart.');
        },
        error: error => {
          this.updatingItemId.set(null);
          this.messageIsError.set(true);
          this.message.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to remove product.'
          );
        }
      });
  }

  clearCart(): void {
    this.clearingCart.set(true);
    this.message.set('');
    this.messageIsError.set(false);

    this.cartService
      .clearCart()
      .pipe(
        map(() => ({ cartId: this.cart()?.cartId ?? 0, items: [], totalAmount: 0 })),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: emptyCart => {
          this.clearingCart.set(false);
          this.cart.set(emptyCart);
          this.message.set('Cart cleared successfully.');
        },
        error: error => {
          this.clearingCart.set(false);
          this.messageIsError.set(true);
          this.message.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to clear cart.'
          );
        }
      });
  }

  placeOrder(): void {
    if (this.placingOrder() || !this.cart()?.items.length) return;

    this.placingOrder.set(true);
    this.message.set('');
    this.messageIsError.set(false);

    this.orderService
      .placeOrder()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: order => {
          this.placingOrder.set(false);
          this.cartService.resetCartState();
          void this.router.navigate(['/order-confirmation', order.orderId]);
        },
        error: error => {
          this.placingOrder.set(false);
          this.messageIsError.set(true);
          this.message.set(
            typeof error.error === 'string'
              ? error.error
              : 'Unable to place order. Please try again.'
          );
        }
      });
  }
}
