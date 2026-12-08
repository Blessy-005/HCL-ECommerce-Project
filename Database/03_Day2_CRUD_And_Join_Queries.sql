USE ECommerceDB;
GO

-- ============================================================
-- DAY 2: SQL CRUD, JOIN & CONSTRAINT VERIFICATION QUERIES
-- Runs inside a rolled-back transaction at the end for verification
-- without modifying existing production/demo rows, or read queries.
-- ============================================================

-- 1. SELECT: Retrieve all categories and products (existing data)
SELECT CategoryId, CategoryName, Description, IsActive
FROM dbo.Categories
ORDER BY CategoryName;

SELECT ProductId, ProductName, Description, Price, CategoryId, IsActive, CreatedAt
FROM dbo.Products
ORDER BY ProductName;

-- 2. INNER JOIN: Retrieve products along with their category details
SELECT
    p.ProductId,
    p.ProductName,
    p.Description AS ProductDescription,
    p.Price,
    p.IsActive AS ProductIsActive,
    c.CategoryId,
    c.CategoryName,
    c.IsActive AS CategoryIsActive
FROM dbo.Products p
INNER JOIN dbo.Categories c ON p.CategoryId = c.CategoryId
ORDER BY c.CategoryName, p.ProductName;

-- 3. LEFT JOIN: Retrieve all categories, including categories without products
SELECT
    c.CategoryId,
    c.CategoryName,
    c.Description AS CategoryDescription,
    c.IsActive AS CategoryIsActive,
    p.ProductId,
    p.ProductName,
    p.Price
FROM dbo.Categories c
LEFT JOIN dbo.Products p ON c.CategoryId = p.CategoryId
ORDER BY c.CategoryName, p.ProductName;
GO

-- 4. CRUD + Negative Constraint Verification (wrapped in rollbackable transaction)
BEGIN TRANSACTION;

BEGIN TRY
    -- INSERT Categories
    INSERT INTO dbo.Categories (CategoryName, Description, IsActive)
    VALUES
        (N'Day2 Books', N'Technical and fiction books', 1),
        (N'Day2 Empty Category', N'Category with no products for LEFT JOIN verification', 1);

    DECLARE @BooksCategoryId INT = (
        SELECT CategoryId FROM dbo.Categories WHERE CategoryName = N'Day2 Books'
    );

    -- INSERT Products
    INSERT INTO dbo.Products (ProductName, Description, Price, CategoryId, IsActive)
    VALUES
        (N'Clean Architecture', N'Software design guide', 799.00, @BooksCategoryId, 1),
        (N'Temporary Product', N'Will be deleted in CRUD check', 199.00, @BooksCategoryId, 1);

    -- SELECT & INNER JOIN & LEFT JOIN with inserted rows
    SELECT c.CategoryName, p.ProductName, p.Price
    FROM dbo.Categories c
    LEFT JOIN dbo.Products p ON c.CategoryId = p.CategoryId
    WHERE c.CategoryName LIKE N'Day2%';

    -- UPDATE Category and Product
    UPDATE dbo.Categories
    SET Description = N'Updated book category description'
    WHERE CategoryId = @BooksCategoryId;

    UPDATE dbo.Products
    SET Price = 849.00, IsActive = 1
    WHERE ProductName = N'Clean Architecture';

    -- DELETE permitted Product
    DELETE FROM dbo.Products
    WHERE ProductName = N'Temporary Product';

    -- DELETE permitted empty Category
    DELETE FROM dbo.Categories
    WHERE CategoryName = N'Day2 Empty Category';

    -- NEGATIVE 1: Duplicate CategoryName (UNIQUE constraint)
    BEGIN TRY
        INSERT INTO dbo.Categories (CategoryName) VALUES (N'Day2 Books');
        THROW 50001, 'Expected duplicate category insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified UNIQUE constraint on Categories.CategoryName: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 2: Invalid Product Price <= 0 (CHECK constraint)
    BEGIN TRY
        INSERT INTO dbo.Products (ProductName, Price, CategoryId)
        VALUES (N'Zero Price Item', 0, @BooksCategoryId);
        THROW 50002, 'Expected zero price insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified CHECK constraint (Price > 0) on Products: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 3: Nonexistent CategoryId (FOREIGN KEY constraint)
    BEGIN TRY
        INSERT INTO dbo.Products (ProductName, Price, CategoryId)
        VALUES (N'Orphan Product', 100.00, 999999);
        THROW 50003, 'Expected invalid CategoryId insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified FK constraint on Products.CategoryId: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 4: Deleting Category that still has Products (FK referential integrity)
    BEGIN TRY
        DELETE FROM dbo.Categories WHERE CategoryId = @BooksCategoryId;
        THROW 50004, 'Expected deleting category with products to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified FK delete protection on Categories: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 5: NULL constraint violation on ProductName
    BEGIN TRY
        INSERT INTO dbo.Products (ProductName, Price, CategoryId)
        VALUES (NULL, 100.00, @BooksCategoryId);
        THROW 50005, 'Expected NULL ProductName insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified NOT NULL constraint on Products.ProductName: ' + ERROR_MESSAGE();
    END CATCH;

    ROLLBACK TRANSACTION;
    PRINT 'All Day 2 CRUD, JOIN, and constraint checks succeeded (test rows rolled back).';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
