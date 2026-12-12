# HCL Full-Stack E-Commerce Project

A full-stack E-Commerce web application built with **ASP.NET Core 10 Web API**, **Entity Framework Core 10**, **SQL Server Express**, and **Angular 21** standalone components. Designed with role-based access control, JWT authentication, global `ProblemDetails` exception handling, structured `ILogger` logging, atomic inventory deduction/restoration, simulated payment lifecycle updates, and an Admin Dashboard with Angular Signals.

## Tech Stack

- **Backend:** ASP.NET Core Web API (.NET 10), Entity Framework Core 10, JWT Bearer Authentication, ASP.NET Core `PasswordHasher<User>`, `IExceptionHandler` (`ProblemDetails`), `ILogger`
- **Frontend:** Angular 21 (Standalone Components, Angular Signals, RxJS Reactive State, Reactive Forms with `FormArray`, Functional HTTP Interceptor & Route Guards)
- **Database:** SQL Server Express (`.\SQLEXPRESS`, `ECommerceDB`)
- **Testing:**
  - Backend: xUnit (`273` tests), SQLite In-Memory, Moq, `WebApplicationFactory<Program>`, Coverlet
  - Frontend: Vitest (`30` test files, `124` tests) via `@angular/build:unit-test`
- **Containerization & Quality:** Docker, Docker Compose, Nginx, SonarQube Community Edition

## Project Structure

```text
HCL-ECommerce-Project/
├── Backend/
│   ├── ECommerce.API/            # ASP.NET Core 10 Web API (Controllers, Middleware, Data, DTOs, Models, Services, Repositories)
│   └── ECommerce.Tests/          # xUnit unit & WebApplicationFactory integration tests
├── Database/
│   ├── 01_Create_ECommerceDB.sql # Schema, constraints, indexes, and initial Roles seed
│   └── 02_..08_*.sql             # Incremental Day 2–Day 7 migrations, queries, and integrity audits
├── Documentation/                # Day 2–Day 7 implementation guides, API, DB, Testing & Release docs
├── Frontend/
│   └── ecommerce-ui/             # Angular 21 standalone application + Nginx Dockerfile
├── docker-compose.yml            # Multi-container orchestration (API, Web, optional SQL Server profile)
├── .env.example                  # Template for Docker environment variables (no secrets)
├── sonar-project.properties      # SonarQube configuration reference
└── ECommerce.slnx                # .NET Solution file
```

## Quick Start

### 1. Backend API

Ensure `ECommerceDB` is created in SQL Server Express (`Database/01_Create_ECommerceDB.sql`) and JWT User Secrets are configured (`Jwt:Key`, `Jwt:Issuer`, `Jwt:Audience`).

```powershell
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006
```

API base URL: `http://127.0.0.1:5006`  
Health check: `GET http://127.0.0.1:5006/api/health/db`

### 2. Frontend Angular UI

```powershell
cd Frontend\ecommerce-ui
npm install
npm start
```

Angular dev server URL: `http://localhost:4200`

### 3. Run Tests & Coverage

```powershell
# Backend build & tests (273 tests)
dotnet build .\ECommerce.slnx
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

# Backend coverage report (Coverlet)
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults

# Frontend build & Vitest suite (30 files, 124 tests)
cd Frontend\ecommerce-ui
npx ng build
npx ng test --watch=false
```

## Documentation Index

- [Day 7 Final Release & Verification Report](Documentation/DAY7_FINAL_RELEASE_REPORT.md)
- [Day 6 Implementation Guide (Inventory & Admin Dashboard)](Documentation/DAY6_IMPLEMENTATION_GUIDE.md)
- [Day 5 Implementation Guide (Checkout, Simulated Payments & Orders)](Documentation/DAY5_IMPLEMENTATION_GUIDE.md)
- [Day 4 Implementation Guide (Product Discovery & RxJS Cart)](Documentation/DAY4_IMPLEMENTATION_GUIDE.md)
- [Day 3 Implementation Guide (Auth & RBAC)](Documentation/DAY3_IMPLEMENTATION_GUIDE.md)
- [Day 2 Implementation Guide (Categories & Products)](Documentation/DAY2_IMPLEMENTATION_GUIDE.md)
- [Project Setup Guide](Documentation/PROJECT_SETUP.md)
- [Project Architecture](Documentation/PROJECT_ARCHITECTURE.md)
- [Database Documentation](Documentation/DATABASE_DOCUMENTATION.md)
- [API Documentation](Documentation/API_DOCUMENTATION.md)
- [Testing Guide](Documentation/TESTING_GUIDE.md)
- [Docker Guide](Documentation/DOCKER_GUIDE.md)
- [SonarQube Guide](Documentation/SONARQUBE_GUIDE.md)

> **Note:** Payment functionality in this project is a **simulated payment record system** (`Pending` / `Failed` / `Completed` demo states). No real payment gateway or monetary transaction is performed.
