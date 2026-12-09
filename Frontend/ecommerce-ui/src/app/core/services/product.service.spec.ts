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

  it('should unwrap paginated products inside getProducts', () => {
    const paged = {
      items: [{ productId: 1, productName: 'Mouse', description: 'Optical', price: 599, categoryId: 1 }],
      totalCount: 1,
      totalPages: 1,
      currentPage: 1,
      pageSize: 10,
      hasPreviousPage: false,
      hasNextPage: false
    };

    service.getProducts().subscribe(products => {
      expect(products.length).toBe(1);
      expect(products[0].productName).toBe('Mouse');
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(paged);
  });

  it('should pass search, category, price, sorting, and pagination parameters in discoverProducts', () => {
    service.discoverProducts({
      search: '  mouse  ',
      categoryId: 2,
      minPrice: 100,
      maxPrice: 1500,
      sortBy: 'price',
      sortOrder: 'desc',
      pageNumber: 2,
      pageSize: 12
    }).subscribe(res => {
      expect(res.totalCount).toBe(14);
      expect(res.currentPage).toBe(2);
    });

    const req = httpMock.expectOne(r => r.url === baseUrl);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('search')).toBe('mouse');
    expect(req.request.params.get('categoryId')).toBe('2');
    expect(req.request.params.get('minPrice')).toBe('100');
    expect(req.request.params.get('maxPrice')).toBe('1500');
    expect(req.request.params.get('sortBy')).toBe('price');
    expect(req.request.params.get('sortOrder')).toBe('desc');
    expect(req.request.params.get('pageNumber')).toBe('2');
    expect(req.request.params.get('pageSize')).toBe('12');

    req.flush({
      items: [],
      totalCount: 14,
      totalPages: 2,
      currentPage: 2,
      pageSize: 12,
      hasPreviousPage: true,
      hasNextPage: false
    });
  });

  it('should fetch product stock and handle HTTP errors in discoverProducts', () => {
    service.getProductStock(7).subscribe(stock => {
      expect(stock.stockQuantity).toBe(12);
    });
    const stockReq = httpMock.expectOne('http://127.0.0.1:5006/api/inventory/product/7');
    expect(stockReq.request.method).toBe('GET');
    stockReq.flush({
      inventoryId: 1,
      productId: 7,
      productName: 'USB Hub',
      stockQuantity: 12,
      lastUpdated: '2026-12-09T00:00:00Z'
    });

    let capturedStatus = 0;
    service.discoverProducts({ minPrice: 1000, maxPrice: 100 }).subscribe({
      error: err => {
        capturedStatus = err.status;
      }
    });
    const badReq = httpMock.expectOne(r => r.url === baseUrl);
    badReq.flush('Minimum price cannot exceed maximum price.', { status: 400, statusText: 'Bad Request' });
    expect(capturedStatus).toBe(400);
  });
});
