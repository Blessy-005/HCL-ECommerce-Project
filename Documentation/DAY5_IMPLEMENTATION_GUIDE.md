# Day 5 Implementation Guide – Checkout, Order Placement, Payments & Order Management

## 1. SQL Server Schema, Constraints & ACID Transactions

Implemented and executed against `.\SQLEXPRESS` (`ECommerceDB`) via [06_Day5_Order_Payment_Schema_And_Transactions.sql](../Database/06_Day5_Order_Payment_Schema_And_Transactions.sql) and reflected in [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql):

### Verified Tables & Constraints
- **`Orders`:**
  - `OrderId INT IDENTITY(1,1)` Primary Key
  - `UserId INT NOT NULL` Foreign Key referencing `Users(UserId)`
  - `OrderDate DATETIME2`, `TotalAmount DECIMAL(10,2)`, `Status NVARCHAR(30)`
  - Added safely without dropping existing orders: `DeliveryAddress NVARCHAR(500) NOT NULL CONSTRAINT DF_Orders_DeliveryAddress DEFAULT (N'Address not provided')`
- **`OrderItems`:**
  - `OrderItemId INT IDENTITY(1,1)` Primary Key
  - `OrderId INT NOT NULL` Foreign Key referencing `Orders(OrderId)`
  - `ProductId INT NOT NULL` Foreign Key referencing `Products(ProductId)`
  - `Quantity INT` and `UnitPrice DECIMAL(10,2)` (stores historical product price at checkout time)
- **`Payments`:**
  - `PaymentId INT IDENTITY(1,1)` Primary Key
  - `OrderId INT NOT NULL` Foreign Key referencing `Orders(OrderId)`
  - `PaymentMethod`, `Amount DECIMAL(10,2)`, `PaymentStatus`
- **Existing Data Preserved:** All `5` pre-existing `Orders` rows remained intact after adding `DeliveryAddress`.

### ACID Transaction Properties Demonstrated
- **Atomicity:** Order creation, `OrderItems` insertion, `Inventory` deduction, and `CartItems` clearing execute inside a single transaction; any failure rolls back all changes (`BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`).
- **Consistency:** Constraints (`CHECK`, `FOREIGN KEY`, `NOT NULL`) and server-side total/price calculations keep database state valid.
- **Isolation:** Concurrent checkout and stock deduction operations are isolated until commit.
- **Durability:** Committed orders, order items, inventory deductions, and simulated payment updates persist safely in SQL Server.

---

## 2. Backend APIs, Transactions & Simulated Payment Flow

### Checkout & Order Management ([OrdersController.cs](../Backend/ECommerce.API/Controllers/OrdersController.cs))
- **`POST /api/orders`** ([PlaceOrderRequestDto.cs](../Backend/ECommerce.API/DTOs/Orders/PlaceOrderRequestDto.cs)):
  - Accepts `{ deliveryAddress }`, trims whitespace, and validates 10–500 character length.
  - Reads the authenticated customer's cart from the database (`ClaimTypes.NameIdentifier`), rejecting empty carts (`400 Bad Request`).
  - Validates positive quantities, active products (`IsActive`), configured inventory, and sufficient `StockQuantity`.
  - Captures each product's current price into `OrderItem.UnitPrice` (preserving historical order pricing even if `Product.Price` changes later) and calculates `TotalAmount` strictly on the server.
  - Wraps order insertion, order items, stock deduction, and cart clearing in a single EF Core transaction (`BeginTransactionAsync` -> `CommitAsync` / `RollbackAsync`).
  - Returns [OrderResponseDto.cs](../Backend/ECommerce.API/DTOs/Orders/OrderResponseDto.cs) including `DeliveryAddress` and `PaymentStatus`.
- **`GET /api/orders`** & **`GET /api/orders/{id}`**:
  - Returns only orders owned by the authenticated customer (`o.UserId == currentUserId`), including `DeliveryAddress`, `PaymentStatus`, `OrderDate`, `TotalAmount`, and itemized `UnitPrice`/`Subtotal` ([OrderListItemDto.cs](../Backend/ECommerce.API/DTOs/Orders/OrderListItemDto.cs), [OrderItemResponseDto.cs](../Backend/ECommerce.API/DTOs/Orders/OrderItemResponseDto.cs)).
- **`PUT /api/orders/{id}/cancel`**:
  - Enforces ownership and restricts cancellation to `Pending` orders; restores deducted inventory quantities inside a database transaction.

### Simulated Demo Payment Workflow ([PaymentsController.cs](../Backend/ECommerce.API/Controllers/PaymentsController.cs))
- **`POST /api/payments`** ([CreatePaymentDto.cs](../Backend/ECommerce.API/DTOs/Payments/CreatePaymentDto.cs)):
  - Verifies the order belongs to the signed-in user and is not cancelled.
  - Derives `Amount` directly from `Order.TotalAmount` (ignores any client-supplied amount), validates allowed methods (`UPI`, `Card`, `CashOnDelivery`), prevents duplicate active/completed payments (`409 Conflict`), and creates a simulated `Pending` payment record.
- **`GET /api/payments/order/{orderId}`**:
  - Retrieves the customer's payment record for a given order.
- **`PUT /api/payments/{id}/status`** ([UpdatePaymentStatusDto.cs](../Backend/ECommerce.API/DTOs/Payments/UpdatePaymentStatusDto.cs)):
  - Simulates payment completion (`Completed`) or failure (`Failed`) inside a transaction:
    - Marks the payment `Completed` and updates `Order.Status = "Completed"` when simulated as succeeded.
    - Marks the payment `Failed` on failure simulation so the customer can retry.
    - Rejects already-completed payments (`409 Conflict`), cancelled orders (`400 Bad Request`), and non-owner requests (`404 Not Found`).
  - *Note:* Clearly labelled as a demo simulation — no real payment gateway or financial charge occurs.

---

## 3. Angular Frontend – Reactive Checkout, Payment Simulation & Order UI

- **Reactive Checkout ([checkout.component.ts](../Frontend/ecommerce-ui/src/app/features/orders/checkout.component.ts), route `/checkout`):**
  - Uses Reactive Forms with `FormGroup`, `FormControl`, and `FormArray` (`addressLines` for adding/removing street address lines dynamically), alongside `city`, `state`, and `postalCode`.
  - Applies built-in validators (`Validators.required`, `minLength`, `maxLength`) and custom validators (`noWhitespaceOnlyValidator`, `postalCodeValidator`, `combinedAddressLengthValidator`).
  - Displays live cart review (items, unit prices, subtotals, total) and submits `{ deliveryAddress }` via [order.service.ts](../Frontend/ecommerce-ui/src/app/core/services/order.service.ts), refreshing shared `CartService` state upon order placement.
- **Cart Integration ([cart.component.ts](../Frontend/ecommerce-ui/src/app/features/cart/cart.component.ts)):**
  - `Proceed to Checkout` routes cleanly to `/checkout`.
- **Order Confirmation & Details ([order-confirmation.component.ts](../Frontend/ecommerce-ui/src/app/features/orders/order-confirmation.component.ts)):**
  - Mapped to both `/order-confirmation/:id` and `/orders/:id` in [app.routes.ts](../Frontend/ecommerce-ui/src/app/app.routes.ts).
  - Displays `Status`, `PaymentStatus`, `DeliveryAddress`, itemized `UnitPrice`/`Subtotal`/`TotalAmount`, `Proceed to Payment` for unpaid orders, and inline `Cancel Order` with confirmation for eligible `Pending` orders.
- **Simulated Payment Screen ([payment.component.ts](../Frontend/ecommerce-ui/src/app/features/payments/payment.component.ts), route `/payment/:orderId`):**
  - Displays a prominent demo-only banner, checks existing payment state on init, creates simulated payments (`UPI`, `Card`, `CashOnDelivery`), and provides `Simulate Payment Failure` and `Simulate Payment Success` controls backed by [payment.service.ts](../Frontend/ecommerce-ui/src/app/core/services/payment.service.ts).
- **My Orders ([my-orders.component.ts](../Frontend/ecommerce-ui/src/app/features/orders/my-orders.component.ts), route `/orders`):**
  - Lists order history with `DeliveryAddress`, `PaymentStatus`, `View Details`, `Pay Now`, and `Cancel Order`.

---

## 4. Verification Summary

- **Backend Build:** `dotnet build .\ECommerce.slnx --no-restore -p:UseSharedCompilation=false -m:1` -> `0 Warning(s), 0 Error(s)`.
- **Backend Automated Tests (`xUnit` + SQLite In-Memory + `Moq` + `WebApplicationFactory`):** **245 passed, 0 failed, 0 skipped** (includes [OrdersControllerTests.cs](../Backend/ECommerce.Tests/OrdersControllerTests.cs), [PaymentsControllerTests.cs](../Backend/ECommerce.Tests/PaymentsControllerTests.cs), and [ApiIntegrationTests.cs](../Backend/ECommerce.Tests/ApiIntegrationTests.cs) with real `DbUpdateException` transaction rollback via `FailingOrderSaveDbContext` and historical price verification).
- **Frontend Production Build:** `npx ng build` -> `0` errors in `Frontend/ecommerce-ui`.
- **Frontend Automated Tests (`Vitest` + Angular TestBed):** **25 test files passed, 106 tests passed, 0 failed** (covers [checkout.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/orders/checkout.component.spec.ts), [order-confirmation.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/orders/order-confirmation.component.spec.ts), [my-orders.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/orders/my-orders.component.spec.ts), [payment.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/payments/payment.component.spec.ts), [order.service.spec.ts](../Frontend/ecommerce-ui/src/app/core/services/order.service.spec.ts), [payment.service.spec.ts](../Frontend/ecommerce-ui/src/app/core/services/payment.service.spec.ts), and [cart.component.spec.ts](../Frontend/ecommerce-ui/src/app/features/cart/cart.component.spec.ts)).
- **Live SQL + API Integration (`verify_day5_e2e.ps1`):** Verified live against `.\SQLEXPRESS` and ASP.NET Core (`http://127.0.0.1:5006`): empty cart rejection (`400`), invalid address rejection (`400`), transactional stock deduction, historical `UnitPrice` preservation (`599` preserved after product edit to `699`), cross-user isolation (`404`), simulated payment `Failed` -> `Completed` lifecycle, post-payment cancel lock, order cancellation stock restoration, and clean DB teardown.
- **Live Browser E2E Verification (`http://localhost:4200` + `http://127.0.0.1:5006` + `.\SQLEXPRESS`):** Verified registration, cart-to-checkout flow, Reactive Forms validation messages, dynamic `FormArray` address line addition, simulated `UPI` payment creation -> `Failed` -> `Completed` transitions, `/orders/:id` completed state (no cancel button), 2nd order creation & inline cancellation on `/orders`, zero browser console errors, zero failed HTTP requests, and full cleanup of temporary browser test rows (`ECommerceDB` restored to `5` permanent orders, `2` permanent payments, and `Wireless Mouse` `StockQuantity = 73`).

---

## 5. Day 5 Local Feature Commits

- `5692c96` — `feat(sql): verify order and payment schema`
- `0301606` — `feat(orders): implement delivery address in checkout`
- `8cef26c` — `feat(payments): implement simulated payment status updates`
- `72c0023` — `feat(orders): strengthen transactional checkout workflow`
- `0ac631d` — `test(backend): add order creation and rollback tests`
- `986c7b7` — `feat(frontend): implement reactive checkout form`
- `ff03128` — `feat(frontend): improve order details, cancellation, and payment simulation`
- `604c92c` — `test(frontend): add checkout and order service tests`

---

## 6. Commands to Run & Verify

```powershell
# 1. Verify / Apply Day 5 SQL Schema & ACID Demo
sqlcmd -S .\SQLEXPRESS -E -i .\Database\06_Day5_Order_Payment_Schema_And_Transactions.sql -b

# 2. Build & Test Backend (.NET 10)
dotnet build .\ECommerce.slnx --no-restore -p:UseSharedCompilation=false -m:1
dotnet test .\Backend\ECommerce.Tests\ECommerce.Tests.csproj --no-restore --no-build

# 3. Run Backend API
dotnet run --project .\Backend\ECommerce.API\ECommerce.API.csproj --urls http://127.0.0.1:5006

# 4. Build, Test & Serve Frontend (Angular 21 + Vitest)
Push-Location .\Frontend\ecommerce-ui
npx ng build
npx ng test --watch=false
npx ng serve --port 4200
Pop-Location
```
