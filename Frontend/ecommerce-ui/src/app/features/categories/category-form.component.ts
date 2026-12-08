import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { Category, CreateCategoryRequest } from '../../core/models/category.model';

@Component({
  selector: 'app-category-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="management-card">
      <h2>{{ category ? 'Edit Category' : 'Add New Category' }}</h2>

      <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
        <div class="form-field">
          <label for="categoryName">Category Name</label>
          <input
            id="categoryName"
            type="text"
            formControlName="categoryName"
            placeholder="e.g. Electronics"
          />
          @if (form.controls.categoryName.invalid && form.controls.categoryName.touched) {
            <p class="field-error">
              Category name is required (2–100 characters).
            </p>
          }
        </div>

        <div class="form-field">
          <label for="categoryDescription">Description</label>
          <textarea
            id="categoryDescription"
            rows="3"
            formControlName="description"
            placeholder="Optional category description"
          ></textarea>
          @if (form.controls.description.invalid && form.controls.description.touched) {
            <p class="field-error">Description cannot exceed 500 characters.</p>
          }
        </div>

        <label class="checkbox-field" for="categoryActive">
          <input id="categoryActive" type="checkbox" formControlName="isActive" />
          <span>Active category</span>
        </label>

        <div class="form-actions">
          <button
            type="submit"
            class="primary-btn"
            [disabled]="form.invalid || saving">
            {{ saving ? 'Saving...' : (category ? 'Update Category' : 'Create Category') }}
          </button>

          @if (category) {
            <button
              type="button"
              class="secondary-btn"
              [disabled]="saving"
              (click)="onCancel()">
              Cancel
            </button>
          }
        </div>
      </form>
    </section>
  `
})
export class CategoryFormComponent implements OnChanges {
  @Input() category: Category | null = null;
  @Input() saving = false;

  @Output() save = new EventEmitter<CreateCategoryRequest>();
  @Output() cancelEdit = new EventEmitter<void>();

  form = new FormGroup({
    categoryName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)]
    }),
    description: new FormControl<string>('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)]
    }),
    isActive: new FormControl(true, { nonNullable: true })
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['category']) {
      if (this.category) {
        this.form.reset({
          categoryName: this.category.categoryName,
          description: this.category.description ?? '',
          isActive: this.category.isActive
        });
      } else {
        this.form.reset({
          categoryName: '',
          description: '',
          isActive: true
        });
      }
    }
  }

  onSubmit(): void {
    if (this.form.invalid || this.saving) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.save.emit({
      categoryName: raw.categoryName.trim(),
      description: raw.description.trim() ? raw.description.trim() : null,
      isActive: raw.isActive
    });
  }

  onCancel(): void {
    this.form.reset({ categoryName: '', description: '', isActive: true });
    this.cancelEdit.emit();
  }
}
