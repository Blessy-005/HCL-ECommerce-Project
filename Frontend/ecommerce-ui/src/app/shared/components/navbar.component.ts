import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="store-header">
      <a routerLink="/" class="brand">E-Commerce</a>

      <nav aria-label="Primary navigation">
        <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
          Home
        </a>

        @if (auth.isAuthenticated() && auth.currentUser; as user) {
          <a routerLink="/products" routerLinkActive="active">Products</a>
          <a routerLink="/cart" routerLinkActive="active">Cart</a>
          <a routerLink="/orders" routerLinkActive="active">My Orders</a>
          @if (user.role === 'Admin') {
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
  private router = inject(Router);

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
