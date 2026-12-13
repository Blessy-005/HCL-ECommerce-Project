import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-site-footer',
  standalone: true,
  imports: [RouterLink],
  template: `
    <footer class="site-footer">
      <div class="site-footer-inner">
        <div class="footer-brand">
          <strong>ShopSphere Order Management</strong>
          <span class="muted-meta">Full-stack ASP.NET Core 10 &amp; Angular 21 E-Commerce Storefront</span>
        </div>

        <nav class="footer-links" aria-label="Footer navigation">
          <a routerLink="/">Home</a>
          <a routerLink="/products">Products</a>
          <a routerLink="/cart">Cart</a>
          <a routerLink="/orders">My Orders</a>
        </nav>
      </div>
    </footer>
  `
})
export class SiteFooterComponent {}
