import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { InventoryService } from './inventory.service';
import { InventoryItem } from '../models/inventory.model';

describe('InventoryService', () => {
  let service: InventoryService;
  let httpMock: HttpTestingController;

  const sampleItems: InventoryItem[] = [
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

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(InventoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should initialize signals and compute derived stock counters when inventory loads', () => {
    expect(service.items()).toEqual([]);
    expect(service.totalAvailableStock()).toBe(0);
    expect(service.lowStockCount()).toBe(0);
    expect(service.outOfStockCount()).toBe(0);

    service.getAll('  mouse ').subscribe();
    const req = httpMock.expectOne(
      (r) =>
        r.url === 'http://127.0.0.1:5006/api/inventory' &&
        r.params.get('search') === 'mouse'
    );
    expect(req.request.method).toBe('GET');
    req.flush(sampleItems);

    expect(service.items().length).toBe(3);
    expect(service.totalAvailableStock()).toBe(29);
    expect(service.lowStockCount()).toBe(1);
    expect(service.outOfStockCount()).toBe(1);
    expect(service.replenishmentCount()).toBe(2);
  });

  it('should fetch low-stock and out-of-stock endpoints and update shortage signal', () => {
    service.getLowStock().subscribe();
    const lowReq = httpMock.expectOne('http://127.0.0.1:5006/api/inventory/low-stock');
    expect(lowReq.request.method).toBe('GET');
    lowReq.flush([sampleItems[1]]);
    expect(service.shortageItems().length).toBe(1);
    expect(service.shortageItems()[0].productName).toBe('USB-C Hub');

    service.getOutOfStock().subscribe();
    const outReq = httpMock.expectOne('http://127.0.0.1:5006/api/inventory/out-of-stock');
    expect(outReq.request.method).toBe('GET');
    outReq.flush([sampleItems[2]]);
    expect(service.shortageItems()[0].stockStatus).toBe('OutOfStock');
  });

  it('should update shared signals and computed counts after increase, decrease, and direct update', () => {
    service.getAll().subscribe();
    httpMock.expectOne('http://127.0.0.1:5006/api/inventory').flush(sampleItems);

    // Increase USB-C Hub from 4 -> 14 (moves from LowStock to Normal)
    service.increaseStock(5, 10).subscribe();
    const incReq = httpMock.expectOne(
      'http://127.0.0.1:5006/api/inventory/product/5/increase'
    );
    expect(incReq.request.method).toBe('PUT');
    expect(incReq.request.body).toEqual({ quantity: 10 });
    incReq.flush({
      ...sampleItems[1],
      stockQuantity: 14,
      stockStatus: 'Normal',
      needsReplenishment: false
    });

    expect(service.lowStockCount()).toBe(0);
    expect(service.totalAvailableStock()).toBe(39);

    // Decrease Wireless Mouse 25 -> 5 (moves to LowStock)
    service.decreaseStock(2, 20).subscribe();
    const decReq = httpMock.expectOne(
      'http://127.0.0.1:5006/api/inventory/product/2/decrease'
    );
    expect(decReq.request.method).toBe('PUT');
    expect(decReq.request.body).toEqual({ quantity: 20 });
    decReq.flush({
      ...sampleItems[0],
      stockQuantity: 5,
      stockStatus: 'LowStock',
      needsReplenishment: true
    });

    expect(service.lowStockCount()).toBe(1);
    expect(service.totalAvailableStock()).toBe(19);

    // Direct update HDMI Cable 0 -> 15 (moves out of OutOfStock)
    service.updateInventory(8, { stockQuantity: 15, reorderLevel: 10 }).subscribe();
    const updReq = httpMock.expectOne('http://127.0.0.1:5006/api/inventory/product/8');
    expect(updReq.request.method).toBe('PUT');
    expect(updReq.request.body).toEqual({ stockQuantity: 15, reorderLevel: 10 });
    updReq.flush({
      ...sampleItems[2],
      stockQuantity: 15,
      stockStatus: 'Normal',
      needsReplenishment: false
    });

    expect(service.outOfStockCount()).toBe(0);
    expect(service.totalAvailableStock()).toBe(34);
  });

  it('should handle HTTP errors when decreasing stock or fetching inventory', () => {
    let errStatus = 0;
    service.decreaseStock(2, 999).subscribe({
      error: (err) => {
        errStatus = err.status;
      }
    });

    const req = httpMock.expectOne('http://127.0.0.1:5006/api/inventory/product/2/decrease');
    req.flush('Insufficient stock. Cannot reduce stock below zero.', {
      status: 400,
      statusText: 'Bad Request'
    });
    expect(errStatus).toBe(400);

    service.getAll().subscribe({ error: () => {} });
    httpMock
      .expectOne('http://127.0.0.1:5006/api/inventory')
      .flush('Server Error', { status: 500, statusText: 'Internal Server Error' });

    expect(service.error()).toBe('Failed to load inventory.');
    expect(service.loading()).toBe(false);
  });
});
