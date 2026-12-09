import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { BehaviorSubject, map, of, tap } from 'rxjs';
import { vi } from 'vitest';
import { CartComponent } from './cart.component';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { CartResponse } from '../../core/models/cart.model';

describe('CartComponent', () => {
  let cartSubject: BehaviorSubject<CartResponse | null>;
  let cartServiceMock: {
    cart$: ReturnType<BehaviorSubject<CartResponse | null>['asObservable']>;
    cartItemCount$: ReturnType<BehaviorSubject<CartResponse | null>['pipe']>;
    cartSummary$: ReturnType<BehaviorSubject<CartResponse | null>['pipe']>;
    getCart: ReturnType<typeof vi.fn>;
    updateItem: ReturnType<typeof vi.fn>;
    removeItem: ReturnType<typeof vi.fn>;
    clearCart: ReturnType<typeof vi.fn>;
    resetCartState: ReturnType<typeof vi.fn>;
  };
  let orderServiceMock: { placeOrder: ReturnType<typeof vi.fn> };

  const sampleCart: CartResponse = {
    cartId: 1,
    items: [
      {
        cartItemId: 11,
        productId: 1,
        productName: 'Keyboard',
        price: 1500,
        quantity: 2,
        subtotal: 3000
      }
    ],
    totalAmount: 3000
  };

  beforeEach(async () => {
    cartSubject = new BehaviorSubject<CartResponse | null>(null);
    cartServiceMock = {
      cart$: cartSubject.asObservable(),
      cartItemCount$: cartSubject.pipe(
        map(cart => (cart?.items ?? []).reduce((sum, item) => sum + item.quantity, 0))
      ),
      cartSummary$: cartSubject.pipe(
        map(cart => ({
          items: cart?.items ?? [],
          itemCount: (cart?.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
          totalAmount: cart?.totalAmount ?? 0
        }))
      ),
      getCart: vi.fn().mockImplementation(() => of(sampleCart).pipe(tap(c => cartSubject.next(c)))),
      updateItem: vi.fn(),
      removeItem: vi.fn(),
      clearCart: vi.fn(),
      resetCartState: vi.fn().mockImplementation(() => cartSubject.next(null))
    };
    orderServiceMock = { placeOrder: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CartComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: CartService, useValue: cartServiceMock },
        { provide: OrderService, useValue: orderServiceMock }
      ]
    }).compileComponents();
  });

  it('should load and display cart items', () => {
    const fixture = TestBed.createComponent(CartComponent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Keyboard');
    expect(compiled.textContent).toContain('3,000.00');
  });

  it('should update item quantity', () => {
    const updatedCart: CartResponse = {
      ...sampleCart,
      items: [{ ...sampleCart.items[0], quantity: 3, subtotal: 4500 }],
      totalAmount: 4500
    };
    cartServiceMock.updateItem.mockReturnValue(of(updatedCart).pipe(tap(c => cartSubject.next(c))));

    const fixture = TestBed.createComponent(CartComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.updateQuantity(sampleCart.items[0], 3);

    expect(cartServiceMock.updateItem).toHaveBeenCalledWith(11, 3);
    expect(component.cart()?.totalAmount).toBe(4500);
  });

  it('should place order and navigate to order confirmation', () => {
    orderServiceMock.placeOrder.mockReturnValue(of({
      orderId: 99,
      orderDate: '2026-12-08',
      totalAmount: 3000,
      status: 'Pending',
      items: []
    }));

    const fixture = TestBed.createComponent(CartComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    component.placeOrder();

    expect(orderServiceMock.placeOrder).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/order-confirmation', 99]);
  });
});
