USE ECommerceDB;
GO

/* ============================================================================
   DAY 4 - FEATURE 1: SQL CART STRUCTURE VERIFICATION & PRODUCT SEARCH INDEXES
   ============================================================================ */

-- 1. Verify Carts and CartItems schema, keys, foreign keys, and unique constraints
SELECT
    t.name AS TableName,
    c.name AS ColumnName,
    ty.name AS DataType,
    c.max_length AS MaxLength,
    c.is_nullable AS IsNullable
FROM sys.tables t
INNER JOIN sys.columns c ON t.object_id = c.object_id
INNER JOIN sys.types ty ON c.user_type_id = ty.user_type_id
WHERE t.name IN ('Carts', 'CartItems', 'Products')
ORDER BY t.name, c.column_id;
GO

SELECT
    OBJECT_NAME(kc.parent_object_id) AS TableName,
    kc.name AS ConstraintName,
    kc.type_desc AS ConstraintType,
    COL_NAME(ic.object_id, ic.column_id) AS ColumnName
FROM sys.key_constraints kc
INNER JOIN sys.index_columns ic
    ON kc.parent_object_id = ic.object_id
    AND kc.unique_index_id = ic.index_id
WHERE OBJECT_NAME(kc.parent_object_id) IN ('Carts', 'CartItems')
ORDER BY TableName, ConstraintName, ic.key_ordinal;
GO

SELECT
    fk.name AS ForeignKeyName,
    OBJECT_NAME(fk.parent_object_id) AS ChildTable,
    COL_NAME(fkc.parent_object_id, fkc.parent_column_id) AS ChildColumn,
    OBJECT_NAME(fk.referenced_object_id) AS ReferencedTable,
    COL_NAME(fkc.referenced_object_id, fkc.referenced_column_id) AS ReferencedColumn
FROM sys.foreign_keys fk
INNER JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
WHERE OBJECT_NAME(fk.parent_object_id) IN ('Carts', 'CartItems')
ORDER BY ChildTable, ForeignKeyName;
GO

-- 2. Create non-duplicate non-clustered indexes for Product discovery queries
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Products_CategoryId_IsActive_Price'
      AND object_id = OBJECT_ID('dbo.Products')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Products_CategoryId_IsActive_Price
    ON dbo.Products (CategoryId ASC, IsActive ASC, Price ASC)
    INCLUDE (ProductName, Description, CreatedAt);
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Products_ProductName'
      AND object_id = OBJECT_ID('dbo.Products')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Products_ProductName
    ON dbo.Products (ProductName ASC)
    INCLUDE (Price, CategoryId, IsActive);
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = 'IX_Products_Price_ProductId'
      AND object_id = OBJECT_ID('dbo.Products')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Products_Price_ProductId
    ON dbo.Products (Price ASC, ProductId ASC)
    INCLUDE (ProductName, CategoryId, IsActive);
END;
GO

-- Verify all indexes on Products, Categories, Carts, and CartItems
SELECT
    OBJECT_NAME(i.object_id) AS TableName,
    i.name AS IndexName,
    i.type_desc AS IndexType,
    i.is_unique AS IsUnique
FROM sys.indexes i
WHERE OBJECT_NAME(i.object_id) IN ('Products', 'Categories', 'Carts', 'CartItems')
  AND i.name IS NOT NULL
ORDER BY TableName, IndexName;
GO

/* ============================================================================
   3. DAY 4 PRACTICE & VERIFICATION QUERIES
   ============================================================================ */

-- A. Keyword product search (ProductName or Description)
DECLARE @Search NVARCHAR(100) = N'mouse';
SELECT
    p.ProductId,
    p.ProductName,
    p.Description,
    p.Price,
    p.CategoryId,
    c.CategoryName,
    p.IsActive
FROM dbo.Products p
INNER JOIN dbo.Categories c ON p.CategoryId = c.CategoryId
WHERE p.ProductName LIKE N'%' + @Search + N'%'
   OR ISNULL(p.Description, N'') LIKE N'%' + @Search + N'%';
GO

-- B. Category filtering + Minimum and Maximum price filtering + INNER JOIN Products & Categories
DECLARE @CategoryId INT = NULL;
DECLARE @MinPrice DECIMAL(10,2) = 100.00;
DECLARE @MaxPrice DECIMAL(10,2) = 5000.00;

SELECT
    p.ProductId,
    p.ProductName,
    p.Price,
    c.CategoryId,
    c.CategoryName
FROM dbo.Products p
INNER JOIN dbo.Categories c ON p.CategoryId = c.CategoryId
WHERE (@CategoryId IS NULL OR p.CategoryId = @CategoryId)
  AND (@MinPrice IS NULL OR p.Price >= @MinPrice)
  AND (@MaxPrice IS NULL OR p.Price <= @MaxPrice)
ORDER BY p.ProductName ASC, p.ProductId ASC;
GO

-- C. Sorting by ProductName (ASC/DESC) and Price (ASC/DESC)
SELECT ProductId, ProductName, Price
FROM dbo.Products
ORDER BY ProductName ASC, ProductId ASC;

SELECT ProductId, ProductName, Price
FROM dbo.Products
ORDER BY ProductName DESC, ProductId ASC;

SELECT ProductId, ProductName, Price
FROM dbo.Products
ORDER BY Price ASC, ProductId ASC;

SELECT ProductId, ProductName, Price
FROM dbo.Products
ORDER BY Price DESC, ProductId ASC;
GO

-- D. Pagination using OFFSET and FETCH NEXT (deterministic tie-breaker ProductId)
DECLARE @PageNumber INT = 1;
DECLARE @PageSize INT = 10;

SELECT
    p.ProductId,
    p.ProductName,
    p.Description,
    p.Price,
    p.CategoryId,
    c.CategoryName,
    p.IsActive,
    p.CreatedAt
FROM dbo.Products p
INNER JOIN dbo.Categories c ON p.CategoryId = c.CategoryId
ORDER BY p.ProductName ASC, p.ProductId ASC
OFFSET (@PageNumber - 1) * @PageSize ROWS
FETCH NEXT @PageSize ROWS ONLY;
GO

-- E. JOIN between Carts and CartItems
SELECT
    c.CartId,
    c.UserId,
    ci.CartItemId,
    ci.ProductId,
    ci.Quantity
FROM dbo.Carts c
LEFT JOIN dbo.CartItems ci ON c.CartId = ci.CartId
ORDER BY c.CartId, ci.CartItemId;
GO

-- F. JOIN between Carts, CartItems, and Products (with Subtotal calculation)
SELECT
    c.CartId,
    c.UserId,
    ci.CartItemId,
    p.ProductId,
    p.ProductName,
    p.Price AS UnitPrice,
    ci.Quantity,
    CAST(p.Price * ci.Quantity AS DECIMAL(12,2)) AS Subtotal
FROM dbo.Carts c
INNER JOIN dbo.CartItems ci ON c.CartId = ci.CartId
INNER JOIN dbo.Products p ON ci.ProductId = p.ProductId
ORDER BY c.CartId, ci.CartItemId;
GO
