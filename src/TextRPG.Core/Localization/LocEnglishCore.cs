namespace TextRPG.Core;

/// <summary>Traducciones al inglés del dominio: objetos, enemigos, lugares, misiones, salas y mensajes de reglas.</summary>
internal static class LocEnglishCore
{
    public static readonly Dictionary<string, string> Strings = new(StringComparer.Ordinal)
    {
        // Nombre del juego
        ["LEYENDAS DE"] = "LEGENDS OF",
        ["LEYENDAS DE VALDUMBRA"] = "LEGENDS OF VALDUMBRA",

        // Objetos
        ["Poción pequeña"] = "Small Potion",
        ["Restaura 30 HP"] = "Restores 30 HP",
        ["Poción grande"] = "Large Potion",
        ["Restaura 70 HP"] = "Restores 70 HP",
        ["Antídoto"] = "Antidote",
        ["Cura el veneno"] = "Cures poison",
        ["Bomba"] = "Bomb",
        ["Inflige 30 de daño directo al enemigo"] = "Deals 30 direct damage to the enemy",
        ["Amuleto de fuerza"] = "Amulet of Strength",
        ["+5 ATK permanente"] = "Permanent +5 ATK",
        ["Armadura ligera"] = "Light Armor",
        ["+3 DEF"] = "+3 DEF",
        ["Espada de hierro"] = "Iron Sword",
        ["+6 ATK"] = "+6 ATK",
        ["{0} daño directo"] = "{0} direct damage",
        ["Cura veneno"] = "Cures poison",
        ["{0} daño"] = "{0} damage",

        // Misiones
        ["Primera sangre"] = "First Blood",
        ["Vence en tu primer combate por Valdumbra."] = "Win your first battle for Valdumbra.",
        ["Explorador de la mazmorra"] = "Dungeon Crawler",
        ["Desciende hasta el piso 3 de la Mazmorra Profunda."] = "Descend to floor 3 of the Deep Dungeon.",
        ["Cazador de dragones"] = "Dragon Slayer",
        ["Libra a Valdumbra del Dragón Ancestral."] = "Rid Valdumbra of the Ancient Dragon.",

        // Localizaciones
        ["Aldea de Piedragrís"] = "Greystone Village",
        ["El último refugio de Valdumbra. Mientras arda su forja, aún queda esperanza."] = "The last refuge of Valdumbra. While its forge still burns, hope remains.",
        ["Bosque Sombrío"] = "Gloomy Forest",
        ["Árboles retorcidos devoran la luz. Algo antiguo acecha entre las ramas, y no duerme."] = "Twisted trees devour the light. Something ancient lurks among the branches, and it does not sleep.",
        ["Cueva de los Ecos"] = "Cave of Echoes",
        ["Agua helada gotea en la negrura. Cada paso despierta un eco... y algo más."] = "Icy water drips in the blackness. Every step wakes an echo... and something else.",
        ["Ruinas del Antiguo Reino"] = "Ruins of the Old Kingdom",
        ["Columnas caídas y reyes de piedra sin rostro. Aquí cayó la vieja Valdumbra."] = "Fallen columns and faceless kings of stone. Here the old Valdumbra fell.",
        ["Delta del Ocaso"] = "Sunset Delta",
        ["Ciénagas de bruma donde muere el sol. Luces danzantes arrastran al fango a los incautos."] = "Misty marshes where the sun goes to die. Dancing lights drag the unwary into the mire.",
        ["Mazmorra Profunda"] = "Deep Dungeon",
        ["El corazón oscuro de Valdumbra. Muchos bajaron; casi nadie volvió."] = "The dark heart of Valdumbra. Many went down; almost none came back.",

        // Clases y habilidades
        ["Embestida"] = "Charge",
        ["Golpe seguro que aturde al enemigo un turno"] = "Sure hit that stuns the enemy for one turn",
        ["Misil arcano"] = "Arcane Missile",
        ["Ignora escudo y defensa (+{0} daño)"] = "Ignores shield and defence (+{0} damage)",
        ["Puñalada trapera"] = "Backstab",
        ["Golpe crítico garantizado que ignora el escudo"] = "Guaranteed critical hit that ignores the shield",
        ["Habilidad"] = "Skill",
        ["Ataque especial"] = "Special attack",

        // Enemigos
        ["Goblin"] = "Goblin",
        ["Rata Gigante"] = "Giant Rat",
        ["Esqueleto"] = "Skeleton",
        ["Orco Berserker"] = "Orc Berserker",
        ["Dragon Menor"] = "Lesser Dragon",
        ["Rata de las Sombras"] = "Shadow Rat",
        ["Escudado Maldito"] = "Cursed Shieldbearer",
        ["Araña Venenosa"] = "Venomous Spider",
        ["Berserker del Abismo"] = "Abyssal Berserker",
        ["Dragón Ancestral"] = "Ancient Dragon",
        ["¡Aliento de dragón! Ataque masivo (×3)"] = "Dragon breath! Massive attack (×3)",
        ["Cargando aliento (daño reducido a la mitad)"] = "Charging breath (damage halved)",
        ["Ataca enfurecido (×1,5 de daño)"] = "Attacks enraged (×1.5 damage)",
        ["Ataque normal; se enfurecerá al bajar del 50% de HP"] = "Normal attack; will enrage below 50% HP",
        ["Escudo activo ({0} golpes)"] = "Shield active ({0} hits)",
        ["Ataque venenoso ({0} HP/turno durante {1} turnos)"] = "Poisonous attack ({0} HP/turn for {1} turns)",
        ["Ataque normal"] = "Normal attack",
        ["Ataca sin escudo"] = "Attacks without a shield",

        // Mensajes de comportamiento en combate
        ["El escudo del enemigo brilla con energía oscura..."] = "The enemy's shield glows with dark energy...",
        ["El escudo del enemigo comienza a agrietarse..."] = "The enemy's shield begins to crack...",
        ["El veneno corre por tus venas! (-{0} HP por {1} turnos)"] = "Poison runs through your veins! (-{0} HP for {1} turns)",
        ["╔══ EL BERSERKER ENFURECE! ══╗"] = "╔══ THE BERSERKER ENRAGES! ══╗",
        ["El Dragón Ancestral comienza a cargar su aliento..."] = "The Ancient Dragon begins to charge its breath...",
        ["El Dragón acumula energía...  PREPARA TU DEFENSA!"] = "The Dragon gathers energy...  PREPARE YOUR DEFENCE!",
        ["╔══ ¡¡ALIENTO DE DRAGÓN ANCESTRAL!! ══╗"] = "╔══ !!ANCIENT DRAGON BREATH!! ══╗",

        // Acciones (GameActions)
        ["Índice inválido."] = "Invalid index.",
        ["No tienes suficiente oro."] = "You don't have enough gold.",
        ["Has equipado: {0}."] = "Equipped: {0}.",
        ["Has comprado: {0} (en inventario)."] = "Bought: {0} (added to inventory).",
        ["Necesitas {0} oro."] = "You need {0} gold.",
        ["HP completamente restaurado."] = "HP fully restored.",
        ["Ya estás en {0}."] = "You are already in {0}.",
        ["Ya tienes el HP al máximo."] = "Your HP is already full.",
        ["Ese destino no existe."] = "That destination does not exist.",
        ["Viajando a {0}..."] = "Travelling to {0}...",
        ["No tienes pociones en el inventario."] = "You have no potions in your inventory.",
        ["Usaste {0}! +{1} HP."] = "You used {0}! +{1} HP.",
        ["No tienes ese objeto."] = "You don't have that item.",
        ["No estás envenenado: el antídoto no se gasta."] = "You are not poisoned: the antidote is not used up.",
        ["Usas {0}: el veneno desaparece."] = "You use {0}: the poison is gone.",
        ["Lanzas {0}: {1} de daño directo a {2}."] = "You throw {0}: {1} direct damage to {2}.",
        ["Usas {0}: +{1} HP."] = "You use {0}: +{1} HP.",
        ["{0} no se puede usar en combate."] = "{0} cannot be used in combat.",
        ["Vendes {0} por {1} oro."] = "You sell {0} for {1} gold.",
        ["{0} no se puede equipar."] = "{0} cannot be equipped.",
        ["Equipas {0}."] = "You equip {0}.",
        ["No hay nada equipado en esa ranura."] = "Nothing is equipped in that slot.",
        ["Desequipas {0}."] = "You unequip {0}.",
        ["Héroe"] = "Hero",

        // Mazmorra: salas y pisos
        ["Sala de descanso"] = "Rest Room",
        ["Cámara del tesoro"] = "Treasure Chamber",
        ["Guarida de élite"] = "Elite Lair",
        ["Salón común"] = "Common Hall",
        ["Recuperas un 25% de HP y +{0} de antorcha antes del combate"] = "You recover 25% HP and +{0} torch before the fight",
        ["Encuentras oro extra antes del combate"] = "You find extra gold before the fight",
        ["Enemigo más fuerte (x1,2), recompensas x1,5"] = "Stronger enemy (x1.2), x1.5 rewards",
        ["Combate estándar"] = "Standard fight",
        ["Descansas en la sala de descanso: recuperas {0} HP y rellenas la antorcha (+{1})."] = "You rest in the rest room: recover {0} HP and refill the torch (+{1}).",
        ["Encuentras un cofre en la cámara del tesoro: +{0} oro."] = "You find a chest in the treasure chamber: +{0} gold.",
        ["La guarida de élite huele a peligro: el enemigo es más fuerte, pero dará mejores recompensas."] = "The elite lair smells of danger: the enemy is stronger, but the rewards are better.",
        ["Cruzas el salón común sin incidentes."] = "You cross the common hall without incident.",
        ["Élite · {0}"] = "Elite · {0}",
        ["Entrada de la Mazmorra"] = "Dungeon Entrance",
        ["Salón de los Escudos"] = "Hall of Shields",
        ["Cámara de las Telarañas"] = "Chamber of Webs",
        ["Foso del Berserker"] = "Berserker Pit",
        ["Trono del Dragón"] = "Dragon's Throne",
        ["Piso {0}"] = "Floor {0}",

        // Derrota
        ["Has caído en combate... Piedragrís te recoge y cura tus heridas. Pierdes {0} de oro."] = "You have fallen in battle... Greystone takes you in and heals your wounds. You lose {0} gold.",

        // Tienda
        ["[{0}] {1} ({2} oro) {3}"] = "[{0}] {1} ({2} gold) {3}",
        ["[B] Salir"] = "[B] Exit",

        // Efectos de combate (1.6.0)
        ["¡ESQUIVADO!"] = "DODGED!",
        ["¡CRÍTICO!"] = "CRITICAL!",
        ["BLOQUEADO"] = "BLOCKED",
    };
}
