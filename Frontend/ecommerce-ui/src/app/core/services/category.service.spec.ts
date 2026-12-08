import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CategoryService } from './category.service';
import { Category } from '../models/category.model';

describe('CategoryService', () => {
  let service: CategoryService;
  let httpMock: HttpTestingController;

  const baseUrl = 'http://127.0.0.1:5006/api/categories';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should fetch all categories', () => {
    const mockCategories: Category[] = [
      { categoryId: 1, categoryName: 'Electronics', description: 'Devices', isActive: true }
    ];

    service.getCategories().subscribe(res => expect(res).toEqual(mockCategories));

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('GET');
    req.flush(mockCategories);
  });

  it('should fetch category by id', () => {
    const mockCategory: Category = {
      categoryId: 2,
      categoryName: 'Books',
      description: null,
      isActive: true
    };

    service.getCategoryById(2).subscribe(res => expect(res).toEqual(mockCategory));

    const req = httpMock.expectOne(`${baseUrl}/2`);
    expect(req.request.method).toBe('GET');
    req.flush(mockCategory);
  });

  it('should create a category', () => {
    const payload = { categoryName: 'Books', description: 'Reading', isActive: true };

    service.createCategory(payload).subscribe(res => {
      expect(res.categoryId).toBe(5);
      expect(res.categoryName).toBe('Books');
    });

    const req = httpMock.expectOne(baseUrl);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ categoryId: 5, ...payload });
  });

  it('should update a category', () => {
    const payload = { categoryName: 'Updated Books', description: null, isActive: false };

    service.updateCategory(5, payload).subscribe();

    const req = httpMock.expectOne(`${baseUrl}/5`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush(null);
  });

  it('should delete a category and propagate HTTP error responses', () => {
    let statusCode = 0;
    service.deleteCategory(5).subscribe({
      error: err => {
        statusCode = err.status;
      }
    });

    const req = httpMock.expectOne(`${baseUrl}/5`);
    expect(req.request.method).toBe('DELETE');
    req.flush('Cannot delete category while products are assigned to it.', {
      status: 409,
      statusText: 'Conflict'
    });

    expect(statusCode).toBe(409);
  });
});
