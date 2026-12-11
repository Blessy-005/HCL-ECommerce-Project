import { Component, inject } from '@angular/core';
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
      <a routerLink="/" class="brand">E-Commerce</a>

      <nav aria-label="Primary navigation">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
          Home
        </a>

        @if (auth.isAuthenticated() && auth.currentUser; as user) {
          <a routerLink="/products" routerLinkActive="active">Products</a>
          <a routerLink="/cart" routerLinkActive="active">
            Cart ({{ (cartService.cartItemCount$ | async) ?? 0 }})
          </a>
          <a routerLink="/orders" routerLinkActive="active">My Orders</a>
          @if (user.role === 'Admin') {
            <a routerLink="/admin/dashboard" routerLinkActive="active">Dashboard</a>
            <a routerLink="/admin/inventory" routerLinkActive="active">Inventory</a>
            <a routerLink="/admin/categories" routerLinkActive="active">Categories</a>
            <a routerLink="/admin/products" routerLinkActive="active">Manage Products</a>
          }
          <span class="nav-user" title="Signed in account">
            {{ user.fullName }} ({{ user.role }})
          </span>
          <button class="nav-logout" type="button" (click)="logout()">Logout</button>
        } @else {
          <a routerLink="/login" routerLinkActive="active">Login</a>
          <a routerLink="/register" routerLinkActive="active">Register</a>
        }
      </nav>
    </header>
  `
})
export class NavbarComponent {
  auth = inject(AuthService);
  cartService = inject(CartService);
  private router = inject(Router);

  logout(): void {
    this.cartService.resetCartState();
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
