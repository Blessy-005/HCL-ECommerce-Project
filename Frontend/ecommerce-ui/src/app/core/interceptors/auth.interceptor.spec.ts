import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { authInterceptor } from './auth.interceptor';
import { TokenService } from '../services/token.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokenService: TokenService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    tokenService = TestBed.inject(TokenService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should not add Authorization header when no token is stored', () => {
    http.get('/api/products').subscribe();

    const req = httpMock.expectOne('/api/products');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });

  it('should attach Bearer token header to protected endpoints', () => {
    tokenService.saveToken('jwt-123');

    http.get('/api/cart').subscribe();

    const req = httpMock.expectOne('/api/cart');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    req.flush({});
  });

  it('should not attach token to public login or register endpoints', () => {
    tokenService.saveToken('stale-jwt');

    http.post('/api/auth/login', {}).subscribe();
    const loginReq = httpMock.expectOne('/api/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({});

    http.post('/api/auth/register', {}).subscribe();
    const regReq = httpMock.expectOne('/api/auth/register');
    expect(regReq.request.headers.has('Authorization')).toBe(false);
    regReq.flush({});
  });

  it('should preserve existing Authorization header if already set', () => {
    tokenService.saveToken('jwt-123');

    http.get('/api/products', {
      headers: new HttpHeaders({ Authorization: 'Bearer custom-token' })
    }).subscribe();

    const req = httpMock.expectOne('/api/products');
    expect(req.request.headers.get('Authorization')).toBe('Bearer custom-token');
    req.flush([]);
  });

  it('should clear session and navigate to login on 401 Unauthorized', () => {
    tokenService.saveToken('expired-jwt');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get('/api/orders').subscribe({ error: () => {} });

    const req = httpMock.expectOne('/api/orders');
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(tokenService.hasToken()).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/login'], expect.any(Object));
  });

  it('should preserve session on 403 Forbidden and propagate error', () => {
    tokenService.saveToken('customer-jwt');
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    let capturedStatus = 0;

    http.post('/api/categories', {}).subscribe({
      error: err => {
        capturedStatus = err.status;
      }
    });

    const req = httpMock.expectOne('/api/categories');
    req.flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(capturedStatus).toBe(403);
    expect(tokenService.hasToken()).toBe(true);
    expect(navSpy).not.toHaveBeenCalled();
  });
});
