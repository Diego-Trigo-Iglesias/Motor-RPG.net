# TextRPG — Terminal RPG

[![.NET 8](https://img.shields.io/badge/.NET-8.0-blueviolet?logo=dotnet)](https://dotnet.microsoft.com/)
[![Raylib-cs](https://img.shields.io/badge/Raylib-5.0-green)](https://github.com/ChrisDill/Raylib-cs)
[![Version](https://img.shields.io/badge/version-1.1.0-blue)](https://github.com/diego-trigo-iglesias/Motor-RPG.net/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Jugar Demo](https://img.shields.io/badge/Jugar-Demo-ff5722?logo=githubpages)](https://diego-trigo-iglesias.github.io/Motor-RPG.net/)

**TextRPG** es un juego de rol por turnos con sprites pixel art (48×48) renderizados con Raylib, fondos dinámicos con profundidad 3D por localización, animación de viaje con transición de sprites, y versión web en Blazor WebAssembly.

---

## Probar Demo

**Juega desde el navegador:** [https://diego-trigo-iglesias.github.io/Motor-RPG.net/](https://diego-trigo-iglesias.github.io/Motor-RPG.net/)

Demo en WebAssembly sin instalación.

---

## Características

| Característica | Descripción |
|---------------|-------------|
| **Sprites 48×48** | Personajes construidos con shapes programáticas |
| **Sprites de localización 32×16** | Pixel art detallado con paletas de 6-7 colores |
| **Animaciones de ataque** | El personaje se desplaza hacia el enemigo, este retrocede al recibir golpe |
| **Fondos dinámicos 3D** | Cada localización tiene 3 capas de profundidad: fondo, siluetas y foreground |
| **6 localizaciones** | Aldea, Bosque, Cueva, Ruinas, Delta, Mazmorra — cada una con atmósfera única |
| **Animación de viaje** | Transición animada con sprites al cambiar de localización |
| **Efectos visuales** | Partículas en críticos, texto flotante de daño, screen shake, flash en impactos |
| **Respiración idle** | El personaje se mueve ligeramente arriba y abajo |
| **Barras de HP animadas** | Transición suave entre valores actual y nuevo |
| **Menús numerados** | Navegación con teclas 1-6 |
| **Inventario de pociones** | Comprar y usar pociones manualmente en cualquier momento |
| **Historial coloreado** | Mensajes clasificados por tipo con colores distintos |
| **Intención enemiga** | Cada enemigo anuncia su próxima acción: aliento del jefe (×3), carga, escudo restante, veneno o furia |
| **Pasivas de clase** | Mago: +10 % de crítico · Pícaro: +10 % de evasión · Guerrero: más HP y defensa |
| **Ataque fuerte con riesgo** | 1,5× de daño, pero ese turno no puedes esquivar el contraataque |
| **Derrota sin bloqueo** | Si caes, despiertas en la aldea con el HP al máximo y pierdes el 25 % de tu oro y el progreso de la mazmorra |
| **Accesibilidad** | Navegación completa por teclado, foco visible y respeto por `prefers-reduced-motion` |

---

## Cómo ejecutar

```bash
# Requiere .NET 8 SDK
dotnet run --project src/TextRPG
```

### Controles

| Tecla | Acción |
|-------|--------|
| `1` `2` `3` `4` `5` `6` | Elegir opción del menú |
| `U` | Usar poción desde el inventario |
| `ENTER` / `SPACE` | Confirmar / Atacar |
| `B` / `ESC` | Volver / Huir / Salir (incluido el inventario) |
| Teclado alfanumérico | Escribir nombre del personaje |

---

## Arquitectura

```
TextRPG.sln
├── docs/
│   ├── AUDITORIA.md             -- Auditoría de bugs, rendimiento y UX
│   └── COMPARATIVA.md           -- Comparativa con otros RPG y hoja de ruta
├── TextRPG/                     -- Juego principal (Raylib)
│   ├── Program.cs               -- Entry point
│   ├── Game.cs                  -- Bucle 60fps + state machine
│   ├── Input/
│   │   └── InputManager.cs      -- Teclado con detección por frame
│   ├── Rendering/
│   │   └── GameRenderer.cs      -- Coordinador de renderizado
│   ├── Drawing/
│   │   ├── Backgrounds.cs       -- Fondos multi-capa por localización
│   │   ├── UIElements.cs        -- Paneles, HP, log, menús
│   │   ├── Effects.cs           -- Partículas, floating text, flash, shake
│   │   └── SpriteLoader.cs      -- Carga texturas desde PixelSprite
│   ├── Screens/
│   │   └── Menus.cs             -- Generación de menús textuales
│   └── Core/
│       └── Actions.cs           -- Puente dominio ↔ UI Desktop
│
├── TextRPG.Core/                -- Librería compartida
│   ├── Models/                  -- Player, Enemy, Location, GameState
│   ├── Engine/                  -- CombatEngine, ICombatEngine
│   ├── PixelArt/                -- Sprites pixel art (48×48, 32×32, 16×16)
│   ├── SaveSystem/              -- ISaveManager, SaveManager (JSON)
│   ├── Rendering/               -- IconPalette
│   ├── GameActions.cs           -- Lógica pura de dominio (usado por Desktop y Web)
│   └── Enums/                   -- CharacterClass
│
├── TextRPG.Web/                 -- Demo para GitHub Pages (Blazor WASM)
└── TextRPG.Tests/               -- Tests unitarios
```

---

## Tests

```bash
dotnet test
```

68 tests que cubren:
- **Combate**: simulación de rondas, victoria/derrota y comportamientos de los enemigos (escudo, veneno, furia, ciclo del jefe)
- **Reglas**: un enemigo que cae no contraataca, el escudo no gasta turnos con esquivas, el Ataque Fuerte no se esquiva, pasivas de clase e intención del jefe
- **Acciones**: tienda, equipo, pociones, mazmorra y destinos de viaje válidos
- **Resolución**: recompensas con subida de nivel y derrota (aldea, −25 % de oro, HP al máximo)
- **Jugador**: creación por clase, level up, curación, experiencia
- **Saves**: guardado/carga JSON, múltiples slots, archivos corruptos

GitHub Actions los ejecuta en cada push a `master` y en cada pull request.

---

## Reglas de combate

| Regla | Valor |
|-------|-------|
| Golpe crítico | 15 % (25 % para el Mago), ×2 de daño |
| Evasión del héroe | 10 % (20 % para el Pícaro) |
| Evasión enemiga | 8 % |
| Atacar | Daño normal |
| Ataque fuerte | ×1,5 de daño; ese turno no puedes esquivar |
| Defender | −50 % daño recibido y −50 % daño infligido |
| Escudado | −50 % de daño durante sus 2 primeros golpes recibidos |
| Venenoso | Aplica veneno: 3 HP por turno durante 3 turnos |
| Berserker | Al bajar del 50 % de HP ataca con ×1,5 |
| Jefe | Carga 2 turnos (daño a la mitad) y desata su aliento (×3); se enfurece al 30 % de HP (×1,5) |
| Derrota | Despiertas en la aldea con el HP al máximo y pierdes el 25 % de tu oro |

---

## Documentación

- [Auditoría](docs/AUDITORIA.md): bugs críticos y altos encontrados, correcciones, optimizaciones y trabajo pendiente.
- [Comparativa con otros RPG](docs/COMPARATIVA.md): análisis de juegos de mercado y de GitHub, matriz de características y hoja de ruta.

---

## GitHub Pages

La demo se actualiza sola: con cada cambio en `src/`, el workflow `gh-pages.yml` pasa los tests, compila la demo y la sube a la carpeta `docs/` de la rama `gh-pages`, que es la que sirve GitHub Pages.

---

## Tecnologías

- **[.NET 8](https://dotnet.microsoft.com/)** — Runtime y SDK
- **[Raylib-cs](https://github.com/ChrisDill/Raylib-cs)** — Renderizado 2D con aceleración hardware
- **[Blazor WASM](https://dotnet.microsoft.com/apps/aspnet/web-apps/blazor)** — Versión web para GitHub Pages
- **[xUnit](https://xunit.net/)** — Tests unitarios
- **System.Text.Json** — Serialización de partidas

---

## Licencia

[MIT](LICENSE)
