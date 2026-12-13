import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="auth-page">
      <section class="auth-shell" aria-label="Customer and Admin sign in">
        <aside class="auth-aside">
          <div>
            <span class="hero-eyebrow">ShopSphere Account</span>
            <h2>Welcome back to your storefront.</h2>
            <p>Track orders, manage your shopping cart, and access inventory &amp; store operations securely with JWT authentication.</p>
          </div>
          <ul class="auth-perks">
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Live inventory validation &amp; stock tracking
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Simulated demo checkout &amp; order history
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12" /></svg>
              Role-protected Admin dashboard &amp; analytics
            </li>
          </ul>
        </aside>

        <section class="auth-card">
          <h1>Sign In</h1>
          <p class="subtitle">Access your customer cart or store admin workspace.</p>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label for="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              formControlName="email"
              placeholder="name@example.com"
              autocomplete="email"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="field-error">Enter a valid email address.</p>
            }

            <label for="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              formControlName="password"
              placeholder="Enter your password"
              autocomplete="current-password"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">Password is required.</p>
            }

            @if (errorMessage) {
              <p class="error" role="alert">{{ errorMessage }}</p>
            }

            <button type="submit" class="primary-btn" [disabled]="form.invalid || loading">
              {{ loading ? 'Signing in...' : 'Login' }}
            </button>
          </form>

          <p class="switch-link">
            New user? <a routerLink="/register">Create a free account</a>
          </p>
        </section>
      </section>
    </main>
  `
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    const existingUser = this.auth.currentUser;
    if (this.auth.isAuthenticated() && existingUser) {
      this.redirectAuthenticatedUser(existingUser.role);
    }
  }

  submit(): void {
    if (this.form.invalid || this.loading) return;

    this.loading = true;
    this.errorMessage = '';

    this.auth.login(this.form.getRawValue()).subscribe({
      next: response => {
        this.loading = false;
        this.redirectAuthenticatedUser(response.role);
      },
      error: error => {
        this.loading = false;
        this.errorMessage =
          typeof error.error === 'string'
            ? error.error
            : 'Invalid email or password.';
      }
    });
  }

  private redirectAuthenticatedUser(role: string): void {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    if (returnUrl) {
      this.router.navigateByUrl(returnUrl);
      return;
    }

    this.router.navigate([role === 'Admin' ? '/admin/products' : '/products']);
  }
}
