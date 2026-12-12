import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { NavbarComponent } from '../../shared/components/navbar.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, NavbarComponent],
  template: `
    <app-navbar />

    <main class="auth-page auth-page-with-nav">
      <section class="auth-card home-card">
        <h1>Welcome to E-Commerce</h1>

        @if (auth.currentUser; as user) {
          <p class="subtitle">You are signed in to your {{ user.role }} portal.</p>
          <div class="user-details">
            <p><strong>Name:</strong> {{ user.fullName }}</p>
            <p><strong>Email:</strong> {{ user.email }}</p>
            <p><strong>Role:</strong> {{ user.role }}</p>
          </div>
          @if (user.role === 'Admin') {
            <a class="action-link" routerLink="/admin/dashboard">Open Admin Dashboard</a>
            <a class="action-link secondary-link" routerLink="/admin/inventory">Manage Inventory</a>
            <a class="action-link secondary-link" routerLink="/admin/products">Manage Products</a>
            <a class="action-link secondary-link" routerLink="/admin/categories">Manage Categories</a>
          } @else {
            <a class="action-link" routerLink="/products">Explore Products</a>
            <a class="action-link secondary-link" routerLink="/orders">View My Orders</a>
          }
          <button type="button" class="danger-button" (click)="logout()">Logout</button>
        } @else {
          <p class="subtitle">Browse curated products, manage your cart, and track orders.</p>
          <a class="action-link" routerLink="/login">Login</a>
          <a class="action-link secondary-link" routerLink="/register">Create Account</a>
        }
      </section>
    </main>
  `
})
export class HomeComponent {
  auth = inject(AuthService);
  private cartService = inject(CartService);
  private router = inject(Router);

  logout(): void {
    this.cartService.resetCartState();
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
