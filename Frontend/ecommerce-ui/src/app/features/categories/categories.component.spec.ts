import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CategoriesComponent } from './categories.component';
import { CategoryService } from '../../core/services/category.service';
import { Category } from '../../core/models/category.model';

describe('CategoriesComponent', () => {
  let categoryServiceMock: {
    getCategories: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
    updateCategory: ReturnType<typeof vi.fn>;
    deleteCategory: ReturnType<typeof vi.fn>;
  };

  const sampleCategories: Category[] = [
    { categoryId: 1, categoryName: 'Electronics', description: 'Devices', isActive: true },
    { categoryId: 2, categoryName: 'Books', description: null, isActive: false }
  ];

  beforeEach(async () => {
    categoryServiceMock = {
      getCategories: vi.fn().mockReturnValue(of(sampleCategories)),
      createCategory: vi.fn(),
      updateCategory: vi.fn(),
      deleteCategory: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [CategoriesComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: CategoryService, useValue: categoryServiceMock }
      ]
    }).compileComponents();
  });

  it('should create and render categories with active/inactive status', () => {
    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Electronics');
    expect(text).toContain('Active');
    expect(text).toContain('Books');
    expect(text).toContain('Inactive');
  });

  it('should display empty state when no categories exist', () => {
    categoryServiceMock.getCategories.mockReturnValue(of([]));

    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No categories yet');
  });

  it('should display error message when loading categories fails', () => {
    categoryServiceMock.getCategories.mockReturnValue(throwError(() => ({ status: 500 })));

    const fixture = TestBed.createComponent(CategoriesComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage()).toContain('Unable to load categories');
  });

  it('should create and update categories via handleSave', () => {
    categoryServiceMock.createCategory.mockReturnValue(of({
      categoryId: 3,
      categoryName: 'Home',
      description: null,
      isActive: true
    }));
    categoryServiceMock.updateCategory.mockReturnValue(of(void 0));

    const fixture = TestBed.createComponent(CategoriesComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.handleSave({ categoryName: 'Home', description: null, isActive: true });
    expect(categoryServiceMock.createCategory).toHaveBeenCalled();
    expect(component.message()).toBe('Category created successfully.');

    component.startEdit(sampleCategories[0]);
    component.handleSave({ categoryName: 'Electronics Pro', description: 'Tech', isActive: true });
    expect(categoryServiceMock.updateCategory).toHaveBeenCalledWith(1, {
      categoryName: 'Electronics Pro',
      description: 'Tech',
      isActive: true
    });
    expect(component.message()).toBe('Category updated successfully.');
  });

  it('should delete category and handle 409 conflict error', () => {
    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    categoryServiceMock.deleteCategory
      .mockReturnValueOnce(of(void 0))
      .mockReturnValueOnce(throwError(() => ({
        status: 409,
        error: 'Cannot delete category while products are assigned to it.'
      })));

    const fixture = TestBed.createComponent(CategoriesComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.deleteCategory(sampleCategories[1]);
    expect(categoryServiceMock.deleteCategory).toHaveBeenCalledWith(2);
    expect(component.message()).toBe('Category deleted successfully.');

    component.deleteCategory(sampleCategories[0]);
    expect(component.messageIsError()).toBe(true);
    expect(component.message()).toContain('Cannot delete category');

    confirmSpy.mockRestore();
  });
});
