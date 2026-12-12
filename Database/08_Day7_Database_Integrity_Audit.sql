USE ECommerceDB;
GO

/* ============================================================================
   DAY 7 - PHASE 2:
   FULL DATABASE INTEGRITY AUDIT, TRANSACTION CONSISTENCY CHECK & INDEXES
   ============================================================================ */

-- 1. Safely create non-duplicate indexes for customer order history & dashboard sales aggregation
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Orders_UserId_Status_OrderDate'
      AND object_id = OBJECT_ID('dbo.Orders'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Orders_UserId_Status_OrderDate
        ON dbo.Orders (UserId, Status, OrderDate DESC)
        INCLUDE (TotalAmount, DeliveryAddress);
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_OrderItems_OrderId_ProductId'
      AND object_id = OBJECT_ID('dbo.OrderItems'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_OrderItems_OrderId_ProductId
        ON dbo.OrderItems (OrderId, ProductId)
        INCLUDE (Quantity, UnitPrice);
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_OrderItems_ProductId'
      AND object_id = OBJECT_ID('dbo.OrderItems'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_OrderItems_ProductId
        ON dbo.OrderItems (ProductId)
        INCLUDE (OrderId, Quantity, UnitPrice);
END;
GO

-- 2. Read-only Foreign Key, Check Constraint, Default Constraint & Index Summary
SELECT
    t.name AS TableName,
    (SELECT COUNT(*) FROM sys.key_constraints kc WHERE kc.parent_object_id = t.object_id AND kc.type = 'PK') AS PrimaryKeys,
    (SELECT COUNT(*) FROM sys.foreign_keys fk WHERE fk.parent_object_id = t.object_id) AS ForeignKeys,
    (SELECT COUNT(*) FROM sys.check_constraints cc WHERE cc.parent_object_id = t.object_id) AS CheckConstraints,
    (SELECT COUNT(*) FROM sys.default_constraints dc WHERE dc.parent_object_id = t.object_id) AS DefaultConstraints,
    (SELECT COUNT(*) FROM sys.indexes i WHERE i.object_id = t.object_id AND i.name IS NOT NULL) AS TotalIndexes
FROM sys.tables t
ORDER BY t.name;
GO

-- 3. Read-only Orphaned Reference Check across all parent-child relationships (all counts must be 0)
SELECT
    (SELECT COUNT(*) FROM dbo.Users u LEFT JOIN dbo.Roles r ON u.RoleId = r.RoleId WHERE r.RoleId IS NULL) AS OrphanUsers,
    (SELECT COUNT(*) FROM dbo.Products p LEFT JOIN dbo.Categories c ON p.CategoryId = c.CategoryId WHERE c.CategoryId IS NULL) AS OrphanProducts,
    (SELECT COUNT(*) FROM dbo.Carts c LEFT JOIN dbo.Users u ON c.UserId = u.UserId WHERE u.UserId IS NULL) AS OrphanCarts,
    (SELECT COUNT(*) FROM dbo.CartItems ci LEFT JOIN dbo.Carts c ON ci.CartId = c.CartId WHERE c.CartId IS NULL) AS OrphanCartItems_Cart,
    (SELECT COUNT(*) FROM dbo.CartItems ci LEFT JOIN dbo.Products p ON ci.ProductId = p.ProductId WHERE p.ProductId IS NULL) AS OrphanCartItems_Product,
    (SELECT COUNT(*) FROM dbo.Orders o LEFT JOIN dbo.Users u ON o.UserId = u.UserId WHERE u.UserId IS NULL) AS OrphanOrders,
    (SELECT COUNT(*) FROM dbo.OrderItems oi LEFT JOIN dbo.Orders o ON oi.OrderId = o.OrderId WHERE o.OrderId IS NULL) AS OrphanOrderItems_Order,
    (SELECT COUNT(*) FROM dbo.OrderItems oi LEFT JOIN dbo.Products p ON oi.ProductId = p.ProductId WHERE p.ProductId IS NULL) AS OrphanOrderItems_Product,
    (SELECT COUNT(*) FROM dbo.Payments p LEFT JOIN dbo.Orders o ON p.OrderId = o.OrderId WHERE o.OrderId IS NULL) AS OrphanPayments,
    (SELECT COUNT(*) FROM dbo.Inventory i LEFT JOIN dbo.Products p ON i.ProductId = p.ProductId WHERE p.ProductId IS NULL) AS OrphanInventory;
GO

-- 4. Read-only Financial & Business Integrity Consistency Verification (all mismatch counts must be 0)
SELECT
    (SELECT COUNT(*)
     FROM dbo.Orders o
     OUTER APPLY (
         SELECT ISNULL(SUM(CAST(oi.Quantity AS DECIMAL(12,2)) * oi.UnitPrice), 0.00) AS ItemsTotal
         FROM dbo.OrderItems oi
         WHERE oi.OrderId = o.OrderId
     ) calc
     WHERE o.TotalAmount <> calc.ItemsTotal) AS OrderTotalMismatches,
    (SELECT COUNT(*)
     FROM dbo.Payments p
     INNER JOIN dbo.Orders o ON p.OrderId = o.OrderId
     WHERE p.Amount <> o.TotalAmount) AS PaymentAmountMismatches,
    (SELECT COUNT(*)
     FROM dbo.Payments p
     INNER JOIN dbo.Orders o ON p.OrderId = o.OrderId
     WHERE o.Status = N'Cancelled' AND p.PaymentStatus = N'Completed') AS CompletedPaymentsOnCancelledOrders,
    (SELECT COUNT(*)
     FROM dbo.Inventory
     WHERE StockQuantity < 0 OR ReorderLevel < 0) AS NegativeInventoryViolations;
GO
