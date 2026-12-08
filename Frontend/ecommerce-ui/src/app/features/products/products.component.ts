import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';
import { Product } from '../../core/models/product.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="catalogue">
      <section class="catalogue-heading">
        <p class="eyebrow">OUR COLLECTION</p>
        <h1>Explore Products</h1>
        <p>Discover products available in our store.</p>
      </section>

      @if (cartMessage()) {
        <p [class]="cartError() ? 'cart-error' : 'cart-message'" role="status">
          {{ cartMessage() }}
        </p>
      }

      @if (loading()) {
        <p class="status-message">Loading products...</p>
      } @else if (errorMessage()) {
        <p class="cart-error status-message" role="alert">{{ errorMessage() }}</p>
        <button type="button" class="retry-button cart-action" (click)="loadProducts()">Retry</button>
      } @else if (products().length === 0) {
        <section class="empty-cart">
          <h2>No products available currently</h2>
          <p>Please check back later for new arrivals.</p>
        </section>
      } @else {
        <section class="catalogue-controls" aria-label="Filter products">
          <input
            type="search"
            class="search-input"
            placeholder="Search products..."
            aria-label="Search products"
            [value]="searchTerm()"
            (input)="searchTerm.set($any($event.target).value)"
          />

          <select
            class="category-select"
            aria-label="Filter by category"
            [value]="selectedCategory()"
            (change)="selectedCategory.set($any($event.target).value)">
            <option value="">All Categories</option>
            @for (cat of categories(); track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>
        </section>

        <p class="product-count">{{ filteredProducts().length }} products found</p>

        @if (filteredProducts().length === 0) {
          <section class="empty-cart">
            <h2>No matching products</h2>
            <p>Try clearing your search or selecting another category.</p>
            <button type="button" class="cart-action" (click)="resetFilters()">Reset Filters</button>
          </section>
        } @else {
          <section class="product-grid">
            @for (product of filteredProducts(); track product.productId) {
              <article class="product-card">
                <div class="product-placeholder">
                  <span class="product-icon" aria-hidden="true">
                    {{ getInitials(product.productName) }}
                  </span>
                </div>

                <div class="product-info">
                  <p class="product-category">
                    {{ product.categoryName || product.category?.categoryName || 'General' }}
                  </p>

                  <h2>
                    <a [routerLink]="['/products', product.productId]" class="product-title-link">
                      {{ product.productName }}
                    </a>
                  </h2>

                  <p class="product-description">
                    {{ product.description || 'Discover this product from our store.' }}
                  </p>

                  <div class="product-bottom">
                    <strong>&#8377;{{ product.price | number:'1.2-2' }}</strong>
                    <div class="product-card-actions">
                      <a [routerLink]="['/products', product.productId]" class="details-link">
                        Details
                      </a>
                      <button
                        type="button"
                        [disabled]="addingProductId() === product.productId"
                        (click)="addToCart(product.productId)">
                        {{ addingProductId() === product.productId ? 'Adding...' : 'Add to Cart' }}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            }
          </section>
        }
      }
    </main>
  `
})
export class ProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private cartService = inject(CartService);

  products = signal<Product[]>([]);
  loading = signal(true);
  errorMessage = signal('');
  cartMessage = signal('');
  cartError = signal(false);
  addingProductId = signal<number | null>(null);
  searchTerm = signal('');
  selectedCategory = signal('');

  categories = computed(() => {
    const names = this.products()
      .map(p => p.categoryName || p.category?.categoryName || 'General')
      .filter((value, index, arr) => arr.indexOf(value) === index);
    return names.sort((a, b) => a.localeCompare(b));
  });

  filteredProducts = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    return this.products().filter(product => {
      const catName = product.categoryName || product.category?.categoryName || 'General';
      const matchesCategory = !category || catName === category;
      const matchesSearch =
        !term ||
        product.productName.toLowerCase().includes(term) ||
        (product.description ?? '').toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  });

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.productService.getProducts().subscribe({
      next: response => {
        this.products.set(response);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          error.status === 401
            ? 'Please log in to browse the product catalog.'
            : 'Unable to load products. Please check whether the API is running.'
        );
        this.loading.set(false);
      }
    });
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedCategory.set('');
  }

  getInitials(name: string): string {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'P';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  addToCart(productId: number): void {
    this.cartMessage.set('');
    this.cartError.set(false);
    this.addingProductId.set(productId);

    this.cartService.addItem(productId, 1).subscribe({
      next: () => {
        this.addingProductId.set(null);
        this.cartError.set(false);
        this.cartMessage.set('Product added to your cart successfully!');
      },
      error: error => {
        this.addingProductId.set(null);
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
