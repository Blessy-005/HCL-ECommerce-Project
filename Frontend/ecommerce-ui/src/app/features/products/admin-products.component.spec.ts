import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AdminProductsComponent } from './admin-products.component';
import { ProductService } from '../../core/services/product.service';
import { Product } from '../../core/models/product.model';

describe('AdminProductsComponent', () => {
  let productServiceMock: {
    getProducts: ReturnType<typeof vi.fn>;
    deleteProduct: ReturnType<typeof vi.fn>;
  };

  const sampleProducts: Product[] = [
    {
      productId: 1,
      productName: 'Wireless Mouse',
      description: 'Optical mouse',
      price: 599,
      categoryId: 2,
      categoryName: 'Electronics',
      isActive: true
    }
  ];

  beforeEach(async () => {
    productServiceMock = {
      getProducts: vi.fn().mockReturnValue(of(sampleProducts)),
      deleteProduct: vi.fn().mockReturnValue(of(void 0))
    };

    await TestBed.configureTestingModule({
      imports: [AdminProductsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: ProductService, useValue: productServiceMock }
      ]
    }).compileComponents();
  });

  it('should render products with categoryName and status', () => {
    const fixture = TestBed.createComponent(AdminProductsComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Wireless Mouse');
    expect(text).toContain('Electronics');
    expect(text).toContain('Active');
  });

  it('should show empty state and error state appropriately', () => {
    productServiceMock.getProducts.mockReturnValueOnce(of([]));
    const fixture = TestBed.createComponent(AdminProductsComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No products found');

    productServiceMock.getProducts.mockReturnValueOnce(throwError(() => ({ status: 500 })));
    fixture.componentInstance.loadProducts();
    expect(fixture.componentInstance.errorMessage()).toContain('Unable to load products');
  });

  it('should navigate to details and edit, and delete product on confirmation', () => {
    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(AdminProductsComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    component.viewDetails(1);
    expect(navSpy).toHaveBeenCalledWith(['/products', 1]);

    component.editProduct(1);
    expect(navSpy).toHaveBeenCalledWith(['/admin/products/edit', 1]);

    component.deleteProduct(sampleProducts[0]);
    expect(productServiceMock.deleteProduct).toHaveBeenCalledWith(1);
    expect(component.message()).toBe('Product deleted successfully.');

    confirmSpy.mockRestore();
  });
});
