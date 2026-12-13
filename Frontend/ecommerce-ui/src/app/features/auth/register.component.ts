import { Component, OnInit, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password && confirmPassword && password !== confirmPassword
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="auth-page">
      <section class="auth-shell" aria-label="Create customer account">
        <aside class="auth-aside">
          <div>
            <span class="hero-eyebrow">Join ShopSphere</span>
            <h2>Start shopping with confidence.</h2>
            <p>Create your customer account in seconds to save items to your cart, check live stock, and track deliveries.</p>
          </div>
          <ul class="auth-perks">
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Fast search, category filters &amp; sorting
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Multi-line delivery address checkout builder
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Instant cancellation &amp; automatic stock restoration
            </li>
          </ul>
        </aside>

        <section class="auth-card">
          <h1>Create Account</h1>
          <p class="subtitle">Register as a customer to browse products and place orders.</p>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="reg-fullname">Full Name</label>
            <input
              id="reg-fullname"
              type="text"
              formControlName="fullName"
              placeholder="Alice Johnson"
              autocomplete="name"
            />
            @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
              <p class="field-error">Full name must be at least 2 characters.</p>
            }

            <label for="reg-email">Email Address</label>
            <input
              id="reg-email"
              type="email"
              formControlName="email"
              placeholder="alice@example.com"
              autocomplete="email"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="field-error">Enter a valid email address.</p>
            }

            <label for="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              formControlName="password"
              placeholder="At least 6 characters"
              autocomplete="new-password"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">Password must include letters, a number, and at least 6 characters.</p>
            }

            <label for="reg-confirm">Confirm Password</label>
            <input
              id="reg-confirm"
              type="password"
              formControlName="confirmPassword"
              placeholder="Repeat password"
              autocomplete="new-password"
            />
            @if (form.hasError('passwordMismatch') && form.controls.confirmPassword.touched) {
              <p class="field-error">Passwords do not match.</p>
            }

            @if (successMessage) {
              <p class="cart-message" role="status">{{ successMessage }}</p>
            }

            @if (errorMessage) {
              <p class="error" role="alert">{{ errorMessage }}</p>
            }

            <button type="submit" class="primary-btn" [disabled]="form.invalid || loading">
              {{ loading ? 'Creating account...' : 'Create Account' }}
            </button>
          </form>

          <p class="switch-link">
            Already have an account? <a routerLink="/login">Sign in here</a>
          </p>
        </section>
      </section>
    </main>
  `
})
export class RegisterComponent implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  form = this.fb.nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(6),
          Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)
        ]
      ],
      confirmPassword: ['', Validators.required]
    },
    { validators: passwordsMatchValidator }
  );

  loading = false;
  errorMessage = '';
  successMessage = '';

  ngOnInit(): void {
    const existingUser = this.auth.currentUser;
    if (this.auth.isAuthenticated() && existingUser) {
      this.router.navigate([existingUser.role === 'Admin' ? '/admin/products' : '/products']);
    }
  }

  submit(): void {
    if (this.form.invalid || this.loading) return;

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { fullName, email, password } = this.form.getRawValue();

    this.auth.register({ fullName, email, password }).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = 'Account created successfully! Redirecting...';
        this.router.navigate(['/products']);
      },
      error: error => {
        this.loading = false;
        this.errorMessage =
          typeof error.error === 'string'
            ? error.error
            : 'Registration failed. Please verify your details.';
      }
    });
  }
}
