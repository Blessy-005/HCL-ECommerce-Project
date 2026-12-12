# Testing Guide

## Backend Testing (`Backend/ECommerce.Tests` — `273` tests)

The backend test suite uses **xUnit**, **SQLite In-Memory** (relational EF Core provider supporting transactions and `ExecuteUpdateAsync`), **Moq**, and **`WebApplicationFactory<Program>`** for full HTTP pipeline verification.

### Test Files

| Test File | Scope |
|---|---|
| `DtoValidationTests.cs` | DataAnnotations validation on Login, Register, Category, Product, Cart, Order, Payment, Inventory, and `AdjustStockDto` |
| `AuthControllerTests.cs` | Controller registration/login/current-user behavior |
| `AuthServiceTests.cs` | Registration, duplicate email blocking, password hashing, inactive accounts, and login logic |
| `JwtServiceTests.cs` | JWT token generation, claims, issuer/audience, signature validation, and expiration |
| `CategoriesControllerTests.cs` & `CategoryServiceTests.cs` | Category CRUD, duplicate name conflict, referenced product delete protection |
| `ProductsControllerTests.cs` & `ProductServiceTests.cs` | Product CRUD, category checks, referenced product delete protection |
| `ProductDiscoveryTests.cs` | Keyword search, category/price filtering, invalid price range rejection, sorting, and pagination |
| `CartControllerTests.cs` | User-scoped cart creation, add/accumulate, stock validation, update, remove, clear, ownership |
| `InventoryControllerTests.cs` | Inventory listing, keyword search, lookup by ID/ProductId, increase/decrease, below-zero rejection, low-stock & out-of-stock boundaries |
| `DashboardControllerTests.cs` | Empty-DB KPI totals, excluded cancelled sales, non-multiplied category stock & product-wise LINQ aggregations |
| `OrdersControllerTests.cs` | Transactional order placement, `DeliveryAddress`, historical `UnitPrice`, `DbUpdateException` rollback, cancellation & stock restoration |
| `PaymentsControllerTests.cs` | Server-derived order amount, cancelled-order blocking, duplicate prevention, simulated status transitions (`Completed`/`Failed`), ownership checks |
| `RoleAuthorizationTests.cs` | `WebApplicationFactory<Program>` Admin vs Customer HTTP `401`/`403`/`200`/`201` enforcement across Categories, Products, Inventory & Dashboard |
| `ApiIntegrationTests.cs` | Full HTTP pipeline via `WebApplicationFactory<Program>`: expired/tampered/malformed JWT `401`, inactive login `403`, checkout insufficient stock `409`, duplicate payment `409`, cross-user isolation `404`, global `IExceptionHandler` `500` `ProblemDetails` |

> **Important Distinction:** Direct controller method tests verify controller logic and EF Core persistence in isolation, whereas `ApiIntegrationTests` and `RoleAuthorizationTests` (`WebApplicationFactory<Program>`) verify the complete ASP.NET Core HTTP middleware, JWT authentication, role-based authorization filters, and global exception handling pipeline.

### Run Backend Tests & Coverlet Code Coverage

```powershell
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults
```

Verified Coverlet coverage (Day 7 baseline): `77.0%` line coverage and `55.51%` branch coverage overall for `ECommerce.API` (with `90%–100%` line coverage across core controllers and `GlobalExceptionHandler`).

---

## Frontend Testing (`Frontend/ecommerce-ui` — `30` files, `124` tests)

The Angular 21 frontend uses **Vitest** (`vitest ^4.0.8`) via `@angular/build:unit-test`, `TestBed`, and `HttpTestingController`.

### Test Coverage Scope

- **Core:** `app.spec.ts`, `auth.guard.spec.ts`, `role.guard.spec.ts`, `auth.interceptor.spec.ts`, `token.service.spec.ts`, `auth.service.spec.ts`, `category.service.spec.ts`, `product.service.spec.ts`, `cart.service.spec.ts`, `order.service.spec.ts`, `payment.service.spec.ts`, `inventory.service.spec.ts`, `dashboard.service.spec.ts`
- **Shared & Features:** `navbar.component.spec.ts`, `home.component.spec.ts`, `login.component.spec.ts`, `register.component.spec.ts`, `categories.component.spec.ts`, `category-form.component.spec.ts`, `products.component.spec.ts`, `product-details.component.spec.ts`, `admin-products.component.spec.ts`, `product-form.component.spec.ts`, `cart.component.spec.ts`, `checkout.component.spec.ts`, `order-confirmation.component.spec.ts`, `my-orders.component.spec.ts`, `payment.component.spec.ts`, `admin-dashboard.component.spec.ts`, `inventory-management.component.spec.ts`

### Run Frontend Tests

```powershell
cd Frontend\ecommerce-ui
npx ng test --watch=false
```

*(Note: Running `npx ng test --watch=false --coverage` requires installing `@vitest/coverage-v8`, which is not currently added to `package.json`.)*
