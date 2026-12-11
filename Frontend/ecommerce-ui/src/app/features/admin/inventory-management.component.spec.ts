import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { InventoryManagementComponent } from './inventory-management.component';
import { InventoryService } from '../../core/services/inventory.service';
import { ProductService } from '../../core/services/product.service';
import { InventoryItem } from '../../core/models/inventory.model';

describe('InventoryManagementComponent', () => {
  const itemsSignal = signal<InventoryItem[]>([]);
  const shortageSignal = signal<InventoryItem[]>([]);
  const loadingSignal = signal<boolean>(false);
  const errorSignal = signal<string>('');

  const sampleList: InventoryItem[] = [
    {
      inventoryId: 1,
      productId: 2,
      productName: 'Wireless Mouse',
      categoryName: 'Electronics',
      price: 599,
      isProductActive: true,
      stockQuantity: 25,
      reorderLevel: 10,
      stockStatus: 'Normal',
      needsReplenishment: false,
      lastUpdated: '2026-12-11T10:00:00Z'
    },
    {
      inventoryId: 2,
      productId: 5,
      productName: 'USB-C Hub',
      categoryName: 'Accessories',
      price: 1299,
      isProductActive: true,
      stockQuantity: 4,
      reorderLevel: 10,
      stockStatus: 'LowStock',
      needsReplenishment: true,
      lastUpdated: '2026-12-11T10:00:00Z'
    },
    {
      inventoryId: 3,
      productId: 8,
      productName: 'HDMI Cable',
      categoryName: 'Accessories',
      price: 399,
      isProductActive: true,
      stockQuantity: 0,
      reorderLevel: 10,
      stockStatus: 'OutOfStock',
      needsReplenishment: true,
      lastUpdated: '2026-12-11T10:00:00Z'
    }
  ];

  const inventoryServiceMock = {
    items: itemsSignal.asReadonly(),
    shortageItems: shortageSignal.asReadonly(),
    loading: loadingSignal.asReadonly(),
    error: errorSignal.asReadonly(),
    totalAvailableStock: computed(() =>
      itemsSignal().reduce((acc, i) => acc + i.stockQuantity, 0)
    ),
    lowStockCount: computed(
      () =>
        itemsSignal().filter((i) => i.stockQuantity > 0 && i.stockQuantity <= i.reorderLevel)
          .length
    ),
    outOfStockCount: computed(
      () => itemsSignal().filter((i) => i.stockQuantity === 0).length
    ),
    replenishmentCount: computed(
      () => itemsSignal().filter((i) => i.stockQuantity <= i.reorderLevel).length
    ),
    getAll: vi.fn(),
    getLowStock: vi.fn(),
    getOutOfStock: vi.fn(),
    getReplenishmentNeeded: vi.fn(),
    increaseStock: vi.fn(),
    decreaseStock: vi.fn(),
    updateInventory: vi.fn(),
    createInventory: vi.fn()
  };

  const productServiceMock = {
    getProducts: vi.fn()
  };

  beforeEach(async () => {
    itemsSignal.set(sampleList);
    shortageSignal.set([]);
    loadingSignal.set(false);
    errorSignal.set('');

    inventoryServiceMock.getAll.mockReset();
    inventoryServiceMock.getAll.mockReturnValue(of(sampleList));
    inventoryServiceMock.getLowStock.mockReset();
    inventoryServiceMock.getLowStock.mockReturnValue(of([sampleList[1]]));
    inventoryServiceMock.getOutOfStock.mockReset();
    inventoryServiceMock.getOutOfStock.mockReturnValue(of([sampleList[2]]));
    inventoryServiceMock.getReplenishmentNeeded.mockReset();
    inventoryServiceMock.getReplenishmentNeeded.mockReturnValue(
      of([sampleList[2], sampleList[1]])
    );
    inventoryServiceMock.increaseStock.mockReset();
    inventoryServiceMock.decreaseStock.mockReset();
    inventoryServiceMock.updateInventory.mockReset();
    inventoryServiceMock.createInventory.mockReset();

    productServiceMock.getProducts.mockReset();
    productServiceMock.getProducts.mockReturnValue(
      of([
        { productId: 2, productName: 'Wireless Mouse', description: null, price: 599, categoryId: 1 },
        { productId: 9, productName: 'Webcam Pro', description: null, price: 2499, categoryId: 1 }
      ])
    );

    await TestBed.configureTestingModule({
      imports: [InventoryManagementComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: InventoryService, useValue: inventoryServiceMock },
        { provide: ProductService, useValue: productServiceMock }
      ]
    }).compileComponents();
  });

  it('should render inventory items with stock status badges and filter shortage tabs', () => {
    const fixture = TestBed.createComponent(InventoryManagementComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Wireless Mouse');
    expect(text).toContain('USB-C Hub');
    expect(text).toContain('HDMI Cable');
    expect(text).toContain('Low Stock');
    expect(text).toContain('Out of Stock');

    component.selectFilter('low-stock');
    shortageSignal.set([sampleList[1]]);
    fixture.detectChanges();
    expect(inventoryServiceMock.getLowStock).toHaveBeenCalledTimes(1);
    expect(component.displayedItems().length).toBe(1);
    expect(component.displayedItems()[0].productName).toBe('USB-C Hub');

    component.selectFilter('out-of-stock');
    shortageSignal.set([sampleList[2]]);
    fixture.detectChanges();
    expect(inventoryServiceMock.getOutOfStock).toHaveBeenCalledTimes(1);
    expect(component.displayedItems()[0].productName).toBe('HDMI Cable');
  });

  it('should adjust stock upwards/downwards and block invalid or negative reductions client-side', () => {
    const fixture = TestBed.createComponent(InventoryManagementComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    // Invalid zero adjustment rejected before HTTP call
    component.adjustmentAmounts[2] = 0;
    component.adjustStock(sampleList[0], 'increase');
    expect(inventoryServiceMock.increaseStock).not.toHaveBeenCalled();
    expect(component.feedbackIsError()).toBe(true);
    expect(component.feedbackMessage()).toContain('positive whole number');

    // Attempt to decrease more than available stock rejected cleanly
    component.adjustmentAmounts[5] = 9; // USB-C Hub only has 4
    component.adjustStock(sampleList[1], 'decrease');
    expect(inventoryServiceMock.decreaseStock).not.toHaveBeenCalled();
    expect(component.feedbackMessage()).toBe('Insufficient stock. Cannot reduce stock below zero.');

    // Valid stock increase succeeds
    component.adjustmentAmounts[2] = 5;
    inventoryServiceMock.increaseStock.mockReturnValueOnce(
      of({ ...sampleList[0], stockQuantity: 30 })
    );
    component.adjustStock(sampleList[0], 'increase');
    expect(inventoryServiceMock.increaseStock).toHaveBeenCalledWith(2, 5);
    expect(component.feedbackIsError()).toBe(false);
    expect(component.feedbackMessage()).toContain('Wireless Mouse stock updated to 30.');
  });

  it('should display API error when direct update fails and create missing inventory for untracked product', () => {
    const fixture = TestBed.createComponent(InventoryManagementComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    // Products without inventory should show Webcam Pro (id 9)
    expect(component.productsWithoutInventory().map((p) => p.productId)).toEqual([9]);

    inventoryServiceMock.updateInventory.mockReturnValueOnce(
      throwError(() => ({ error: 'Forbidden for customer' }))
    );
    component.editStockValues[2] = 50;
    component.editReorderValues[2] = 15;
    component.saveDirectUpdate(sampleList[0]);

    expect(component.feedbackIsError()).toBe(true);
    expect(component.feedbackMessage()).toBe('Forbidden for customer');

    // Create inventory for Webcam Pro
    inventoryServiceMock.createInventory.mockReturnValueOnce(
      of({
        inventoryId: 4,
        productId: 9,
        productName: 'Webcam Pro',
        categoryName: 'Electronics',
        price: 2499,
        isProductActive: true,
        stockQuantity: 15,
        reorderLevel: 5,
        stockStatus: 'Normal',
        needsReplenishment: false,
        lastUpdated: '2026-12-11T11:00:00Z'
      })
    );
    component.createForm.setValue({ productId: '9', stockQuantity: 15, reorderLevel: 5 });
    component.createInventory();

    expect(inventoryServiceMock.createInventory).toHaveBeenCalledWith({
      productId: 9,
      stockQuantity: 15,
      reorderLevel: 5
    });
    expect(component.feedbackIsError()).toBe(false);
    expect(component.feedbackMessage()).toContain('Created inventory for Webcam Pro');
  });
});
