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

  const makePaged = (items: any[], overrides: Partial<{
    totalCount: number;
    totalPages: number;
    currentPage: number;
    pageSize: number;
    hasPreviousPage: boolean;
    hasNextPage: boolean;
  }> = {}) => ({
    items,
    totalCount: overrides.totalCount ?? items.length,
    totalPages: overrides.totalPages ?? (items.length > 0 ? 1 : 0),
    currentPage: overrides.currentPage ?? 1,
    pageSize: overrides.pageSize ?? 10,
    hasPreviousPage: overrides.hasPreviousPage ?? false,
    hasNextPage: overrides.hasNextPage ?? false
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

  afterEach(() => {
    vi.useRealTimers();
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
    expect(compiled.textContent).toContain('1 products found');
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

  it('should debounce search input and query backend with trimmed keyword', () => {
    vi.useFakeTimers();
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([])));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const initialCalls = productServiceMock.discoverProducts.mock.calls.length;
    component.onSearchInput('  mouse  ');
    expect(productServiceMock.discoverProducts).toHaveBeenCalledTimes(initialCalls);

    vi.advanceTimersByTime(310);

    expect(productServiceMock.discoverProducts).toHaveBeenLastCalledWith({
      search: 'mouse',
      categoryId: null,
      minPrice: null,
      maxPrice: null,
      sortBy: 'name',
      sortOrder: 'asc',
      pageNumber: 1,
      pageSize: 10
    });
  });

  it('should reject invalid price range without calling API', () => {
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([])));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const callsBeforeInvalid = productServiceMock.discoverProducts.mock.calls.length;
    component.onMinPriceInput('1500');
    component.onMaxPriceInput('500');

    expect(component.filterError()).toBe('Minimum price cannot exceed maximum price.');
    // min=1500 fired once, then max=500 triggered validation and returned of(null)
    expect(productServiceMock.discoverProducts.mock.calls.length).toBe(callsBeforeInvalid + 1);
  });

  it('should support sorting, pagination navigation, and resetting page on filter changes', () => {
    productServiceMock.discoverProducts.mockImplementation(params => {
      const page = params?.pageNumber ?? 1;
      return of(makePaged(
        [{ productId: page, productName: `Product ${page}`, description: null, price: 500, categoryId: 1 }],
        {
          totalCount: 25,
          totalPages: 3,
          currentPage: page,
          pageSize: params?.pageSize ?? 10,
          hasPreviousPage: page > 1,
          hasNextPage: page < 3
        }
      ));
    });

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.nextPage();
    expect(component.currentPage()).toBe(2);
    expect(productServiceMock.discoverProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNumber: 2, sortBy: 'name', sortOrder: 'asc' })
    );

    component.previousPage();
    expect(component.currentPage()).toBe(1);

    component.nextPage();
    expect(component.currentPage()).toBe(2);

    // Changing sort resets page back to 1
    component.onSortChange('price:desc');
    expect(component.currentPage()).toBe(1);
    expect(productServiceMock.discoverProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNumber: 1, sortBy: 'price', sortOrder: 'desc' })
    );

    component.onPageSizeChange('24');
    expect(productServiceMock.discoverProducts).toHaveBeenLastCalledWith(
      expect.objectContaining({ pageNumber: 1, pageSize: 24 })
    );
  });

  it('should display empty search state and allow resetting filters', () => {
    productServiceMock.discoverProducts.mockReturnValue(of(makePaged([])));

    const fixture = TestBed.createComponent(ProductsComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.onCategoryChange('2');
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No matching products');

    component.resetFilters();
    expect(component.hasActiveFilters()).toBe(false);
    expect(component.selectedCategoryId()).toBeNull();
  });
});
