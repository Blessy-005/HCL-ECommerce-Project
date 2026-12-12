import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { HomeComponent } from './home.component';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { AuthResponse } from '../../core/models/auth.model';

describe('HomeComponent', () => {
  let currentUserValue: AuthResponse | null = null;
  const authServiceMock = {
    isAuthenticated: vi.fn(() => currentUserValue !== null),
    get currentUser() {
      return currentUserValue;
    },
    logout: vi.fn()
  };

  const cartServiceMock = {
    cartItemCount$: { subscribe: () => ({ unsubscribe: () => {} }) },
    resetCartState: vi.fn()
  };

  beforeEach(async () => {
    currentUserValue = null;
    authServiceMock.isAuthenticated.mockClear();
    authServiceMock.logout.mockClear();
    cartServiceMock.resetCartState.mockClear();

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: authServiceMock },
        { provide: CartService, useValue: cartServiceMock }
      ]
    }).compileComponents();
  });

  it('should show Login and Create Account links when unauthenticated', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Login');
    expect(text).toContain('Create Account');
  });

  it('should render Admin portal links including Dashboard and Inventory for Admin users', () => {
    currentUserValue = {
      userId: 1,
      fullName: 'Admin User',
      email: 'admin@test.com',
      role: 'Admin',
      accountStatus: 'Active',
      token: 'admin-tok'
    };

    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Open Admin Dashboard');
    expect(text).toContain('Manage Inventory');
    expect(text).toContain('Manage Products');
    expect(text).toContain('Manage Categories');
  });

  it('should render Customer links and reset cart + auth session on logout', () => {
    currentUserValue = {
      userId: 2,
      fullName: 'Alice Customer',
      email: 'alice@test.com',
      role: 'Customer',
      accountStatus: 'Active',
      token: 'cust-tok'
    };

    const fixture = TestBed.createComponent(HomeComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Explore Products');
    expect(text).toContain('View My Orders');

    component.logout();
    expect(cartServiceMock.resetCartState).toHaveBeenCalledTimes(1);
    expect(authServiceMock.logout).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
