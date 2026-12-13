import { Component, Input, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <div class="admin-mobile-bar">
      <a routerLink="/admin/dashboard" class="admin-brand">
        <span class="brand-mark" aria-hidden="true">S</span>
        <span>Admin Console</span>
      </a>
      <button
        type="button"
        class="nav-toggle-btn"
        [attr.aria-expanded]="sidebarOpen()"
        aria-controls="admin-sidebar-nav"
        aria-label="Toggle admin sidebar"
        (click)="toggleSidebar()"
      >
        @if (sidebarOpen()) {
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
    </div>

    <div class="admin-layout">
      <aside id="admin-sidebar-nav" class="admin-sidebar" [class.open]="sidebarOpen()" aria-label="Admin navigation">
        <a routerLink="/admin/dashboard" class="admin-brand" (click)="closeSidebar()">
          <span class="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="14" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
            </svg>
          </span>
          <span>ShopSphere Admin</span>
        </a>

        <nav class="admin-nav-list">
          <a routerLink="/admin/dashboard" routerLinkActive="active" class="admin-nav-link" (click)="closeSidebar()">
            <span>Dashboard</span>
          </a>
          <a routerLink="/admin/inventory" routerLinkActive="active" class="admin-nav-link" (click)="closeSidebar()">
            <span>Inventory</span>
          </a>
          <a routerLink="/admin/products" routerLinkActive="active" class="admin-nav-link" (click)="closeSidebar()">
            <span>Manage Products</span>
          </a>
          <a routerLink="/admin/categories" routerLinkActive="active" class="admin-nav-link" (click)="closeSidebar()">
            <span>Categories</span>
          </a>
          <a routerLink="/products" class="admin-nav-link" (click)="closeSidebar()">
            <span>Storefront View &rarr;</span>
          </a>
        </nav>

        <div class="admin-sidebar-footer">
          @if (auth.currentUser; as user) {
            <div class="admin-user-pill">
              <strong>{{ user.fullName }}</strong>
              <span>{{ user.email }} &middot; {{ user.role }}</span>
            </div>
          }
          <button type="button" class="danger-button small-btn" (click)="logout()">Logout</button>
        </div>
      </aside>

      <main class="admin-main">
        <div class="management-page">
          @if (pageTitle) {
            <nav class="breadcrumb" aria-label="Breadcrumb">
              <a routerLink="/admin/dashboard">Admin</a>
              <span aria-hidden="true">/</span>
              <span>{{ pageTitle }}</span>
            </nav>
          }
          <ng-content />
        </div>
      </main>
    </div>
  `
})
export class AdminShellComponent {
  @Input() pageTitle = '';

  auth = inject(AuthService);
  private router = inject(Router);

  sidebarOpen = signal(false);

  toggleSidebar(): void {
    this.sidebarOpen.update((v) => !v);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  logout(): void {
    this.closeSidebar();
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
