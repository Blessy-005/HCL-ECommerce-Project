import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';

describe('LoginComponent', () => {
  let authServiceMock: {
    login: ReturnType<typeof vi.fn>;
    isAuthenticated: ReturnType<typeof vi.fn>;
    currentUser: null;
  };
  let returnUrlParam: string | null = null;

  beforeEach(async () => {
    returnUrlParam = null;
    authServiceMock = {
      login: vi.fn(),
      isAuthenticated: vi.fn().mockReturnValue(false),
      currentUser: null
    };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: authServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) => (key === 'returnUrl' ? returnUrlParam : null)
              }
            }
          }
        }
      ]
    }).compileComponents();
  });

  it('should keep form invalid when fields are empty or email is invalid', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    expect(component.form.invalid).toBe(true);

    component.form.setValue({ email: 'not-an-email', password: 'secret' });
    expect(component.form.invalid).toBe(true);

    component.form.setValue({ email: 'user@example.com', password: '' });
    expect(component.form.invalid).toBe(true);

    component.form.setValue({ email: 'user@example.com', password: 'secret' });
    expect(component.form.valid).toBe(true);
  });

  it('should redirect Customer to /products and Admin to /admin/products on login', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    authServiceMock.login.mockReturnValueOnce(of({
      userId: 1,
      fullName: 'Customer',
      email: 'cust@example.com',
      role: 'Customer',
      token: 'jwt'
    }));

    component.form.setValue({ email: 'cust@example.com', password: 'Password@123' });
    component.submit();
    expect(navigateSpy).toHaveBeenCalledWith(['/products']);

    authServiceMock.login.mockReturnValueOnce(of({
      userId: 2,
      fullName: 'Admin',
      email: 'admin@example.com',
      role: 'Admin',
      token: 'jwt-admin'
    }));

    component.form.setValue({ email: 'admin@example.com', password: 'Admin@123' });
    component.submit();
    expect(navigateSpy).toHaveBeenCalledWith(['/admin/products']);
    expect(component.loading).toBe(false);
  });

  it('should navigate to returnUrl when present', () => {
    returnUrlParam = '/cart';
    authServiceMock.login.mockReturnValue(of({
      userId: 1,
      fullName: 'Customer',
      email: 'cust@example.com',
      role: 'Customer',
      token: 'jwt'
    }));

    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navByUrlSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.form.setValue({ email: 'cust@example.com', password: 'Password@123' });
    component.submit();

    expect(navByUrlSpy).toHaveBeenCalledWith('/cart');
  });

  it('should display error message when login fails', () => {
    authServiceMock.login.mockReturnValue(throwError(() => ({ error: 'Invalid email or password.' })));

    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.form.setValue({ email: 'user@example.com', password: 'wrong' });
    component.submit();
    fixture.detectChanges();

    expect(component.errorMessage).toBe('Invalid email or password.');
    expect(component.loading).toBe(false);
  });
});
