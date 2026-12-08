import { Component, inject } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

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
            placeholder="Minimum 8 characters"
            autocomplete="new-password"
          />
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <p class="field-error">Password must be at least 8 characters long.</p>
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

  form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading = false;
        void this.router.navigate(['/']);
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
