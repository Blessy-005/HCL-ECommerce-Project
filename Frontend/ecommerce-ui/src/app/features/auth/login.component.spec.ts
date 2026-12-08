import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { LoginComponent } from './login.component';
import { AuthService } from '../../core/services/auth.service';

describe('LoginComponent', () => {
  let authServiceMock: { login: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = { login: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock }
      ]
    }).compileComponents();
  });

  it('should keep form invalid when fields are empty or email is invalid', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    expect(component.form.invalid).toBe(true);

    component.form.setValue({ email: 'not-an-email', password: 'secret' });
    expect(component.form.invalid).toBe(true);

    component.form.setValue({ email: 'user@example.com', password: 'secret' });
    expect(component.form.valid).toBe(true);
  });

  it('should call AuthService.login and navigate home on success', () => {
    authServiceMock.login.mockReturnValue(of({
      userId: 1,
      fullName: 'User',
      email: 'user@example.com',
      role: 'Customer',
      token: 'jwt'
    }));

    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.form.setValue({ email: 'user@example.com', password: 'Password@123' });
    component.submit();

    expect(authServiceMock.login).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'Password@123'
    });
    expect(navigateSpy).toHaveBeenCalledWith(['/']);
    expect(component.loading).toBe(false);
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
