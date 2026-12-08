import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { Product } from '../models/product.model';

describe('ProductService', () => {
  let service: ProductService;
  let httpMock: HttpTestingController;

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

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/products');
    expect(req.request.method).toBe('GET');
    req.flush(mockProducts);
  });

  it('should fetch a single product by id', () => {
    const mockProduct: Product = {
      productId: 42,
      productName: 'Keyboard',
      description: 'Mechanical',
      price: 2499,
      categoryId: 1
    };

    service.getProductById(42).subscribe(product => {
      expect(product).toEqual(mockProduct);
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/products/42');
    expect(req.request.method).toBe('GET');
    req.flush(mockProduct);
  });
});
