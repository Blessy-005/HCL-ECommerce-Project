import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductsComponent } from './products.component';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';

describe('ProductsComponent', () => {
  let productServiceMock: { getProducts: ReturnType<typeof vi.fn> };
  let cartServiceMock: { addItem: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    productServiceMock = { getProducts: vi.fn() };
    cartServiceMock = { addItem: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ProductsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: ProductService, useValue: productServiceMock },
        { provide: CartService, useValue: cartServiceMock }
      ]
    }).compileComponents();
  });

  it('should render products returned from ProductService', () => {
    productServiceMock.getProducts.mockReturnValue(of([
      {
        productId: 1,
        productName: 'Wireless Mouse',
        description: 'Ergonomic mouse',
        price: 599,
        categoryId: 1,
        category: { categoryId: 1, categoryName: 'Electronics' }
      }
    ]));

    const fixture = TestBed.createComponent(ProductsComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Wireless Mouse');
    expect(compiled.textContent).toContain('Electronics');
  });

  it('should show error message when loading products fails', () => {
    productServiceMock.getProducts.mockReturnValue(throwError(() => new Error('Network error')));

    const fixture = TestBed.createComponent(ProductsComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.loading()).toBe(false);
    expect(component.errorMessage()).toContain('Unable to load products');
  });

  it('should add item to cart and show login prompt on 401', () => {
    productServiceMock.getProducts.mockReturnValue(of([]));
    cartServiceMock.addItem.mockReturnValueOnce(of({ cartId: 1, items: [], totalAmount: 0 }));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.addToCart(1);
    expect(cartServiceMock.addItem).toHaveBeenCalledWith(1, 1);
    expect(component.cartMessage()).toBe('Product added to your cart successfully!');

    cartServiceMock.addItem.mockReturnValueOnce(throwError(() => ({ status: 401 })));
    component.addToCart(1);
    expect(component.cartMessage()).toBe('Please log in before adding products to your cart.');
  });

  it('should filter products by search term and category', () => {
    productServiceMock.getProducts.mockReturnValue(of([
      {
        productId: 1,
        productName: 'Wireless Mouse',
        description: 'Ergonomic mouse',
        price: 599,
        categoryId: 1,
        category: { categoryId: 1, categoryName: 'Electronics' }
      },
      {
        productId: 2,
        productName: 'Clean Code',
        description: 'Software craftsmanship',
        price: 799,
        categoryId: 2,
        category: { categoryId: 2, categoryName: 'Books' }
      }
    ]));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.categories()).toEqual(['Books', 'Electronics']);
    component.selectedCategory.set('Books');
    expect(component.filteredProducts().map(p => p.productName)).toEqual(['Clean Code']);

    component.resetFilters();
    component.searchTerm.set('mouse');
    expect(component.filteredProducts().map(p => p.productName)).toEqual(['Wireless Mouse']);
  });
});
