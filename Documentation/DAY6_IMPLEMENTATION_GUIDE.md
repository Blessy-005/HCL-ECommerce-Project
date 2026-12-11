# Day 6 Implementation Guide – Inventory Management and Admin Dashboard

## 1. SQL Server Inventory Schema, Constraints & Relationships

Implemented and verified against `.\SQLEXPRESS` (`ECommerceDB`) in [07_Day6_Inventory_And_Dashboard_Queries.sql](../Database/07_Day6_Inventory_And_Dashboard_Queries.sql) and reflected in [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql):

### `dbo.Inventory` Structure & Design Decision
- **Columns:**
  - `InventoryId INT IDENTITY(1,1) PRIMARY KEY` (`PK__Inventor__F5FDE6B342B028E8`)
  - `ProductId INT NOT NULL UNIQUE` (`UQ__Inventor__B40CC6CCF0E497E8`)
  - `StockQuantity INT NOT NULL DEFAULT 0` (`CK__Inventory__Stock__778AC167`: `StockQuantity >= 0`)
  - `ReorderLevel INT NOT NULL CONSTRAINT DF_Inventory_ReorderLevel DEFAULT (10) WITH VALUES` (`CK_Inventory_ReorderLevel`: `ReorderLevel >= 0`)
  - `LastUpdated DATETIME2 NOT NULL DEFAULT SYSDATETIME()`
- **Naming Preservation:** The existing `StockQuantity` column name (mapped to Day 6's conceptual `AvailableStock`) was preserved to avoid breaking existing Cart, Order checkout deduction, Order cancellation restoration, and Product Details stock APIs.
- **1:1 Relationship:** Enforced at the database level via `FK_Inventory_Products` referencing `Products(ProductId)` plus the `UNIQUE` constraint on `ProductId`, and mapped 1:1 in EF Core ([Inventory.cs](../Backend/ECommerce.API/Models/Inventory.cs), [Product.cs](../Backend/ECommerce.API/Models/Product.cs), [ECommerceDbContext.cs](../Backend/ECommerce.API/Data/ECommerceDbContext.cs)).

### Verified Stock, `GROUP BY` & Dashboard SQL Queries
- **Inventory & Shortage Queries:** Joined `Inventory` -> `Products` -> `Categories` with keyword filtering (`LIKE`), `OutOfStock` (`StockQuantity = 0`), `LowStock` (`StockQuantity > 0 AND StockQuantity <= ReorderLevel`), and guarded non-negative stock updates (`WHERE ProductId = @TargetProductId AND StockQuantity >= @DecreaseBy`) tested inside a safe `BEGIN TRANSACTION` -> `ROLLBACK TRANSACTION`.
- **Dashboard Aggregates & `GROUP BY` (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `HAVING`, `ORDER BY`):**
  - Excludes `Cancelled` orders from active sales revenue and units sold.
  - Prevents **JOIN fan-out multiplication** by computing `Orders` metrics separately from `OrderItems` line sums and category stock totals.

---

## 2. Backend Inventory, Stock Adjustment & Admin Dashboard APIs

### Inventory APIs ([InventoryController.cs](../Backend/ECommerce.API/Controllers/InventoryController.cs))
- `GET /api/inventory?search=...` (**Admin only**): Full inventory list with product/category details, `ReorderLevel`, `StockStatus` (`Normal` | `LowStock` | `OutOfStock`), and `NeedsReplenishment`.
- `GET /api/inventory/{id}` (**Admin only**): Lookup by `InventoryId`.
- `GET /api/inventory/product/{productId}` (**Authenticated Customer or Admin**): Kept accessible to signed-in customers so product detail pages display real-time stock availability.
- `GET /api/inventory/low-stock` (**Admin only**): `StockQuantity > 0 && StockQuantity <= ReorderLevel`.
- `GET /api/inventory/out-of-stock` (**Admin only**): `StockQuantity == 0`.
- `GET /api/inventory/replenishment` (**Admin only**): `StockQuantity <= ReorderLevel`, ordered lowest stock first.
- `POST /api/inventory` & `PUT /api/inventory/product/{productId}` (**Admin only**): Creates or updates `StockQuantity` and optional `ReorderLevel` (`>= 0`) via [CreateInventoryDto.cs](../Backend/ECommerce.API/DTOs/Inventory/CreateInventoryDto.cs) and [UpdateInventoryDto.cs](../Backend/ECommerce.API/DTOs/Inventory/UpdateInventoryDto.cs).
- `PUT /api/inventory/product/{productId}/increase` & `PUT /api/inventory/product/{productId}/decrease` (**Admin only**, [AdjustStockDto.cs](../Backend/ECommerce.API/DTOs/Inventory/AdjustStockDto.cs)): Validates `Quantity >= 1`, rejects decreasing below zero (`400 Bad Request`), checks integer overflow, and updates `LastUpdated`.

### Admin Dashboard APIs ([DashboardController.cs](../Backend/ECommerce.API/Controllers/DashboardController.cs))
Locked with `[Authorize(Roles = "Admin")]` so Customers receive `403 Forbidden` and unauthenticated callers receive `401 Unauthorized`:
- `GET /api/dashboard/summary` ([DashboardSummaryDto.cs](../Backend/ECommerce.API/DTOs/Dashboard/DashboardSummaryDto.cs)): Database-side `CountAsync` and `SumAsync` aggregations returning `TotalSales` (active orders), `CompletedSales`, `TotalOrders`, `PendingOrders`, `CompletedOrders`, `CancelledOrders`, `TotalProducts`, `ActiveProducts`, `TotalCustomers` (`RoleName == "Customer"`), `TotalAvailableStock`, `LowStockCount`, and `OutOfStockCount`.
- `GET /api/dashboard/sales-summary` ([SalesSummaryResponseDto.cs](../Backend/ECommerce.API/DTOs/Dashboard/SalesSummaryResponseDto.cs)):
  - Product-wise sales ([ProductSalesSummaryDto.cs](../Backend/ECommerce.API/DTOs/Dashboard/ProductSalesSummaryDto.cs)) using `.Where(oi => oi.Order.Status != "Cancelled").GroupBy(...)` — the LINQ equivalent of `INNER JOIN Orders`, `INNER JOIN Products`, `INNER JOIN Categories`, `WHERE o.Status <> 'Cancelled'`, `GROUP BY oi.ProductId, p.ProductName, c.CategoryName`.
  - Category-wise stock and sales ([CategorySalesSummaryDto.cs](../Backend/ECommerce.API/DTOs/Dashboard/CategorySalesSummaryDto.cs)) aggregated independently so multi-order products never double-count `TotalStock`.
  - Handles SQLite's lack of native `SUM(decimal)` cleanly during in-memory tests while using native `DECIMAL` sums on SQL Server.

---

## 3. Angular Frontend – Signals, Dashboard, Inventory UI & NgRx Comparison

### Shared State, Angular Signals & Change Detection
- **[DashboardService](../Frontend/ecommerce-ui/src/app/core/services/dashboard.service.ts):** Manages `summary`, `salesSummary`, `loading`, and `error` with `signal()`, derives `activeOrdersCount`, `healthyStockCount`, and `hasSalesData` with `computed()`, and fetches both endpoints concurrently with `forkJoin`.
- **[InventoryService](../Frontend/ecommerce-ui/src/app/core/services/inventory.service.ts):** Manages `items`, `shortageItems`, `loading`, and `error` `signal()` state with derived `computed()` counters (`totalAvailableStock`, `lowStockCount`, `outOfStockCount`, `replenishmentCount`), automatically syncing list state after increase/decrease/update calls.
- **Signals vs. Ordinary Properties:** Signals explicitly track template dependencies for fine-grained reactive updates and memoized derivations (`computed()`), while `effect()` in [admin-dashboard.component.ts](../Frontend/ecommerce-ui/src/app/features/admin/admin-dashboard.component.ts) is limited to a non-circular DOM side-effect (`document.title` update).
- **[InventoryManagementComponent](../Frontend/ecommerce-ui/src/app/features/admin/inventory-management.component.ts) (`/admin/inventory`):** Provides shortage filter tabs (`All Inventory`, `Low Stock`, `Out of Stock`, `Needs Replenishment`), keyword search, inline increase/decrease controls with negative-stock validation, direct stock/reorder level updates, and an initialization form for untracked products.
- **Route & UI Protection:** `/admin/dashboard` and `/admin/inventory` use `[authGuard, roleGuard]` (`data: { roles: ['Admin'] }`) in [app.routes.ts](../Frontend/ecommerce-ui/src/app/app.routes.ts) and render Admin-only links in [navbar.component.ts](../Frontend/ecommerce-ui/src/app/shared/components/navbar.component.ts).

### NgRx Concepts vs. Angular Signals (No Extra Dependencies Installed)
In an enterprise Redux-style setup (**NgRx**), state flows through:
1. **Store:** A centralized immutable state tree (e.g., `{ inventory: InventoryItem[], loading: boolean }`).
2. **Actions:** Event messages dispatched by UI components (`[Inventory] Increase Stock { productId: 2, quantity: 5 }`).
3. **Reducers:** Pure functions `(state, action) => newState` producing updated state immutably.
4. **Effects:** RxJS streams listening for Actions to run HTTP calls and dispatch success/failure Actions.

For this standalone Angular 21 app, service-scoped **Signals** (`signal()` + `computed()`) provide the same predictable single source of truth without NgRx's extra action/reducer boilerplate.

---

## 4. Verification Summary

- **Backend Build:** `dotnet build .\ECommerce.slnx --no-restore -p:UseSharedCompilation=false -m:1` -> **0 Warning(s), 0 Error(s)**.
- **Backend Tests (`xUnit` + SQLite In-Memory + `WebApplicationFactory`):** **269 passed, 0 failed, 0 skipped** (added [DashboardControllerTests.cs](../Backend/ECommerce.Tests/DashboardControllerTests.cs), expanded [InventoryControllerTests.cs](../Backend/ECommerce.Tests/InventoryControllerTests.cs), [DtoValidationTests.cs](../Backend/ECommerce.Tests/DtoValidationTests.cs), and [RoleAuthorizationTests.cs](../Backend/ECommerce.Tests/RoleAuthorizationTests.cs)).
- **Frontend Build:** `npx ng build` -> **0 warnings, 0 errors**.
- **Frontend Tests (`Vitest` + Angular TestBed):** **29 test files passed (29), 119 tests passed (119), 0 failed** (added [dashboard.service.spec.ts](../Frontend/ecommerce-ui/src/app/core/services/dashboard.service.spec.ts), [inventory.service.spec.ts](../Frontend/ecommerce-ui/src/app/core/services/inventory.service.spec.ts), [admin-dashboard.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/admin/admin-dashboard.component.spec.ts), and [inventory-management.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/admin/inventory-management.component.spec.ts)).
- **Full-Stack API & Browser E2E Verification (`http://localhost:4200` + `http://127.0.0.1:5006` + `.\SQLEXPRESS`):**
  - Verified Customer RBAC (`403` on Admin APIs, `200` on individual product stock, Angular `roleGuard` redirect off `/admin/dashboard` & `/admin/inventory`).
  - Verified live Admin Dashboard KPI cards (`Total Sales: ₹1,797.00`, `Total Orders: 5`, `Available Stock Units: 73`) and sales tables.
  - Verified live inventory adjustments (`+5` increase `73 -> 78`, blocked `-999` negative reduction error, `-5` decrease `78 -> 73`), shortage filter tabs, checkout stock deduction -> order cancel restoration consistency, zero browser console errors, zero failed HTTP requests, and clean DB teardown.

---

## 5. Day 6 Local Feature Commits

- `8d9a0fd` — `feat(sql): improve inventory schema and stock constraints`
- `2df1307` — `feat(inventory): implement stock adjustment and shortage APIs`
- `cf70c92` — `feat(dashboard): implement admin summary and aggregation APIs`
- `7134a18` — `test(backend): add inventory, dashboard, and authorization tests`
- `0e73184` — `feat(frontend): implement admin dashboard`
- `bd8959b` — `feat(frontend): implement inventory management`
- `7d3056e` — `test(frontend): add dashboard, inventory, and signals tests`

---

## 6. Build & Run Commands

```powershell
# 1. Database Schema & Aggregate Queries
sqlcmd -S .\SQLEXPRESS -E -i .\Database\07_Day6_Inventory_And_Dashboard_Queries.sql -b

# 2. Backend Build & Tests
dotnet build .\ECommerce.slnx --no-restore -p:UseSharedCompilation=false -m:1
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-restore --no-build

# 3. Run Backend API
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006

# 4. Frontend Build, Vitest & Dev Server
Push-Location .\Frontend\ecommerce-ui
npx ng build
npx ng test --watch=false
npx ng serve --port 4200
Pop-Location
```
