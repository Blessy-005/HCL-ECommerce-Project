using ECommerce.API.Data;
using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;
using ECommerce.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Repositories;

public class ProductRepository : IProductRepository
{
    private readonly ECommerceDbContext _context;

    public ProductRepository(ECommerceDbContext context)
    {
        _context = context;
    }

    public async Task<List<Product>> GetAllWithCategoryAsync()
    {
        return await _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .OrderBy(p => p.ProductName)
            .ThenBy(p => p.ProductId)
            .ToListAsync();
    }

    private IQueryable<Product> BuildFilteredQuery(ProductQueryParameters parameters)
    {
        var query = _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .AsQueryable();

        var trimmedSearch = parameters.Search?.Trim();
        if (!string.IsNullOrEmpty(trimmedSearch))
        {
            var pattern = $"%{trimmedSearch}%";
            query = query.Where(p =>
                EF.Functions.Like(p.ProductName, pattern) ||
                (p.Description != null && EF.Functions.Like(p.Description, pattern)));
        }

        if (parameters.CategoryId.HasValue)
        {
            var categoryId = parameters.CategoryId.Value;
            query = query.Where(p => p.CategoryId == categoryId);
        }

        var isSqlite = _context.Database.ProviderName == "Microsoft.EntityFrameworkCore.Sqlite";

        if (parameters.MinPrice.HasValue)
        {
            var minPrice = parameters.MinPrice.Value;
            if (isSqlite)
            {
                var minDouble = (double)minPrice;
                query = query.Where(p => (double)p.Price >= minDouble);
            }
            else
            {
                query = query.Where(p => p.Price >= minPrice);
            }
        }

        if (parameters.MaxPrice.HasValue)
        {
            var maxPrice = parameters.MaxPrice.Value;
            if (isSqlite)
            {
                var maxDouble = (double)maxPrice;
                query = query.Where(p => (double)p.Price <= maxDouble);
            }
            else
            {
                query = query.Where(p => p.Price <= maxPrice);
            }
        }

        return query;
    }

    private IQueryable<Product> ApplySorting(
        IQueryable<Product> query,
        string? sortBy,
        string? sortOrder)
    {
        var normalizedSortBy = sortBy?.Trim().ToLowerInvariant();
        var isDescending = string.Equals(sortOrder?.Trim(), "desc", StringComparison.OrdinalIgnoreCase);
        var isSqlite = _context.Database.ProviderName == "Microsoft.EntityFrameworkCore.Sqlite";

        if (normalizedSortBy == "price")
        {
            if (isSqlite)
            {
                return isDescending
                    ? query.OrderByDescending(p => (double)p.Price).ThenBy(p => p.ProductId)
                    : query.OrderBy(p => (double)p.Price).ThenBy(p => p.ProductId);
            }

            return isDescending
                ? query.OrderByDescending(p => p.Price).ThenBy(p => p.ProductId)
                : query.OrderBy(p => p.Price).ThenBy(p => p.ProductId);
        }

        return isDescending
            ? query.OrderByDescending(p => p.ProductName).ThenBy(p => p.ProductId)
            : query.OrderBy(p => p.ProductName).ThenBy(p => p.ProductId);
    }

    public Task<List<Product>> SearchAsync(string? search)
    {
        return FilterAsync(new ProductQueryParameters { Search = search });
    }

    public async Task<List<Product>> FilterAsync(ProductQueryParameters parameters)
    {
        var filtered = BuildFilteredQuery(parameters);
        return await ApplySorting(filtered, parameters.SortBy, parameters.SortOrder)
            .ToListAsync();
    }

    public async Task<(List<Product> Items, int TotalCount)> GetPagedAsync(ProductQueryParameters parameters)
    {
        var filteredQuery = BuildFilteredQuery(parameters);
        var totalCount = await filteredQuery.CountAsync();
        var sortedQuery = ApplySorting(filteredQuery, parameters.SortBy, parameters.SortOrder);

        var items = await sortedQuery
            .Skip((parameters.PageNumber - 1) * parameters.PageSize)
            .Take(parameters.PageSize)
            .ToListAsync();

        return (items, totalCount);
    }

    public async Task<Product?> GetByIdWithCategoryAsync(int id)
    {
        return await _context.Products
            .AsNoTracking()
            .Include(p => p.Category)
            .FirstOrDefaultAsync(p => p.ProductId == id);
    }

    public async Task<Product?> GetByIdAsync(int id)
    {
        return await _context.Products.FindAsync(id);
    }

    public async Task<bool> IsReferencedAsync(int id)
    {
        return await _context.OrderItems.AnyAsync(oi => oi.ProductId == id)
            || await _context.CartItems.AnyAsync(ci => ci.ProductId == id)
            || await _context.Inventories.AnyAsync(i => i.ProductId == id);
    }

    public async Task<Product> AddAsync(Product product)
    {
        _context.Products.Add(product);
        await _context.SaveChangesAsync();
        await _context.Entry(product).Reference(p => p.Category).LoadAsync();
        return product;
    }

    public async Task UpdateAsync(Product product)
    {
        _context.Products.Update(product);
        await _context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Product product)
    {
        _context.Products.Remove(product);
        await _context.SaveChangesAsync();
    }
}
