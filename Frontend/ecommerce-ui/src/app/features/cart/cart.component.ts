import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';
import { CartService } from '../../core/services/cart.service';
import { CartResponse, CartItem } from '../../core/models/cart.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ProductVisualComponent } from '../../shared/components/product-visual.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NavbarComponent,
    ProductVisualComponent,
    ConfirmDialogComponent,
    SiteFooterComponent
  ],
  template: `
    <app-navbar />

    <main class="cart-page">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a routerLink="/">Home</a>
        <span aria-hidden="true">/</span>
        <a routerLink="/products">Products</a>
        <span aria-hidden="true">/</span>
        <span>Shopping Cart</span>
      </nav>

      <section class="cart-heading">
        <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">YOUR SHOPPING</p>
        <h1>Shopping Cart</h1>
        <p>Review item quantities, subtotals, and proceed to delivery address &amp; checkout.</p>
      </section>

      @if (loading()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading your cart...</p>
        </div>
      } @else if (errorMessage()) {
        <div class="management-card">
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadCart()">Retry</button>
            <a routerLink="/login" class="secondary-btn link-btn">Go to Login</a>
          </div>
        </div>
      } @else if (cart(); as currentCart) {
        @if (currentCart.items.length === 0) {
          <section class="empty-cart">
            <div class="empty-cart-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
            </div>
            <h2>Your cart is empty</h2>
            <p>Explore our products and add something you like.</p>
            <a routerLink="/products" class="primary-btn link-btn">Explore Products</a>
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
                    <app-product-visual size="sm" [productName]="item.productName" />
                  </div>

                  <div class="cart-product-info">
                    <h2>
                      <a [routerLink]="['/products', item.productId]" class="product-title-link">
                        {{ item.productName }}
                      </a>
                    </h2>
                    <p style="margin-bottom: 10px;">Unit Price: &#8377;{{ item.price | number:'1.2-2' }}</p>

                    <div class="quantity-controls">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        (click)="updateQuantity(item, item.quantity - 1)"
                        [disabled]="item.quantity <= 1 || updatingItemId() === item.cartItemId">
                        &#8722;
                      </button>
                      <span>{{ item.quantity }}</span>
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
                    <span class="muted-meta">Subtotal</span>
                    <strong>&#8377;{{ item.subtotal | number:'1.2-2' }}</strong>
                    <button
                      type="button"
                      class="remove-button small-btn"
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
                [disabled]="clearingCart()"
                (click)="proceedToCheckout()">
                Proceed to Checkout
              </button>

              <button
                type="button"
                class="clear-cart-button"
                [disabled]="clearingCart()"
                (click)="openClearConfirm()">
                {{ clearingCart() ? 'Clearing...' : 'Clear Cart' }}
              </button>

              <p class="checkout-note muted-meta" style="margin: 12px 0 0; text-align: center;">
                You will enter your delivery address on the next step.
              </p>
            </aside>
          </section>
        }
      }
    </main>

    <app-confirm-dialog
      [open]="showClearDialog()"
      title="Clear Shopping Cart?"
      message="All items currently in your cart will be removed. You can add them back anytime from the catalogue."
      confirmLabel="Clear Cart"
      cancelLabel="Keep Items"
      (confirmed)="confirmClearCart()"
      (cancelled)="showClearDialog.set(false)"
    />

    <app-site-footer />
  `
})
export class CartComponent implements OnInit {
  private cartService = inject(CartService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  cart = signal<CartResponse | null>(null);
  cartSummary$ = this.cartService.cartSummary$;
  loading = signal(true);
  clearingCart = signal(false);
  updatingItemId = signal<number | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);
  showClearDialog = signal(false);

  openClearConfirm(): void {
    this.showClearDialog.set(true);
  }

  confirmClearCart(): void {
    this.showClearDialog.set(false);
    this.clearCart();
  }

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

  proceedToCheckout(): void {
    if (!this.cart()?.items.length) return;
    void this.router.navigate(['/checkout']);
  }
}
