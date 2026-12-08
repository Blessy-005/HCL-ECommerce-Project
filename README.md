# HCL Full-Stack E-Commerce Project

A full-stack E-Commerce web application built with **ASP.NET Core 10 Web API**, **Entity Framework Core 10**, **SQL Server Express**, and **Angular 21** standalone components. Designed with role-based access control, JWT authentication, atomic inventory deduction/restoration, and simulated payment tracking.

## Tech Stack

- **Backend:** ASP.NET Core Web API (.NET 10), Entity Framework Core 10, JWT Bearer Authentication, ASP.NET Core `PasswordHasher<User>`
- **Frontend:** Angular 21 (Standalone Components, Signals, Reactive Forms, Functional HTTP Interceptor)
- **Database:** SQL Server Express (`.\SQLEXPRESS`, `ECommerceDB`)
- **Testing:**
  - Backend: xUnit, SQLite In-Memory, `WebApplicationFactory<Program>`, Coverlet, ReportGenerator
  - Frontend: Vitest via `@angular/build:unit-test`
- **Containerization & Quality:** Docker, Docker Compose, Nginx, SonarQube Community Edition

## Project Structure

```text
HCL-ECommerce-Project/
├── Backend/
│   ├── ECommerce.API/            # ASP.NET Core 10 Web API (Controllers, Data, DTOs, Models, Dockerfile)
│   └── ECommerce.Tests/          # xUnit unit & integration tests (SQLite In-Memory + WebApplicationFactory)
├── Database/
│   └── 01_Create_ECommerceDB.sql # Schema, constraints, indexes, and initial Roles seed
├── Documentation/                # Detailed setup, architecture, API, DB, testing, Docker & SonarQube guides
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
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj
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
# Backend tests
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

# Backend coverage report
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --collect:"XPlat Code Coverage" --results-directory .\Backend\ECommerce.Tests\TestResults

# Frontend tests
cd Frontend\ecommerce-ui
npx ng test --watch=false
```

## Documentation Index

- [Day 3 Implementation Guide (Auth & RBAC)](Documentation/DAY3_IMPLEMENTATION_GUIDE.md)
- [Day 2 Implementation Guide (Categories & Products)](Documentation/DAY2_IMPLEMENTATION_GUIDE.md)
- [Project Setup Guide](Documentation/PROJECT_SETUP.md)
- [Project Architecture](Documentation/PROJECT_ARCHITECTURE.md)
- [Database Documentation](Documentation/DATABASE_DOCUMENTATION.md)
- [API Documentation](Documentation/API_DOCUMENTATION.md)
- [Testing Guide](Documentation/TESTING_GUIDE.md)
- [Docker Guide](Documentation/DOCKER_GUIDE.md)
- [SonarQube Guide](Documentation/SONARQUBE_GUIDE.md)

> **Note:** Payment functionality in this project is a **simulated payment record system** (`Pending` status). No real payment gateway or monetary transaction is performed.
