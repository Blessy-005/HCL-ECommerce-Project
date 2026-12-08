import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { Product } from '../models/product.model';

describe('ProductService', () => {
  let service: ProductService;
  let httpMock: HttpTestingController;

  const baseUrl = 'http://127.0.0.1:5006/api/products';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ProductService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch all products', () => {
    const mockProducts: Product[] = [
      { productId: 1, productName: 'Mouse', description: 'Wireless', price: 599, categoryId: 1 }
    ];

    service.getProducts().subscribe(products => {
      expect(products).toEqual(mockProducts);
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mockProducts);
  });

  it('should fetch a single product by id', () => {
    const mockProduct: Product = {
      productId: 42,
      productName: 'Keyboard',
      description: 'Mechanical',
      price: 2499,
      categoryId: 1,
      categoryName: 'Electronics',
      isActive: true
    };

    service.getProductById(42).subscribe(product => {
      expect(product).toEqual(mockProduct);
    });

    const req = httpMock.expectOne(`${baseUrl}/42`);
    expect(req.request.method).toBe('GET');
    req.flush(mockProduct);
  });

  it('should create a product', () => {
    const payload = {
      productName: 'Monitor',
      description: '4K Display',
      price: 15000,
      categoryId: 2,
      isActive: true
    };

    service.createProduct(payload).subscribe(res => {
      expect(res.productId).toBe(9);
      expect(res.productName).toBe('Monitor');
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ productId: 9, ...payload, categoryName: 'Electronics' });
  });

  it('should update a product', () => {
    const payload = {
      productName: 'Monitor Pro',
      description: 'Updated',
      price: 18000,
      categoryId: 2,
      isActive: false
    };

    service.updateProduct(9, payload).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/9`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(null);
  });

  it('should delete a product and surface HTTP errors', () => {
    let errorStatus = 0;
    service.deleteProduct(9).subscribe({
      error: err => {
        errorStatus = err.status;
      }
    });

    const req = httpMock.expectOne(`${baseUrl}/9`);
    expect(req.request.method).toBe('DELETE');
    req.flush('Conflict', { status: 409, statusText: 'Conflict' });

    expect(errorStatus).toBe(409);
  });
});
