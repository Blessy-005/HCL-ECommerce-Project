import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { DashboardService } from './dashboard.service';
import { DashboardSummary, SalesSummaryResponse } from '../models/dashboard.model';

describe('DashboardService', () => {
  let service: DashboardService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(DashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should have clean initial signal values', () => {
    expect(service.summary()).toBeNull();
    expect(service.salesSummary()).toBeNull();
    expect(service.loading()).toBe(false);
    expect(service.error()).toBe('');
    expect(service.activeOrdersCount()).toBe(0);
    expect(service.healthyStockCount()).toBe(0);
    expect(service.hasSalesData()).toBe(false);
  });

  it('should load dashboard summary and sales summary concurrently and compute derived signals', () => {
    const summaryMock: DashboardSummary = {
      totalSales: 6800,
      completedSales: 5000,
      totalOrders: 5,
      pendingOrders: 1,
      completedOrders: 3,
      cancelledOrders: 1,
      totalProducts: 10,
      activeProducts: 9,
      totalCustomers: 4,
      totalAvailableStock: 120,
      lowStockCount: 2,
      outOfStockCount: 1
    };

    const salesMock: SalesSummaryResponse = {
      totalSales: 6800,
      completedSales: 5000,
      totalUnitsSold: 7,
      productSales: [
        {
          productId: 2,
          productName: 'Wireless Mouse',
          categoryName: 'Electronics',
          orderCount: 2,
          unitsSold: 4,
          totalRevenue: 2400
        }
      ],
      categorySales: [
        {
          categoryId: 1,
          categoryName: 'Electronics',
          productCount: 4,
          totalStock: 60,
          unitsSold: 4,
          totalRevenue: 2400
        }
      ]
    };

    service.loadDashboard().subscribe();
    expect(service.loading()).toBe(true);

    const summaryReq = httpMock.expectOne('http://127.0.0.1:5006/api/dashboard/summary');
    const salesReq = httpMock.expectOne('http://127.0.0.1:5006/api/dashboard/sales-summary');
    expect(summaryReq.request.method).toBe('GET');
    expect(salesReq.request.method).toBe('GET');

    summaryReq.flush(summaryMock);
    salesReq.flush(salesMock);

    expect(service.loading()).toBe(false);
    expect(service.error()).toBe('');
    expect(service.summary()).toEqual(summaryMock);
    expect(service.salesSummary()).toEqual(salesMock);
    expect(service.activeOrdersCount()).toBe(4);
    expect(service.healthyStockCount()).toBe(7);
    expect(service.hasSalesData()).toBe(true);
  });

  it('should set error signal and stop loading on dashboard HTTP failure', () => {
    let errored = false;
    service.loadDashboard().subscribe({
      error: () => {
        errored = true;
      }
    });

    const summaryReq = httpMock.expectOne('http://127.0.0.1:5006/api/dashboard/summary');
    const salesReq = httpMock.expectOne('http://127.0.0.1:5006/api/dashboard/sales-summary');

    summaryReq.flush('Forbidden', { status: 403, statusText: 'Forbidden' });
    if (!salesReq.cancelled) {
      salesReq.flush({ totalSales: 0, completedSales: 0, totalUnitsSold: 0, productSales: [], categorySales: [] });
    }

    expect(errored).toBe(true);
    expect(service.loading()).toBe(false);
    expect(service.error()).toBe('Failed to load admin dashboard metrics.');
  });
});
