using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.API.Models;

[Table("Inventory")]
[Index("ProductId", Name = "UQ__Inventor__B40CC6CCF0E497E8", IsUnique = true)]
public partial class Inventory
{
    [Key]
    public int InventoryId { get; set; }

    public int ProductId { get; set; }

    public int StockQuantity { get; set; }

    public int ReorderLevel { get; set; } = 10;

    public DateTime LastUpdated { get; set; }

    [ForeignKey("ProductId")]
    [InverseProperty("Inventory")]
    public virtual Product Product { get; set; } = null!;
}
