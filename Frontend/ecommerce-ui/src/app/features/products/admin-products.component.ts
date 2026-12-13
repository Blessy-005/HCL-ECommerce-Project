import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { Product } from '../../core/models/product.model';
import { AdminShellComponent } from '../../shared/components/admin-shell.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { ActiveStatusPipe } from '../../shared/pipes/active-status.pipe';
import { TruncatePipe } from '../../shared/pipes/truncate.pipe';
import { StatusHighlightDirective } from '../../shared/directives/status-highlight.directive';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    AdminShellComponent,
    ConfirmDialogComponent,
    ActiveStatusPipe,
    TruncatePipe,
    StatusHighlightDirective
  ],
  template: `
    <app-admin-shell pageTitle="Product Management">
      <section class="catalogue-heading">
        <p class="eyebrow">CATALOG ADMINISTRATION</p>
        <div class="card-header-row" style="margin-bottom: 0;">
          <div>
            <h1>Product Management</h1>
            <p>Manage store products, pricing, categories, and availability status.</p>
          </div>
          <div class="header-actions">
            <a routerLink="/admin/categories" class="secondary-btn link-btn">Manage Categories</a>
            <a routerLink="/admin/products/new" class="primary-btn link-btn">+ Add Product</a>
          </div>
        </div>
      </section>

      @if (message()) {
        <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
          {{ message() }}
        </p>
      }

      <section class="management-card">
        <div class="card-header-row">
          <h2 style="margin: 0;">Products ({{ filteredProducts().length }})</h2>
          <div class="header-actions">
            <input
              type="search"
              class="search-input"
              style="min-width: 220px;"
              placeholder="Filter products..."
              aria-label="Filter products table"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </div>
        </div>

        @if (loading()) {
          <div class="loading-panel" style="border: 0; box-shadow: none; padding: 28px 0;" role="status">
            <div class="spinner" aria-hidden="true"></div>
            <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading products...</p>
          </div>
        } @else if (errorMessage()) {
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadProducts()">Retry</button>
          </div>
        } @else if (filteredProducts().length === 0) {
          <section class="empty-cart" style="border: 0; box-shadow: none;">
            <h3>No products found</h3>
            <p>{{ searchQuery() ? 'Try clearing your filter query.' : 'Add your first product to populate the catalog.' }}</p>
            @if (searchQuery()) {
              <button type="button" class="secondary-btn" (click)="searchQuery.set('')">Clear Filter</button>
            } @else {
              <a routerLink="/admin/products/new" class="primary-btn link-btn">Add Product</a>
            }
          </section>
        } @else {
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (product of filteredProducts(); track product.productId) {
                  <tr>
                    <td><strong>{{ product.productName }}</strong></td>
                    <td>{{ product.description | truncate:50 }}</td>
                    <td>{{ product.categoryName || product.category?.categoryName || 'General' }}</td>
                    <td><strong>&#8377;{{ product.price | number:'1.2-2' }}</strong></td>
                    <td>
                      <span class="status-badge" [appStatusHighlight]="product.isActive">
                        {{ product.isActive | activeStatus }}
                      </span>
                    </td>
                    <td class="action-cell">
                      <button
                        type="button"
                        class="small-btn view-btn"
                        (click)="viewDetails(product.productId)">
                        Details
                      </button>
                      <button
                        type="button"
                        class="small-btn edit-btn"
                        (click)="editProduct(product.productId)">
                        Edit
                      </button>
                      <button
                        type="button"
                        class="small-btn delete-btn"
                        [disabled]="deletingId() === product.productId"
                        (click)="requestDelete(product)">
                        {{ deletingId() === product.productId ? 'Deleting...' : 'Delete' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </app-admin-shell>

    <app-confirm-dialog
      [open]="pendingDeleteProduct() !== null"
      [title]="deleteDialogTitle()"
      message="This will remove the product from the active catalog."
      confirmLabel="Delete Product"
      cancelLabel="Cancel"
      (confirmed)="confirmDelete()"
      (cancelled)="pendingDeleteProduct.set(null)"
    />
  `
})
export class AdminProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private router = inject(Router);

  products = signal<Product[]>([]);
  searchQuery = signal('');
  filteredProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.products();
    return this.products().filter(
      p =>
        p.productName.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.categoryName || p.category?.categoryName || '').toLowerCase().includes(q)
    );
  });

  loading = signal(true);
  deletingId = signal<number | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);
  pendingDeleteProduct = signal<Product | null>(null);
  deleteDialogTitle = computed(() => {
    const p = this.pendingDeleteProduct();
    return p ? `Delete Product "${p.productName}"?` : 'Delete Product?';
  });

  ngOnInit(): void {
    this.loadProducts();
  }

  loadProducts(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.productService.getProducts().subscribe({
      next: list => {
        this.products.set(list);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          error.status === 401
            ? 'Please log in to view products.'
            : 'Unable to load products. Check whether the API is running.'
        );
        this.loading.set(false);
      }
    });
  }

  viewDetails(productId: number): void {
    void this.router.navigate(['/products', productId]);
  }

  editProduct(productId: number): void {
    void this.router.navigate(['/admin/products/edit', productId]);
  }

  requestDelete(product: Product): void {
    this.pendingDeleteProduct.set(product);
  }

  confirmDelete(): void {
    const product = this.pendingDeleteProduct();
    this.pendingDeleteProduct.set(null);
    if (product) {
      this.executeDelete(product);
    }
  }

  deleteProduct(product: Product): void {
    if (!confirm(`Delete product "${product.productName}"?`)) {
      return;
    }
    this.executeDelete(product);
  }

  private executeDelete(product: Product): void {
    this.deletingId.set(product.productId);
    this.message.set('');
    this.messageIsError.set(false);

    this.productService.deleteProduct(product.productId).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.message.set('Product deleted successfully.');
        this.loadProducts();
      },
      error: error => {
        this.deletingId.set(null);
        this.messageIsError.set(true);
        if (error.status === 401) {
          this.message.set('Please log in to delete products.');
        } else if (error.status === 403) {
          this.message.set('Admin role is required to delete products.');
        } else if (typeof error.error === 'string' && error.error.trim()) {
          this.message.set(error.error);
        } else {
          this.message.set('Unable to delete product.');
        }
      }
    });
  }
}
