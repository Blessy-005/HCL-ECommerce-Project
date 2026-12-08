import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { RegisterComponent } from './register.component';
import { AuthService } from '../../core/services/auth.service';

describe('RegisterComponent', () => {
  let authServiceMock: {
    register: ReturnType<typeof vi.fn>;
    isAuthenticated: ReturnType<typeof vi.fn>;
    currentUser: null;
  };

  beforeEach(async () => {
    authServiceMock = {
      register: vi.fn(),
      isAuthenticated: vi.fn().mockReturnValue(false),
      currentUser: null
    };

    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: AuthService, useValue: authServiceMock }
      ]
    }).compileComponents();
  });

  it('should create and enforce email, password complexity, and mismatch validation', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();

    // Empty fields -> invalid
    expect(component.form.invalid).toBe(true);

    // Invalid email & weak password
    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'invalid-email',
      password: 'weak',
      confirmPassword: 'weak'
    });
    expect(component.form.controls.email.invalid).toBe(true);
    expect(component.form.controls.password.invalid).toBe(true);

    // Mismatched passwords
    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123',
      confirmPassword: 'Different@123'
    });
    expect(component.form.hasError('passwordMismatch')).toBe(true);
    expect(component.form.invalid).toBe(true);

    // Valid form
    component.form.patchValue({ confirmPassword: 'Password@123' });
    expect(component.form.valid).toBe(true);
  });

  it('should register and navigate to /products on success', () => {
    authServiceMock.register.mockReturnValue(of({
      userId: 1,
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      role: 'Customer',
      token: 'jwt'
    }));

    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123',
      confirmPassword: 'Password@123'
    });
    component.submit();

    expect(authServiceMock.register).toHaveBeenCalledWith({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123'
    });
    expect(component.successMessage).toContain('Account created successfully');
    expect(navigateSpy).toHaveBeenCalledWith(['/products']);
  });

  it('should show error message when registration returns conflict', () => {
    authServiceMock.register.mockReturnValue(throwError(() => ({ error: 'Email is already registered.' })));

    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;

    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123',
      confirmPassword: 'Password@123'
    });
    component.submit();

    expect(component.errorMessage).toBe('Email is already registered.');
  });
});
