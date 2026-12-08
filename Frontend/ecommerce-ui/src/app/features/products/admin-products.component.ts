import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { Product } from '../../core/models/product.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { ActiveStatusPipe } from '../../shared/pipes/active-status.pipe';
import { TruncatePipe } from '../../shared/pipes/truncate.pipe';
import { StatusHighlightDirective } from '../../shared/directives/status-highlight.directive';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NavbarComponent,
    ActiveStatusPipe,
    TruncatePipe,
    StatusHighlightDirective
  ],
  template: `
    <app-navbar />

    <main class="management-page">
      <section class="catalogue-heading">
        <p class="eyebrow">CATALOG ADMINISTRATION</p>
        <h1>Product Management</h1>
        <p>Manage store products, pricing, categories, and availability status.</p>
      </section>

      @if (message()) {
        <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
          {{ message() }}
        </p>
      }

      <section class="management-card">
        <div class="card-header-row">
          <h2>Products ({{ products().length }})</h2>
          <div class="header-actions">
            <a routerLink="/admin/categories" class="link-pill secondary-pill">Manage Categories</a>
            <a routerLink="/admin/products/new" class="primary-btn link-btn">+ Add Product</a>
          </div>
        </div>

        @if (loading()) {
          <p class="status-message">Loading products...</p>
        } @else if (errorMessage()) {
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadProducts()">Retry</button>
          </div>
        } @else if (products().length === 0) {
          <section class="empty-cart">
            <h3>No products found</h3>
            <p>Add your first product to populate the catalog.</p>
            <a routerLink="/admin/products/new" class="cart-action">Add Product</a>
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
                @for (product of products(); track product.productId) {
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
                        class="table-btn view-btn"
                        (click)="viewDetails(product.productId)">
                        Details
                      </button>
                      <button
                        type="button"
                        class="table-btn edit-btn"
                        (click)="editProduct(product.productId)">
                        Edit
                      </button>
                      <button
                        type="button"
                        class="table-btn delete-btn"
                        [disabled]="deletingId() === product.productId"
                        (click)="deleteProduct(product)">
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
    </main>
  `
})
export class AdminProductsComponent implements OnInit {
  private productService = inject(ProductService);
  private router = inject(Router);

  products = signal<Product[]>([]);
  loading = signal(true);
  deletingId = signal<number | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);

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

  deleteProduct(product: Product): void {
    if (!confirm(`Delete product "${product.productName}"?`)) {
      return;
    }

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
