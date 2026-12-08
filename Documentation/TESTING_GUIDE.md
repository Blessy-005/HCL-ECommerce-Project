# Testing Guide

## Backend Testing (`Backend/ECommerce.Tests`)

The backend test suite uses **xUnit**, **SQLite In-Memory** (relational EF Core provider supporting transactions and `ExecuteUpdateAsync`), and **`WebApplicationFactory<Program>`** for full HTTP pipeline verification.

### Test Files

| Test File | Scope |
|---|---|
| `DtoValidationTests.cs` | DataAnnotations validation on Login, Register, Product, Cart, Inventory, and Payment DTOs |
| `AuthControllerTests.cs` | Registration, duplicate email conflict, missing role error, password hashing, JWT claims |
| `CategoriesControllerTests.cs` | Category CRUD, duplicate name conflict, referenced product delete protection |
| `ProductsControllerTests.cs` | Product CRUD, category checks, referenced product delete protection |
| `CartControllerTests.cs` | User-scoped cart creation, add/increment, stock validation, update, remove, clear |
| `InventoryControllerTests.cs` | Inventory listing, lookup by product, creation, duplicate conflict, stock updates |
| `OrdersControllerTests.cs` | Transactional order placement, multi-item stock rollback, user ownership, cancellation & stock restoration |
| `PaymentsControllerTests.cs` | Server-derived order amount, cancelled-order blocking, duplicate payment prevention, ownership checks |
| `ApiIntegrationTests.cs` | Full HTTP pipeline via `WebApplicationFactory<Program>`: `401` unauthenticated, `403` Customer on Admin routes, CORS headers, end-to-end checkout & cancellation |

> **Important Distinction:** Direct controller method tests verify controller logic and EF Core persistence, whereas `ApiIntegrationTests` (`WebApplicationFactory<Program>`) verify the complete ASP.NET Core HTTP middleware, JWT authentication, role-based authorization filters, and model validation pipeline.

### Run Backend Tests

```powershell
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj
```

### Generate Backend Code Coverage (Coverlet + ReportGenerator)

1. Run tests with Coverlet Cobertura collector:

```powershell
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults
```

2. Generate HTML + TextSummary report (excluding OpenAPI source-generated boilerplate):

```powershell
reportgenerator `
  -reports:".\Backend\ECommerce.Tests\TestResults\*\coverage.cobertura.xml" `
  -targetdir:".\Backend\ECommerce.Tests\TestResults\CoverageReport" `
  -reporttypes:"Html;TextSummary" `
  -assemblyfilters:"+ECommerce.API" `
  -classfilters:"-*OpenApi*;-*Runtime.CompilerServices*"
```

3. Open `.\Backend\ECommerce.Tests\TestResults\CoverageReport\index.html` in a browser or read `Summary.txt`.

## Frontend Testing (`Frontend/ecommerce-ui`)

The Angular 21 frontend uses **Vitest** via `@angular/build:unit-test` and `HttpTestingController`.

### Test Coverage Scope

- `app.spec.ts`
- `core/interceptors/auth.interceptor.spec.ts`
- `core/services/*.spec.ts` (`auth`, `product`, `cart`, `order`, `payment`)
- `shared/components/navbar.component.spec.ts`
- `features/auth/{login,register}.component.spec.ts`
- `features/products/products.component.spec.ts`
- `features/cart/cart.component.spec.ts`
- `features/orders/my-orders.component.spec.ts`
- `features/payments/payment.component.spec.ts`

### Run Frontend Tests

```powershell
cd Frontend\ecommerce-ui
npx ng test --watch=false
```
