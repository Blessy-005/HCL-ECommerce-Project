import { Component, DestroyRef, OnInit, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DashboardService } from '../../core/services/dashboard.service';
import { AdminShellComponent } from '../../shared/components/admin-shell.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, AdminShellComponent],
  template: `
    <app-admin-shell pageTitle="Dashboard">
      <section class="catalogue-heading">
        <p class="eyebrow">STORE ADMINISTRATION</p>
        <div class="card-header-row" style="margin-bottom: 0;">
          <div>
            <h1>Admin Dashboard</h1>
            <p>Live store performance, sales breakdowns, and inventory health alerts.</p>
          </div>
          <div class="header-actions">
            <a routerLink="/admin/inventory" class="primary-btn link-btn">Manage Inventory</a>
            <a routerLink="/admin/products" class="secondary-btn link-btn">Products</a>
            <button type="button" class="secondary-btn" (click)="refresh()">
              Refresh
            </button>
          </div>
        </div>
      </section>

      @if (loading()) {
        <div class="loading-panel" role="status">
          <div class="spinner" aria-hidden="true"></div>
          <p class="muted-meta" style="margin: 0; font-size: 15px;">Loading dashboard summary...</p>
        </div>
      } @else if (errorMessage()) {
        <section class="management-card">
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="refresh()">Retry</button>
          </div>
        </section>
      } @else if (summary(); as stats) {
        @if (alertHeadline(); as alert) {
          <section
            class="dashboard-alert-banner"
            [class.alert-critical]="stats.outOfStockCount > 0"
            role="status"
          >
            <span>{{ alert }}</span>
            <a routerLink="/admin/inventory" class="details-link">Inspect Inventory &rarr;</a>
          </section>
        }

        <section class="kpi-grid" aria-label="Dashboard summary metrics">
          <article class="kpi-card">
            <span class="kpi-label">Total Sales (Active)</span>
            <strong class="kpi-value">&#8377;{{ stats.totalSales | number:'1.2-2' }}</strong>
            <span class="kpi-meta">
              Completed: &#8377;{{ stats.completedSales | number:'1.2-2' }}
            </span>
          </article>

          <article class="kpi-card">
            <span class="kpi-label">Total Orders</span>
            <strong class="kpi-value">{{ stats.totalOrders }}</strong>
            <span class="kpi-meta">
              Pending: {{ stats.pendingOrders }} | Completed: {{ stats.completedOrders }} | Cancelled: {{ stats.cancelledOrders }}
            </span>
          </article>

          <article class="kpi-card">
            <span class="kpi-label">Total Products</span>
            <strong class="kpi-value">{{ stats.totalProducts }}</strong>
            <span class="kpi-meta">
              Active: {{ stats.activeProducts }} | Active Orders: {{ activeOrdersCount() }}
            </span>
          </article>

          <article class="kpi-card">
            <span class="kpi-label">Total Customers</span>
            <strong class="kpi-value">{{ stats.totalCustomers }}</strong>
            <span class="kpi-meta">Registered customer accounts</span>
          </article>

          <article class="kpi-card">
            <span class="kpi-label">Available Stock Units</span>
            <strong class="kpi-value">{{ stats.totalAvailableStock }}</strong>
            <span class="kpi-meta">Healthy Stock Items: {{ healthyStockCount() }}</span>
          </article>

          <article class="kpi-card kpi-warning">
            <span class="kpi-label">Low-Stock Products</span>
            <strong class="kpi-value">{{ stats.lowStockCount }}</strong>
            <a routerLink="/admin/inventory" [queryParams]="{ filter: 'low-stock' }" class="details-link">
              View Low Stock
            </a>
          </article>

          <article class="kpi-card kpi-danger">
            <span class="kpi-label">Out-of-Stock Products</span>
            <strong class="kpi-value">{{ stats.outOfStockCount }}</strong>
            <a routerLink="/admin/inventory" [queryParams]="{ filter: 'out-of-stock' }" class="details-link">
              View Out of Stock
            </a>
          </article>
        </section>

        @if (salesSummary(); as sales) {
          <section class="management-grid">
            <article class="management-card">
              <div class="card-header-row">
                <h2>Product-Wise Sales</h2>
                <span class="muted-meta">Total Units Sold: {{ sales.totalUnitsSold }}</span>
              </div>

              @if (sales.productSales.length === 0) {
                <p class="status-message">No non-cancelled product sales recorded yet.</p>
              } @else {
                <div class="table-wrapper">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Category</th>
                        <th>Orders</th>
                        <th>Units Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of sales.productSales; track row.productId) {
                        <tr>
                          <td><strong>{{ row.productName }}</strong></td>
                          <td>{{ row.categoryName }}</td>
                          <td>{{ row.orderCount }}</td>
                          <td>{{ row.unitsSold }}</td>
                          <td><strong>&#8377;{{ row.totalRevenue | number:'1.2-2' }}</strong></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </article>

            <article class="management-card">
              <h2>Category Inventory &amp; Sales</h2>

              @if (sales.categorySales.length === 0) {
                <p class="status-message">No categories found yet.</p>
              } @else {
                <div class="table-wrapper">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Category</th>
                        <th>Products</th>
                        <th>Stock</th>
                        <th>Units Sold</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (cat of sales.categorySales; track cat.categoryId) {
                        <tr>
                          <td><strong>{{ cat.categoryName }}</strong></td>
                          <td>{{ cat.productCount }}</td>
                          <td>{{ cat.totalStock }}</td>
                          <td>{{ cat.unitsSold }}</td>
                          <td><strong>&#8377;{{ cat.totalRevenue | number:'1.2-2' }}</strong></td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              }
            </article>
          </section>
        }
      } @else {
        <section class="empty-cart">
          <h3>No dashboard data available</h3>
          <p>Refresh to fetch store metrics from the server.</p>
        </section>
      }
    </app-admin-shell>
  `
})
export class AdminDashboardComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private destroyRef = inject(DestroyRef);

  summary = this.dashboardService.summary;
  salesSummary = this.dashboardService.salesSummary;
  loading = this.dashboardService.loading;
  errorMessage = this.dashboardService.error;
  activeOrdersCount = this.dashboardService.activeOrdersCount;
  healthyStockCount = this.dashboardService.healthyStockCount;

  alertHeadline = computed(() => {
    const stats = this.summary();
    if (!stats) {
      return '';
    }
    if (stats.outOfStockCount === 0 && stats.lowStockCount === 0) {
      return '';
    }
    return `Inventory attention needed: ${stats.outOfStockCount} out-of-stock and ${stats.lowStockCount} low-stock product(s).`;
  });

  constructor() {
    // Non-circular DOM side-effect syncing browser title when dashboard metrics update
    effect(() => {
      const stats = this.summary();
      if (typeof document !== 'undefined' && stats) {
        document.title = `Admin Dashboard (${stats.totalOrders} Orders) - E-Commerce`;
      }
    });
  }

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.dashboardService
      .loadDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Handled via reactive service error signal
        }
      });
  }
}
