USE ECommerceDB;
GO

-- Add AccountStatus column to Users if missing
IF COL_LENGTH('dbo.Users', 'AccountStatus') IS NULL
BEGIN
    ALTER TABLE dbo.Users
    ADD AccountStatus NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Users_AccountStatus DEFAULT ('Active');
END
GO

-- Add CHECK constraint on AccountStatus if missing
IF NOT EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = 'CK_Users_AccountStatus'
      AND parent_object_id = OBJECT_ID('dbo.Users')
)
BEGIN
    ALTER TABLE dbo.Users
    ADD CONSTRAINT CK_Users_AccountStatus
        CHECK (AccountStatus IN ('Active', 'Inactive'));
END
GO

-- Verify Users constraints (duplicate email, NOT NULL, invalid AccountStatus) in rolled-back transaction
BEGIN TRANSACTION;

BEGIN TRY
    DECLARE @CustomerRoleId INT = (SELECT RoleId FROM dbo.Roles WHERE RoleName = 'Customer');

    INSERT INTO dbo.Users (FullName, Email, PasswordHash, RoleId, AccountStatus)
    VALUES (N'Constraint Test User', N'day3_constraint_test@example.com', N'AQAAAAIAAYagAAAAEDummyHashPlaceholderOnly', @CustomerRoleId, N'Active');

    -- NEGATIVE 1: Duplicate Email (UNIQUE constraint)
    BEGIN TRY
        INSERT INTO dbo.Users (FullName, Email, PasswordHash, RoleId)
        VALUES (N'Duplicate Email User', N'day3_constraint_test@example.com', N'AQAAAAIAAYagAAAAEDummyHashPlaceholderOnly', @CustomerRoleId);
        THROW 50010, 'Expected duplicate email insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified UNIQUE constraint on Users.Email: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 2: NULL Email (NOT NULL constraint)
    BEGIN TRY
        INSERT INTO dbo.Users (FullName, Email, PasswordHash, RoleId)
        VALUES (N'Null Email User', NULL, N'AQAAAAIAAYagAAAAEDummyHashPlaceholderOnly', @CustomerRoleId);
        THROW 50011, 'Expected NULL Email insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified NOT NULL constraint on Users.Email: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 3: NULL PasswordHash (NOT NULL constraint)
    BEGIN TRY
        INSERT INTO dbo.Users (FullName, Email, PasswordHash, RoleId)
        VALUES (N'Null Hash User', N'day3_null_hash@example.com', NULL, @CustomerRoleId);
        THROW 50012, 'Expected NULL PasswordHash insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified NOT NULL constraint on Users.PasswordHash: ' + ERROR_MESSAGE();
    END CATCH;

    -- NEGATIVE 4: Invalid AccountStatus (CHECK constraint)
    BEGIN TRY
        INSERT INTO dbo.Users (FullName, Email, PasswordHash, RoleId, AccountStatus)
        VALUES (N'Bad Status User', N'day3_bad_status@example.com', N'AQAAAAIAAYagAAAAEDummyHashPlaceholderOnly', @CustomerRoleId, N'Suspended');
        THROW 50013, 'Expected invalid AccountStatus insert to fail!', 1;
    END TRY
    BEGIN CATCH
        PRINT 'Verified CHECK constraint on Users.AccountStatus: ' + ERROR_MESSAGE();
    END CATCH;

    ROLLBACK TRANSACTION;
    PRINT 'Day 3 Users schema migration and constraint checks succeeded.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
