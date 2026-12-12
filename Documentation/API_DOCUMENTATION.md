# API Documentation

- **Local Base URL:** `http://127.0.0.1:5006`
- **Authentication:** Bearer JWT (`Authorization: Bearer <token>`)
- **Content Type:** `application/json`
- **Global Error Handling:** Unhandled server exceptions are caught by `GlobalExceptionHandler` (`IExceptionHandler`) and returned as RFC 7807 `application/problem+json` (`500 Internal Server Error`) with a `traceId` — never exposing stack traces or secrets.

---

## Health Endpoint

| Method | Route | Auth | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/health/db` | Public | Verifies database connectivity via `CanConnectAsync()` | `200 OK`, `500 Problem` |

---

## Authentication (`/api/auth`)

### `POST /api/auth/register` (Public)
Creates a `Customer` account (server-enforced role), hashes the password using `PasswordHasher<User>`, and returns a signed JWT.
- **Request Body:** `{ "fullName": "string (2..100)", "email": "string", "password": "string (min 8, upper/lower/digit)" }`
- **Responses:** `200 OK` (`AuthResponseDto`), `400 Bad Request`, `409 Conflict` (duplicate email)

### `POST /api/auth/login` (Public)
Authenticates a user and returns a signed JWT (2-hour expiry) with `Sub`, `Jti`, `NameIdentifier`, `Name`, `Email`, and `Role` claims.
- **Request Body:** `{ "email": "string", "password": "string" }`
- **Responses:** `200 OK` (`AuthResponseDto`), `400 Bad Request`, `401 Unauthorized`, `403 Forbidden` (inactive account)

### `GET /api/auth/me` (`[Authorize]`)
Returns the currently authenticated user's profile (`UserResponseDto`) without exposing `PasswordHash`.
- **Responses:** `200 OK` (`UserResponseDto`), `401 Unauthorized`, `404 Not Found`

---

## Categories (`/api/categories`) — `[Authorize]`

| Method | Route | Role | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/categories` | Any authenticated | Lists all categories (`CategoryResponseDto[]`) | `200 OK`, `401` |
| `GET` | `/api/categories/{id}` | Any authenticated | Gets category by ID (`CategoryResponseDto`) | `200 OK`, `400`, `401`, `404` |
| `POST` | `/api/categories` | `Admin` | Creates a category (`CreateCategoryDto`, blocks duplicate names) | `201 Created`, `400`, `401`, `403`, `409` |
| `PUT` | `/api/categories/{id}` | `Admin` | Updates a category (`UpdateCategoryDto`) | `204 No Content`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/categories/{id}` | `Admin` | Deletes category if no products reference it | `204 No Content`, `400`, `401`, `403`, `404`, `409` |

---

## Products (`/api/products`) — `[Authorize]`

| Method | Route | Role | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/products` | Any authenticated | Paginated discovery (`search`, `categoryId`, `minPrice`, `maxPrice`, `sortBy`, `sortOrder`, `pageNumber`, `pageSize` max `50`) returning `PagedProductResponseDto` | `200 OK`, `400`, `401` |
| `GET` | `/api/products/{id}` | Any authenticated | Gets product by ID (`ProductResponseDto` with `CategoryName`) | `200 OK`, `400`, `401`, `404` |
| `POST` | `/api/products` | `Admin` | Creates a product (`CreateProductDto`, `Price > 0`) | `201 Created`, `400`, `401`, `403` |
| `PUT` | `/api/products/{id}` | `Admin` | Updates a product (`UpdateProductDto`, `Price > 0`) | `204 No Content`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/products/{id}` | `Admin` | Deletes product if unreferenced by inventory, carts, or orders | `204 No Content`, `400`, `401`, `403`, `404`, `409` |

---

## Inventory (`/api/inventory`) — `[Authorize]`

| Method | Route | Role | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/inventory` | `Admin` | Lists all inventory with optional `search` query, `ReorderLevel`, `StockStatus`, and `NeedsReplenishment` | `200 OK`, `401`, `403` |
| `GET` | `/api/inventory/{id}` | `Admin` | Gets inventory record by `InventoryId` | `200 OK`, `400`, `401`, `403`, `404` |
| `GET` | `/api/inventory/product/{productId}` | Any authenticated | Gets live stock and reorder metadata for a product (used on Product Details) | `200 OK`, `400`, `401`, `404` |
| `GET` | `/api/inventory/low-stock` | `Admin` | Returns items where `StockQuantity > 0 && StockQuantity <= ReorderLevel` | `200 OK`, `401`, `403` |
| `GET` | `/api/inventory/out-of-stock` | `Admin` | Returns items where `StockQuantity == 0` | `200 OK`, `401`, `403` |
| `GET` | `/api/inventory/replenishment` | `Admin` | Returns items needing replenishment (`StockQuantity <= ReorderLevel`, lowest first) | `200 OK`, `401`, `403` |
| `POST` | `/api/inventory` | `Admin` | Creates inventory (`CreateInventoryDto`: `productId >= 1`, `stockQuantity >= 0`, `reorderLevel >= 0`) | `201 Created`, `400`, `401`, `403`, `404`, `409` |
| `PUT` | `/api/inventory/product/{productId}` | `Admin` | Sets `StockQuantity` and optional `ReorderLevel` (`UpdateInventoryDto`) | `200 OK`, `400`, `401`, `403`, `404` |
| `PUT` | `/api/inventory/product/{productId}/increase` | `Admin` | Increments stock safely (`AdjustStockDto`: `quantity >= 1`) | `200 OK`, `400`, `401`, `403`, `404` |
| `PUT` | `/api/inventory/product/{productId}/decrease` | `Admin` | Decrements stock safely; blocks reductions below zero (`AdjustStockDto`) | `200 OK`, `400`, `401`, `403`, `404` |

---

## Admin Dashboard (`/api/dashboard`) — `[Authorize(Roles = "Admin")]`

| Method | Route | Role | Description | Responses |
|---|---|---|---|---|
| `GET` | `/api/dashboard/summary` | `Admin` | Returns DB-aggregated KPI totals (`TotalSales`, `CompletedSales`, order counts, products, customers, stock, shortages) | `200 OK`, `401`, `403` |
| `GET` | `/api/dashboard/sales-summary` | `Admin` | Returns non-cancelled product-wise and category-wise sales/stock LINQ summaries (`SalesSummaryResponseDto`) | `200 OK`, `401`, `403` |

---

## Shopping Cart (`/api/cart`) — `[Authorize]` (User-Scoped)

| Method | Route | Description | Responses |
|---|---|---|---|
| `GET` | `/api/cart` | Gets or creates the current user's cart (`CartResponseDto`) | `200 OK`, `401` |
| `POST` | `/api/cart/items` | Adds/increments item (`AddCartItemDto`), validating active product and cumulative stock | `200 OK`, `400`, `401`, `404`, `409` |
| `PUT` | `/api/cart/items/{id}` | Updates item quantity (`UpdateCartItemDto`), validating ownership and stock | `200 OK`, `400`, `401`, `404`, `409` |
| `DELETE` | `/api/cart/items/{id}` | Removes a specific item owned by the current user | `200 OK`, `401`, `404` |
| `DELETE` | `/api/cart` | Clears all items in the current user's cart | `200 OK`, `401`, `404` |

---

## Orders (`/api/orders`) — `[Authorize]` (User-Scoped)

| Method | Route | Description | Responses |
|---|---|---|---|
| `POST` | `/api/orders` | Validates `{ deliveryAddress }` (10..500 chars), creates `Pending` order inside a DB transaction, captures historical `UnitPrice`, deducts stock atomically, and clears cart | `201 Created`, `400` (empty cart / invalid address), `401`, `409` (insufficient/missing stock) |
| `GET` | `/api/orders` | Lists current user's orders newest-first with `DeliveryAddress` and `PaymentStatus` (`OrderListItemDto[]`) | `200 OK`, `401` |
| `GET` | `/api/orders/{id}` | Gets order details and line items owned by current user (`OrderResponseDto`) | `200 OK`, `401`, `404` |
| `PUT` | `/api/orders/{id}/cancel` | Cancels a `Pending` order inside a DB transaction and restores inventory stock | `200 OK`, `400` (not Pending), `401`, `404`, `409` |

---

## Payments (`/api/payments`) — `[Authorize]` (User-Scoped, Simulated)

> **Simulation Notice:** Payment records operate strictly in demo/simulation mode (`Pending` -> `Failed` / `Completed`). No external payment gateway or monetary charge occurs.

| Method | Route | Description | Responses |
|---|---|---|---|
| `POST` | `/api/payments` | Creates simulated `Pending` payment for user's non-cancelled order (`PaymentMethod`: `UPI`, `Card`, or `CashOnDelivery`). `Amount` is derived strictly from `order.TotalAmount`. | `201 Created`, `400` (cancelled/already paid/invalid method), `401`, `404`, `409` (duplicate payment) |
| `GET` | `/api/payments/order/{orderId}` | Gets payment record for an order owned by the current user | `200 OK`, `401`, `404` |
| `PUT` | `/api/payments/{id}/status` | Updates simulated payment status (`Completed` or `Failed`); marks order `Completed` when simulated as `Completed` | `200 OK`, `400` (invalid status / cancelled order), `401`, `404`, `409` (already `Completed`) |
