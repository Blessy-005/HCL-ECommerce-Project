import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { Product, ProductInventory } from '../../core/models/product.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ProductVisualComponent } from '../../shared/components/product-visual.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { ActiveStatusPipe } from '../../shared/pipes/active-status.pipe';
import { StatusHighlightDirective } from '../../shared/directives/status-highlight.directive';

@Component({
  selector: 'app-product-details',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NavbarComponent,
    ProductVisualComponent,
    SiteFooterComponent,
    ActiveStatusPipe,
    StatusHighlightDirective
  ],
  template: `
    <app-navbar />

    <main class="details-page">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a routerLink="/">Home</a>
        <span aria-hidden="true">/</span>
        <a routerLink="/products">Products</a>
        @if (product(); as item) {
          <span aria-hidden="true">/</span>
          <span>{{ item.productName }}</span>
        }
      </nav>

      @if (loading()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading product details...</p>
        </div>
      } @else if (errorMessage()) {
        <section class="management-card">
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <a routerLink="/products" class="primary-btn link-btn">Back to Products</a>
          </div>
        </section>
      } @else if (product(); as item) {
        <section class="details-card">
          <div class="details-visual">
            <app-product-visual
              size="lg"
              [productName]="item.productName"
              [categoryName]="item.categoryName || item.category?.categoryName || 'General'"
            />
          </div>

          <div class="details-content">
            <div class="card-header-row" style="margin-bottom: 0;">
              <span class="product-category">
                {{ item.categoryName || item.category?.categoryName || 'General' }}
              </span>
              <span class="status-badge" [appStatusHighlight]="item.isActive">
                {{ item.isActive | activeStatus }}
              </span>
            </div>

            <h1>{{ item.productName }}</h1>

            <div class="details-price-row">
              <span class="details-price">&#8377;{{ item.price | number:'1.2-2' }}</span>
              @if (inventory(); as stock) {
                <span class="status-badge" [class]="stock.stockQuantity > 0 ? 'status-paid' : 'status-cancelled'">
                  {{ stock.stockQuantity > 0 ? ('In Stock (' + stock.stockQuantity + ' available)') : 'Out of Stock' }}
                </span>
              } @else {
                <span class="status-badge status-pending">Stock information unavailable</span>
              }
            </div>

            <p class="details-description">
              {{ item.description || 'No description provided for this product.' }}
            </p>

            <div class="order-information" style="padding: 14px 16px; background: var(--surface-subtle); border-radius: var(--radius-sm); border: 1px solid var(--border);">
              <p>Product ID: <strong>#{{ item.productId }}</strong></p>
              <p>Category: <strong>{{ item.categoryName || item.category?.categoryName || 'General' }}</strong></p>
              @if (item.createdAt) {
                <p>Added On: <strong>{{ item.createdAt | date:'medium' }}</strong></p>
              }
            </div>

            @if (cartMessage()) {
              <p [class]="cartError() ? 'cart-error' : 'cart-message'" role="status">
                {{ cartMessage() }}
              </p>
            }

            <div class="details-purchase-box">
              <div class="quantity-controls" aria-label="Select quantity">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  [disabled]="selectedQuantity() <= 1 || addingToCart()"
                  (click)="changeQuantity(selectedQuantity() - 1)">
                  &#8722;
                </button>
                <span>{{ selectedQuantity() }}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  [disabled]="addingToCart() || (inventory() !== null && selectedQuantity() >= (inventory()?.stockQuantity ?? 0))"
                  (click)="changeQuantity(selectedQuantity() + 1)">
                  +
                </button>
              </div>

              <button
                type="button"
                class="primary-btn"
                [disabled]="addingToCart() || item.isActive === false || inventory()?.stockQuantity === 0"
                (click)="addToCart(item.productId)">
                {{ addingToCart() ? 'Adding...' : 'Add to Cart' }}
              </button>

              <a routerLink="/cart" class="secondary-btn link-btn">View Cart</a>

              @if (auth.currentUser?.role === 'Admin') {
                <a [routerLink]="['/admin/products/edit', item.productId]" class="secondary-btn link-btn">
                  Edit Product
                </a>
              }

              <a routerLink="/products" class="secondary-btn link-btn">Back to Products</a>
            </div>
          </div>
        </section>
      }
    </main>

    <app-site-footer />
  `
})
export class ProductDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  auth = inject(AuthService);

  product = signal<Product | null>(null);
  inventory = signal<ProductInventory | null>(null);
  selectedQuantity = signal(1);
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

    forkJoin({
      product: this.productService.getProductById(id),
      stock: this.productService.getProductStock(id).pipe(catchError(() => of(null)))
    }).subscribe({
      next: ({ product, stock }) => {
        this.product.set(product);
        this.inventory.set(stock);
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

  changeQuantity(nextQuantity: number): void {
    if (nextQuantity < 1) {
      return;
    }
    const maxStock = this.inventory()?.stockQuantity;
    if (maxStock != null && nextQuantity > maxStock) {
      return;
    }
    this.selectedQuantity.set(nextQuantity);
  }

  addToCart(productId: number): void {
    this.addingToCart.set(true);
    this.cartMessage.set('');
    this.cartError.set(false);

    this.cartService.addItem(productId, this.selectedQuantity()).subscribe({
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
