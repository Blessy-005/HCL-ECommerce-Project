import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PaymentComponent } from './payment.component';
import { PaymentService } from '../../core/services/payment.service';

describe('PaymentComponent', () => {
  let paymentServiceMock: {
    getPaymentByOrder: ReturnType<typeof vi.fn>;
    createPayment: ReturnType<typeof vi.fn>;
    updatePaymentStatus: ReturnType<typeof vi.fn>;
  };

  function configureWithOrderId(orderIdParam: string | null) {
    paymentServiceMock = {
      getPaymentByOrder: vi.fn().mockReturnValue(throwError(() => ({ status: 404 }))),
      createPayment: vi.fn(),
      updatePaymentStatus: vi.fn()
    };

    return TestBed.configureTestingModule({
      imports: [PaymentComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: PaymentService, useValue: paymentServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: (key: string) => (key === 'orderId' ? orderIdParam : null)
              }
            }
          }
        }
      ]
    }).compileComponents();
  }

  it('should show error on invalid orderId route param', async () => {
    await configureWithOrderId('invalid');
    const fixture = TestBed.createComponent(PaymentComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage()).toContain('Invalid order ID');
  });

  it('should create payment for valid orderId and display details', async () => {
    await configureWithOrderId('12');
    paymentServiceMock.createPayment.mockReturnValue(of({
      paymentId: 7,
      orderId: 12,
      amount: 1999,
      paymentMethod: 'UPI',
      paymentStatus: 'Pending',
      paymentDate: null
    }));

    const fixture = TestBed.createComponent(PaymentComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.submitPayment();
    fixture.detectChanges();

    expect(paymentServiceMock.createPayment).toHaveBeenCalledWith({
      orderId: 12,
      paymentMethod: 'UPI'
    });
    expect(component.payment()?.paymentId).toBe(7);
  });

  it('should show conflict message when payment returns 409', async () => {
    await configureWithOrderId('12');
    paymentServiceMock.createPayment.mockReturnValue(throwError(() => ({ status: 409 })));

    const fixture = TestBed.createComponent(PaymentComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.submitPayment();

    expect(component.errorMessage()).toContain('already have a payment');
  });

  it('should load existing Pending payment and simulate Completed and Failed transitions', async () => {
    await configureWithOrderId('12');
    paymentServiceMock.getPaymentByOrder.mockReturnValue(of({
      paymentId: 14,
      orderId: 12,
      amount: 1999,
      paymentMethod: 'Card',
      paymentStatus: 'Pending',
      paymentDate: null
    }));
    paymentServiceMock.updatePaymentStatus
      .mockReturnValueOnce(of({
        paymentId: 14,
        orderId: 12,
        amount: 1999,
        paymentMethod: 'Card',
        paymentStatus: 'Failed',
        paymentDate: '2026-12-10T10:05:00Z'
      }))
      .mockReturnValueOnce(of({
        paymentId: 14,
        orderId: 12,
        amount: 1999,
        paymentMethod: 'Card',
        paymentStatus: 'Completed',
        paymentDate: '2026-12-10T10:06:00Z'
      }));

    const fixture = TestBed.createComponent(PaymentComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.payment()?.paymentId).toBe(14);

    component.simulateStatus('Failed');
    expect(paymentServiceMock.updatePaymentStatus).toHaveBeenCalledWith(14, { paymentStatus: 'Failed' });
    expect(component.payment()?.paymentStatus).toBe('Failed');

    component.simulateStatus('Completed');
    expect(paymentServiceMock.updatePaymentStatus).toHaveBeenCalledWith(14, { paymentStatus: 'Completed' });
    expect(component.payment()?.paymentStatus).toBe('Completed');
  });
});
