import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductsComponent } from './products.component';
import { ProductService } from '../../core/services/product.service';
import { CategoryService } from '../../core/services/category.service';
import { CartService } from '../../core/services/cart.service';

describe('ProductsComponent', () => {
  let productServiceMock: { discoverProducts: ReturnType<typeof vi.fn> };
  let categoryServiceMock: { getCategories: ReturnType<typeof vi.fn> };
  let cartServiceMock: {
    getCart: ReturnType<typeof vi.fn>;
    addItem: ReturnType<typeof vi.fn>;
  };

  const sampleCategories = [
    { categoryId: 1, categoryName: 'Electronics', description: null, isActive: true },
    { categoryId: 2, categoryName: 'Books', description: null, isActive: true }
  ];

  const makePaged = (items: any[]) => ({
    items,
    totalCount: items.length,
    totalPages: items.length > 0 ? 1 : 0,
    currentPage: 1,
    pageSize: 10,
    hasPreviousPage: false,
    hasNextPage: false
  });

  beforeEach(async () => {
    productServiceMock = { discoverProducts: vi.fn() };
    categoryServiceMock = { getCategories: vi.fn().mockReturnValue(of(sampleCategories)) };
    cartServiceMock = {
      getCart: vi.fn().mockReturnValue(of({ cartId: 1, items: [], totalAmount: 0 })),
      addItem: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [ProductsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: ProductService, useValue: productServiceMock },
        { provide: CategoryService, useValue: categoryServiceMock },
        { provide: CartService, useValue: cartServiceMock }
      ]
    }).compileComponents();
  });

  it('should render products returned from ProductService', () => {
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([
      {
        productId: 1,
        productName: 'Wireless Mouse',
        description: 'Ergonomic mouse',
        price: 599,
        categoryId: 1,
        category: { categoryId: 1, categoryName: 'Electronics' }
      }
    ])));

    const fixture = TestBed.createComponent(ProductsComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Wireless Mouse');
    expect(compiled.textContent).toContain('Electronics');
  });

  it('should show error message when loading products fails', () => {
    productServiceMock.discoverProducts.mockReturnValue(throwError(() => new Error('Network error')));

    const fixture = TestBed.createComponent(ProductsComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.loading()).toBe(false);
    expect(component.errorMessage()).toContain('Unable to load products');
  });

  it('should add item to cart and show login prompt on 401', () => {
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([])));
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

  it('should call discoverProducts when category or price filters change', () => {
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([
      {
        productId: 2,
        productName: 'Clean Code',
        description: 'Software craftsmanship',
        price: 799,
        categoryId: 2,
        category: { categoryId: 2, categoryName: 'Books' }
      }
    ])));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.categories().map(c => c.categoryName)).toEqual(['Books', 'Electronics']);
    component.onCategoryChange('2');
    component.onMinPriceInput('200');
    component.onMaxPriceInput('1000');

    expect(productServiceMock.discoverProducts).toHaveBeenLastCalledWith({
      search: undefined,
      categoryId: 2,
      minPrice: 200,
      maxPrice: 1000,
      sortBy: 'name',
      sortOrder: 'asc',
      pageNumber: 1,
      pageSize: 10
    });
  });
});
