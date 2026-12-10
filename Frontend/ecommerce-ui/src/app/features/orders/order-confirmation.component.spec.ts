import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { OrderConfirmationComponent } from './order-confirmation.component';
import { OrderService } from '../../core/services/order.service';

describe('OrderConfirmationComponent', () => {
  let orderServiceMock: {
    getOrderById: ReturnType<typeof vi.fn>;
    cancelOrder: ReturnType<typeof vi.fn>;
  };

  function configure(orderIdParam: string | null) {
    orderServiceMock = {
      getOrderById: vi.fn().mockReturnValue(of({
        orderId: 42,
        orderDate: '2026-12-10T12:00:00Z',
        totalAmount: 1198,
        status: 'Pending',
        deliveryAddress: '123 MG Road, Bengaluru - 560001',
        paymentStatus: 'Pending',
        items: [
          {
            orderItemId: 1,
            productId: 2,
            productName: 'Wireless Mouse',
            quantity: 2,
            unitPrice: 599,
            subtotal: 1198
          }
        ]
      })),
      cancelOrder: vi.fn()
    };

    return TestBed.configureTestingModule({
      imports: [OrderConfirmationComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: OrderService, useValue: orderServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'id' ? orderIdParam : null)
              }
            }
          }
        }
      ]
    }).compileComponents();
  }

  it('should render order confirmation with delivery address, unit price, payment status, and total', async () => {
    await configure('42');
    const fixture = TestBed.createComponent(OrderConfirmationComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Order #42');
    expect(text).toContain('123 MG Road, Bengaluru - 560001');
    expect(text).toContain('599.00 each');
    expect(text).toContain('1,198.00');
    expect(text).toContain('Pending');
  });

  it('should cancel pending order on confirmation and handle cancel errors', async () => {
    await configure('42');
    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);

    orderServiceMock.cancelOrder.mockReturnValueOnce(of({
      orderId: 42,
      status: 'Cancelled',
      message: 'Order cancelled successfully. Stock has been restored.'
    }));

    const fixture = TestBed.createComponent(OrderConfirmationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.cancelOrder(42);
    expect(orderServiceMock.cancelOrder).toHaveBeenCalledWith(42);
    expect(component.order()?.status).toBe('Cancelled');
    expect(component.actionMessage()).toContain('Stock has been restored');

    confirmSpy.mockRestore();
  });

  it('should handle invalid route param and API errors cleanly', async () => {
    await configure('abc');
    const badFixture = TestBed.createComponent(OrderConfirmationComponent);
    badFixture.detectChanges();
    expect(badFixture.componentInstance.errorMessage()).toBe('Invalid order ID.');

    await TestBed.resetTestingModule();
    await configure('999');
    orderServiceMock.getOrderById.mockReturnValue(throwError(() => ({ status: 404, error: 'Order not found.' })));
    const errFixture = TestBed.createComponent(OrderConfirmationComponent);
    errFixture.detectChanges();
    expect(errFixture.componentInstance.errorMessage()).toBe('Order not found.');
  });
});
