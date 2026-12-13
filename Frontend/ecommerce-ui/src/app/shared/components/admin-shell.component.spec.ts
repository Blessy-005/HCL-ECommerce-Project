import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { AdminShellComponent } from './admin-shell.component';
import { AuthService } from '../../core/services/auth.service';

describe('AdminShellComponent', () => {
  const authMock = {
    currentUser: {
      userId: 1,
      fullName: 'Store Admin',
      email: 'admin@example.com',
      role: 'Admin',
      accountStatus: 'Active',
      token: 'jwt'
    },
    logout: vi.fn()
  };

  beforeEach(async () => {
    authMock.logout.mockReset();
    await TestBed.configureTestingModule({
      imports: [AdminShellComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: authMock }
      ]
    }).compileComponents();
  });

  it('should render admin sidebar links, breadcrumb pageTitle, and user info', () => {
    const fixture = TestBed.createComponent(AdminShellComponent);
    fixture.componentInstance.pageTitle = 'Dashboard';
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('ShopSphere Admin');
    expect(text).toContain('Dashboard');
    expect(text).toContain('Inventory');
    expect(text).toContain('Manage Products');
    expect(text).toContain('Categories');
    expect(text).toContain('Store Admin');
  });

  it('should toggle sidebar drawer state and log out to /login', () => {
    const fixture = TestBed.createComponent(AdminShellComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(component.sidebarOpen()).toBe(false);
    component.toggleSidebar();
    expect(component.sidebarOpen()).toBe(true);

    component.logout();
    expect(component.sidebarOpen()).toBe(false);
    expect(authMock.logout).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
