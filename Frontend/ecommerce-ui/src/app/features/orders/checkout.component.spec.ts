import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CheckoutComponent } from './checkout.component';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { CartResponse } from '../../core/models/cart.model';

describe('CheckoutComponent', () => {
  let cartServiceMock: {
    getCart: ReturnType<typeof vi.fn>;
    resetCartState: ReturnType<typeof vi.fn>;
  };
  let orderServiceMock: {
    placeOrder: ReturnType<typeof vi.fn>;
  };

  const sampleCart: CartResponse = {
    cartId: 1,
    items: [
      {
        cartItemId: 10,
        productId: 2,
        productName: 'Wireless Mouse',
        price: 599,
        quantity: 2,
        subtotal: 1198
      },
      {
        cartItemId: 11,
        productId: 3,
        productName: 'USB-C Hub',
        price: 1299,
        quantity: 1,
        subtotal: 1299
      }
    ],
    totalAmount: 2497
  };

  beforeEach(async () => {
    cartServiceMock = {
      getCart: vi.fn().mockReturnValue(of(sampleCart)),
      resetCartState: vi.fn()
    };
    orderServiceMock = {
      placeOrder: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [CheckoutComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: CartService, useValue: cartServiceMock },
        { provide: OrderService, useValue: orderServiceMock }
      ]
    }).compileComponents();
  });

  it('should initialize reactive form and render cart summary with subtotals and total', () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.checkoutForm.invalid).toBe(true);
    expect(component.addressLines.length).toBe(1);
    expect(component.totalUnits()).toBe(3);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Wireless Mouse');
    expect(text).toContain('1,198.00');
    expect(text).toContain('2,497.00');
  });

  it('should enforce required, length, whitespace-only, and postal code custom validators', () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const line0 = component.addressLines.at(0);
    line0.setValue('     ');
    expect(line0.errors?.['whitespaceOnly']).toBe(true);

    line0.setValue('Abc');
    expect(line0.errors?.['minlength']).toBeTruthy();

    component.cityControl.setValue('   ');
    expect(component.cityControl.errors?.['whitespaceOnly']).toBe(true);

    component.postalCodeControl.setValue('12AB');
    expect(component.postalCodeControl.errors?.['invalidPostalCode']).toBe(true);

    component.postalCodeControl.setValue('560001');
    expect(component.postalCodeControl.errors).toBeNull();
  });

  it('should support adding and removing dynamic FormArray address lines cleanly', () => {
    const fixture = TestBed.createComponent(CheckoutComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.addAddressLine();
    component.addAddressLine();
    expect(component.addressLines.length).toBe(3);

    // Max 3 lines enforced
    component.addAddressLine();
    expect(component.addressLines.length).toBe(3);

    // Primary index 0 cannot be removed
    component.removeAddressLine(0);
    expect(component.addressLines.length).toBe(3);

    component.removeAddressLine(1);
    expect(component.addressLines.length).toBe(2);
  });

  it('should block invalid form submission and submit valid assembled delivery address', () => {
    orderServiceMock.placeOrder.mockReturnValue(of({
      orderId: 55,
      orderDate: '2026-12-10T10:00:00Z',
      totalAmount: 2497,
      status: 'Pending',
      deliveryAddress: '123 MG Road, Near Metro, Bengaluru, Karnataka - 560001',
      items: []
    }));

    const fixture = TestBed.createComponent(CheckoutComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    component.confirmOrder();
    expect(orderServiceMock.placeOrder).not.toHaveBeenCalled();

    component.addressLines.at(0).setValue('123 MG Road');
    component.addAddressLine();
    component.addressLines.at(1).setValue('Near Metro');
    component.cityControl.setValue('Bengaluru');
    component.stateControl.setValue('Karnataka');
    component.postalCodeControl.setValue('560001');

    expect(component.checkoutForm.valid).toBe(true);

    component.confirmOrder();

    expect(orderServiceMock.placeOrder).toHaveBeenCalledWith({
      deliveryAddress: '123 MG Road, Near Metro, Bengaluru, Karnataka - 560001'
    });
    expect(cartServiceMock.resetCartState).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/order-confirmation', 55]);
  });

  it('should show empty cart state and surface backend checkout conflict errors', () => {
    cartServiceMock.getCart.mockReturnValueOnce(of({ cartId: 1, items: [], totalAmount: 0 }));
    const emptyFixture = TestBed.createComponent(CheckoutComponent);
    emptyFixture.detectChanges();
    expect((emptyFixture.nativeElement as HTMLElement).textContent).toContain('Your cart is empty');

    cartServiceMock.getCart.mockReturnValueOnce(of(sampleCart));
    orderServiceMock.placeOrder.mockReturnValue(
      throwError(() => ({ status: 409, error: 'Insufficient stock for Wireless Mouse.' }))
    );

    const fixture = TestBed.createComponent(CheckoutComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.addressLines.at(0).setValue('123 MG Road');
    component.cityControl.setValue('Bengaluru');
    component.stateControl.setValue('Karnataka');
    component.postalCodeControl.setValue('560001');

    component.confirmOrder();

    expect(component.submitting()).toBe(false);
    expect(component.submitError()).toBe('Insufficient stock for Wireless Mouse.');
  });
});
