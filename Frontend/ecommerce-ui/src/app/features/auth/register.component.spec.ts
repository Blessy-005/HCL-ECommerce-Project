import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { RegisterComponent } from './register.component';
import { AuthService } from '../../core/services/auth.service';

describe('RegisterComponent', () => {
  let authServiceMock: { register: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = { register: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    }).compileComponents();
  });

  it('should enforce fullName, email, and 8-char password validation', () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;

    component.form.setValue({
      fullName: 'A',
      email: 'user@example.com',
      password: 'short'
    });
    expect(component.form.invalid).toBe(true);

    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123'
    });
    expect(component.form.valid).toBe(true);
  });

  it('should register and navigate to home on success', () => {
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
      password: 'Password@123'
    });
    component.submit();

    expect(authServiceMock.register).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it('should show error message when registration returns conflict', () => {
    authServiceMock.register.mockReturnValue(throwError(() => ({ error: 'Email is already registered.' })));

    const fixture = TestBed.createComponent(RegisterComponent);
    const component = fixture.componentInstance;

    component.form.setValue({
      fullName: 'Alice Customer',
      email: 'alice@example.com',
      password: 'Password@123'
    });
    component.submit();

    expect(component.errorMessage).toBe('Email is already registered.');
  });
});
