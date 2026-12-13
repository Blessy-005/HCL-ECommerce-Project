# Demonstration Scenarios & Evaluation Script

Use this step-by-step guide when demonstrating the full-stack E-Commerce Order Management System during technical reviews.

## Prerequisites Before Demo
1. Ensure SQL Server Express (`.\SQLEXPRESS`) is running with `ECommerceDB` populated.
2. Start the backend API:
   ```powershell
   dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006
   ```
3. Start the Angular frontend:
   ```powershell
   Push-Location .\Frontend\ecommerce-ui
   npx ng serve --port 4200
   Pop-Location
   ```
4. Verify API + DB health in browser or PowerShell:
   `GET http://127.0.0.1:5006/api/health/db` -> `"Database connected successfully!"`

---

## Scenario 1: Customer Journey (`http://localhost:4200`)
1. **Register & Login:** Open `/register`, create a Customer account (server enforces `Customer` role; password hashed via `PasswordHasher<User>`), or sign in at `/login`. Notice Admin links (`Dashboard`, `Inventory`, `Categories`, `Manage Products`) stay hidden.
2. **Product Discovery:** On `/products`, search by keyword (e.g., `Mouse`), filter by category/price range, sort by name/price, and paginate cleanly via backend LINQ queries.
3. **Product Details & Stock Awareness:** Click a product (`/products/:id`) to view live stock availability from `GET /api/inventory/product/{productId}`.
4. **Shopping Cart:** Add the product, adjust quantities on `/cart` (`+` / `-`), observe live `Subtotal` and `Total`, test removing an item or clearing the cart, then re-add an item and click `Proceed to Checkout`.
5. **Reactive Checkout:** On `/checkout`, try submitting invalid/short address fields to show validation (`FormGroup` + dynamic `FormArray` address lines + custom validators), then submit a valid address -> creates `Pending` order (`POST /api/orders`), deducts inventory atomically, preserves historical `UnitPrice`, and clears the cart.
6. **Simulated Payment:** From `/order-confirmation/:id`, click `Proceed to Payment` (`/payment/:orderId`), select `UPI`, `Card`, or `CashOnDelivery`, create the simulated `Pending` record (`POST /api/payments`), and click `Simulate Payment Failure` / `Simulate Payment Success` (`PUT /api/payments/{id}/status`).
7. **Order History & Cancellation:** Open `/orders` (`My Orders`), inspect `DeliveryAddress` and `PaymentStatus`, view `/orders/:id`, and cancel an eligible `Pending` order -> verifies stock restoration back to `Inventory`.

---

## Scenario 2: Admin Journey (`http://localhost:4200`)
1. **Login as Admin:** Sign in with your configured seeded Admin credentials (from User Secrets).
2. **Categories & Products:** Navigate to `/admin/categories` and `/admin/products` to create, edit, activate/deactivate, and protect referenced items from unsafe deletion.
3. **Inventory Management (`/admin/inventory`):**
   - View product stock, `ReorderLevel`, `LastUpdated`, and `Normal` / `Low Stock` / `Out of Stock` status badges.
   - Switch between `All Inventory`, `Low Stock`, `Out of Stock`, and `Needs Replenishment` tabs.
   - Use `+ Increase` / `- Decrease` stock adjustments and confirm negative stock reductions are rejected.
4. **Admin Dashboard (`/admin/dashboard`):**
   - Demonstrate live KPI cards (`Total Sales`, `Completed Sales`, `Total Orders`, `Total Products`, `Total Customers`, `Available Stock Units`, `Low-Stock`, `Out-of-Stock`) powered by EF Core database-side aggregation and Angular Signals (`signal`, `computed`, `effect`), plus Product-Wise and Category Sales tables.

---

## Scenario 3: Security & Negative-Case Verification
- **Route Guard & Role Guard:** Manually browse to `/admin/dashboard` or `/admin/inventory` while signed in as a Customer -> Angular `roleGuard` redirects to `/`. Calling `/api/dashboard/summary` or `/api/inventory` directly with a Customer JWT returns `403 Forbidden`.
- **Expired / Tampered / Missing JWT:** Calling `/api/orders` without a valid signed JWT returns `401 Unauthorized`; expired local JWTs are also cleared by `TokenService` before route activation.
- **Cross-User Isolation:** Customer B requesting `/api/orders/{orderAId}` or `/api/payments/order/{orderAId}` receives `404 Not Found`.
- **SQL Read-Only Audit:** Run `sqlcmd -S .\SQLEXPRESS -E -i .\Database\08_Day7_Database_Integrity_Audit.sql -b` to prove `0` orphaned FKs and `0` financial/inventory mismatches.
