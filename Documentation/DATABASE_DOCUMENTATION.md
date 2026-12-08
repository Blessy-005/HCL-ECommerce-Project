# Database Documentation

## Overview

- **Database Engine:** SQL Server Express (`.\SQLEXPRESS`)
- **Database Name:** `ECommerceDB`
- **Schema Script:** [01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql)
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
| `Orders` | `OrderId` | — | `UserId -> Users(UserId)` | `TotalAmount CHECK (TotalAmount >= 0)`, `Status` default `'Pending'`, `OrderDate` default `SYSDATETIME()` |
| `OrderItems` | `OrderItemId` | — | `OrderId -> Orders(OrderId)`, `ProductId -> Products(ProductId)` | `Quantity CHECK (Quantity > 0)`, `UnitPrice CHECK (UnitPrice >= 0)` |
| `Payments` | `PaymentId` | `OrderId` (1 payment per order) | `OrderId -> Orders(OrderId)` | `Amount CHECK (Amount >= 0)`, `PaymentStatus` default `'Pending'` |
| `Inventory` | `InventoryId` | `ProductId` (1 stock record per product) | `ProductId -> Products(ProductId)` | `StockQuantity DEFAULT 0 CHECK (StockQuantity >= 0)`, `LastUpdated` default `SYSDATETIME()` |

## Initial Seed Data

[01_Create_ECommerceDB.sql](../Database/01_Create_ECommerceDB.sql) inserts the two application roles:
- `Admin`
- `Customer`

## Running the Database Script

Execute `Database/01_Create_ECommerceDB.sql` in SQL Server Management Studio (SSMS) or `sqlcmd` against `.\SQLEXPRESS` to create `ECommerceDB` if it does not already exist. Do not re-run `CREATE TABLE` statements against an existing populated database.
