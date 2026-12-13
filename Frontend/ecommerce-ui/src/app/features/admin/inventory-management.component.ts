import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InventoryService } from '../../core/services/inventory.service';
import { ProductService } from '../../core/services/product.service';
import { InventoryItem, StockViewFilter } from '../../core/models/inventory.model';
import { Product } from '../../core/models/product.model';
import { AdminShellComponent } from '../../shared/components/admin-shell.component';

@Component({
  selector: 'app-inventory-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, AdminShellComponent],
  template: `
    <app-admin-shell pageTitle="Inventory Management">
      <section class="catalogue-heading">
        <p class="eyebrow">STOCK CONTROL &amp; REPLENISHMENT</p>
        <div class="card-header-row" style="margin-bottom: 0;">
          <div>
            <h1>Inventory Management</h1>
            <p>Adjust stock levels, monitor reorder thresholds, and resolve shortages.</p>
          </div>
          <div class="header-actions">
            <a routerLink="/admin/dashboard" class="secondary-btn link-btn">Back to Dashboard</a>
            <a routerLink="/admin/products" class="secondary-btn link-btn">Manage Products</a>
          </div>
        </div>
      </section>

      <section class="kpi-grid" aria-label="Inventory summary counters">
        <article class="kpi-card">
          <span class="kpi-label">Total Stock Units</span>
          <strong class="kpi-value">{{ totalAvailableStock() }}</strong>
          <span class="kpi-meta">{{ allItems().length }} tracked product(s)</span>
        </article>

        <article class="kpi-card kpi-warning">
          <span class="kpi-label">Low Stock</span>
          <strong class="kpi-value">{{ lowStockCount() }}</strong>
          <span class="kpi-meta">At or below reorder level</span>
        </article>

        <article class="kpi-card kpi-danger">
          <span class="kpi-label">Out of Stock</span>
          <strong class="kpi-value">{{ outOfStockCount() }}</strong>
          <span class="kpi-meta">Requires immediate restock</span>
        </article>

        <article class="kpi-card">
          <span class="kpi-label">Needs Replenishment</span>
          <strong class="kpi-value">{{ replenishmentCount() }}</strong>
          <span class="kpi-meta">Low-stock + out-of-stock combined</span>
        </article>
      </section>

      @if (feedbackMessage()) {
        <p
          [class]="feedbackIsError() ? 'cart-error' : 'cart-message'"
          role="status"
        >
          {{ feedbackMessage() }}
        </p>
      }

      <section class="management-card">
        <div class="card-header-row">
          <div class="filter-tabs-row" role="tablist" aria-label="Inventory view filters">
            <button
              type="button"
              class="filter-tab-btn"
              [class.active-tab]="activeFilter() === 'all'"
              (click)="selectFilter('all')"
            >
              All Inventory ({{ allItems().length }})
            </button>
            <button
              type="button"
              class="filter-tab-btn"
              [class.active-tab]="activeFilter() === 'low-stock'"
              (click)="selectFilter('low-stock')"
            >
              Low Stock ({{ lowStockCount() }})
            </button>
            <button
              type="button"
              class="filter-tab-btn"
              [class.active-tab]="activeFilter() === 'out-of-stock'"
              (click)="selectFilter('out-of-stock')"
            >
              Out of Stock ({{ outOfStockCount() }})
            </button>
            <button
              type="button"
              class="filter-tab-btn"
              [class.active-tab]="activeFilter() === 'replenishment'"
              (click)="selectFilter('replenishment')"
            >
              Needs Replenishment ({{ replenishmentCount() }})
            </button>
          </div>

          @if (activeFilter() === 'all') {
            <div class="inline-stock-controls">
              <input
                type="search"
                class="form-control"
                placeholder="Search product or category..."
                [(ngModel)]="searchTerm"
                (keyup.enter)="loadInventoryView()"
                aria-label="Search inventory"
              />
              <button
                type="button"
                class="link-pill secondary-pill"
                (click)="loadInventoryView()"
              >
                Search
              </button>
            </div>
          }
        </div>

        @if (loading()) {
          <p class="status-message" role="status">Loading inventory records...</p>
        } @else if (errorMessage()) {
          <p class="cart-error" role="alert">{{ errorMessage() }}</p>
          <div class="center-actions">
            <button type="button" class="primary-btn" (click)="loadInventoryView()">Retry</button>
          </div>
        } @else if (displayedItems().length === 0) {
          <section class="empty-cart">
            <h3>No matching inventory items</h3>
            <p>
              @if (activeFilter() === 'low-stock') {
                No products are currently in the low-stock threshold.
              } @else if (activeFilter() === 'out-of-stock') {
                No products are out of stock right now.
              } @else if (activeFilter() === 'replenishment') {
                All tracked products are above their reorder levels.
              } @else {
                No inventory records found. Create one below for an existing product.
              }
            </p>
          </section>
        } @else {
          <div class="table-wrapper">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Available Stock</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th>Quick Adjust</th>
                  <th>Direct Update</th>
                </tr>
              </thead>
              <tbody>
                @for (item of displayedItems(); track item.productId) {
                  <tr>
                    <td>
                      <strong>{{ item.productName }}</strong>
                      <div class="muted-meta">{{ item.categoryName }} &middot; &#8377;{{ item.price | number:'1.2-2' }}</div>
                    </td>
                    <td><strong>{{ item.stockQuantity }}</strong></td>
                    <td>{{ item.reorderLevel }}</td>
                    <td>
                      <span
                        class="status-badge"
                        [class.badge-active]="item.stockStatus === 'Normal'"
                        [class.badge-low-stock]="item.stockStatus === 'LowStock'"
                        [class.badge-inactive]="item.stockStatus === 'OutOfStock'"
                      >
                        {{ formatStockStatus(item.stockStatus) }}
                      </span>
                    </td>
                    <td>{{ item.lastUpdated | date:'medium' }}</td>
                    <td>
                      <div class="inline-stock-controls">
                        <input
                          type="number"
                          min="1"
                          class="compact-number-input"
                          [ngModel]="getAdjustmentAmount(item.productId)"
                          (ngModelChange)="adjustmentAmounts[item.productId] = +$event"
                          [attr.aria-label]="'Adjustment quantity for ' + item.productName"
                        />
                        <button
                          type="button"
                          class="small-btn view-btn"
                          [disabled]="busyProductId() === item.productId"
                          (click)="adjustStock(item, 'increase')"
                        >
                          + Increase
                        </button>
                        <button
                          type="button"
                          class="small-btn delete-btn"
                          [disabled]="busyProductId() === item.productId"
                          (click)="adjustStock(item, 'decrease')"
                        >
                          - Decrease
                        </button>
                      </div>
                    </td>
                    <td>
                      <div class="inline-stock-controls">
                        <input
                          type="number"
                          min="0"
                          class="compact-number-input"
                          [ngModel]="getEditStock(item)"
                          (ngModelChange)="editStockValues[item.productId] = +$event"
                          [attr.aria-label]="'Set stock for ' + item.productName"
                        />
                        <input
                          type="number"
                          min="0"
                          class="compact-number-input"
                          [ngModel]="getEditReorder(item)"
                          (ngModelChange)="editReorderValues[item.productId] = +$event"
                          [attr.aria-label]="'Reorder level for ' + item.productName"
                        />
                        <button
                          type="button"
                          class="small-btn edit-btn"
                          [disabled]="busyProductId() === item.productId"
                          (click)="saveDirectUpdate(item)"
                        >
                          Save
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="management-card">
        <h2>Initialize Product Inventory</h2>
        @if (productsWithoutInventory().length === 0) {
          <p class="muted-meta">Every existing product already has an inventory record.</p>
        } @else {
          <form [formGroup]="createForm" (ngSubmit)="createInventory()" class="checkout-field-grid">
            <div class="form-group-block">
              <label for="newProductId">Product</label>
              <select id="newProductId" formControlName="productId" class="form-control">
                <option value="">Select a product</option>
                @for (prod of productsWithoutInventory(); track prod.productId) {
                  <option [value]="prod.productId">{{ prod.productName }}</option>
                }
              </select>
            </div>

            <div class="form-group-block">
              <label for="initialStock">Initial Stock</label>
              <input
                id="initialStock"
                type="number"
                min="0"
                formControlName="stockQuantity"
                class="form-control"
              />
            </div>

            <div class="form-group-block">
              <label for="initialReorder">Reorder Level</label>
              <input
                id="initialReorder"
                type="number"
                min="0"
                formControlName="reorderLevel"
                class="form-control"
              />
            </div>

            <div class="form-group-block" style="justify-content: flex-end;">
              <button
                type="submit"
                class="primary-btn"
                [disabled]="createForm.invalid || creating()"
              >
                {{ creating() ? 'Creating...' : 'Create Inventory' }}
              </button>
            </div>
          </form>
        }
      </section>
    </app-admin-shell>
  `
})
export class InventoryManagementComponent implements OnInit {
  private inventoryService = inject(InventoryService);
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  allItems = this.inventoryService.items;
  shortageItems = this.inventoryService.shortageItems;
  loading = this.inventoryService.loading;
  errorMessage = this.inventoryService.error;
  totalAvailableStock = this.inventoryService.totalAvailableStock;
  lowStockCount = this.inventoryService.lowStockCount;
  outOfStockCount = this.inventoryService.outOfStockCount;
  replenishmentCount = this.inventoryService.replenishmentCount;

  activeFilter = signal<StockViewFilter>('all');
  products = signal<Product[]>([]);
  busyProductId = signal<number | null>(null);
  creating = signal<boolean>(false);
  feedbackMessage = signal<string>('');
  feedbackIsError = signal<boolean>(false);
  searchTerm = '';

  adjustmentAmounts: Record<number, number> = {};
  editStockValues: Record<number, number> = {};
  editReorderValues: Record<number, number> = {};

  displayedItems = computed(() =>
    this.activeFilter() === 'all' ? this.allItems() : this.shortageItems()
  );

  productsWithoutInventory = computed(() => {
    const trackedIds = new Set(this.allItems().map((item) => item.productId));
    return this.products().filter((p) => !trackedIds.has(p.productId));
  });

  createForm = this.fb.nonNullable.group({
    productId: ['', [Validators.required]],
    stockQuantity: [10, [Validators.required, Validators.min(0)]],
    reorderLevel: [10, [Validators.required, Validators.min(0)]]
  });

  ngOnInit(): void {
    const requestedFilter = this.route.snapshot.queryParamMap.get('filter');
    if (
      requestedFilter === 'low-stock' ||
      requestedFilter === 'out-of-stock' ||
      requestedFilter === 'replenishment'
    ) {
      this.activeFilter.set(requestedFilter);
    }

    this.loadAllAndProducts();
    if (this.activeFilter() !== 'all') {
      this.loadInventoryView();
    }
  }

  selectFilter(filter: StockViewFilter): void {
    this.activeFilter.set(filter);
    this.feedbackMessage.set('');
    this.loadInventoryView();
  }

  loadInventoryView(): void {
    const filter = this.activeFilter();
    const request$ =
      filter === 'low-stock'
        ? this.inventoryService.getLowStock()
        : filter === 'out-of-stock'
          ? this.inventoryService.getOutOfStock()
          : filter === 'replenishment'
            ? this.inventoryService.getReplenishmentNeeded()
            : this.inventoryService.getAll(this.searchTerm);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (list) => {
        this.syncRowDrafts(list);
      },
      error: () => {
        // Error state managed by service signal
      }
    });
  }

  adjustStock(item: InventoryItem, direction: 'increase' | 'decrease'): void {
    const qty = Number(this.adjustmentAmounts[item.productId] ?? 1);
    if (!Number.isInteger(qty) || qty <= 0) {
      this.setFeedback('Adjustment quantity must be a positive whole number.', true);
      return;
    }

    if (direction === 'decrease' && qty > item.stockQuantity) {
      this.setFeedback('Insufficient stock. Cannot reduce stock below zero.', true);
      return;
    }

    this.busyProductId.set(item.productId);
    const call$ =
      direction === 'increase'
        ? this.inventoryService.increaseStock(item.productId, qty)
        : this.inventoryService.decreaseStock(item.productId, qty);

    call$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => {
        this.busyProductId.set(null);
        this.syncRowDrafts([updated]);
        this.setFeedback(
          `${updated.productName} stock updated to ${updated.stockQuantity}.`,
          false
        );
        if (this.activeFilter() !== 'all') {
          this.loadInventoryView();
        }
      },
      error: (err) => {
        this.busyProductId.set(null);
        this.setFeedback(this.extractError(err, 'Failed to adjust stock.'), true);
      }
    });
  }

  saveDirectUpdate(item: InventoryItem): void {
    const stockQuantity = Number(
      this.editStockValues[item.productId] ?? item.stockQuantity
    );
    const reorderLevel = Number(
      this.editReorderValues[item.productId] ?? item.reorderLevel
    );

    if (
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0 ||
      !Number.isInteger(reorderLevel) ||
      reorderLevel < 0
    ) {
      this.setFeedback(
        'Stock quantity and reorder level must be zero or positive whole numbers.',
        true
      );
      return;
    }

    this.busyProductId.set(item.productId);
    this.inventoryService
      .updateInventory(item.productId, { stockQuantity, reorderLevel })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.busyProductId.set(null);
          this.syncRowDrafts([updated]);
          this.setFeedback(
            `Saved ${updated.productName}: stock ${updated.stockQuantity}, reorder level ${updated.reorderLevel}.`,
            false
          );
          if (this.activeFilter() !== 'all') {
            this.loadInventoryView();
          }
        },
        error: (err) => {
          this.busyProductId.set(null);
          this.setFeedback(this.extractError(err, 'Failed to update inventory.'), true);
        }
      });
  }

  createInventory(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    const raw = this.createForm.getRawValue();
    const productId = Number(raw.productId);
    const stockQuantity = Number(raw.stockQuantity);
    const reorderLevel = Number(raw.reorderLevel);

    if (productId <= 0 || stockQuantity < 0 || reorderLevel < 0) {
      this.setFeedback('Please provide valid non-negative inventory values.', true);
      return;
    }

    this.creating.set(true);
    this.inventoryService
      .createInventory({ productId, stockQuantity, reorderLevel })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          this.creating.set(false);
          this.syncRowDrafts([created]);
          this.createForm.reset({ productId: '', stockQuantity: 10, reorderLevel: 10 });
          this.setFeedback(
            `Created inventory for ${created.productName} (${created.stockQuantity} units).`,
            false
          );
        },
        error: (err) => {
          this.creating.set(false);
          this.setFeedback(this.extractError(err, 'Failed to create inventory.'), true);
        }
      });
  }

  formatStockStatus(status: string): string {
    if (status === 'OutOfStock') {
      return 'Out of Stock';
    }
    if (status === 'LowStock') {
      return 'Low Stock';
    }
    return 'Normal';
  }

  getAdjustmentAmount(productId: number): number {
    return this.adjustmentAmounts[productId] ?? 1;
  }

  getEditStock(item: InventoryItem): number {
    return this.editStockValues[item.productId] ?? item.stockQuantity;
  }

  getEditReorder(item: InventoryItem): number {
    return this.editReorderValues[item.productId] ?? item.reorderLevel;
  }

  private loadAllAndProducts(): void {
    this.inventoryService
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.syncRowDrafts(list),
        error: () => {
          // Handled via service error signal
        }
      });

    this.productService
      .getProducts()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => this.products.set(list),
        error: () => {
          // Non-fatal for table display
        }
      });
  }

  private syncRowDrafts(items: InventoryItem[]): void {
    for (const item of items) {
      if (this.adjustmentAmounts[item.productId] === undefined) {
        this.adjustmentAmounts[item.productId] = 1;
      }
      this.editStockValues[item.productId] = item.stockQuantity;
      this.editReorderValues[item.productId] = item.reorderLevel;
    }
  }

  private setFeedback(message: string, isError: boolean): void {
    this.feedbackMessage.set(message);
    this.feedbackIsError.set(isError);
  }

  private extractError(err: unknown, fallback: string): string {
    const httpErr = err as { error?: unknown };
    if (typeof httpErr?.error === 'string' && httpErr.error.trim().length > 0) {
      return httpErr.error;
    }
    const obj = httpErr?.error as { detail?: string; title?: string; message?: string } | undefined;
    return obj?.detail || obj?.message || obj?.title || fallback;
  }
}
