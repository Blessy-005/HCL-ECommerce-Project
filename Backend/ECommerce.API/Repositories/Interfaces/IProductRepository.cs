using ECommerce.API.DTOs.Products;
using ECommerce.API.Models;

namespace ECommerce.API.Repositories.Interfaces;

public interface IProductRepository
{
    Task<List<Product>> GetAllWithCategoryAsync();
    Task<List<Product>> SearchAsync(string? search);
    Task<List<Product>> FilterAsync(ProductQueryParameters query);
    Task<(List<Product> Items, int TotalCount)> GetPagedAsync(ProductQueryParameters query);
    Task<Product?> GetByIdWithCategoryAsync(int id);
    Task<Product?> GetByIdAsync(int id);
    Task<bool> IsReferencedAsync(int id);
    Task<Product> AddAsync(Product product);
    Task UpdateAsync(Product product);
    Task DeleteAsync(Product product);
}
