USE ECommerceDB;
GO

-- Add IsActive column to Categories if missing
IF COL_LENGTH('dbo.Categories', 'IsActive') IS NULL
BEGIN
    ALTER TABLE dbo.Categories
    ADD IsActive BIT NOT NULL
        CONSTRAINT DF_Categories_IsActive DEFAULT (1);
END
GO

-- Add IsActive column to Products if missing
IF COL_LENGTH('dbo.Products', 'IsActive') IS NULL
BEGIN
    ALTER TABLE dbo.Products
    ADD IsActive BIT NOT NULL
        CONSTRAINT DF_Products_IsActive DEFAULT (1);
END
GO

-- Replace Price >= 0 check constraint with Price > 0 check constraint on Products
DECLARE @PriceConstraintName SYSNAME;

SELECT @PriceConstraintName = cc.name
FROM sys.check_constraints cc
INNER JOIN sys.tables t ON cc.parent_object_id = t.object_id
WHERE t.name = 'Products'
  AND cc.definition LIKE '%Price%'
  AND cc.name <> 'CK_Products_Price_Positive';

IF @PriceConstraintName IS NOT NULL
BEGIN
    DECLARE @DropSql NVARCHAR(MAX) =
        N'ALTER TABLE dbo.Products DROP CONSTRAINT ' + QUOTENAME(@PriceConstraintName) + N';';
    EXEC sp_executesql @DropSql;
END

IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = 'CK_Products_Price_Positive'
      AND parent_object_id = OBJECT_ID('dbo.Products')
)
BEGIN
    ALTER TABLE dbo.Products
    ADD CONSTRAINT CK_Products_Price_Positive CHECK (Price > 0);
END
GO

PRINT 'Day 2 Categories and Products schema updates applied cleanly.';
GO
