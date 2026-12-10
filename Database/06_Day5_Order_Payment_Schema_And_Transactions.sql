USE ECommerceDB;
GO

/* ============================================================================
   DAY 5 - FEATURES 1 TO 5:
   ORDER, ORDERITEMS & PAYMENTS SCHEMA VERIFICATION + DELIVERY ADDRESS + ACID DEMO
   ============================================================================ */

-- 1. Safely add DeliveryAddress to Orders without dropping existing rows
IF COL_LENGTH('dbo.Orders', 'DeliveryAddress') IS NULL
BEGIN
    ALTER TABLE dbo.Orders
    ADD DeliveryAddress NVARCHAR(500) NOT NULL
        CONSTRAINT DF_Orders_DeliveryAddress DEFAULT (N'Address not provided');
END;
GO

-- 2. Verify columns and data types for Orders, OrderItems, and Payments
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    ty.name AS DataType,
    c.max_length AS MaxLength,
    c.is_nullable AS IsNullable
FROM sys.tables t
INNER JOIN sys.columns c ON t.object_id = c.object_id
INNER JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE t.name IN ('Orders', 'OrderItems', 'Payments')
ORDER BY t.name, c.column_id;
GO

-- 3. Verify primary keys and unique constraints
SELECT
    OBJECT_NAME(kc.parent_object_id) AS TableName,
    kc.name AS ConstraintName,
    kc.type_desc AS ConstraintType,
    COL_NAME(ic.object_id, ic.column_id) AS ColumnName
FROM sys.key_constraints kc
INNER JOIN sys.index_columns ic
    ON kc.parent_object_id = ic.object_id
    AND kc.unique_index_id = ic.index_id
WHERE OBJECT_NAME(kc.parent_object_id) IN ('Orders', 'OrderItems', 'Payments')
ORDER BY TableName, ConstraintName, ic.key_ordinal;
GO

-- 4. Verify foreign keys (Users->Orders, Orders->OrderItems, Products->OrderItems, Orders->Payments)
SELECT
    fk.name AS ForeignKeyName,
    OBJECT_NAME(fk.parent_object_id) AS ChildTable,
    COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS ChildColumn,
    OBJECT_NAME(fk.referenced_object_id) AS ReferencedTable,
    COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ReferencedColumn
FROM sys.foreign_keys fk
INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
WHERE OBJECT_NAME(fk.parent_object_id) IN ('Orders', 'OrderItems', 'Payments', 'Inventory')
ORDER BY ChildTable, ForeignKeyName;
GO

-- 5. Verify CHECK constraints
SELECT
    OBJECT_NAME(cc.parent_object_id) AS TableName,
    cc.name AS ConstraintName,
    cc.definition AS CheckDefinition
FROM sys.check_constraints cc
WHERE OBJECT_NAME(cc.parent_object_id) IN ('Orders', 'OrderItems', 'Payments', 'Inventory')
ORDER BY TableName, ConstraintName;
GO

-- Confirm existing orders are preserved cleanly with DeliveryAddress populated
SELECT COUNT(*) AS TotalOrdersPreserved FROM dbo.Orders;
SELECT TOP 5 OrderId, UserId, Status, TotalAmount, DeliveryAddress FROM dbo.Orders ORDER BY OrderId;
GO

/* ============================================================================
   6. SAFE SQL TRANSACTION & ACID PRACTICE (NON-DESTRUCTIVE DEMO)
   Demonstrates BEGIN TRANSACTION -> intermediate check -> ROLLBACK
   so no persistent inventory or order data is altered.
   ============================================================================ */
BEGIN TRY
    BEGIN TRANSACTION;

    SELECT TOP 1 ProductId, StockQuantity AS StockBeforeDemoUpdate
    FROM dbo.Inventory
    ORDER BY ProductId;

    UPDATE TOP (1) dbo.Inventory
    SET StockQuantity = StockQuantity + 0
    WHERE StockQuantity >= 0;

    -- Intentionally roll back to demonstrate Atomicity (partial changes never persist)
    ROLLBACK TRANSACTION;
    PRINT 'Safe ACID transaction demo rolled back cleanly.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
