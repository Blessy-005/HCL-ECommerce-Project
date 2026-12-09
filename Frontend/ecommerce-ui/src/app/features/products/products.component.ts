import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  Subject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  map,
  merge,
  of,
  skip,
  startWith,
  switchMap,
  tap
} from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { CartService } from '../../core/services/cart.service';
import { Product } from '../../core/models/product.model';
import { Category } from '../../core/models/category.model';
import { NavbarComponent } from '../../shared/components/navbar.component';

export type SortOption = 'name:asc' | 'name:desc' | 'price:asc' | 'price:desc';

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

      <section class="catalogue-controls" aria-label="Search, filter, and sort products">
        <input
          type="search"
          class="search-input"
          placeholder="Search products by name or description..."
          aria-label="Search products"
          [value]="searchTerm()"
          (input)="onSearchInput($any($event.target).value)"
          (keyup.enter)="applySearchNow()"
        />

        <select
          class="category-select"
          aria-label="Filter by category"
          [value]="selectedCategoryId() ?? ''"
          (change)="onCategoryChange($any($event.target).value)">
          <option value="">All Categories</option>
          @for (cat of categories(); track cat.categoryId) {
            <option [value]="cat.categoryId">{{ cat.categoryName }}</option>
          }
        </select>

        <input
          type="number"
          min="0"
          step="1"
          class="price-input"
          placeholder="Min ₹"
          aria-label="Minimum price"
          [value]="minPrice() ?? ''"
          (input)="onMinPriceInput($any($event.target).value)"
        />

        <input
          type="number"
          min="0"
          step="1"
          class="price-input"
          placeholder="Max ₹"
          aria-label="Maximum price"
          [value]="maxPrice() ?? ''"
          (input)="onMaxPriceInput($any($event.target).value)"
        />

        <select
          class="category-select"
          aria-label="Sort products"
          [value]="sortOption()"
          (change)="onSortChange($any($event.target).value)">
          <option value="name:asc">Sort: Name (A-Z)</option>
          <option value="name:desc">Sort: Name (Z-A)</option>
          <option value="price:asc">Sort: Price (Low to High)</option>
          <option value="price:desc">Sort: Price (High to Low)</option>
        </select>

        <select
          class="category-select"
          aria-label="Products per page"
          [value]="pageSize()"
          (change)="onPageSizeChange($any($event.target).value)">
          <option value="6">6 per page</option>
          <option value="10">10 per page</option>
          <option value="12">12 per page</option>
          <option value="24">24 per page</option>
        </select>

        <button
          type="button"
          class="clear-filters-btn"
          (click)="applySearchNow()">
          Search
        </button>

        <button
          type="button"
          class="clear-filters-btn"
          (click)="resetFilters()">
          Clear Filters
        </button>
      </section>

      @if (filterError()) {
        <p class="cart-error status-message" role="alert">{{ filterError() }}</p>
      }

      @if (loading()) {
        <p class="status-message">Loading products...</p>
      } @else if (errorMessage()) {
        <p class="cart-error status-message" role="alert">{{ errorMessage() }}</p>
        <button type="button" class="retry-button cart-action" (click)="loadProducts()">Retry</button>
      } @else if (products().length === 0) {
        <section class="empty-cart">
          <h2>{{ hasActiveFilters() ? 'No matching products' : 'No products available currently' }}</h2>
          <p>
            {{
              hasActiveFilters()
                ? 'Try clearing your search or adjusting your category and price filters.'
                : 'Please check back later for new arrivals.'
            }}
          </p>
          @if (hasActiveFilters()) {
            <button type="button" class="cart-action" (click)="resetFilters()">Reset Filters</button>
          }
        </section>
      } @else {
        <p class="product-count">{{ totalCount() }} products found</p>

        <section class="product-grid">
          @for (product of products(); track product.productId) {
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

        @if (totalPages() > 0) {
          <nav class="pagination-bar" aria-label="Product catalogue pagination">
            <span class="pagination-summary">
              Page {{ currentPage() }} of {{ totalPages() }} ({{ totalCount() }} items)
            </span>

            <div class="pagination-actions">
              <button
                type="button"
                class="pagination-btn"
                [disabled]="!hasPreviousPage()"
                (click)="previousPage()">
                Previous
              </button>

              <button
                type="button"
                class="pagination-btn"
                [disabled]="!hasNextPage()"
                (click)="nextPage()">
                Next
              </button>
            </div>
          </nav>
        }
      }
    </main>
  `
})
export class ProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private cartService = inject(CartService);
  private destroyRef = inject(DestroyRef);

  products = signal<Product[]>([]);
  categories = signal<Category[]>([]);
  totalCount = signal(0);
  totalPages = signal(0);
  currentPage = signal(1);
  hasPreviousPage = signal(false);
  hasNextPage = signal(false);

  loading = signal(true);
  errorMessage = signal('');
  filterError = signal('');
  cartMessage = signal('');
  cartError = signal(false);
  addingProductId = signal<number | null>(null);

  searchTerm = signal('');
  selectedCategoryId = signal<number | null>(null);
  minPrice = signal<number | null>(null);
  maxPrice = signal<number | null>(null);
  sortOption = signal<SortOption>('name:asc');
  pageSize = signal(10);

  private searchSubject = new BehaviorSubject<string>('');
  private categorySubject = new BehaviorSubject<number | null>(null);
  private minPriceSubject = new BehaviorSubject<number | null>(null);
  private maxPriceSubject = new BehaviorSubject<number | null>(null);
  private sortSubject = new BehaviorSubject<SortOption>('name:asc');
  private pageSizeSubject = new BehaviorSubject<number>(10);
  private pageSubject = new Subject<number>();
  private refreshSubject = new Subject<void>();

  ngOnInit(): void {
    this.loadCategories();
    this.setupDiscoveryStream();
    this.cartService
      .getCart()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  private loadCategories(): void {
    this.categoryService
      .getCategories()
      .pipe(
        catchError(() => of([] as Category[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(cats => {
        const activeCategories = cats
          .filter(c => c.isActive !== false)
          .sort((a, b) => a.categoryName.localeCompare(b.categoryName));
        this.categories.set(activeCategories);
      });
  }

  private setupDiscoveryStream(): void {
    const debouncedSearch$ = this.searchSubject.pipe(
      skip(1),
      map(value => value.trim()),
      debounceTime(300),
      distinctUntilChanged(),
      startWith(this.searchSubject.value.trim())
    );

    const filterCriteria$ = combineLatest([
      debouncedSearch$,
      this.categorySubject,
      this.minPriceSubject,
      this.maxPriceSubject,
      this.sortSubject,
      this.pageSizeSubject
    ]);

    filterCriteria$
      .pipe(
        switchMap(([search, categoryId, minPrice, maxPrice, sortOption, pageSize]) => {
          const [sortBy, sortOrder] = sortOption.split(':') as ['name' | 'price', 'asc' | 'desc'];
          const pageTrigger$ = merge(
            this.pageSubject,
            this.refreshSubject.pipe(map(() => this.currentPage()))
          ).pipe(startWith(1));

          return pageTrigger$.pipe(
            tap(pageNumber => {
              this.currentPage.set(pageNumber);
              this.errorMessage.set('');
              this.filterError.set('');
              this.loading.set(true);
            }),
            switchMap(pageNumber => {
              if (minPrice != null && minPrice < 0) {
                this.filterError.set('Minimum price cannot be negative.');
                this.loading.set(false);
                return of(null);
              }
              if (maxPrice != null && maxPrice < 0) {
                this.filterError.set('Maximum price cannot be negative.');
                this.loading.set(false);
                return of(null);
              }
              if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
                this.filterError.set('Minimum price cannot exceed maximum price.');
                this.loading.set(false);
                return of(null);
              }

              return this.productService
                .discoverProducts({
                  search: search || undefined,
                  categoryId,
                  minPrice,
                  maxPrice,
                  sortBy,
                  sortOrder,
                  pageNumber,
                  pageSize
                })
                .pipe(
                  catchError(error => {
                    this.errorMessage.set(
                      error.status === 401
                        ? 'Please log in to browse the product catalog.'
                        : typeof error.error === 'string'
                          ? error.error
                          : 'Unable to load products. Please check whether the API is running.'
                    );
                    this.loading.set(false);
                    return of(null);
                  })
                );
            })
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(response => {
        if (!response) {
          return;
        }
        this.products.set(response.items);
        this.totalCount.set(response.totalCount);
        this.totalPages.set(response.totalPages);
        this.currentPage.set(response.currentPage);
        this.hasPreviousPage.set(response.hasPreviousPage);
        this.hasNextPage.set(response.hasNextPage);
        this.loading.set(false);
      });
  }

  loadProducts(): void {
    this.refreshSubject.next();
  }

  onSearchInput(value: string): void {
    this.searchTerm.set(value);
    this.searchSubject.next(value);
  }

  applySearchNow(): void {
    this.pageSubject.next(1);
  }

  onCategoryChange(rawValue: string): void {
    const parsed = rawValue ? Number(rawValue) : null;
    const categoryId = parsed && !Number.isNaN(parsed) ? parsed : null;
    this.selectedCategoryId.set(categoryId);
    this.categorySubject.next(categoryId);
  }

  onMinPriceInput(rawValue: string): void {
    const trimmed = rawValue.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    const value = parsed !== null && !Number.isNaN(parsed) ? parsed : null;
    this.minPrice.set(value);
    this.minPriceSubject.next(value);
  }

  onMaxPriceInput(rawValue: string): void {
    const trimmed = rawValue.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    const value = parsed !== null && !Number.isNaN(parsed) ? parsed : null;
    this.maxPrice.set(value);
    this.maxPriceSubject.next(value);
  }

  onSortChange(value: string): void {
    const valid: SortOption[] = ['name:asc', 'name:desc', 'price:asc', 'price:desc'];
    const sort = valid.includes(value as SortOption) ? (value as SortOption) : 'name:asc';
    this.sortOption.set(sort);
    this.sortSubject.next(sort);
  }

  onPageSizeChange(rawValue: string): void {
    const parsed = Number(rawValue);
    const size = parsed >= 1 && parsed <= 50 ? parsed : 10;
    this.pageSize.set(size);
    this.pageSizeSubject.next(size);
  }

  previousPage(): void {
    if (this.hasPreviousPage() && this.currentPage() > 1) {
      this.pageSubject.next(this.currentPage() - 1);
    }
  }

  nextPage(): void {
    if (this.hasNextPage()) {
      this.pageSubject.next(this.currentPage() + 1);
    }
  }

  hasActiveFilters(): boolean {
    return (
      this.searchTerm().trim().length > 0 ||
      this.selectedCategoryId() !== null ||
      this.minPrice() !== null ||
      this.maxPrice() !== null
    );
  }

  resetFilters(): void {
    this.searchTerm.set('');
    this.selectedCategoryId.set(null);
    this.minPrice.set(null);
    this.maxPrice.set(null);
    this.sortOption.set('name:asc');
    this.pageSize.set(10);
    this.filterError.set('');

    this.searchSubject.next('');
    this.categorySubject.next(null);
    this.minPriceSubject.next(null);
    this.maxPriceSubject.next(null);
    this.sortSubject.next('name:asc');
    this.pageSizeSubject.next(10);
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
