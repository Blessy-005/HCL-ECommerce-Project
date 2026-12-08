# Day 2 Implementation Guide – Category & Product Management

## 1. SQL Tables & Relationships

- **One-to-Many Relationship:** `Categories (1) ──────< Products (Many)` via `Products.CategoryId -> Categories.CategoryId` (`FK_Products_Categories`, `ON DELETE NO ACTION` / EF Core `DeleteBehavior.ClientSetNull`).
- **Schema Scripts:**
  - [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql): Full initial schema including `IsActive` defaults and `Price > 0` constraint.
  - [02_Day2_Category_Product_Migration.sql](../Database/02_Day2_Category_Product_Migration.sql): Idempotent migration applied to existing `.\SQLEXPRESS` (`ECommerceDB`) adding `IsActive` (`BIT NOT NULL DEFAULT 1`) to `Categories` and `Products` and enforcing `CK_Products_Price_Positive CHECK (Price > 0)` without altering existing rows.
  - [03_Day2_CRUD_And_Join_Queries.sql](../Database/03_Day2_CRUD_And_Join_Queries.sql): Executable `INSERT`, `SELECT`, `UPDATE`, `DELETE`, `INNER JOIN`, `LEFT JOIN`, and negative constraint verification suite.

## 2. SQL Constraints Implemented

| Table | Column | Constraint |
|---|---|---|
| `Categories` | `CategoryId` | `PRIMARY KEY IDENTITY(1,1)` |
| `Categories` | `CategoryName` | `NVARCHAR(100) NOT NULL UNIQUE` |
| `Categories` | `Description` | `NVARCHAR(500) NULL` |
| `Categories` | `IsActive` | `BIT NOT NULL DEFAULT (1)` |
| `Products` | `ProductId` | `PRIMARY KEY IDENTITY(1,1)` |
| `Products` | `ProductName` | `NVARCHAR(150) NOT NULL` |
| `Products` | `Description` | `NVARCHAR(1000) NULL` |
| `Products` | `Price` | `DECIMAL(10,2) NOT NULL CHECK (Price > 0)` |
| `Products` | `CategoryId` | `INT NOT NULL FOREIGN KEY REFERENCES Categories(CategoryId)` |
| `Products` | `IsActive` | `BIT NOT NULL DEFAULT (1)` |

## 3. SQL CRUD & JOIN Queries

Verified in [03_Day2_CRUD_And_Join_Queries.sql](../Database/03_Day2_CRUD_And_Join_Queries.sql) against `.\SQLEXPRESS` (`ECommerceDB`):
- **CRUD:** Insert categories & products, select all, update category/product details, delete unreferenced products & empty categories.
- **INNER JOIN:** Retrieves products joined with their assigned category details.
- **LEFT JOIN:** Retrieves all categories including categories with zero products (`NULL` product columns).
- **Negative Constraint Verification:** Confirmed SQL Server rejects duplicate `CategoryName` (`UNIQUE`), `Price <= 0` (`CHECK`), invalid `CategoryId` (`FOREIGN KEY`), deleting a category with products (`REFERENCE` constraint), and `NULL` `ProductName` (`NOT NULL`).

## 4. Backend Architecture

Refactored Category and Product modules into a clean layered architecture:

```text
Controller (CategoriesController / ProductsController)
   └── Service Layer (ICategoryService / IProductService)
         └── Repository Layer (ICategoryRepository / IProductRepository)
               └── EF Core DbContext (ECommerceDbContext) -> SQL Server Express
```

Registered via `AddScoped` in [Program.cs](../Backend/ECommerce.API/Program.cs).

## 5. API Endpoints

### Categories (`/api/categories`, `[Authorize]`)
- `GET /api/categories` – `200 OK` (`CategoryResponseDto[]`)
- `GET /api/categories/{id}` – `200 OK`, `400 Bad Request`, `404 Not Found`
- `POST /api/categories` (`Admin`) – `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `409 Conflict`
- `PUT /api/categories/{id}` (`Admin`) – `204 No Content`, `400`, `401`, `403`, `404`, `409`
- `DELETE /api/categories/{id}` (`Admin`) – `204 No Content`, `400`, `401`, `403`, `404`, `409`

### Products (`/api/products`, `[Authorize]`)
- `GET /api/products` – `200 OK` (`ProductResponseDto[]` with `CategoryName`)
- `GET /api/products/{id}` – `200 OK`, `400 Bad Request`, `404 Not Found`
- `POST /api/products` (`Admin`) – `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`
- `PUT /api/products/{id}` (`Admin`) – `204 No Content`, `400`, `401`, `403`, `404`
- `DELETE /api/products/{id}` (`Admin`) – `204 No Content`, `400`, `401`, `403`, `404`, `409`

## 6. DTOs Implemented

- **Categories:** `CreateCategoryDto`, `UpdateCategoryDto`, `CategoryResponseDto`
- **Products:** `CreateProductDto`, `UpdateProductDto`, `ProductResponseDto` (includes `CategoryName` and `CategorySummaryDto`)

## 7. Service & Repository Responsibilities

- **Repositories (`ICategoryRepository`, `IProductRepository`):** Encapsulate EF Core `AsNoTracking()` reads, `Include(p => p.Category)` joins, uniqueness/reference checks, and persistence (`AddAsync`, `UpdateAsync`, `DeleteAsync`).
- **Services (`ICategoryService`, `IProductService`):** Enforce business rules (trimmed non-empty names, length limits, `Price > 0`, duplicate category conflict, valid `CategoryId`, delete reference protection) and return `ServiceResult<T>`.

## 8. Backend Unit Test Coverage Summary

- **xUnit + Moq Service Tests:**
  - [CategoryServiceTests.cs](../Backend/ECommerce.Tests/CategoryServiceTests.cs) (14 test cases mocking `ICategoryRepository`)
  - [ProductServiceTests.cs](../Backend/ECommerce.Tests/ProductServiceTests.cs) (18 test cases mocking `IProductRepository` and `ICategoryRepository`)
- **Controller, DTO & HTTP Integration Tests:**
  - `DtoValidationTests`, `CategoriesControllerTests`, `ProductsControllerTests`, `AuthControllerTests`, `CartControllerTests`, `InventoryControllerTests`, `OrdersControllerTests`, `PaymentsControllerTests`, `ApiIntegrationTests`
- **Verified Backend Result:** **162 passed, 0 failed, 0 skipped** (`dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-restore`).

## 9. Angular Components, Services, Directives & Pipes

- **Services & Models:** `CategoryService` (`category.model.ts`), expanded `ProductService` (`product.model.ts`)
- **Components:**
  - `CategoriesComponent` (`/admin/categories`) & reusable `CategoryFormComponent`
  - `AdminProductsComponent` (`/admin/products`)
  - `ProductFormComponent` (`/admin/products/new`, `/admin/products/edit/:id`)
  - `ProductDetailsComponent` (`/products/:id`)
  - Updated `ProductsComponent` (`/products`) & `NavbarComponent`
- **Reusable Angular Fundamentals:**
  - Attribute directive: `StatusHighlightDirective` (`[appStatusHighlight]`)
  - Custom pipes: `ActiveStatusPipe` (`activeStatus`), `TruncatePipe` (`truncate`)
  - Reactive Forms (`FormGroup` / `FormControl`), Signals, RxJS Observables, DI, Standalone imports, Routing

## 10. Frontend Test Coverage Summary

- **Framework:** Vitest (`@angular/build:unit-test`) + `HttpTestingController`
- **Day 2 Specs Added:** `category.service.spec.ts`, expanded `product.service.spec.ts`, `category-form.component.spec.ts`, `categories.component.spec.ts`, `admin-products.component.spec.ts`, `product-form.component.spec.ts`, `product-details.component.spec.ts`
- **Verified Frontend Result:** **20 test files passed, 66 tests passed, 0 failed** (`npx ng test --watch=false`).

## 11. Integration Verification

Verified live against `.\SQLEXPRESS` (`ECommerceDB`), `http://127.0.0.1:5006` (.NET 10 API), and `http://localhost:4200` (Angular dev server):
- `GET /api/health/db` returned `200 OK`
- Verified existing SQL Server records (`Electronics` category and `Wireless Mouse` product)
- Exercised full Admin Category & Product CRUD (`POST`, `GET`, `PUT`, `DELETE`) persisted in SQL Server
- Confirmed `409 Conflict` for duplicate category name and deleting a category with assigned products
- Confirmed `400 BadRequest` for nonexistent `CategoryId`
- Confirmed CORS `Access-Control-Allow-Origin: http://localhost:4200` and Angular routes returning `HTTP 200`

## 12. Git Commit History (Feature-Based)

- `c4e0274` – `feat(database): add IsActive, Price > 0 constraint, and Day 2 CRUD/JOIN scripts`
- `4534f19` – `feat(backend): add Category and Product IsActive, DTOs, repositories, services, and DI`
- `92f9e9b` – `test(backend): add CategoryService and ProductService xUnit and Moq unit tests`
- `2077dfc` – `feat(frontend): add Category and Product management UI, services, directives, and pipes`
- `54530cf` – `test(frontend): add Vitest tests for Category and Product services and components`
- Documentation commit added immediately following integration verification.

## 13. Completed Features & Commands

All Day 2 Database, Backend, Backend Testing, Frontend, Frontend Testing, Integration, Documentation, and Git tasks are completed.

```powershell
# Database migration & CRUD/JOIN verification
sqlcmd -S ".\SQLEXPRESS" -E -C -b -i .\Database\02_Day2_Category_Product_Migration.sql
sqlcmd -S ".\SQLEXPRESS" -E -C -b -i .\Database\03_Day2_CRUD_And_Join_Queries.sql

# Backend API & tests
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

# Frontend UI & tests
cd Frontend\ecommerce-ui
npm start
npx ng test --watch=false
```

## 14. Remaining Issues

- None in Day 2 Category and Product Management scope (`npm audit` registry lookup still encounters local TLS certificate verification error `unable to verify the first certificate` in this environment).
