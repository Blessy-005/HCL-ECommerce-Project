import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductFormComponent } from './product-form.component';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';

describe('ProductFormComponent', () => {
  let productServiceMock: {
    getProductById: ReturnType<typeof vi.fn>;
    createProduct: ReturnType<typeof vi.fn>;
    updateProduct: ReturnType<typeof vi.fn>;
  };
  let categoryServiceMock: { getCategories: ReturnType<typeof vi.fn> };

  function configure(idParam: string | null) {
    productServiceMock = {
      getProductById: vi.fn().mockReturnValue(of({
        productId: 5,
        productName: 'Mechanical Keyboard',
        description: 'RGB switches',
        price: 2999,
        categoryId: 2,
        categoryName: 'Electronics',
        isActive: true
      })),
      createProduct: vi.fn().mockReturnValue(of({
        productId: 10,
        productName: 'New Mouse',
        description: null,
        price: 499,
        categoryId: 2,
        isActive: true
      })),
      updateProduct: vi.fn().mockReturnValue(of(void 0))
    };

    categoryServiceMock = {
      getCategories: vi.fn().mockReturnValue(of([
        { categoryId: 2, categoryName: 'Electronics', description: null, isActive: true }
      ]))
    };

    return TestBed.configureTestingModule({
      imports: [ProductFormComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: ProductService, useValue: productServiceMock },
        { provide: CategoryService, useValue: categoryServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? idParam : null)
              }
            }
          }
        }
      ]
    }).compileComponents();
  }

  it('should load categories, validate price > 0, and create a product', async () => {
    await configure(null);
    const fixture = TestBed.createComponent(ProductFormComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    expect(component.isEditMode()).toBe(false);
    expect(component.categories().length).toBe(1);

    component.form.setValue({
      productName: 'New Mouse',
      description: '',
      price: 0,
      categoryId: 2,
      isActive: true
    });
    expect(component.form.invalid).toBe(true);

    component.form.patchValue({ price: 499 });
    expect(component.form.valid).toBe(true);

    component.submit();
    expect(productServiceMock.createProduct).toHaveBeenCalledWith({
      productName: 'New Mouse',
      description: null,
      price: 499,
      categoryId: 2,
      isActive: true
    });
    expect(navSpy).toHaveBeenCalledWith(['/admin/products']);
  });

  it('should load existing product in edit mode and submit update', async () => {
    await configure('5');
    const fixture = TestBed.createComponent(ProductFormComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    expect(component.isEditMode()).toBe(true);
    expect(productServiceMock.getProductById).toHaveBeenCalledWith(5);
    expect(component.form.controls.productName.value).toBe('Mechanical Keyboard');

    component.form.patchValue({ price: 3200 });
    component.submit();

    expect(productServiceMock.updateProduct).toHaveBeenCalledWith(5, {
      productName: 'Mechanical Keyboard',
      description: 'RGB switches',
      price: 3200,
      categoryId: 2,
      isActive: true
    });
    expect(navSpy).toHaveBeenCalledWith(['/admin/products']);
  });

  it('should show error message when save fails with 403', async () => {
    await configure(null);
    productServiceMock.createProduct.mockReturnValue(throwError(() => ({ status: 403 })));

    const fixture = TestBed.createComponent(ProductFormComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.setValue({
      productName: 'Mouse',
      description: 'Optical',
      price: 500,
      categoryId: 2,
      isActive: true
    });
    component.submit();

    expect(component.errorMessage()).toContain('Admin role is required');
  });
});
