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

  it('should emit reactive cart state updates across observables on cart actions', () => {
    const counts: number[] = [];
    const totals: number[] = [];
    const nonEmptyIds: number[] = [];

    service.cartItemCount$.subscribe(c => counts.push(c));
    service.cartTotal$.subscribe(t => totals.push(t));
    service.nonEmptyCart$.subscribe(c => nonEmptyIds.push(c.cartId));

    const filledCart: CartResponse = {
      cartId: 10,
      items: [
        { cartItemId: 1, productId: 5, productName: 'Mouse', price: 500, quantity: 2, subtotal: 1000 },
        { cartItemId: 2, productId: 6, productName: 'Pad', price: 300, quantity: 1, subtotal: 300 }
      ],
      totalAmount: 1300
    };

    service.addItem(5, 2).subscribe();
    httpMock.expectOne('http://127.0.0.1:5006/api/cart/items').flush(filledCart);

    expect(counts[counts.length - 1]).toBe(3);
    expect(totals[totals.length - 1]).toBe(1300);
    expect(nonEmptyIds).toEqual([10]);

    service.removeItem(2).subscribe();
    httpMock.expectOne('http://127.0.0.1:5006/api/cart/items/2').flush('Removed');
    expect(counts[counts.length - 1]).toBe(2);
    expect(totals[totals.length - 1]).toBe(1000);

    service.clearCart().subscribe();
    httpMock.expectOne('http://127.0.0.1:5006/api/cart').flush('Cleared');
    expect(counts[counts.length - 1]).toBe(0);
    expect(totals[totals.length - 1]).toBe(0);
  });

  it('should handle batch item removal with mergeMap and emit action errors', () => {
    const errors: string[] = [];
    service.cartActionError$.subscribe(msg => errors.push(msg));

    service.removeItemsBatch([11, 12]).subscribe(results => {
      expect(results).toEqual(['Removed 11', 'Removed 12']);
    });

    const req1 = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items/11');
    const req2 = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items/12');
    req1.flush('Removed 11');
    req2.flush('Removed 12');

    service.addItem(1, 50).subscribe({ error: () => {} });
    const errReq = httpMock.expectOne('http://127.0.0.1:5006/api/cart/items');
    errReq.flush('Only 5 units are currently available.', { status: 409, statusText: 'Conflict' });

    expect(errors).toEqual(['Only 5 units are currently available.']);
  });
});
