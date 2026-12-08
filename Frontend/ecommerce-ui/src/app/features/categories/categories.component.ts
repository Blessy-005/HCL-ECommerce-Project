import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { CategoryService } from '../../core/services/category.service';
import { Category, CreateCategoryRequest } from '../../core/models/category.model';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { CategoryFormComponent } from './category-form.component';
import { ActiveStatusPipe } from '../../shared/pipes/active-status.pipe';
import { TruncatePipe } from '../../shared/pipes/truncate.pipe';
import { StatusHighlightDirective } from '../../shared/directives/status-highlight.directive';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    NavbarComponent,
    CategoryFormComponent,
    ActiveStatusPipe,
    TruncatePipe,
    StatusHighlightDirective
  ],
  template: `
    <app-navbar />

    <main class="management-page">
      <section class="catalogue-heading">
        <p class="eyebrow">CATALOG ADMINISTRATION</p>
        <h1>Category Management</h1>
        <p>Create, update, activate, or remove product categories.</p>
      </section>

      @if (message()) {
        <p [class]="messageIsError() ? 'cart-error' : 'cart-message'" role="status">
          {{ message() }}
        </p>
      }

      <section class="management-grid">
        <app-category-form
          [category]="editingCategory()"
          [saving]="saving()"
          (save)="handleSave($event)"
          (cancelEdit)="editingCategory.set(null)"
        />

        <section class="management-card">
          <div class="card-header-row">
            <h2>All Categories ({{ categories().length }})</h2>
            <a routerLink="/admin/products" class="link-pill">Manage Products</a>
          </div>

          @if (loading()) {
            <p class="status-message">Loading categories...</p>
          } @else if (errorMessage()) {
            <p class="cart-error" role="alert">{{ errorMessage() }}</p>
            <div class="center-actions">
              <button type="button" class="primary-btn" (click)="loadCategories()">Retry</button>
            </div>
          } @else if (categories().length === 0) {
            <section class="empty-cart">
              <h3>No categories yet</h3>
              <p>Use the form to add your first product category.</p>
            </section>
          } @else {
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (cat of categories(); track cat.categoryId) {
                    <tr>
                      <td><strong>{{ cat.categoryName }}</strong></td>
                      <td>{{ cat.description | truncate:55 }}</td>
                      <td>
                        <span class="status-badge" [appStatusHighlight]="cat.isActive">
                          {{ cat.isActive | activeStatus }}
                        </span>
                      </td>
                      <td class="action-cell">
                        <button
                          type="button"
                          class="table-btn edit-btn"
                          (click)="startEdit(cat)">
                          Edit
                        </button>
                        <button
                          type="button"
                          class="table-btn delete-btn"
                          [disabled]="deletingId() === cat.categoryId"
                          (click)="deleteCategory(cat)">
                          {{ deletingId() === cat.categoryId ? 'Deleting...' : 'Delete' }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      </section>
    </main>
  `
})
export class CategoriesComponent implements OnInit {
  private categoryService = inject(CategoryService);

  categories = signal<Category[]>([]);
  loading = signal(true);
  saving = signal(false);
  deletingId = signal<number | null>(null);
  editingCategory = signal<Category | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.categoryService.getCategories().subscribe({
      next: list => {
        this.categories.set(list);
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          error.status === 401
            ? 'Please log in to view categories.'
            : 'Unable to load categories. Check whether the API is running.'
        );
        this.loading.set(false);
      }
    });
  }

  startEdit(category: Category): void {
    this.editingCategory.set(category);
    this.message.set('');
  }

  handleSave(payload: CreateCategoryRequest): void {
    this.saving.set(true);
    this.message.set('');
    this.messageIsError.set(false);

    const current = this.editingCategory();
    const request$: Observable<Category | void> = current
      ? this.categoryService.updateCategory(current.categoryId, payload)
      : this.categoryService.createCategory(payload);

    (request$ as Observable<unknown>).subscribe({
      next: () => {
        this.saving.set(false);
        this.editingCategory.set(null);
        this.message.set(
          current ? 'Category updated successfully.' : 'Category created successfully.'
        );
        this.loadCategories();
      },
      error: (error: { status?: number; error?: unknown }) => {
        this.saving.set(false);
        this.messageIsError.set(true);
        this.message.set(this.extractErrorMessage(error, 'Unable to save category.'));
      }
    });
  }

  deleteCategory(category: Category): void {
    if (!confirm(`Delete category "${category.categoryName}"?`)) {
      return;
    }

    this.deletingId.set(category.categoryId);
    this.message.set('');
    this.messageIsError.set(false);

    this.categoryService.deleteCategory(category.categoryId).subscribe({
      next: () => {
        this.deletingId.set(null);
        if (this.editingCategory()?.categoryId === category.categoryId) {
          this.editingCategory.set(null);
        }
        this.message.set('Category deleted successfully.');
        this.loadCategories();
      },
      error: error => {
        this.deletingId.set(null);
        this.messageIsError.set(true);
        this.message.set(this.extractErrorMessage(error, 'Unable to delete category.'));
      }
    });
  }

  private extractErrorMessage(error: { status?: number; error?: unknown }, fallback: string): string {
    if (error.status === 401) return 'Please log in to perform this action.';
    if (error.status === 403) return 'Admin role is required to modify categories.';
    if (typeof error.error === 'string' && error.error.trim()) return error.error;
    return fallback;
  }
}
