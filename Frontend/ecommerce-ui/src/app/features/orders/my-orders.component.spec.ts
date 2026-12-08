import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { MyOrdersComponent } from './my-orders.component';
import { OrderService } from '../../core/services/order.service';

describe('MyOrdersComponent', () => {
  let orderServiceMock: {
    getMyOrders: ReturnType<typeof vi.fn>;
    cancelOrder: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    orderServiceMock = {
      getMyOrders: vi.fn().mockReturnValue(of([
        {
          orderId: 5,
          orderDate: '2026-12-08T10:00:00Z',
          totalAmount: 2500,
          status: 'Pending',
          itemCount: 2
        }
      ])),
      cancelOrder: vi.fn().mockReturnValue(of({
        orderId: 5,
        status: 'Cancelled',
        message: 'Order cancelled successfully.'
      }))
    };

    await TestBed.configureTestingModule({
      imports: [MyOrdersComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: OrderService, useValue: orderServiceMock }
      ]
    }).compileComponents();
  });

  it('should render orders and navigate to payment page on payNow', () => {
    const fixture = TestBed.createComponent(MyOrdersComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Order #5');

    component.payNow(5);
    expect(navigateSpy).toHaveBeenCalledWith(['/payment', 5]);
  });

  it('should cancel pending order when confirmed', () => {
    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValue(true);

    const fixture = TestBed.createComponent(MyOrdersComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.cancelOrder(5);

    expect(orderServiceMock.cancelOrder).toHaveBeenCalledWith(5);
    expect(component.message()).toBe('Order cancelled successfully.');
    confirmSpy.mockRestore();
  });
});
