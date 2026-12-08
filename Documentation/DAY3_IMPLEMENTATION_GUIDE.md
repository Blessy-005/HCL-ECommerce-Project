# Day 3 Implementation Guide – User Registration, Login, JWT & Role-Based Authorization

## 1. Users Table Schema & Constraints

Updated in [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql) and applied idempotently to `.\SQLEXPRESS` (`ECommerceDB`) via [04_Day3_Users_AccountStatus_Migration.sql](../Database/04_Day3_Users_AccountStatus_Migration.sql):

| Column | Data Type | Constraints |
|---|---|---|
| `UserId` | `INT IDENTITY(1,1)` | `PRIMARY KEY` |
| `FullName` | `NVARCHAR(100)` | `NOT NULL` |
| `Email` | `NVARCHAR(150)` | `NOT NULL`, `UNIQUE` (`UQ__Users__A9D105347E2E7E22`) |
| `PasswordHash` | `NVARCHAR(255)` | `NOT NULL` (PBKDF2 hash only) |
| `RoleId` | `INT` | `NOT NULL`, `FOREIGN KEY REFERENCES Roles(RoleId)` |
| `AccountStatus` | `NVARCHAR(20)` | `NOT NULL`, `DEFAULT ('Active')`, `CHECK (AccountStatus IN ('Active', 'Inactive'))` |
| `CreatedAt` | `DATETIME2` | `NOT NULL`, `DEFAULT SYSDATETIME()` |

## 2. Development Seed Accounts (Safe Credential Management)

[DevelopmentDataSeeder.cs](../Backend/ECommerce.API/Data/DevelopmentDataSeeder.cs) runs only in `Development` mode, ensures `Admin` and `Customer` roles exist, and idempotently seeds Admin and Customer accounts using `IPasswordHasher<User>` from configuration (`.NET User Secrets` or environment variables — never hardcoded in source control).

To inspect or rotate your local development seed credentials safely:

```powershell
dotnet user-secrets list --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet user-secrets set "Seed:AdminEmail" "<ADMIN_EMAIL>" --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet user-secrets set "Seed:AdminPassword" "<ADMIN_PASSWORD>" --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet user-secrets set "Seed:CustomerEmail" "<CUSTOMER_EMAIL>" --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet user-secrets set "Seed:CustomerPassword" "<CUSTOMER_PASSWORD>" --project .\Backend\ECommerce.API\ECommerce.API.csproj
```

## 3. Authentication APIs & DTOs

- **`POST /api/auth/register` (Public):**
  - Accepts `RegisterRequestDto` (`FullName`, `Email`, `Password` with uppercase + lowercase + digit complexity).
  - Normalizes email (`Trim().ToLowerInvariant()`), rejects duplicates (`409 Conflict`), hashes password via `IPasswordHasher<User>`, enforces `Customer` role server-side (`AccountStatus = "Active"`), and returns `AuthResponseDto` (no `PasswordHash`).
- **`POST /api/auth/login` (Public):**
  - Accepts `LoginRequestDto`, verifies `PasswordHasher<User>` hash (`401 Unauthorized` on bad email/password), blocks `Inactive` accounts (`403 Forbidden`), and returns signed JWT + `AuthResponseDto`.
- **`GET /api/auth/me` (`[Authorize]`):**
  - Returns safe `UserResponseDto` (`UserId`, `FullName`, `Email`, `Role`, `AccountStatus`, `CreatedAt`) without exposing `PasswordHash`.

## 4. Password Hashing, JWT Generation & Middleware

- **Password Hashing:** `IPasswordHasher<User>` (`PasswordHasher<User>` PBKDF2 with per-user salt) registered via DI in [Program.cs](../Backend/ECommerce.API/Program.cs).
- **JWT Generation (`IJwtService` / `JwtService`):**
  - Signs HMAC-SHA256 JWTs using `Jwt:Key` (minimum 32 bytes), `Jwt:Issuer`, `Jwt:Audience`, and `Jwt:ExpiryMinutes` (default `120`).
  - Claims included: `sub`, `jti`, `ClaimTypes.NameIdentifier`, `ClaimTypes.Name`, `ClaimTypes.Email`, `ClaimTypes.Role`.
- **JWT Middleware (`Program.cs`):**
  - `AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(...)` validates issuer, audience, lifetime, signing key, with `ClockSkew = TimeSpan.Zero`.
  - Middleware order: `app.UseCors("AngularClient")` -> `app.UseAuthentication()` -> `app.UseAuthorization()` -> `app.MapControllers()`.

## 5. Role-Based Authorization & Protected Endpoints

| Controller / Endpoint | Access Rule |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Public (`AllowAnonymous`) |
| `GET /api/auth/me` | Authenticated (`[Authorize]`) |
| `GET /api/categories`, `GET /api/categories/{id}` | Authenticated (`Admin` or `Customer`) |
| `POST`, `PUT`, `DELETE /api/categories/**` | `Admin` only (`[Authorize(Roles = "Admin")]`) |
| `GET /api/products`, `GET /api/products/{id}` | Authenticated (`Admin` or `Customer`) |
| `POST`, `PUT`, `DELETE /api/products/**` | `Admin` only (`[Authorize(Roles = "Admin")]`) |

## 6. Angular Authentication Architecture

- **`TokenService` ([token.service.ts](../Frontend/ecommerce-ui/src/app/core/services/token.service.ts)):** Centralizes `localStorage` JWT token & user storage (`saveToken`, `getToken`, `removeToken`, `hasToken`, `saveUser`, `getUser`, `clear`).
- **`AuthService` ([auth.service.ts](../Frontend/ecommerce-ui/src/app/core/services/auth.service.ts)):** Manages `BehaviorSubject<AuthResponse | null>` (`currentUser$`), `register()`, `login()`, `logout()`, `getCurrentUser()`, `isAuthenticated()`, `getUserRole()`.
- **`authInterceptor` ([auth.interceptor.ts](../Frontend/ecommerce-ui/src/app/core/interceptors/auth.interceptor.ts)):** Attaches `Authorization: Bearer <token>` on protected API calls, skips `/auth/login` and `/auth/register`, preserves existing `Authorization` headers, handles `401` (clears session & redirects to `/login`), and preserves `403` responses.
- **Route Guards:**
  - `authGuard` ([auth.guard.ts](../Frontend/ecommerce-ui/src/app/core/guards/auth.guard.ts)): Protects authenticated routes and preserves `returnUrl`.
  - `roleGuard` ([role.guard.ts](../Frontend/ecommerce-ui/src/app/core/guards/role.guard.ts)): Enforces `data: { roles: ['Admin'] }` on `/admin/**` routes.
- **Role-Based UI:**
  - `RegisterComponent`: includes `confirmPassword` mismatch validation, password complexity validation, success message, and redirect to `/products`.
  - `LoginComponent`: supports `returnUrl` and role-based portal redirect (`Admin` -> `/admin/products`, `Customer` -> `/products`).
  - `NavbarComponent` & `HomeComponent`: show Admin links only to `Admin`, Customer links to authenticated users, and Login/Register when logged out.

## 7. Automated Testing & Live Integration Results

- **Backend Tests (`dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-restore`):** **193 passed, 0 failed, 0 skipped** (includes xUnit + Moq `AuthServiceTests`, `JwtServiceTests`, `RoleAuthorizationTests`, `AuthControllerTests`, and Day 1–2 suites).
- **Frontend Tests (`npx ng test --watch=false`):** **23 test files passed, 82 tests passed, 0 failed** (includes Vitest specs for `TokenService`, `AuthService`, `authInterceptor`, `authGuard`, `roleGuard`, `RegisterComponent`, `LoginComponent`, and `NavbarComponent`).
- **Live SQL Server + .NET 10 API + Angular Verification:** Verified customer registration + PBKDF2 hash in `ECommerceDB`, duplicate email `409`, valid/invalid login (`200`/`401`), missing/invalid JWT `401`, Admin login & CRUD (`201`/`204`), Customer blocked from all 6 Admin endpoints (`403`), Inactive account blocked (`403`), and Angular routes serving `HTTP 200`.

## 8. Git Commit History (Day 3)

- `05c7564` – `feat(database): add AccountStatus column and constraints to Users table`
- `7afd746` – `feat(auth): implement AccountStatus, auth DTOs, UserRepository, JwtService, AuthService, and seeder`
- `b4a7533` – `test(auth): add AuthService, JwtService, and RoleAuthorization xUnit and Moq tests`
- `20f8c11` – `feat(frontend): add TokenService, route guards, role-based nav, and auth UI`
- `f14f406` – `test(frontend): add Vitest specs for TokenService, AuthService, interceptor, guards, and auth forms`

## 9. How to Run

```powershell
# 1. Database migration (if upgrading existing Day 1/2 DB)
sqlcmd -S ".\SQLEXPRESS" -E -C -b -i .\Database\04_Day3_Users_AccountStatus_Migration.sql

# 2. Backend API & Tests
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj

# 3. Frontend UI & Tests
cd Frontend\ecommerce-ui
npm start
npx ng test --watch=false
```

## 10. Remaining Issues

- None in Day 3 scope.
