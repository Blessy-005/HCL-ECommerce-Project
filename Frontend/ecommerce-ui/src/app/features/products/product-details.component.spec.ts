import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductDetailsComponent } from './product-details.component';
import { ProductService } from '../../core/services/product.service';
import { CartService } from '../../core/services/cart.service';

describe('ProductDetailsComponent', () => {
  let productServiceMock: {
    getProductById: ReturnType<typeof vi.fn>;
    getProductStock: ReturnType<typeof vi.fn>;
  };
  let cartServiceMock: { addItem: ReturnType<typeof vi.fn> };

  function configure(idParam: string | null) {
    productServiceMock = {
      getProductById: vi.fn().mockReturnValue(of({
        productId: 2,
        productName: 'Wireless Mouse',
        description: 'Ergonomic optical mouse',
        price: 599,
        categoryId: 2,
        categoryName: 'Electronics',
        isActive: true,
        createdAt: '2026-12-08T10:00:00Z'
      })),
      getProductStock: vi.fn().mockReturnValue(of({
        inventoryId: 1,
        productId: 2,
        productName: 'Wireless Mouse',
        stockQuantity: 15,
        lastUpdated: '2026-12-08T10:00:00Z'
      }))
    };
    cartServiceMock = {
      addItem: vi.fn().mockReturnValue(of({ cartId: 1, items: [], totalAmount: 0 }))
    };

    return TestBed.configureTestingModule({
      imports: [ProductDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: ProductService, useValue: productServiceMock },
        { provide: CartService, useValue: cartServiceMock },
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

  it('should render product details and associated category name', async () => {
    await configure('2');
    const fixture = TestBed.createComponent(ProductDetailsComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Wireless Mouse');
    expect(text).toContain('Electronics');
    expect(text).toContain('Active');

    fixture.componentInstance.addToCart(2);
    expect(cartServiceMock.addItem).toHaveBeenCalledWith(2, 1);
    expect(fixture.componentInstance.cartMessage()).toContain('added to your cart');
  });

  it('should show error for invalid product ID or API error', async () => {
    await configure('bad-id');
    const fixture = TestBed.createComponent(ProductDetailsComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance.errorMessage()).toBe('Invalid product ID.');

    await TestBed.resetTestingModule();
    await configure('999');
    productServiceMock.getProductById.mockReturnValue(throwError(() => ({ status: 404, error: 'Product not found.' })));
    const fixture2 = TestBed.createComponent(ProductDetailsComponent);
    fixture2.detectChanges();
    expect(fixture2.componentInstance.errorMessage()).toBe('Product not found.');
  });

  it('should display stock availability, update selected quantity within stock, and disable Add when out of stock', async () => {
    await configure('2');
    const fixture = TestBed.createComponent(ProductDetailsComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('In Stock (15 available)');
    fixture.componentInstance.changeQuantity(3);
    expect(fixture.componentInstance.selectedQuantity()).toBe(3);

    fixture.componentInstance.addToCart(2);
    expect(cartServiceMock.addItem).toHaveBeenCalledWith(2, 3);

    await TestBed.resetTestingModule();
    await configure('2');
    productServiceMock.getProductStock.mockReturnValue(of({
      inventoryId: 1,
      productId: 2,
      productName: 'Wireless Mouse',
      stockQuantity: 0,
      lastUpdated: '2026-12-08T10:00:00Z'
    }));

    const outOfStockFixture = TestBed.createComponent(ProductDetailsComponent);
    outOfStockFixture.detectChanges();
    const outText = (outOfStockFixture.nativeElement as HTMLElement).textContent ?? '';
    expect(outText).toContain('Out of Stock');
    const addButton = (outOfStockFixture.nativeElement as HTMLElement).querySelector('.primary-btn') as HTMLButtonElement;
    expect(addButton.disabled).toBe(true);
  });
});
