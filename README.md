# HCL Full-Stack E-Commerce Order Management System

A full-stack E-Commerce web application built with **ASP.NET Core 10 Web API**, **Entity Framework Core 10**, **SQL Server Express**, and **Angular 21** standalone components. Built across Days 1–8 for technical evaluation and live demonstration, featuring JWT authentication, Admin/Customer role-based authorization, global `ProblemDetails` exception handling, structured `ILogger` logging, atomic transaction-backed checkout and stock restoration, simulated payment lifecycle states, and an Admin Dashboard powered by Angular Signals.

---

## Project Objectives

- Build an end-to-end E-Commerce Order Management System cleanly separating Database, API, Application Services/Repositories, and Frontend layers.
- Enforce server-side data integrity, customer ownership boundaries, atomic stock deduction/restoration inside database transactions, and role-based access control.
- Achieve high confidence through automated xUnit + SQLite In-Memory + `WebApplicationFactory<Program>` backend tests, Vitest Angular tests, and live full-stack Customer/Admin verification.

---

## Technology Stack

- **Database:** Microsoft SQL Server Express (`.\SQLEXPRESS`, `ECommerceDB`)
- **Backend:** ASP.NET Core Web API (.NET 10), Entity Framework Core 10, JWT Bearer Authentication (`ClockSkew = Zero`), ASP.NET Core `PasswordHasher<User>`, `IExceptionHandler` (`ProblemDetails`), `ILogger`
- **Frontend:** Angular 21 (Standalone Components, Angular Signals, RxJS shared cart & search state, Reactive Forms with `FormArray`, Functional Interceptor & Route Guards)
- **Testing & Quality:**
  - Backend: xUnit (`277` tests), Moq, SQLite In-Memory, `WebApplicationFactory<Program>`, Coverlet (`77.7%` line / `57.39%` branch)
  - Frontend: Vitest (`30` test files, `124` tests) via `@angular/build:unit-test`
  - Quality & Containers: Docker, Docker Compose, Nginx, SonarQube Community Edition

---

## Architecture & Repository Structure

The application follows a decoupled 3-tier architecture:
`Angular 21 SPA (http://localhost:4200)` -> `ASP.NET Core 10 REST API (http://127.0.0.1:5006)` -> `EF Core 10` -> `SQL Server Express (ECommerceDB)`.

```text
HCL-ECommerce-Project/
├── Backend/
│   ├── ECommerce.API/
│   │   ├── Controllers/           # Auth, Categories, Products, Cart, Orders, Payments, Inventory, Dashboard
│   │   ├── Data/                  # ECommerceDbContext & DevelopmentDataSeeder
│   │   ├── DTOs/                  # Validated request/response contracts (no raw entities exposed)
│   │   ├── Middleware/            # GlobalExceptionHandler (IExceptionHandler + RFC 7807 ProblemDetails)
│   │   ├── Models/                # EF Core entity models matching ECommerceDB
│   │   ├── Repositories/          # Category, Product, and User data repositories
│   │   ├── Services/              # Auth, Jwt, Category, and Product business services
│   │   ├── appsettings.json       # Non-sensitive config template
│   │   ├── Dockerfile             # Multi-stage .NET 10 container build
│   │   └── Program.cs             # DI, JWT Bearer, CORS, ProblemDetails, OpenAPI & Health endpoint
│   └── ECommerce.Tests/           # 277 xUnit unit, validation, SQLite & WebApplicationFactory tests
├── Database/
│   ├── 01_Create_ECommerceDB.sql  # Full 10-table schema, PKs, FKs, constraints, indexes & seed roles
│   └── 02_..08_*.sql              # Incremental Day 2–Day 7 migrations, queries, and integrity audits
├── Documentation/
│   ├── screenshots/               # Verified UI captures (e.g., admin-dashboard.png)
│   ├── DAY2..DAY8_*.md            # Daily implementation, release & completion reports
│   ├── API_DOCUMENTATION.md       # Endpoint & payload reference
│   ├── DATABASE_DOCUMENTATION.md  # ERD, constraints, indexes & safe backup guide
│   ├── DEMO_SCENARIOS.md          # Evaluation walkthrough script
│   └── TESTING_GUIDE.md           # xUnit, Coverlet & Vitest commands
├── Frontend/ecommerce-ui/
│   ├── src/app/core/              # Guards (auth, role), AuthInterceptor, models & HTTP services
│   ├── src/app/features/          # Auth, Home, Products, Cart, Checkout, Orders, Payments, Admin views
│   ├── src/app/shared/            # Navbar, custom pipes, directives
│   └── Dockerfile                 # Production Angular build + Nginx runtime
├── docker-compose.yml             # Multi-container orchestration (API, Web, optional SQL Server profile)
├── .env.example                   # Environment variable template (no real secrets)
├── sonar-project.properties       # SonarQube configuration reference
└── ECommerce.slnx                 # .NET 10 solution file
```

---

## Prerequisites & Setup Instructions

- **.NET 10 SDK**
- **Node.js & npm** (for Angular CLI 21 / Vitest)
- **SQL Server Express** (`.\SQLEXPRESS`) + `sqlcmd` or SSMS
- **Git**

### 1. SQL Server Database Setup & Safe Backup

For a **fresh database**, execute the creation script:
```powershell
sqlcmd -S .\SQLEXPRESS -E -i .\Database\01_Create_ECommerceDB.sql -b
```

For an **existing database**, verify schema integrity, constraints, and indexes non-destructively:
```powershell
sqlcmd -S .\SQLEXPRESS -E -i .\Database\08_Day7_Database_Integrity_Audit.sql -b
```

**Safe Backup Procedure (run outside Git workspace, e.g. `C:\Backups`):**
```sql
BACKUP DATABASE ECommerceDB TO DISK = N'C:\Backups\ECommerceDB_PreDemo.bak' WITH INIT, STATS = 10;
RESTORE VERIFYONLY FROM DISK = N'C:\Backups\ECommerceDB_PreDemo.bak';
```

### 2. Backend Configuration (User Secrets & JWT) & Run

Configure local User Secrets inside `Backend/ECommerce.API` (never commit real keys or passwords):
```powershell
Push-Location .\Backend\ECommerce.API
dotnet user-secrets set "Jwt:Key" "<REPLACE_WITH_AT_LEAST_32_CHAR_SECRET_KEY>"
dotnet user-secrets set "Jwt:Issuer" "ECommerce.API"
dotnet user-secrets set "Jwt:Audience" "ECommerce.Client"
# Optional development seed user configuration:
dotnet user-secrets set "Seed:AdminEmail" "<ADMIN_EMAIL>"
dotnet user-secrets set "Seed:AdminPassword" "<STRONG_ADMIN_PASSWORD>"
Pop-Location
```

Run the API (`http://127.0.0.1:5006`):
```powershell
dotnet build .\ECommerce.slnx
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006
```
Health endpoint: `GET http://127.0.0.1:5006/api/health/db`

### 3. Angular Frontend Setup & Run

```powershell
Push-Location .\Frontend\ecommerce-ui
npm install
npx ng serve --port 4200
Pop-Location
```
Frontend URL: `http://localhost:4200`

---

## Key API Endpoints & Security Summary

- **Base API URL:** `http://127.0.0.1:5006/api`
- **Authentication:** `POST /api/auth/register` (assigns `Customer` role server-side), `POST /api/auth/login` (returns JWT with `NameIdentifier`, `Email`, `Role` claims, `ClockSkew = Zero`), `GET /api/auth/me`
- **Categories & Products:** `GET /api/categories`, `GET /api/products` (keyword search, category/price filters, sort, pagination); Admin-only `POST`/`PUT`/`DELETE`
- **Cart (`/api/cart`):** Customer-scoped `GET`, `POST /items`, `PUT /items/{id}`, `DELETE /items/{id}`, `DELETE` (validates stock limits)
- **Orders (`/api/orders`):** `POST` (validates `DeliveryAddress`, captures historical `UnitPrice`, deducts stock atomically in a transaction, clears cart), `GET`, `GET /{id}`, `PUT /{id}/cancel` (restores stock for `Pending` orders)
- **Payments (`/api/payments`):** `POST`, `GET /order/{orderId}`, `PUT /{id}/status` (`Completed` / `Failed` simulation)
- **Inventory & Admin Dashboard:** `GET /api/inventory/product/{productId}` (authenticated), Admin-only `GET /api/inventory`, `/low-stock`, `/out-of-stock`, `/replenishment`, `POST`, `PUT`, `/increase`, `/decrease`, `GET /api/dashboard/summary`, `GET /api/dashboard/sales-summary`

See [API Documentation](Documentation/API_DOCUMENTATION.md) for full details.

---

## Testing & Verification Commands

```powershell
# Backend build & 277 xUnit tests
dotnet build .\ECommerce.slnx --no-restore -p:UseSharedCompilation=false -m:1
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-restore --no-build

# Backend Coverlet code coverage (line/branch)
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults

# Frontend production build & 124 Vitest tests (30 files)
Push-Location .\Frontend\ecommerce-ui
npx ng build
npx ng test --watch=false
Pop-Location
```

---

## Sample Workflows, Screenshots & Demonstration

- **Verified UI Screenshot:** [Admin Dashboard](Documentation/screenshots/admin-dashboard.png) (live KPI cards, sales summary & clean responsive navbar)
- **Evaluation Walkthroughs:** See [Demonstration Scenarios](Documentation/DEMO_SCENARIOS.md) for step-by-step **Customer**, **Admin**, and **Security Negative-Case** demo scripts.

---

## Known Limitations

- **Simulated Payments:** Payment records operate in demo mode (`Pending` -> `Failed` / `Completed`) without connecting to an external payment gateway or charging real cards.
- **Frontend Coverage Plugin:** Vitest tests run via `@angular/build:unit-test` (`124/124` passed); generating percentage coverage reports requires installing `@vitest/coverage-v8`, which is omitted to keep dependencies minimal.
- **Database Provider Differences in Tests:** Automated EF Core integration tests use SQLite In-Memory so `ECommerceDB` is never modified during test runs; SQL Server native decimal `SUM` queries are additionally verified live against `.\SQLEXPRESS`.
