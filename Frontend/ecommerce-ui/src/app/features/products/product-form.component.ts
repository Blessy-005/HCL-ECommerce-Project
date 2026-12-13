import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { Category } from '../../core/models/category.model';
import { AdminShellComponent } from '../../shared/components/admin-shell.component';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AdminShellComponent],
  template: `
    <app-admin-shell [pageTitle]="isEditMode() ? 'Edit Product' : 'Add Product'">
      <section class="management-card form-container">
        <div class="card-header-row">
          <div>
            <p class="eyebrow" style="margin: 0 0 6px; color: var(--primary); font-size: 12px; font-weight: 800; letter-spacing: 0.08em;">PRODUCT MANAGEMENT</p>
            <h1 style="margin: 0;">{{ isEditMode() ? 'Edit Product' : 'Add New Product' }}</h1>
          </div>
          <a routerLink="/admin/products" class="secondary-btn link-btn">Back to Products</a>
        </div>

        @if (loading()) {
          <div class="loading-panel" style="border: 0; box-shadow: none; padding: 24px 0;" role="status">
            <div class="spinner" aria-hidden="true"></div>
            <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading product details...</p>
          </div>
        } @else {
          @if (errorMessage()) {
            <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="form-field">
              <label for="productName">Product Name</label>
              <input
                id="productName"
                type="text"
                formControlName="productName"
                placeholder="e.g. Wireless Keyboard"
              />
              @if (form.controls.productName.invalid && form.controls.productName.touched) {
                <p class="field-error">Product name is required (2–150 characters).</p>
              }
            </div>

            <div class="form-field">
              <label for="productDescription">Description</label>
              <textarea
                id="productDescription"
                rows="3"
                formControlName="description"
                placeholder="Describe product features"
              ></textarea>
              @if (form.controls.description.invalid && form.controls.description.touched) {
                <p class="field-error">Description cannot exceed 1000 characters.</p>
              }
            </div>

            <div class="form-row-two">
              <div class="form-field">
                <label for="productPrice">Price (&#8377;)</label>
                <input
                  id="productPrice"
                  type="number"
                  step="0.01"
                  min="0.01"
                  formControlName="price"
                  placeholder="0.00"
                />
                @if (form.controls.price.invalid && form.controls.price.touched) {
                  <p class="field-error">Price must be greater than 0.</p>
                }
              </div>

              <div class="form-field">
                <label for="productCategory">Category</label>
                <select id="productCategory" formControlName="categoryId">
                  <option [ngValue]="0">Select a category</option>
                  @for (cat of categories(); track cat.categoryId) {
                    <option [ngValue]="cat.categoryId">{{ cat.categoryName }}</option>
                  }
                </select>
                @if (form.controls.categoryId.invalid && form.controls.categoryId.touched) {
                  <p class="field-error">Please select a category.</p>
                }
              </div>
            </div>

            <label class="checkbox-field" for="productActive">
              <input id="productActive" type="checkbox" formControlName="isActive" />
              <span>Active product</span>
            </label>

            <div class="form-actions">
              <button
                type="submit"
                class="primary-btn"
                [disabled]="form.invalid || saving()">
                {{ saving() ? 'Saving...' : (isEditMode() ? 'Update Product' : 'Create Product') }}
              </button>
              <a routerLink="/admin/products" class="secondary-btn link-btn">Cancel</a>
            </div>
          </form>
        }
      </section>
    </app-admin-shell>
  `
})
export class ProductFormComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);

  categories = signal<Category[]>([]);
  productId = signal<number | null>(null);
  isEditMode = signal(false);
  loading = signal(true);
  saving = signal(false);
  errorMessage = signal('');

  form = new FormGroup({
    productName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(150)]
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)]
    }),
    price: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0.01)]
    }),
    categoryId: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1)]
    }),
    isActive: new FormControl(true, { nonNullable: true })
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const parsedId = idParam ? Number(idParam) : null;

    if (parsedId && Number.isInteger(parsedId) && parsedId > 0) {
      this.productId.set(parsedId);
      this.isEditMode.set(true);
    }

    this.categoryService.getCategories().subscribe({
      next: cats => {
        this.categories.set(cats);
        if (this.isEditMode() && this.productId()) {
          this.loadExistingProduct(this.productId()!);
        } else {
          this.loading.set(false);
        }
      },
      error: () => {
        this.errorMessage.set('Unable to load categories. Please log in and try again.');
        this.loading.set(false);
      }
    });
  }

  private loadExistingProduct(id: number): void {
    this.productService.getProductById(id).subscribe({
      next: product => {
        this.form.reset({
          productName: product.productName,
          description: product.description ?? '',
          price: product.price,
          categoryId: product.categoryId,
          isActive: product.isActive ?? true
        });
        this.loading.set(false);
      },
      error: error => {
        this.errorMessage.set(
          typeof error.error === 'string' ? error.error : 'Unable to load product.'
        );
        this.loading.set(false);
      }
    });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');

    const raw = this.form.getRawValue();
    const payload = {
      productName: raw.productName.trim(),
      description: raw.description.trim() ? raw.description.trim() : null,
      price: Number(raw.price),
      categoryId: Number(raw.categoryId),
      isActive: raw.isActive
    };

    const request$: Observable<unknown> = this.isEditMode() && this.productId()
      ? this.productService.updateProduct(this.productId()!, payload)
      : this.productService.createProduct(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        void this.router.navigate(['/admin/products']);
      },
      error: (error: { status?: number; error?: unknown }) => {
        this.saving.set(false);
        if (error.status === 401) {
          this.errorMessage.set('Please log in to continue.');
        } else if (error.status === 403) {
          this.errorMessage.set('Admin role is required to save products.');
        } else if (typeof error.error === 'string' && error.error.trim()) {
          this.errorMessage.set(error.error);
        } else {
          this.errorMessage.set('Unable to save product. Check your inputs and try again.');
        }
      }
    });
  }
}
