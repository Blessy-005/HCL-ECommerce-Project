# Project Setup Guide

## Prerequisites

- **.NET SDK:** .NET 10 (`10.0.x`)
- **Node.js & npm:** Node 20.19+ / 22+ and npm
- **Database:** SQL Server Express (`.\SQLEXPRESS`)
- **Optional Tools:**
  - `dotnet-reportgenerator-globaltool` (for HTML/text code coverage reports)
  - `dotnet-sonarscanner` (for SonarQube analysis)
  - Docker Desktop (for containers and SonarQube Community Edition)

## 1. Database Setup

1. Open SSMS or `sqlcmd` and connect to `.\SQLEXPRESS`.
2. Run [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql) to create `ECommerceDB`, all 10 tables, constraints, and seed the `Admin` and `Customer` roles.

## 2. Backend Configuration & Startup

`Backend/ECommerce.API/appsettings.json` contains the local SQL Server Express connection string (`Server=.\SQLEXPRESS;Database=ECommerceDB;Trusted_Connection=True;TrustServerCertificate=True;`), while JWT secrets are stored securely outside source control via **.NET User Secrets** (`UserSecretsId` in `ECommerce.API.csproj`).

Configure User Secrets before running locally (never commit actual secrets):

```powershell
cd Backend\ECommerce.API
dotnet user-secrets set "Jwt:Key" "<YOUR_32_PLUS_CHAR_SECRET_KEY>"
dotnet user-secrets set "Jwt:Issuer" "ECommerce.API"
dotnet user-secrets set "Jwt:Audience" "ECommerce.Client"
```

Run the API:

```powershell
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj
```

Verify the API and database connection:
- URL: `http://127.0.0.1:5006`
- Health check: `GET http://127.0.0.1:5006/api/health/db`

## 3. Frontend Setup & Startup

```powershell
cd Frontend\ecommerce-ui
npm install
npm start
```

- Angular dev server runs at `http://localhost:4200`.
- Development environment ([environment.ts](../Frontend/ecommerce-ui/src/environments/environment.ts)) points to `http://127.0.0.1:5006/api`.
- Production builds ([environment.production.ts](../Frontend/ecommerce-ui/src/environments/environment.production.ts)) use relative `/api` for reverse-proxy deployments (such as Docker + Nginx).

## 4. Production Build Verification

```powershell
# Backend Release build
dotnet build .\ECommerce.slnx -c Release

# Frontend production build
cd Frontend\ecommerce-ui
npx ng build --configuration=production
```
