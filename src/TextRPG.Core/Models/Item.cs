namespace TextRPG.Core.Models;

/// <summary>Tipos de objeto en el juego.</summary>
public enum ItemType
{
    Consumable,
    Weapon,
    Armor,
    Amulet,
    Key,
    Quest
}

/// <summary>Slots de equipamiento del personaje.</summary>
public enum EquipmentSlot
{
    None,
    Weapon,
    Armor,
    Amulet
}

/// <summary>Objeto del juego con nombre, tipo y efecto.</summary>
public class Item
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public ItemType Type { get; set; } = ItemType.Consumable;
    public int Value { get; set; }
    public int Price { get; set; }

    // Efectos al usar/aplicar
    public int HealAmount { get; set; }
    public int AttackBonus { get; set; }
    public int DefenseBonus { get; set; }
    /// <summary>Cura el veneno al usarlo.</summary>
    public bool CuresPoison { get; set; }
    /// <summary>Daño directo que inflige al enemigo al lanzarlo (bomba).</summary>
    public int DirectDamage { get; set; }

    public override string ToString() => Name;

    public string ToDetailString()
    {
        var parts = new List<string> { Name };
        if (HealAmount > 0) parts.Add("+" + HealAmount + " HP");
        if (AttackBonus > 0) parts.Add("+" + AttackBonus + " ATK");
        if (DefenseBonus > 0) parts.Add("+" + DefenseBonus + " DEF");
        if (CuresPoison) parts.Add(Loc.T("Cura el veneno"));
        if (DirectDamage > 0) parts.Add(Loc.F("{0} daño directo", DirectDamage));
        return string.Join(" | ", parts);
    }

    /// <summary>Texto corto de estadísticas (ej: "+30HP", "+6ATK").</summary>
    public string ToStatString()
    {
        if (HealAmount > 0) return "+" + HealAmount + "HP";
        if (AttackBonus > 0) return "+" + AttackBonus + "ATK";
        if (DefenseBonus > 0) return "+" + DefenseBonus + "DEF";
        if (CuresPoison) return Loc.T("Cura veneno");
        if (DirectDamage > 0) return Loc.F("{0} daño", DirectDamage);
        return "";
    }
}

/// <summary>Catalogo de objetos predefinidos del juego. Cada acceso crea objetos nuevos con el idioma activo.</summary>
public static class ItemCatalog
{
    public static Item PotionSmall => new()
    {
        Id = "potion_small", Name = Loc.T("Poción pequeña"),
        Description = Loc.T("Restaura 30 HP"), Type = ItemType.Consumable,
        HealAmount = 30, Price = 10
    };

    public static Item PotionLarge => new()
    {
        Id = "potion_large", Name = Loc.T("Poción grande"),
        Description = Loc.T("Restaura 70 HP"), Type = ItemType.Consumable,
        HealAmount = 70, Price = 25
    };

    public static Item Antidote => new()
    {
        Id = "antidote", Name = Loc.T("Antídoto"),
        Description = Loc.T("Cura el veneno"), Type = ItemType.Consumable,
        CuresPoison = true, Price = 12
    };

    public static Item Bomb => new()
    {
        Id = "bomb", Name = Loc.T("Bomba"),
        Description = Loc.T("Inflige 30 de daño directo al enemigo"), Type = ItemType.Consumable,
        DirectDamage = 30, Price = 30
    };

    public static Item AmuletOfStrength => new()
    {
        Id = "amulet_strength", Name = Loc.T("Amuleto de fuerza"),
        Description = Loc.T("+5 ATK permanente"), Type = ItemType.Amulet,
        AttackBonus = 5, Price = 50
    };

    public static Item LightArmor => new()
    {
        Id = "armor_light", Name = Loc.T("Armadura ligera"),
        Description = Loc.T("+3 DEF"), Type = ItemType.Armor,
        DefenseBonus = 3, Price = 40
    };

    public static Item IronSword => new()
    {
        Id = "sword_iron", Name = Loc.T("Espada de hierro"),
        Description = Loc.T("+6 ATK"), Type = ItemType.Weapon,
        AttackBonus = 6, Price = 60
    };

    public static Item GetById(string id) => TryGetById(id, out var item) ? item : PotionSmall;

    /// <summary>Busca un objeto del catálogo por id sin devolver el de reserva.</summary>
    public static bool TryGetById(string id, out Item item)
    {
        switch (id)
        {
            case "potion_small": item = PotionSmall; return true;
            case "potion_large": item = PotionLarge; return true;
            case "antidote": item = Antidote; return true;
            case "bomb": item = Bomb; return true;
            case "amulet_strength": item = AmuletOfStrength; return true;
            case "armor_light": item = LightArmor; return true;
            case "sword_iron": item = IronSword; return true;
            default: item = null!; return false;
        }
    }
}
