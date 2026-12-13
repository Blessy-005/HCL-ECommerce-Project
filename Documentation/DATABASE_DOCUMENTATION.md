# Database Documentation

## Overview

- **Database Engine:** SQL Server Express (`.\SQLEXPRESS`)
- **Database Name:** `ECommerceDB`
- **Base Schema Script:** [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql)
- **Incremental Day 2–Day 7 Scripts:** `Database/02_Day2_*.sql` through [08_Day7_Database_Integrity_Audit.sql](../Database/08_Day7_Database_Integrity_Audit.sql)
- **ORM Mapping:** Entity Framework Core 10 Database-First (`ECommerceDbContext`)

## Entity-Relationship Diagram

```text
Roles (1) ──────< Users (1) ────── (1) Carts (1) ──────< CartItems >────── (1) Products
                    │                                                              │
                    │                                                              ├── (1) Inventory
                    ▼                                                              │
                  Orders (1) ──────< OrderItems >──────────────────────────────────┘
                    │
                    └── (0..1) Payments

Categories (1) ──────< Products
```

## Tables & Constraints

| Table | Primary Key | Unique Constraints | Foreign Keys | Key Check / Default Constraints |
|---|---|---|---|---|
| `Roles` | `RoleId` | `RoleName` | — | Seeded with `Admin` and `Customer` |
| `Users` | `UserId` | `Email` | `RoleId -> Roles(RoleId)` | `AccountStatus NVARCHAR(20) DEFAULT ('Active') CHECK (AccountStatus IN ('Active', 'Inactive'))`, `CreatedAt` default `SYSDATETIME()` |
| `Categories` | `CategoryId` | `CategoryName` | — | `CategoryName NVARCHAR(100) NOT NULL`, `IsActive BIT NOT NULL DEFAULT (1)` |
| `Products` | `ProductId` | — | `CategoryId -> Categories(CategoryId)` | `Price DECIMAL(10,2) CHECK (Price > 0)`, `IsActive BIT NOT NULL DEFAULT (1)`, `CreatedAt` default `SYSDATETIME()` |
| `Carts` | `CartId` | `UserId` (1 cart per user) | `UserId -> Users(UserId)` | `CreatedAt` default `SYSDATETIME()` |
| `CartItems` | `CartItemId` | `(CartId, ProductId)` | `CartId -> Carts(CartId)`, `ProductId -> Products(ProductId)` | `Quantity CHECK (Quantity > 0)` |
| `Orders` | `OrderId` | — | `UserId -> Users(UserId)` | `TotalAmount CHECK (TotalAmount >= 0)`, `Status` default `'Pending'`, `DeliveryAddress NVARCHAR(500) NOT NULL DEFAULT (N'Address not provided')`, `OrderDate` default `SYSDATETIME()` |
| `OrderItems` | `OrderItemId` | — | `OrderId -> Orders(OrderId)`, `ProductId -> Products(ProductId)` | `Quantity CHECK (Quantity > 0)`, `UnitPrice CHECK (UnitPrice >= 0)` |
| `Payments` | `PaymentId` | `OrderId` (1 payment per order) | `OrderId -> Orders(OrderId)` | `Amount CHECK (Amount >= 0)`, `PaymentStatus` default `'Pending'` |
| `Inventory` | `InventoryId` | `ProductId` (1 stock record per product) | `ProductId -> Products(ProductId)` | `StockQuantity DEFAULT 0 CHECK (StockQuantity >= 0)`, `ReorderLevel INT NOT NULL DEFAULT 10 CHECK (ReorderLevel >= 0)`, `LastUpdated` default `SYSDATETIME()` |

## Performance Indexes (Day 4 & Day 7)

- **`Products`:** `IX_Products_CategoryId_IsActive_Price`, `IX_Products_ProductName`, `IX_Products_Price_ProductId` (added in `05_Day4_Product_Search_Indexes_And_Queries.sql`)
- **`Orders`:** `IX_Orders_UserId_Status_OrderDate ON dbo.Orders (UserId, Status, OrderDate DESC) INCLUDE (TotalAmount, DeliveryAddress)` (added in `08_Day7_Database_Integrity_Audit.sql`)
- **`OrderItems`:** `IX_OrderItems_OrderId_ProductId` and `IX_OrderItems_ProductId` (added in `08_Day7_Database_Integrity_Audit.sql`)

## Initial Seed Data

[01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql) inserts the two application roles:
- `Admin`
- `Customer`

## Running Database Scripts Safely

- Execute `Database/01_Create_ECommerceDB.sql` only when provisioning a fresh `ECommerceDB` instance.
- Run [08_Day7_Database_Integrity_Audit.sql](../Database/08_Day7_Database_Integrity_Audit.sql) safely against existing populated databases to verify zero orphaned foreign keys, order/payment total consistency, and nonclustered lookup indexes.

## Safe Database Backup & Restore Awareness

Before demonstrations, schema changes, or release packaging, take a read-only full backup of `ECommerceDB` (using a dedicated local SQL backup directory; never place `.bak` files inside the Git workspace):

```sql
BACKUP DATABASE ECommerceDB
TO DISK = N'C:\Backups\ECommerceDB_PreDemo.bak'
WITH INIT, STATS = 10;
```

To verify backup readability before relying on it:

```sql
RESTORE VERIFYONLY
FROM DISK = N'C:\Backups\ECommerceDB_PreDemo.bak';
```

*(Note: `WITH COMPRESSION` is omitted if targeting SQL Server Express, which does not enable backup compression on all Express editions.)*
