import { Component, inject, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [AsyncPipe, RouterLink, RouterLinkActive],
  template: `
    <header class="store-header">
      <div class="store-header-inner">
        <a routerLink="/" class="brand" (click)="closeMenu()">
          <span class="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
          </span>
          <span>E-Commerce</span>
        </a>

        <button
          type="button"
          class="nav-toggle-btn"
          [attr.aria-expanded]="menuOpen()"
          aria-controls="primary-store-nav"
          aria-label="Toggle navigation menu"
          (click)="toggleMenu()"
        >
          @if (menuOpen()) {
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          } @else {
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          }
        </button>

        <nav id="primary-store-nav" [class.nav-open]="menuOpen()" aria-label="Main navigation">
          @if (auth.isAuthenticated() && auth.currentUser; as user) {
            <a routerLink="/products" routerLinkActive="active" (click)="closeMenu()">Products</a>
            <a routerLink="/cart" routerLinkActive="active" class="nav-cart-link" (click)="closeMenu()">
              Cart ({{ (cartService.cartItemCount$ | async) ?? 0 }})
            </a>
            <a routerLink="/orders" routerLinkActive="active" (click)="closeMenu()">My Orders</a>
            @if (user.role === 'Admin') {
              <a routerLink="/admin/dashboard" routerLinkActive="active" (click)="closeMenu()">Dashboard</a>
              <a routerLink="/admin/inventory" routerLinkActive="active" (click)="closeMenu()">Inventory</a>
              <a routerLink="/admin/categories" routerLinkActive="active" (click)="closeMenu()">Categories</a>
              <a routerLink="/admin/products" routerLinkActive="active" (click)="closeMenu()">Manage Products</a>
            }
            <span class="nav-user" title="Signed in account">{{ user.fullName }} ({{ user.role }})</span>
            <button class="nav-logout" type="button" (click)="logout()">Logout</button>
          } @else {
            <a routerLink="/products" routerLinkActive="active" (click)="closeMenu()">Products</a>
            <a routerLink="/login" routerLinkActive="active" (click)="closeMenu()">Login</a>
            <a routerLink="/register" routerLinkActive="active" (click)="closeMenu()">Register</a>
          }
        </nav>
      </div>
    </header>
  `
})
export class NavbarComponent {
  auth = inject(AuthService);
  cartService = inject(CartService);
  private router = inject(Router);

  menuOpen = signal(false);

  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  logout(): void {
    this.closeMenu();
    this.auth.logout();
    this.cartService.resetCartState();
    this.router.navigate(['/login']);
  }
}
