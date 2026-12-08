import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { vi } from 'vitest';
import { roleGuard } from './role.guard';
import { AuthService } from '../services/auth.service';

describe('roleGuard', () => {
  let authServiceMock: {
    isAuthenticated: ReturnType<typeof vi.fn>;
    getUserRole: ReturnType<typeof vi.fn>;
  };
  let router: Router;

  beforeEach(() => {
    authServiceMock = {
      isAuthenticated: vi.fn(),
      getUserRole: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    });

    router = TestBed.inject(Router);
  });

  const makeRoute = (roles?: string[]) =>
    ({ data: roles ? { roles } : {} }) as unknown as ActivatedRouteSnapshot;

  it('should allow Admin access to Admin route', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    authServiceMock.getUserRole.mockReturnValue('Admin');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(makeRoute(['Admin']), { url: '/admin/products' } as RouterStateSnapshot)
    );

    expect(result).toBe(true);
  });

  it('should redirect Customer away from Admin route', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    authServiceMock.getUserRole.mockReturnValue('Customer');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(makeRoute(['Admin']), { url: '/admin/categories' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });

  it('should allow Customer access to Customer route', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    authServiceMock.getUserRole.mockReturnValue('Customer');

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(makeRoute(['Customer', 'Admin']), { url: '/products' } as RouterStateSnapshot)
    );

    expect(result).toBe(true);
  });

  it('should redirect unauthenticated user to login', () => {
    authServiceMock.isAuthenticated.mockReturnValue(false);

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(makeRoute(['Admin']), { url: '/admin/products' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fadmin%2Fproducts');
  });

  it('should reject missing or invalid role on restricted route', () => {
    authServiceMock.isAuthenticated.mockReturnValue(true);
    authServiceMock.getUserRole.mockReturnValue(null);

    const result = TestBed.runInInjectionContext(() =>
      roleGuard(makeRoute(['Admin']), { url: '/admin/products' } as RouterStateSnapshot)
    );

    expect(result instanceof UrlTree).toBe(true);
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });
});
