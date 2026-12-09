import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { NavbarComponent } from './navbar.component';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';

describe('NavbarComponent', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should show Login and Register links when logged out', async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Login');
    expect(text).toContain('Register');
    expect(text).not.toContain('Logout');
  });

  it('should show user name, My Orders, and Logout when logged in', async () => {
    localStorage.setItem('ecommerce_user', JSON.stringify({
      userId: 1,
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      role: 'Customer',
      token: 'jwt-token'
    }));

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Alice Customer');
    expect(text).toContain('My Orders');
    expect(text).toContain('Logout');
    expect(text).not.toContain('Manage Products');

    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.componentInstance.logout();
    expect(auth.isLoggedIn).toBe(false);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });

  it('should show Admin navigation links when logged in as Admin', async () => {
    localStorage.setItem('ecommerce_user', JSON.stringify({
      userId: 9,
      fullName: 'Store Admin',
      email: 'admin@example.com',
      role: 'Admin',
      token: 'jwt-admin-token'
    }));

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Categories');
    expect(text).toContain('Manage Products');
    expect(text).toContain('Cart (0)');
  });

  it('should reset shared reactive cart state when logging out', async () => {
    localStorage.setItem('ecommerce_user', JSON.stringify({
      userId: 1,
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      role: 'Customer',
      token: 'jwt-token'
    }));

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [provideRouter([]), provideHttpClient()]
    }).compileComponents();

    const cartService = TestBed.inject(CartService);
    const resetSpy = vi.spyOn(cartService, 'resetCartState');
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    fixture.componentInstance.logout();

    expect(resetSpy).toHaveBeenCalled();
  });
});
