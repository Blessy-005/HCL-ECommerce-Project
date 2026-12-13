import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { NavbarComponent } from '../../shared/components/navbar.component';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, NavbarComponent, SiteFooterComponent],
  template: `
    <app-navbar />

    <main class="home-page">
      <section class="hero-banner">
        <div>
          <span class="hero-eyebrow">ShopSphere E-Commerce</span>
          <h1>Discover quality essentials with real-time stock &amp; effortless checkout.</h1>
          <p class="hero-lead">
            Browse curated categories, filter by price in real time, manage your reactive shopping cart, and track orders from placement through simulated demo payment.
          </p>
          <div class="hero-actions">
            <a routerLink="/products" class="btn hero-btn-light">Browse Catalogue</a>
            @if (!auth.isAuthenticated()) {
              <a routerLink="/register" class="btn hero-btn-outline">Get Started</a>
            } @else {
              <a routerLink="/orders" class="btn hero-btn-outline">View My Orders</a>
            }
          </div>
        </div>

        <aside class="home-account-card" aria-label="Account quick access">
          @if (auth.isAuthenticated() && auth.currentUser; as user) {
            <h2>Welcome, {{ user.fullName }}</h2>
            <p class="muted-meta">Signed in with verified JWT session</p>

            <div class="user-details">
              <p><strong>Email:</strong> {{ user.email }}</p>
              <p><strong>Role:</strong> {{ user.role }}</p>
              <p><strong>Status:</strong> {{ user.accountStatus }}</p>
            </div>

            <div class="home-quick-links">
              @if (user.role === 'Admin') {
                <a class="action-link" routerLink="/admin/dashboard">Open Admin Dashboard</a>
                <a class="secondary-link" routerLink="/admin/inventory">Manage Inventory</a>
                <a class="secondary-link" routerLink="/admin/products">Manage Products</a>
                <a class="secondary-link" routerLink="/admin/categories">Manage Categories</a>
              } @else {
                <a class="action-link" routerLink="/products">Explore Products</a>
                <a class="secondary-link" routerLink="/orders">View My Orders</a>
              }
            </div>

            <button type="button" class="danger-button small-btn" style="width: 100%; margin-top: 12px;" (click)="logout()">
              Logout
            </button>
          } @else {
            <h2>Your Storefront Account</h2>
            <p class="muted-meta">Sign in as a Customer to shop or as an Admin to manage stock &amp; analytics.</p>
            <div class="home-quick-links" style="margin-top: 18px;">
              <a class="action-link" routerLink="/login">Login</a>
              <a class="secondary-link" routerLink="/register">Create Account</a>
            </div>
          }
        </aside>
      </section>

      <section class="feature-strip" aria-label="Platform highlights">
        <article class="feature-tile">
          <div class="feature-tile-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </div>
          <h3>Smart Product Discovery</h3>
          <p>Search keywords, filter across categories and price ranges, and sort results backed by SQL-level pagination.</p>
        </article>

        <article class="feature-tile">
          <div class="feature-tile-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
          <h3>Reactive Shopping Cart</h3>
          <p>Shared RxJS cart synchronization updates item counts, live stock validation, and order totals immediately.</p>
        </article>

        <article class="feature-tile">
          <div class="feature-tile-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <h3>Atomic Order &amp; Stock Control</h3>
          <p>Transactional checkout reserves inventory immediately and restores stock automatically on eligible cancellations.</p>
        </article>
      </section>
    </main>

    <app-site-footer />
  `
})
export class HomeComponent {
  auth = inject(AuthService);
  private cartService = inject(CartService);
  private router = inject(Router);

  logout(): void {
    this.auth.logout();
    this.cartService.resetCartState();
    this.router.navigate(['/login']);
  }
}
