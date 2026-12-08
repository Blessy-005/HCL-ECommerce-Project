# Project Architecture

## High-Level Architecture

The solution follows a decoupled 3-tier client-server architecture:

```text
+-----------------------+        HTTP / JSON (JWT)        +---------------------------+        EF Core 10        +----------------------+
|  Angular 21 SPA       | <-----------------------------> |  ASP.NET Core 10 Web API  | <----------------------> |  SQL Server Express  |
|  (localhost:4200)     |   dev: http://127.0.0.1:5006    |  (Controllers + EF Core)  |   Connection String      |  (ECommerceDB)       |
|  or Nginx (:80)       |   docker: /api reverse proxy    |  (:5006 dev / :8080 ctr)  |                          |  10 Relational Tables|
+-----------------------+                                 +---------------------------+                          +----------------------+
```

## Backend Architecture (`Backend/ECommerce.API`)

- **Presentation / Controllers (`Controllers/`):**
  - `AuthController`: Registration, login, `PasswordHasher<User>` hashing/verification, and JWT generation.
  - `CategoriesController`: Category browsing (authenticated) and Admin-only CRUD with duplicate/reference guards.
  - `ProductsController`: Product catalog browsing (authenticated) and Admin-only CRUD with category and reference validation.
  - `InventoryController`: Stock read endpoints (authenticated) and Admin-only stock creation/updates.
  - `CartController`: Per-user shopping cart lifecycle (`GetCart`, `AddItem`, `UpdateItem`, `RemoveItem`, `ClearCart`) with inventory stock checks.
  - `OrdersController`: Transactional order placement (`PlaceOrder`), user order history (`GetMyOrders`, `GetOrderById`), and pending order cancellation (`CancelOrder`) with atomic stock deduction and restoration.
  - `PaymentsController`: Simulated payment record creation (`CreatePayment`) and lookup (`GetPaymentByOrderId`).
- **Data Access (`Data/ECommerceDbContext.cs` & `Models/`):**
  - Database-first scaffolded EF Core 10 `DbContext` mapping all 10 SQL Server tables, constraints, and navigation properties.
- **DTOs (`DTOs/`):**
  - Separate request/response DTOs with DataAnnotations validation (`[Required]`, `[EmailAddress]`, `[Range]`, `[StringLength]`, `[RegularExpression]`) to prevent over-posting and enforce input rules.
- **Pipeline (`Program.cs`):**
  - Configurable CORS (`AngularClient` policy, defaulting to `http://localhost:4200`).
  - JSON `ReferenceHandler.IgnoreCycles`.
  - ProblemDetails exception handling in non-development environments.
  - JWT Bearer authentication (`ValidateIssuer`, `ValidateAudience`, `ValidateLifetime`, `ValidateIssuerSigningKey`, `ClockSkew = TimeSpan.Zero`).
  - Minimal health endpoint `GET /api/health/db`.

## Authentication & Authorization Flow

1. **Registration / Login:**
   - User submits credentials to `POST /api/auth/register` or `POST /api/auth/login`.
   - `AuthController` normalizes email (`Trim().ToLowerInvariant()`), assigns the `Customer` role on registration, and hashes/verifies passwords using `PasswordHasher<User>`.
   - On success, `AuthController` issues an HMAC-SHA256 signed JWT (2-hour expiry) containing `NameIdentifier` (userId), `Name`, `Email`, and `Role` claims.
2. **Client Storage & Request Interception:**
   - Angular `AuthService` stores the `AuthResponse` in `localStorage` under `ecommerce_user`.
   - Functional `authInterceptor` attaches `Authorization: Bearer <token>` to outgoing HTTP requests (and clears malformed storage entries automatically).
3. **Server Authorization Enforcement:**
   - All business controllers (`Categories`, `Products`, `Inventory`, `Cart`, `Orders`, `Payments`) are decorated with `[Authorize]`.
   - Write operations on Categories, Products, and Inventory require `[Authorize(Roles = "Admin")]`.
   - Cart, Order, and Payment endpoints extract `ClaimTypes.NameIdentifier` from the validated JWT and filter queries by `UserId`, ensuring users only access their own records.

## Concurrency & Business Rules

- **Atomic Stock Deduction (`OrdersController.PlaceOrder`):** Uses `BeginTransactionAsync()` and relational `ExecuteUpdateAsync` with `WHERE ProductId = @id AND StockQuantity >= @qty`. If any item fails, the transaction rolls back so partial stock deductions never persist.
- **Atomic Cancellation (`OrdersController.CancelOrder`):** Atomically transitions `Status` from `Pending` to `Cancelled` via `ExecuteUpdateAsync` before restoring stock quantities inside a database transaction.
- **Payment Integrity (`PaymentsController.CreatePayment`):** Computes `Amount` server-side from `order.TotalAmount`, rejects cancelled orders (`400 BadRequest`), and prevents duplicate payments (`409 Conflict` + DB `UNIQUE` constraint on `Payments.OrderId`).

## Frontend Architecture (`Frontend/ecommerce-ui`)

- **Core (`src/app/core/`):**
  - `interceptors/auth.interceptor.ts`: Attaches JWT Bearer token.
  - `services/`: `AuthService`, `ProductService`, `CartService`, `OrderService`, `PaymentService` reading `environment.apiUrl`.
  - `models/`: Strongly typed TypeScript interfaces matching backend DTOs.
- **Shared (`src/app/shared/components/`):**
  - `NavbarComponent`: Consistent navigation bar across all pages showing active route, logged-in user badge, and Login/Register/Logout actions.
- **Features (`src/app/features/`):**
  - `home`: Landing/account overview page.
  - `auth`: `LoginComponent` and `RegisterComponent` with Reactive Forms and inline field validation.
  - `products`: Product catalog with search, category filter, and Add to Cart feedback.
  - `cart`: Cart item quantity adjustments, item removal, clear cart, and checkout (`Place Order`).
  - `orders`: `OrderConfirmationComponent` and `MyOrdersComponent` with status badges, Pay Now, and Cancel Order.
  - `payments`: `PaymentComponent` for UPI, Card, and Cash on Delivery simulated payment record creation.
