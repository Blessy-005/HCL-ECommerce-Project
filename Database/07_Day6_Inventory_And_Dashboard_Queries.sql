USE ECommerceDB;
GO

/* ============================================================================
   DAY 6 - FEATURES 1 TO 5:
   INVENTORY SCHEMA (REORDERLEVEL), STOCK QUERIES, GROUP BY & DASHBOARD SQL
   ============================================================================ */

-- 1. Safely add ReorderLevel column and CHECK constraint without dropping rows
IF COL_LENGTH('dbo.Inventory', 'ReorderLevel') IS NULL
BEGIN
    ALTER TABLE dbo.Inventory
    ADD ReorderLevel INT NOT NULL
        CONSTRAINT DF_Inventory_ReorderLevel DEFAULT (10) WITH VALUES;
END;
GO

IF OBJECT_ID('dbo.CK_Inventory_ReorderLevel', 'C') IS NULL
BEGIN
    ALTER TABLE dbo.Inventory
    ADD CONSTRAINT CK_Inventory_ReorderLevel CHECK (ReorderLevel >= 0);
END;
GO

-- 2. Verify Inventory table schema, keys, foreign key, and check constraints
SELECT
    c.name AS ColumnName,
    ty.name AS DataType,
    c.is_nullable AS IsNullable
FROM sys.columns c
INNER JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE c.object_id = OBJECT_ID('dbo.Inventory')
ORDER BY c.column_id;
GO

SELECT
    kc.name AS ConstraintName,
    kc.type_desc AS ConstraintType,
    COL_NAME(ic.object_id, ic.column_id) AS ColumnName
FROM sys.key_constraints kc
INNER JOIN sys.index_columns ic
    ON kc.parent_object_id = ic.object_id
    AND kc.unique_index_id = ic.index_id
WHERE kc.parent_object_id = OBJECT_ID('dbo.Inventory')
ORDER BY ConstraintName;
GO

SELECT
    cc.name AS CheckConstraintName,
    cc.definition AS CheckDefinition
FROM sys.check_constraints cc
WHERE cc.parent_object_id = OBJECT_ID('dbo.Inventory')
ORDER BY cc.name;
GO

-- 3. Inventory retrieval & search queries (JOIN Products + Categories + Inventory)
SELECT
    i.InventoryId,
    i.ProductId,
    p.ProductName,
    c.CategoryName,
    i.StockQuantity,
    i.ReorderLevel,
    i.LastUpdated,
    CASE
        WHEN i.StockQuantity = 0 THEN 'OutOfStock'
        WHEN i.StockQuantity <= i.ReorderLevel THEN 'LowStock'
        ELSE 'Normal'
    END AS StockStatus
FROM dbo.Inventory i
INNER JOIN dbo.Products p ON i.ProductId = p.ProductId
INNER JOIN dbo.Categories c ON p.CategoryId = c.CategoryId
ORDER BY p.ProductName;
GO

-- Search inventory by product keyword
DECLARE @ProductKeyword NVARCHAR(100) = N'Mouse';
SELECT
    i.InventoryId,
    p.ProductId,
    p.ProductName,
    i.StockQuantity,
    i.ReorderLevel
FROM dbo.Inventory i
INNER JOIN dbo.Products p ON i.ProductId = p.ProductId
WHERE p.ProductName LIKE N'%' + @ProductKeyword + N'%'
ORDER BY p.ProductName;
GO

-- Low-stock and out-of-stock queries
SELECT
    p.ProductId,
    p.ProductName,
    i.StockQuantity,
    i.ReorderLevel
FROM dbo.Inventory i
INNER JOIN dbo.Products p ON i.ProductId = p.ProductId
WHERE i.StockQuantity > 0 AND i.StockQuantity <= i.ReorderLevel
ORDER BY i.StockQuantity ASC, p.ProductName ASC;

SELECT
    p.ProductId,
    p.ProductName,
    i.StockQuantity,
    i.ReorderLevel
FROM dbo.Inventory i
INNER JOIN dbo.Products p ON i.ProductId = p.ProductId
WHERE i.StockQuantity = 0
ORDER BY p.ProductName ASC;
GO

-- 4. Safe stock update, increase & guarded decrease demo (non-destructive ROLLBACK)
BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @TargetProductId INT = (SELECT TOP 1 ProductId FROM dbo.Inventory ORDER BY InventoryId);
    DECLARE @IncreaseBy INT = 5;
    DECLARE @DecreaseBy INT = 2;

    -- Increase stock safely
    UPDATE dbo.Inventory
    SET StockQuantity = StockQuantity + @IncreaseBy,
        LastUpdated = SYSDATETIME()
    WHERE ProductId = @TargetProductId;

    -- Decrease stock safely only when enough stock remains (prevents negative stock)
    UPDATE dbo.Inventory
    SET StockQuantity = StockQuantity - @DecreaseBy,
        LastUpdated = SYSDATETIME()
    WHERE ProductId = @TargetProductId
      AND StockQuantity >= @DecreaseBy;

    SELECT InventoryId, ProductId, StockQuantity AS StockInsideTransaction, ReorderLevel
    FROM dbo.Inventory
    WHERE ProductId = @TargetProductId;

    ROLLBACK TRANSACTION;
    PRINT 'Safe inventory adjustment demo rolled back cleanly.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- 5. Dashboard Summary SQL (avoids JOIN multiplication by aggregating tables independently)
--    Sales definition: excludes Cancelled orders so cancelled carts/orders are never counted as revenue.
SELECT
    (SELECT COUNT(*) FROM dbo.Products) AS TotalProducts,
    (SELECT ISNULL(SUM(StockQuantity), 0) FROM dbo.Inventory) AS TotalAvailableStock,
    (SELECT COUNT(*) FROM dbo.Inventory WHERE StockQuantity > 0 AND StockQuantity <= ReorderLevel) AS LowStockProducts,
    (SELECT COUNT(*) FROM dbo.Inventory WHERE StockQuantity = 0) AS OutOfStockProducts,
    (SELECT COUNT(*) FROM dbo.Users u INNER JOIN dbo.Roles r ON u.RoleId = r.RoleId WHERE r.RoleName = N'Customer') AS TotalCustomers,
    (SELECT COUNT(*) FROM dbo.Orders) AS TotalOrders,
    (SELECT COUNT(*) FROM dbo.Orders WHERE Status = N'Completed') AS CompletedOrders,
    (SELECT ISNULL(SUM(TotalAmount), 0.00) FROM dbo.Orders WHERE Status <> N'Cancelled') AS ActiveSalesTotal,
    (SELECT ISNULL(SUM(TotalAmount), 0.00) FROM dbo.Orders WHERE Status = N'Completed') AS CompletedSalesTotal;
GO

-- Price & Stock aggregate statistics (COUNT, SUM, AVG, MIN, MAX)
SELECT
    COUNT(*) AS ProductCount,
    ISNULL(MIN(p.Price), 0.00) AS MinPrice,
    ISNULL(MAX(p.Price), 0.00) AS MaxPrice,
    ISNULL(CAST(AVG(p.Price) AS DECIMAL(10,2)), 0.00) AS AvgPrice,
    ISNULL(SUM(i.StockQuantity), 0) AS TotalStock
FROM dbo.Products p
LEFT JOIN dbo.Inventory i ON p.ProductId = i.ProductId;
GO

-- Category-wise product & stock summary (GROUP BY + HAVING + ORDER BY)
SELECT
    c.CategoryId,
    c.CategoryName,
    COUNT(p.ProductId) AS ProductCount,
    ISNULL(SUM(i.StockQuantity), 0) AS CategoryStock
FROM dbo.Categories c
LEFT JOIN dbo.Products p ON c.CategoryId = p.CategoryId
LEFT JOIN dbo.Inventory i ON p.ProductId = i.ProductId
GROUP BY c.CategoryId, c.CategoryName
HAVING COUNT(p.ProductId) >= 0
ORDER BY c.CategoryName ASC;
GO

-- Product-wise sales summary (excludes Cancelled orders; joins Products -> OrderItems -> Orders)
SELECT
    p.ProductId,
    p.ProductName,
    COUNT(DISTINCT CASE WHEN o.OrderId IS NOT NULL THEN o.OrderId END) AS OrderCount,
    ISNULL(SUM(CASE WHEN o.OrderId IS NOT NULL THEN oi.Quantity ELSE 0 END), 0) AS UnitsSold,
    ISNULL(SUM(CASE WHEN o.OrderId IS NOT NULL THEN CAST(oi.Quantity AS DECIMAL(12,2)) * oi.UnitPrice ELSE 0.00 END), 0.00) AS TotalRevenue
FROM dbo.Products p
LEFT JOIN dbo.OrderItems oi ON p.ProductId = oi.ProductId
LEFT JOIN dbo.Orders o ON oi.OrderId = o.OrderId AND o.Status <> N'Cancelled'
GROUP BY p.ProductId, p.ProductName
ORDER BY TotalRevenue DESC, p.ProductName ASC;
GO

-- Order status breakdown
SELECT
    Status,
    COUNT(*) AS OrderCount,
    ISNULL(SUM(TotalAmount), 0.00) AS TotalAmount
FROM dbo.Orders
GROUP BY Status
ORDER BY OrderCount DESC, Status ASC;
GO
