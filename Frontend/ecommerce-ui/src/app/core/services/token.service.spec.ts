import { TestBed } from '@angular/core/testing';
import { TokenService } from './token.service';
import { AuthResponse } from '../models/auth.model';

describe('TokenService', () => {
  let service: TokenService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(TokenService);
  });

  afterEach(() => localStorage.clear());

  it('should store, retrieve, check, and remove JWT token', () => {
    expect(service.hasToken()).toBe(false);
    expect(service.getToken()).toBeNull();

    service.saveToken('jwt-abc-123');
    expect(service.hasToken()).toBe(true);
    expect(service.getToken()).toBe('jwt-abc-123');

    service.removeToken();
    expect(service.hasToken()).toBe(false);
    expect(service.getToken()).toBeNull();
  });

  it('should save user and clear both user and token on clear()', () => {
    const user: AuthResponse = {
      userId: 1,
      fullName: 'Test Admin',
      email: 'admin@example.com',
      role: 'Admin',
      accountStatus: 'Active',
      token: 'jwt-admin-999'
    };

    service.saveUser(user);
    expect(service.getUser()).toEqual(user);
    expect(service.getToken()).toBe('jwt-admin-999');

    service.clear();
    expect(service.getUser()).toBeNull();
    expect(service.getToken()).toBeNull();
    expect(service.hasToken()).toBe(false);
  });

  it('should clear corrupted user JSON safely', () => {
    localStorage.setItem('ecommerce_user', '{broken');
    expect(service.getUser()).toBeNull();
    expect(localStorage.getItem('ecommerce_user')).toBeNull();
  });
});
