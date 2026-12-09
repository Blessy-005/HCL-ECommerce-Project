# Day 4 Implementation Guide – Product Discovery and Shopping Cart

## 1. SQL Structure, Constraints, Queries & Indexes

Implemented and executed against `.\SQLEXPRESS` (`ECommerceDB`) via [05_Day4_Product_Search_Indexes_And_Queries.sql](../Database/05_Day4_Product_Search_Indexes_And_Queries.sql):

### Verified Cart Schema & Integrity
- **`Carts`:**
  - `CartId INT IDENTITY(1,1)` (`PK__Carts__51BCD7B74D6EEB6B`)
  - `UserId INT NOT NULL UNIQUE` (`UQ__Carts__1788CC4D66E19108`) — enforces one cart per user.
  - `FK_Carts_Users` referencing `Users(UserId)`.
- **`CartItems`:**
  - `CartItemId INT IDENTITY(1,1)` (`PK__CartItem__488B0B0AE2E2E64E`)
  - `CartId INT NOT NULL`, `FK_CartItems_Carts` referencing `Carts(CartId)`.
  - `ProductId INT NOT NULL`, `FK_CartItems_Products` referencing `Products(ProductId)`.
  - `Quantity INT NOT NULL CHECK (Quantity > 0)`.
  - `UQ_CartItems_Cart_Product UNIQUE (CartId, ProductId)` — prevents duplicate product rows in the same cart.

### Added Non-Duplicate Indexes on `Products`
- `IX_Products_CategoryId_IsActive_Price` on `(CategoryId, IsActive, Price) INCLUDE (ProductName, Description, CreatedAt)`
- `IX_Products_ProductName` on `(ProductName) INCLUDE (Price, CategoryId, IsActive)`
- `IX_Products_Price_ProductId` on `(Price, ProductId) INCLUDE (ProductName, CategoryId, IsActive)`

### Verified SQL Discovery & Cart Queries
- Keyword search on `ProductName` and `ISNULL(Description, '')` using `LIKE` + `INNER JOIN Categories`.
- Combined `CategoryId`, `@MinPrice`, and `@MaxPrice` filtering.
- Deterministic sorting by `ProductName` / `Price` (`ASC`/`DESC`) with `ProductId` tie-breaker.
- Pagination using `OFFSET (@PageNumber - 1) * @PageSize ROWS FETCH NEXT @PageSize ROWS ONLY`.
- `LEFT JOIN` between `Carts` and `CartItems`, and `INNER JOIN` across `Carts` -> `CartItems` -> `Products` calculating `CAST(p.Price * ci.Quantity AS DECIMAL(12,2)) AS Subtotal`.

---

## 2. Backend Product Discovery API (`GET /api/products`)

Implemented in [ProductQueryParameters.cs](../Backend/ECommerce.API/DTOs/Products/ProductQueryParameters.cs), [PagedProductResponseDto.cs](../Backend/ECommerce.API/DTOs/Products/PagedProductResponseDto.cs), [ProductRepository.cs](../Backend/ECommerce.API/Repositories/ProductRepository.cs), [ProductService.cs](../Backend/ECommerce.API/Services/ProductService.cs), and [ProductsController.cs](../Backend/ECommerce.API/Controllers/ProductsController.cs).

### Query Parameters
- `search`: Optional keyword matching `ProductName` or `Description` via EF Core database-level `EF.Functions.Like` (trimmed; whitespace/empty safely returns unfiltered items).
- `categoryId`: Optional positive integer category filter (`<= 0` returns `400 Bad Request`).
- `minPrice` / `maxPrice`: Optional decimal price bounds (`< 0` or `minPrice > maxPrice` returns `400 Bad Request`).
- `sortBy`: `'name'` (default) or `'price'` (invalid value returns `400 Bad Request`).
- `sortOrder`: `'asc'` (default) or `'desc'` (invalid value returns `400 Bad Request`).
- `pageNumber`: Default `1` (`< 1` returns `400 Bad Request`).
- `pageSize`: Default `10`, maximum `50` (`< 1` or `> 50` returns `400 Bad Request`).

All filtering (`WHERE`) and deterministic sorting (`.ThenBy(p => p.ProductId)`) are executed in SQL before `.Skip(...)` and `.Take(...)`.

### Paginated Response DTO (`PagedProductResponseDto`)
```json
{
  "items": [ ... ],
  "totalCount": 25,
  "totalPages": 3,
  "currentPage": 1,
  "pageSize": 10,
  "hasPreviousPage": false,
  "hasNextPage": true
}
```

---

## 3. Shopping Cart APIs & Business Rules

Reviewed and enhanced in [CartController.cs](../Backend/ECommerce.API/Controllers/CartController.cs):
- `GET /api/cart`: Gets or creates the signed-in user's cart (`ClaimTypes.NameIdentifier`).
- `POST /api/cart/items`: Validates `ProductId > 0`, `Quantity > 0`, product exists (`404`), `product.IsActive` (`400`), inventory configured (`409`), and cumulative quantity (`existing + requested <= inventory.StockQuantity`, otherwise `409 Conflict`). Accumulates quantity for duplicate products instead of inserting duplicate rows.
- `PUT /api/cart/items/{id}`: Enforces item ownership (`ci.Cart.UserId == currentUserId`), active product check (`400`), positive ID/quantity (`400`), and stock limit (`409`).
- `DELETE /api/cart/items/{id}`: Enforces `id > 0` and item ownership before removal.
- `DELETE /api/cart`: Clears only the current user's `CartItems`.
- Deterministic item ordering (`OrderBy(ProductName).ThenBy(CartItemId)`) and server-calculated `Subtotal` (`Price * Quantity`) and `TotalAmount`.

---

## 4. Angular UI, Shared Reactive State & RxJS Operators

### Key RxJS Operators & Where They Are Used
1. **`BehaviorSubject` (`CartService` & `ProductsComponent`):**
   - `CartService.cartSubject` holds the single source of truth for the logged-in user's cart across `NavbarComponent`, `ProductsComponent`, `ProductDetailsComponent`, and `CartComponent`.
   - `ProductsComponent` filter subjects (`searchSubject`, `categorySubject`, `minPriceSubject`, `maxPriceSubject`, `sortSubject`, `pageSizeSubject`) hold current discovery state.
2. **`combineLatest`:**
   - [products.component.ts](../Frontend/ecommerce-ui/src/app/features/products/products.component.ts) combines debounced search, category, min/max price, sort, and page size streams into a single discovery pipeline.
   - [cart.service.ts](../Frontend/ecommerce-ui/src/app/core/services/cart.service.ts) builds `cartSummary$` from `[cartItems$, cartItemCount$, cartTotal$]`.
3. **`debounceTime(300)` + `distinctUntilChanged`:**
   - Debounces search typing in `ProductsComponent` while skipping the initial value (`skip(1)` + `startWith(...)`) so initial catalogue load occurs immediately without waiting 300ms.
4. **`switchMap`:**
   - `ProductsComponent` uses `switchMap` around `ProductService.discoverProducts(...)` and page navigation so rapid filter/page changes cancel superseded requests.
   - `CartComponent.removeItem` chains `removeItem` into `switchMap(() => cartService.getCart())`.
5. **`map` & `filter`:**
   - `CartService` derives `cartItems$`, `cartItemCount$`, `cartTotal$`, and `nonEmptyCart$` (`filter(cart => cart !== null && cart.items.length > 0)`).
   - `ProductService.getProducts()` unwraps `PagedProductResponse.items` transparently for admin screens.
6. **`mergeMap`:**
   - `CartService.removeItemsBatch(cartItemIds)` processes multiple removals concurrently via `from(cartItemIds).pipe(mergeMap(...), toArray())`.
7. **Lifecycle-Safe Subscriptions:**
   - Templates use `async` pipe (`cartService.cartItemCount$ | async` in [navbar.component.ts](../Frontend/ecommerce-ui/src/app/shared/components/navbar.component.ts), `cartSummary$ | async` in [cart.component.ts](../Frontend/ecommerce-ui/src/app/features/cart/cart.component.ts)).
   - Imperative component subscriptions use `takeUntilDestroyed(this.destroyRef)`.

---

## 5. Verification Summary

- **Backend Build:** `dotnet build .\ECommerce.slnx` -> `0 Warning(s), 0 Error(s)`.
- **Backend Tests (`xUnit` + SQLite In-Memory + `Moq` + `WebApplicationFactory`):** **233 passed, 0 failed, 0 skipped** (includes [ProductDiscoveryTests.cs](../Backend/ECommerce.Tests/ProductDiscoveryTests.cs), [ProductServiceTests.cs](../Backend/ECommerce.Tests/ProductServiceTests.cs), and [CartControllerTests.cs](../Backend/ECommerce.Tests/CartControllerTests.cs)).
- **Frontend Production Build:** `npx ng build` -> clean build in `Frontend/ecommerce-ui/dist/ecommerce-ui`.
- **Frontend Tests (`Vitest` + Angular TestBed):** **23 test files passed, 94 tests passed, 0 failed**.
- **Full-Stack & Browser Integration:** Verified live against `.\SQLEXPRESS` (`ECommerceDB`), ASP.NET Core Web API (`http://127.0.0.1:5006`), and Angular (`http://localhost:4200`) with zero console errors and zero failed HTTP requests.

---

## 6. Commands to Run the Project & Tests

```powershell
# 1. Database (SQL Server Express)
sqlcmd -S .\SQLEXPRESS -E -i .\Database\05_Day4_Product_Search_Indexes_And_Queries.sql

# 2. Backend Build & Tests
dotnet build .\ECommerce.slnx
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

# 3. Run Backend API
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006

# 4. Frontend Build & Vitest Suite
Push-Location .\Frontend\ecommerce-ui
npx ng build
npx ng test --watch=false
npx ng serve --port 4200
Pop-Location
```
