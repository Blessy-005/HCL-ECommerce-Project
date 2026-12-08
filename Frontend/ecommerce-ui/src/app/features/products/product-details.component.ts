import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { Product } from '../../core/models/product.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ActiveStatusPipe } from '../../shared/pipes/active-status.pipe';
import { StatusHighlightDirective } from '../../shared/directives/status-highlight.directive';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NavbarComponent,
    ActiveStatusPipe,
    StatusHighlightDirective
  ],
  template: `
    <app-navbar />

    <main class="management-page">
      @if (loading()) {
        <p class="status-message">Loading product details...</p>
      } @else if (errorMessage()) {
        <p class="cart-error" role="alert">{{ errorMessage() }}</p>
        <div class="center-actions">
          <a routerLink="/products" class="cart-action">Back to Products</a>
        </div>
      } @else if (product(); as item) {
        <section class="confirmation-card details-card">
          <div class="card-header-row">
            <span class="product-category">
              {{ item.categoryName || item.category?.categoryName || 'General' }}
            </span>
            <span class="status-badge" [appStatusHighlight]="item.isActive">
              {{ item.isActive | activeStatus }}
            </span>
          </div>

          <h1>{{ item.productName }}</h1>
          <p class="details-description">
            {{ item.description || 'No description provided for this product.' }}
          </p>

          <div class="order-information">
            <p>Product ID: <strong>#{{ item.productId }}</strong></p>
            <p>Category: <strong>{{ item.categoryName || item.category?.categoryName || 'General' }}</strong></p>
            <p>Price: <strong>&#8377;{{ item.price | number:'1.2-2' }}</strong></p>
            @if (item.createdAt) {
              <p>Added On: <strong>{{ item.createdAt | date:'medium' }}</strong></p>
            }
          </div>

          @if (cartMessage()) {
            <p [class]="cartError() ? 'cart-error' : 'cart-message'" role="status">
              {{ cartMessage() }}
            </p>
          }

          <div class="form-actions">
            <button
              type="button"
              class="primary-btn"
              [disabled]="addingToCart()"
              (click)="addToCart(item.productId)">
              {{ addingToCart() ? 'Adding...' : 'Add to Cart' }}
            </button>

            @if (auth.currentUser?.role === 'Admin') {
              <a [routerLink]="['/admin/products/edit', item.productId]" class="secondary-btn link-btn">
                Edit Product
              </a>
            }

            <a routerLink="/products" class="link-pill secondary-pill">Back to Products</a>
          </div>
        </section>
      }
    </main>
  `
})
export class ProductDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  auth = inject(AuthService);

  product = signal<Product | null>(null);
  loading = signal(true);
  addingToCart = signal(false);
  errorMessage = signal('');
  cartMessage = signal('');
  cartError = signal(false);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.errorMessage.set('Invalid product ID.');
      this.loading.set(false);
      return;
    }

    this.productService.getProductById(id).subscribe({
      next: response => {
        this.product.set(response);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          error.status === 401
            ? 'Please log in to view product details.'
            : typeof error.error === 'string'
              ? error.error
              : 'Product not found.'
        );
        this.loading.set(false);
      }
    });
  }

  addToCart(productId: number): void {
    this.addingToCart.set(true);
    this.cartMessage.set('');
    this.cartError.set(false);

    this.cartService.addItem(productId, 1).subscribe({
      next: () => {
        this.addingToCart.set(false);
        this.cartMessage.set('Product added to your cart successfully!');
      },
      error: error => {
        this.addingToCart.set(false);
        this.cartError.set(true);
        this.cartMessage.set(
          error.status === 401
            ? 'Please log in before adding products to your cart.'
            : typeof error.error === 'string'
              ? error.error
              : 'Unable to add product to cart.'
        );
      }
    });
  }
}
