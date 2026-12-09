using ECommerce.API.Models;

namespace ECommerce.API.Repositories.Interfaces;

public interface IProductRepository
{
    Task<List<Product>> GetAllWithCategoryAsync();
    Task<List<Product>> SearchAsync(string? search);
    Task<Product?> GetByIdWithCategoryAsync(int id);
    Task<Product?> GetByIdAsync(int id);
    Task<bool> IsReferencedAsync(int id);
    Task<Product> AddAsync(Product product);
    Task UpdateAsync(Product product);
    Task DeleteAsync(Product product);
}
