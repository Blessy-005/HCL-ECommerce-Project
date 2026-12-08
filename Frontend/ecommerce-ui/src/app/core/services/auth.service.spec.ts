import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { AuthResponse } from '../models/auth.model';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const mockAuthResponse: AuthResponse = {
    userId: 1,
    fullName: 'Alice Customer',
    email: 'alice@example.com',
    role: 'Customer',
    token: 'mock-jwt-token'
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should log in and persist session in localStorage', () => {
    service.login({ email: 'alice@example.com', password: 'Password@123' }).subscribe(res => {
      expect(res).toEqual(mockAuthResponse);
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(mockAuthResponse);

    expect(service.isLoggedIn).toBe(true);
    expect(service.token).toBe('mock-jwt-token');
    expect(service.currentUser?.email).toBe('alice@example.com');
  });

  it('should register and persist session in localStorage', () => {
    service.register({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123'
    }).subscribe(res => {
      expect(res).toEqual(mockAuthResponse);
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/auth/register');
    expect(req.request.method).toBe('POST');
    req.flush(mockAuthResponse);

    expect(service.currentUser).toEqual(mockAuthResponse);
  });

  it('should clear session on logout', () => {
    localStorage.setItem('ecommerce_user', JSON.stringify(mockAuthResponse));
    expect(service.isLoggedIn).toBe(true);

    service.logout();

    expect(service.isLoggedIn).toBe(false);
    expect(service.currentUser).toBeNull();
    expect(service.token).toBeNull();
  });

  it('should recover cleanly from corrupted localStorage data', () => {
    localStorage.setItem('ecommerce_user', 'not-json');

    expect(service.currentUser).toBeNull();
    expect(localStorage.getItem('ecommerce_user')).toBeNull();
  });
});
