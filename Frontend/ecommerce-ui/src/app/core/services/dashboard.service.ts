import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, tap } from 'rxjs';
import { DashboardSummary, SalesSummaryResponse } from '../models/dashboard.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DashboardService {
  private http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/dashboard`;

  private readonly _summary = signal<DashboardSummary | null>(null);
  private readonly _salesSummary = signal<SalesSummaryResponse | null>(null);
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string>('');

  readonly summary = this._summary.asReadonly();
  readonly salesSummary = this._salesSummary.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly activeOrdersCount = computed(() => {
    const current = this._summary();
    if (!current) {
      return 0;
    }
    return Math.max(0, current.totalOrders - current.cancelledOrders);
  });

  readonly healthyStockCount = computed(() => {
    const current = this._summary();
    if (!current) {
      return 0;
    }
    return Math.max(
      0,
      current.totalProducts - current.lowStockCount - current.outOfStockCount
    );
  });

  readonly hasSalesData = computed(
    () => (this._salesSummary()?.productSales.length ?? 0) > 0
  );

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.apiUrl}/summary`).pipe(
      tap((data) => {
        this._summary.set(data);
      })
    );
  }

  getSalesSummary(): Observable<SalesSummaryResponse> {
    return this.http.get<SalesSummaryResponse>(`${this.apiUrl}/sales-summary`).pipe(
      tap((data) => {
        this._salesSummary.set(data);
      })
    );
  }

  loadDashboard(): Observable<{
    summary: DashboardSummary;
    sales: SalesSummaryResponse;
  }> {
    this._loading.set(true);
    this._error.set('');

    return forkJoin({
      summary: this.getSummary(),
      sales: this.getSalesSummary()
    }).pipe(
      tap({
        next: () => {
          this._loading.set(false);
        },
        error: () => {
          this._error.set('Failed to load admin dashboard metrics.');
          this._loading.set(false);
        }
      })
    );
  }

  resetState(): void {
    this._summary.set(null);
    this._salesSummary.set(null);
    this._loading.set(false);
    this._error.set('');
  }
}
