import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AdminDashboardComponent } from './admin-dashboard.component';
import { DashboardService } from '../../core/services/dashboard.service';
import {
  DashboardSummary,
  SalesSummaryResponse
} from '../../core/models/dashboard.model';

describe('AdminDashboardComponent', () => {
  const summarySignal = signal<DashboardSummary | null>(null);
  const salesSignal = signal<SalesSummaryResponse | null>(null);
  const loadingSignal = signal<boolean>(false);
  const errorSignal = signal<string>('');

  const dashboardServiceMock = {
    summary: summarySignal.asReadonly(),
    salesSummary: salesSignal.asReadonly(),
    loading: loadingSignal.asReadonly(),
    error: errorSignal.asReadonly(),
    activeOrdersCount: computed(() => {
      const s = summarySignal();
      return s ? s.totalOrders - s.cancelledOrders : 0;
    }),
    healthyStockCount: computed(() => {
      const s = summarySignal();
      return s ? Math.max(0, s.totalProducts - s.lowStockCount - s.outOfStockCount) : 0;
    }),
    loadDashboard: vi.fn()
  };

  beforeEach(async () => {
    summarySignal.set({
      totalSales: 8400,
      completedSales: 6200,
      totalOrders: 6,
      pendingOrders: 2,
      completedOrders: 3,
      cancelledOrders: 1,
      totalProducts: 12,
      activeProducts: 11,
      totalCustomers: 5,
      totalAvailableStock: 95,
      lowStockCount: 2,
      outOfStockCount: 1
    });

    salesSignal.set({
      totalSales: 8400,
      completedSales: 6200,
      totalUnitsSold: 8,
      productSales: [
        {
          productId: 2,
          productName: 'Wireless Mouse',
          categoryName: 'Electronics',
          orderCount: 3,
          unitsSold: 5,
          totalRevenue: 3000
        }
      ],
      categorySales: [
        {
          categoryId: 1,
          categoryName: 'Electronics',
          productCount: 4,
          totalStock: 40,
          unitsSold: 5,
          totalRevenue: 3000
        }
      ]
    });

    loadingSignal.set(false);
    errorSignal.set('');
    dashboardServiceMock.loadDashboard.mockReset();
    dashboardServiceMock.loadDashboard.mockReturnValue(
      of({ summary: summarySignal()!, sales: salesSignal()! })
    );

    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: DashboardService, useValue: dashboardServiceMock }
      ]
    }).compileComponents();
  });

  it('should render KPI cards, product sales, category sales, and computed alert banner', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(dashboardServiceMock.loadDashboard).toHaveBeenCalledTimes(1);
    expect(text).toContain('8,400.00');
    expect(text).toContain('6,200.00');
    expect(text).toContain('Wireless Mouse');
    expect(text).toContain('Electronics');
    expect(text).toContain('Inventory attention needed: 1 out-of-stock and 2 low-stock product(s).');
    expect(document.title).toContain('Admin Dashboard (6 Orders)');
  });

  it('should display loading state cleanly', () => {
    loadingSignal.set(true);
    summarySignal.set(null);

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Loading dashboard summary...');
  });

  it('should display error state and empty sales fallbacks gracefully', () => {
    loadingSignal.set(false);
    summarySignal.set(null);
    errorSignal.set('Failed to load admin dashboard metrics.');
    dashboardServiceMock.loadDashboard.mockReturnValueOnce(
      throwError(() => ({ status: 500 }))
    );

    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();

    let text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Failed to load admin dashboard metrics.');

    // Empty sales fallback when summary has 0 sales rows
    errorSignal.set('');
    summarySignal.set({
      totalSales: 0,
      completedSales: 0,
      totalOrders: 0,
      pendingOrders: 0,
      completedOrders: 0,
      cancelledOrders: 0,
      totalProducts: 0,
      activeProducts: 0,
      totalCustomers: 0,
      totalAvailableStock: 0,
      lowStockCount: 0,
      outOfStockCount: 0
    });
    salesSignal.set({
      totalSales: 0,
      completedSales: 0,
      totalUnitsSold: 0,
      productSales: [],
      categorySales: []
    });
    fixture.detectChanges();

    text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('No non-cancelled product sales recorded yet.');
    expect(text).toContain('No categories found yet.');
  });
});
