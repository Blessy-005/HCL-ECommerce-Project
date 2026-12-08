import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PaymentService } from './payment.service';

describe('PaymentService', () => {
  let service: PaymentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(PaymentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should create payment', () => {
    service.createPayment({ orderId: 3, paymentMethod: 'UPI' }).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/payments');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ orderId: 3, paymentMethod: 'UPI' });
    req.flush({
      paymentId: 1,
      orderId: 3,
      amount: 1000,
      paymentMethod: 'UPI',
      paymentStatus: 'Pending',
      paymentDate: null
    });
  });

  it('should fetch payment by order id', () => {
    service.getPaymentByOrder(3).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/payments/order/3');
    expect(req.request.method).toBe('GET');
    req.flush({
      paymentId: 1,
      orderId: 3,
      amount: 1000,
      paymentMethod: 'UPI',
      paymentStatus: 'Pending',
      paymentDate: null
    });
  });
});
