import { Component, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="auth-page auth-page-with-nav">
      <section class="auth-card">
        <h1>Welcome Back</h1>
        <p class="subtitle">Sign in to your E-Commerce account</p>

        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <label for="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            formControlName="email"
            placeholder="Enter email"
            autocomplete="email"
          />
          @if (form.controls.email.invalid && form.controls.email.touched) {
            <p class="field-error">Please enter a valid email address.</p>
          }

          <label for="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            formControlName="password"
            placeholder="Enter password"
            autocomplete="current-password"
          />
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <p class="field-error">Password is required.</p>
          }

          @if (errorMessage) {
            <p class="error alert-error" role="alert">{{ errorMessage }}</p>
          }

          <button type="submit" [disabled]="form.invalid || loading">
            {{ loading ? 'Signing in...' : 'Login' }}
          </button>
        </form>

        <p class="switch-link">
          Don't have an account? <a routerLink="/register">Register</a>
        </p>
      </section>
    </main>
  `
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  loading = false;
  errorMessage = '';

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.login(this.form.getRawValue()).subscribe({
      next: response => {
        this.loading = false;
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
          void this.router.navigateByUrl(returnUrl);
          return;
        }

        const targetRoute = response.role === 'Admin' ? '/admin/products' : '/products';
        void this.router.navigate([targetRoute]);
      },
      error: error => {
        this.loading = false;
        this.errorMessage = typeof error.error === 'string'
          ? error.error
          : 'Login failed. Check your email and password.';
      }
    });
  }
}
