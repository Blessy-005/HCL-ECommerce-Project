import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CartService } from './cart.service';
import { CartResponse } from '../models/cart.model';

describe('CartService', () => {
  let service: CartService;
  let httpMock: HttpTestingController;

  const emptyCart: CartResponse = { cartId: 1, items: [], totalAmount: 0 };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CartService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should get cart', () => {
    service.getCart().subscribe(cart => expect(cart).toEqual(emptyCart));

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/cart');
    expect(req.request.method).toBe('GET');
    req.flush(emptyCart);
  });

  it('should add item to cart', () => {
    service.addItem(5, 2).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ productId: 5, quantity: 2 });
    req.flush(emptyCart);
  });

  it('should update item quantity', () => {
    service.updateItem(10, 3).subscribe();

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items/10');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ quantity: 3 });
    req.flush(emptyCart);
  });

  it('should remove item as text response', () => {
    service.removeItem(10).subscribe(msg => expect(msg).toBe('Removed'));

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items/10');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.responseType).toBe('text');
    req.flush('Removed');
  });

  it('should clear cart as text response', () => {
    service.clearCart().subscribe(msg => expect(msg).toBe('Cleared'));

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/cart');
    expect(req.request.method).toBe('DELETE');
    expect(req.request.responseType).toBe('text');
    req.flush('Cleared');
  });
});
