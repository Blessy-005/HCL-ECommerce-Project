import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OrderService } from './order.service';

describe('OrderService', () => {
  let service: OrderService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(OrderService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should place order with delivery address', () => {
    service.placeOrder({ deliveryAddress: '123 MG Road, Bengaluru 560001' }).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/orders');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ deliveryAddress: '123 MG Road, Bengaluru 560001' });
    req.flush({
      orderId: 1,
      orderDate: '2026-12-08',
      totalAmount: 500,
      status: 'Pending',
      deliveryAddress: '123 MG Road, Bengaluru 560001',
      items: []
    });
  });

  it('should fetch my orders', () => {
    service.getMyOrders().subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/orders');
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });

  it('should fetch order by id', () => {
    service.getOrderById(7).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/orders/7');
    expect(req.request.method).toBe('GET');
    req.flush({ orderId: 7, orderDate: '2026-12-08', totalAmount: 500, status: 'Pending', items: [] });
  });

  it('should cancel order by id', () => {
    service.cancelOrder(7).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/orders/7/cancel');
    expect(req.request.method).toBe('PUT');
    req.flush({ orderId: 7, status: 'Cancelled', message: 'Cancelled' });
  });
});
