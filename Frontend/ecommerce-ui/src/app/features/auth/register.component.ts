import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

export const passwordsMatchValidator: ValidatorFn = (
  group: AbstractControl
): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!password || !confirmPassword) return null;
  return password === confirmPassword ? null : { passwordMismatch: true };
};

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="auth-page auth-page-with-nav">
      <section class="auth-card">
        <h1>Create Account</h1>
        <p class="subtitle">Register as an E-Commerce customer</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="reg-fullname">Full name</label>
          <input
            id="reg-fullname"
            type="text"
            formControlName="fullName"
            placeholder="Enter full name"
            autocomplete="name"
          />
          @if (form.controls.fullName.invalid && form.controls.fullName.touched) {
            <p class="field-error">Full name must be between 2 and 100 characters.</p>
          }

          <label for="reg-email">Email</label>
          <input
            id="reg-email"
            type="email"
            formControlName="email"
            placeholder="Enter email"
            autocomplete="email"
          />
          @if (form.controls.email.invalid && form.controls.email.touched) {
            <p class="field-error">Please enter a valid email address.</p>
          }

          <label for="reg-password">Password</label>
          <input
            id="reg-password"
            type="password"
            formControlName="password"
            placeholder="8+ chars, uppercase, lowercase & number"
            autocomplete="new-password"
          />
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <p class="field-error">
              Password must be at least 8 characters and include uppercase, lowercase, and a number.
            </p>
          }

          <label for="reg-confirm-password">Confirm password</label>
          <input
            id="reg-confirm-password"
            type="password"
            formControlName="confirmPassword"
            placeholder="Re-enter password"
            autocomplete="new-password"
          />
          @if (form.controls.confirmPassword.touched && form.hasError('passwordMismatch')) {
            <p class="field-error">Passwords do not match.</p>
          }

          @if (successMessage) {
            <p class="cart-message" role="status">{{ successMessage }}</p>
          }

          @if (errorMessage) {
            <p class="error alert-error" role="alert">{{ errorMessage }}</p>
          }

          <button type="submit" [disabled]="form.invalid || loading">
            {{ loading ? 'Creating account...' : 'Register' }}
          </button>
        </form>

        <p class="switch-link">
          Already registered? <a routerLink="/login">Login</a>
        </p>
      </section>
    </main>
  `
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  loading = false;
  errorMessage = '';
  successMessage = '';

  form = this.fb.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$/)
        ]
      ],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordsMatchValidator }
  );

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { fullName, email, password } = this.form.getRawValue();
    this.auth.register({ fullName, email, password }).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Account created successfully! Redirecting...';
        void this.router.navigate(['/products']);
      },
      error: error => {
        this.loading = false;
        this.errorMessage = typeof error.error === 'string'
          ? error.error
          : 'Registration failed. Check your details and try again.';
      }
    });
  }
}
