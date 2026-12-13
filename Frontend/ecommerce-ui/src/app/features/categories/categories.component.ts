import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { CategoryService } from '../../core/services/category.service';
import { Category, CreateCategoryRequest } from '../../core/models/category.model';
import { AdminShellComponent } from '../../shared/components/admin-shell.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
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
    AdminShellComponent,
    ConfirmDialogComponent,
    CategoryFormComponent,
    ActiveStatusPipe,
    TruncatePipe,
    StatusHighlightDirective
  ],
  template: `
    <app-admin-shell pageTitle="Category Management">
      <section class="catalogue-heading">
        <p class="eyebrow">CATALOG ADMINISTRATION</p>
        <div class="card-header-row" style="margin-bottom: 0;">
          <div>
            <h1>Category Management</h1>
            <p>Create, update, activate, or remove product categories.</p>
          </div>
          <a routerLink="/admin/products" class="secondary-btn link-btn">Manage Products</a>
        </div>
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
            <h2 style="margin: 0;">All Categories ({{ filteredCategories().length }})</h2>
            <input
              type="search"
              class="search-input"
              style="max-width: 210px;"
              placeholder="Search categories..."
              aria-label="Search categories"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
            />
          </div>

          @if (loading()) {
            <div class="loading-panel" style="border: 0; box-shadow: none; padding: 28px 0;" role="status">
              <div class="spinner" aria-hidden="true"></div>
              <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading categories...</p>
            </div>
          } @else if (errorMessage()) {
            <p class="cart-error" role="alert">{{ errorMessage() }}</p>
            <div class="center-actions">
              <button type="button" class="primary-btn" (click)="loadCategories()">Retry</button>
            </div>
          } @else if (filteredCategories().length === 0) {
            <section class="empty-cart" style="border: 0; box-shadow: none;">
              <h3>No categories yet</h3>
              <p>{{ searchQuery() ? 'No categories match your search query.' : 'Use the form to add your first product category.' }}</p>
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
                  @for (cat of filteredCategories(); track cat.categoryId) {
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
                          class="small-btn edit-btn"
                          (click)="startEdit(cat)">
                          Edit
                        </button>
                        <button
                          type="button"
                          class="small-btn delete-btn"
                          [disabled]="deletingId() === cat.categoryId"
                          (click)="requestDelete(cat)">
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
    </app-admin-shell>

    <app-confirm-dialog
      [open]="pendingDeleteCategory() !== null"
      [title]="deleteDialogTitle()"
      message="Categories with linked products cannot be deleted until products are reassigned."
      confirmLabel="Delete Category"
      cancelLabel="Cancel"
      (confirmed)="confirmDelete()"
      (cancelled)="pendingDeleteCategory.set(null)"
    />
  `
})
export class CategoriesComponent implements OnInit {
  private categoryService = inject(CategoryService);

  categories = signal<Category[]>([]);
  searchQuery = signal('');
  filteredCategories = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.categories();
    return this.categories().filter(
      c =>
        c.categoryName.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q)
    );
  });

  loading = signal(true);
  saving = signal(false);
  deletingId = signal<number | null>(null);
  editingCategory = signal<Category | null>(null);
  errorMessage = signal('');
  message = signal('');
  messageIsError = signal(false);
  pendingDeleteCategory = signal<Category | null>(null);
  deleteDialogTitle = computed(() => {
    const c = this.pendingDeleteCategory();
    return c ? `Delete Category "${c.categoryName}"?` : 'Delete Category?';
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.errorMessage.set('');

    this.categoryService.getCategories().subscribe({
      next: cats => {
        this.categories.set(cats);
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

  requestDelete(category: Category): void {
    this.pendingDeleteCategory.set(category);
  }

  confirmDelete(): void {
    const category = this.pendingDeleteCategory();
    this.pendingDeleteCategory.set(null);
    if (category) {
      this.executeDelete(category);
    }
  }

  deleteCategory(category: Category): void {
    if (!confirm(`Delete category "${category.categoryName}"?`)) {
      return;
    }
    this.executeDelete(category);
  }

  private executeDelete(category: Category): void {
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
