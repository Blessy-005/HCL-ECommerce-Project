import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { AuthResponse } from '../models/auth.model';

describe('AuthService', () => {
  let service: AuthService;
  let tokenService: TokenService;
  let httpMock: HttpTestingController;

  const mockAuthResponse: AuthResponse = {
    userId: 1,
    fullName: 'Alice Customer',
    email: 'alice@example.com',
    role: 'Customer',
    accountStatus: 'Active',
    token: 'mock-jwt-token'
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    tokenService = TestBed.inject(TokenService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should log in, persist session via TokenService, and update observables/getters', () => {
    let latestUser: AuthResponse | null = null;
    const sub = service.currentUser$.subscribe(u => {
      latestUser = u;
    });

    service.login({ email: 'alice@example.com', password: 'Password@123' }).subscribe(res => {
      expect(res).toEqual(mockAuthResponse);
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush(mockAuthResponse);

    expect(service.isAuthenticated()).toBe(true);
    expect(service.isLoggedIn).toBe(true);
    expect(service.token).toBe('mock-jwt-token');
    expect(tokenService.getToken()).toBe('mock-jwt-token');
    expect(service.getCurrentUser()?.email).toBe('alice@example.com');
    expect(service.getUserRole()).toBe('Customer');
    expect(latestUser).toEqual(mockAuthResponse);
    sub.unsubscribe();
  });

  it('should handle login error without saving token', () => {
    let errorStatus = 0;
    service.login({ email: 'alice@example.com', password: 'Wrong' }).subscribe({
      error: err => {
        errorStatus = err.status;
      }
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/auth/login');
    req.flush('Invalid email or password.', { status: 401, statusText: 'Unauthorized' });

    expect(errorStatus).toBe(401);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getUserRole()).toBeNull();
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

  it('should handle registration failure cleanly', () => {
    let errorStatus = 0;
    service.register({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123'
    }).subscribe({
      error: err => {
        errorStatus = err.status;
      }
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/auth/register');
    req.flush('Email is already registered.', { status: 409, statusText: 'Conflict' });

    expect(errorStatus).toBe(409);
    expect(service.isAuthenticated()).toBe(false);
  });

  it('should clear session on logout', () => {
    tokenService.saveUser(mockAuthResponse);
    expect(service.isAuthenticated()).toBe(true);

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    expect(service.getCurrentUser()).toBeNull();
    expect(service.token).toBeNull();
    expect(service.getUserRole()).toBeNull();
  });

  it('should return false and clear expired JWT session on isAuthenticated()', () => {
    const encodePart = (obj: object) =>
      btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const expiredJwt = `${encodePart({ alg: 'HS256', typ: 'JWT' })}.${encodePart({
      exp: Math.floor(Date.now() / 1000) - 30
    })}.sig`;

    tokenService.saveUser({ ...mockAuthResponse, token: expiredJwt });
    let observedUser: AuthResponse | null = mockAuthResponse;
    const sub = service.currentUser$.subscribe(u => {
      observedUser = u;
    });

    expect(service.isAuthenticated()).toBe(false);
    expect(observedUser).toBeNull();
    expect(tokenService.getUser()).toBeNull();
    sub.unsubscribe();
  });
});
