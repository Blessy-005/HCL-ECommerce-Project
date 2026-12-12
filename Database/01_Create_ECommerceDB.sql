IF DB_ID('ECommerceDB') IS NULL
    CREATE DATABASE ECommerceDB;
GO

USE ECommerceDB;
GO

-- 1. Roles
CREATE TABLE Roles (
    RoleId INT IDENTITY(1,1) PRIMARY KEY,
    RoleName NVARCHAR(30) NOT NULL UNIQUE
);

-- 2. Users
CREATE TABLE Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    Email NVARCHAR(150) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    RoleId INT NOT NULL,
    AccountStatus NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Users_AccountStatus DEFAULT ('Active')
        CONSTRAINT CK_Users_AccountStatus CHECK (AccountStatus IN ('Active', 'Inactive')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Users_Roles
        FOREIGN KEY (RoleId) REFERENCES Roles(RoleId)
);

-- 3. Categories
CREATE TABLE Categories (
    CategoryId INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName NVARCHAR(100) NOT NULL UNIQUE,
    Description NVARCHAR(500) NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Categories_IsActive DEFAULT (1)
);

-- 4. Products
CREATE TABLE Products (
    ProductId INT IDENTITY(1,1) PRIMARY KEY,
    ProductName NVARCHAR(150) NOT NULL,
    Description NVARCHAR(1000) NULL,
    Price DECIMAL(10,2) NOT NULL CONSTRAINT CK_Products_Price_Positive CHECK (Price > 0),
    CategoryId INT NOT NULL,
    IsActive BIT NOT NULL CONSTRAINT DF_Products_IsActive DEFAULT (1),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Products_Categories
        FOREIGN KEY (CategoryId) REFERENCES Categories(CategoryId)
);

-- 5. Carts
CREATE TABLE Carts (
    CartId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL UNIQUE,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Carts_Users
        FOREIGN KEY (UserId) REFERENCES Users(UserId)
);

-- 6. CartItems
CREATE TABLE CartItems (
    CartItemId INT IDENTITY(1,1) PRIMARY KEY,
    CartId INT NOT NULL,
    ProductId INT NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity > 0),
    CONSTRAINT FK_CartItems_Carts
        FOREIGN KEY (CartId) REFERENCES Carts(CartId),
    CONSTRAINT FK_CartItems_Products
        FOREIGN KEY (ProductId) REFERENCES Products(ProductId),
    CONSTRAINT UQ_CartItems_Cart_Product
        UNIQUE (CartId, ProductId)
);

-- 7. Orders
CREATE TABLE Orders (
    OrderId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL,
    OrderDate DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    TotalAmount DECIMAL(12,2) NOT NULL CHECK (TotalAmount >= 0),
    Status NVARCHAR(30) NOT NULL DEFAULT 'Pending',
    DeliveryAddress NVARCHAR(500) NOT NULL CONSTRAINT DF_Orders_DeliveryAddress DEFAULT (N'Address not provided'),
    CONSTRAINT FK_Orders_Users
        FOREIGN KEY (UserId) REFERENCES Users(UserId)
);

-- 8. OrderItems
CREATE TABLE OrderItems (
    OrderItemId INT IDENTITY(1,1) PRIMARY KEY,
    OrderId INT NOT NULL,
    ProductId INT NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity > 0),
    UnitPrice DECIMAL(10,2) NOT NULL CHECK (UnitPrice >= 0),
    CONSTRAINT FK_OrderItems_Orders
        FOREIGN KEY (OrderId) REFERENCES Orders(OrderId),
    CONSTRAINT FK_OrderItems_Products
        FOREIGN KEY (ProductId) REFERENCES Products(ProductId)
);

-- 9. Payments
CREATE TABLE Payments (
    PaymentId INT IDENTITY(1,1) PRIMARY KEY,
    OrderId INT NOT NULL UNIQUE,
    Amount DECIMAL(12,2) NOT NULL CHECK (Amount >= 0),
    PaymentMethod NVARCHAR(30) NOT NULL,
    PaymentStatus NVARCHAR(30) NOT NULL DEFAULT 'Pending',
    PaymentDate DATETIME2 NULL,
    CONSTRAINT FK_Payments_Orders
        FOREIGN KEY (OrderId) REFERENCES Orders(OrderId)
);

-- 10. Inventory
CREATE TABLE Inventory (
    InventoryId INT IDENTITY(1,1) PRIMARY KEY,
    ProductId INT NOT NULL UNIQUE,
    StockQuantity INT NOT NULL DEFAULT 0 CHECK (StockQuantity >= 0),
    ReorderLevel INT NOT NULL CONSTRAINT DF_Inventory_ReorderLevel DEFAULT (10) CHECK (ReorderLevel >= 0),
    LastUpdated DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Inventory_Products
        FOREIGN KEY (ProductId) REFERENCES Products(ProductId)
);

-- Day 7 Performance Indexes for Order History and Sales Aggregation
CREATE NONCLUSTERED INDEX IX_Orders_UserId_Status_OrderDate
    ON dbo.Orders (UserId, Status, OrderDate DESC)
    INCLUDE (TotalAmount, DeliveryAddress);

CREATE NONCLUSTERED INDEX IX_OrderItems_OrderId_ProductId
    ON dbo.OrderItems (OrderId, ProductId)
    INCLUDE (Quantity, UnitPrice);

CREATE NONCLUSTERED INDEX IX_OrderItems_ProductId
    ON dbo.OrderItems (ProductId)
    INCLUDE (OrderId, Quantity, UnitPrice);

-- Initial role data
INSERT INTO Roles (RoleName)
VALUES ('Admin'), ('Customer');
GO

PRINT 'ECommerceDB and all 10 tables created successfully!';
GO
