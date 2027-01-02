# Leyendas de Valdumbra

[![.NET 8](https://img.shields.io/badge/.NET-8.0-blueviolet?logo=dotnet)](https://dotnet.microsoft.com/)
[![Raylib-cs](https://img.shields.io/badge/Raylib-5.0-green)](https://github.com/ChrisDill/Raylib-cs)
[![Version](https://img.shields.io/badge/version-1.12.1-blue)](https://github.com/diego-trigo-iglesias/Motor-RPG.net/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Jugar Demo](https://img.shields.io/badge/Jugar-Demo-ff5722?logo=githubpages)](https://diego-trigo-iglesias.github.io/Motor-RPG.net/)

**Leyendas de Valdumbra** (antes TextRPG) es un juego de rol por turnos con sprites pixel art (personajes 64×64 y enemigos 32×32) con rampas de color y contorno, fondos multicapa con atmósfera animada (nubes, haces de luz, niebla, partículas y luces), animaciones de combate con poses, partículas, cámara de impacto y sombras, y versión web en Blazor WebAssembly.

---

## Probar Demo

**Juega desde el navegador:** [https://diego-trigo-iglesias.github.io/Motor-RPG.net/](https://diego-trigo-iglesias.github.io/Motor-RPG.net/)

Demo en WebAssembly sin instalación.

---

## Características

| Característica | Descripción |
|---------------|-------------|
| **Sprites 64×64** | Héroes con rampas de color (30+ tonos), sombreado, contorno y detalles propios: armadura, capa, escudo y espada (Guerrero); sombrero, barba y bastón con orbe (Mago); capucha, cuero y dagas gemelas (Pícaro) |
| **Enemigos 32×32** | Rata, goblin, esqueleto, orco y dragón rediseñados con sombreado, ojos brillantes, armas y contorno |
| **Sprites de localización 32×16** | Pixel art detallado con paletas de 6-7 colores |
| **Animaciones de ataque** | Poses sobre el sprite real (inclinación, zancada, salto y ondeo de capa), embestida con estela, arcos de tajo, dash y teletransporte, impacto con zoom de cámara, destello, partículas propias (chispas doradas en críticos), temblor y flash |
| **Fondos dinámicos con atmósfera** | Capas con perspectiva atmosférica (montañas y templos lejanos, copas, techos rocosos, muros de ladrillo), nubes a la deriva, haces de luz, niebla, ondas en el agua, antorchas parpadeantes con halo, motas y brasas; viñeta radial |
| **6 localizaciones** | Aldea, Bosque, Cueva, Ruinas, Delta, Mazmorra — cada una con paleta, luces y partículas propias |
| **Animación de viaje** | Transición animada con sprites al cambiar de localización |
| **Efectos visuales** | 6 efectos de combate rediseñados en pixel art multicolor (corte, explosión crítica, curación, fuego, esquiva y victoria), partículas, texto flotante de daño, screen shake y flash |
| **Respiración idle** | El personaje se mueve ligeramente arriba y abajo |
| **Barras de HP animadas** | Degradado, divisiones, marco con brillo y barra fantasma que marca el daño recibido |
| **Menús numerados** | Navegación con teclas 1-8 y atajos contextuales |
| **Intención enemiga** | Cada enemigo anuncia su próxima acción: aliento del jefe (×3), carga, escudo restante, veneno o furia |
| **Habilidades de clase** | 1 uso por combate: Embestida (Guerrero, aturde), Misil arcano (Mago, ignora escudo y defensa), Puñalada trapera (Pícaro, crítico ×2 garantizado que ignora escudo y defensa) |
| **Pasivas de clase** | Mago: +10 % de crítico · Pícaro: +10 % de evasión · Guerrero: más HP y defensa |
| **Ataque fuerte con riesgo** | 1,5× de daño, pero ese turno no puedes esquivar el contraataque |
| **Botín y consumibles** | 25 % de botín por combate (poción pequeña, antídoto o bomba) y poción grande garantizada del jefe; antídoto y bomba (30 daño directo) en tienda |
| **Inventario y tienda completos** | Equipar y desequipar objetos, vender por la mitad de precio, 7 artículos en tienda |
| **Misiones** | Primera sangre (+25 oro), Explorador de la mazmorra (poción grande al llegar al piso 3) y Cazador de dragones (+200 oro) |
| **Mazmorra con decisiones** | Antorcha (100; −15 por combate, −10 por piso), oscuridad con −25 % de daño si se apaga, y elección entre 2 salas por piso: común, descanso (25 % HP y +25 antorcha), tesoro (oro extra) o élite (enemigo ×1,2, recompensas ×1,5) |
| **Semilla y reto diario** | Semilla oculta tras un interruptor opcional explicado paso a paso (con botón aleatorio y pista); el reto diario muestra la semilla de hoy sin pedir nada; mejor marca local (top 5) |
| **Iconos vectoriales** | Sin emojis en la interfaz: SVG en la web (componente `Icon`), iconos dibujados con trazados en el canvas y etiquetas textuales en escritorio |
| **Selección de clase animada** | Escena en el lienzo con los tres héroes, haces de luz y tajos periódicos; tarjetas con miniatura animada (idle + ataque), rol, descripción, estadísticas y habilidad |
| **Diseño móvil a pantalla completa** | Layout a `100dvh` con canvas fijo arriba y panel con scroll; horizontal en dos columnas; sin pie de página en móvil ni barras de scroll del documento |
| **Copia de seguridad** | Exportar e importar la partida en web como texto JSON, con validación y migración |
| **Guardado versionado** | Esquema 2 con migraciones automáticas de partidas antiguas (semilla, antorcha, misiones, usos de habilidad) |
| **Sonido opcional** | Efectos sintetizados con WebAudio en web y WAV con Raylib en escritorio; tecla `M` para silenciar |
| **Bilingüe español / inglés** | Interfaz, objetos, misiones, enemigos, mensajes y canvas en español o inglés; se cambia con `L` o el botón de idioma del título (la web lo recuerda en el navegador; el escritorio parte del idioma del sistema) |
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
| `1`–`8` | Elegir opción del menú (combate: 1 Atacar, 2 Fuerte, 3 Defender, 4 Habilidad, 5 Poción, 6 Bomba, 7 Antídoto, 8 Huir) |
| `U` | Usar poción desde el inventario |
| `E` | Equipar el primer objeto equipable desde el inventario (escritorio) |
| `V` | Vender el primer objeto en la tienda |
| `M` | Silenciar / activar el sonido |
| `L` | Cambiar de idioma (español / English): en cualquier pantalla de la web y en el título del escritorio |
| `ENTER` / `SPACE` | Confirmar / Atacar |
| `B` / `ESC` | Volver / Huir / Salir (incluido el inventario) |
| Teclado alfanumérico | Escribir nombre del personaje o semilla |

---

## Arquitectura

```
TextRPG.sln
├── docs/
│   ├── AUDITORIA.md             -- Auditoría de bugs, rendimiento y UX
│   ├── COMPARATIVA.md           -- Comparativa con otros RPG y hoja de ruta
│   └── IDEAS.md                 -- Lista de mejoras por hacer
├── TextRPG/                     -- Juego principal (Raylib)
│   ├── Program.cs               -- Entry point
│   ├── Game.cs                  -- Bucle 60fps + state machine
│   ├── Audio/
│   │   └── SoundFx.cs           -- Efectos de sonido con Raylib (M para silenciar)
│   ├── Assets/                  -- WAV sintetizados para el escritorio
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
│   ├── Models/                  -- Player, Enemy, Location, GameState, Item, Quest, DungeonRoomType
│   ├── Engine/                  -- CombatEngine, ICombatEngine, CombatRound, PlayerAction
│   ├── PixelArt/                -- Sprites pixel art (64×64, 32×32, 16×16 y efectos)
│   ├── SaveSystem/              -- ISaveManager, SaveManager (JSON) y SaveMigrations
│   ├── Rendering/               -- IconPalette
│   ├── Constants/               -- GameConstants, ShopCatalog
│   ├── Localization/            -- Loc (es/en), LocEnglish y diccionarios de dominio, web y escritorio
│   ├── GameActions.cs           -- Lógica pura de dominio (usado por Desktop y Web)
│   └── Enums/                   -- CharacterClass
│
├── TextRPG.Web/                 -- Demo para GitHub Pages (Blazor WASM)
├── TextRPG.Tests/               -- Tests unitarios de dominio (xUnit)
└── TextRPG.Web.Tests/           -- Tests de componentes Razor (bUnit)
```

---

## Tests

```bash
dotnet test TextRPG.sln
dotnet test src/TextRPG.Web.Tests/TextRPG.Web.Tests.csproj
```

**152 tests de dominio** (xUnit) que cubren:
- **Combate**: simulación de rondas, victoria/derrota y comportamientos de los enemigos (escudo, veneno, furia, ciclo del jefe)
- **Reglas**: un enemigo que cae no contraataca, el escudo no gasta turnos con esquivas, el Ataque Fuerte no se esquiva, pasivas de clase e intención del jefe
- **Habilidades**: Embestida aturde y gasta el uso, sin usos actúa como ataque normal, Misil arcano ignora escudo con daño fijo, Puñalada trapera critica siempre ignorando escudo, oscuridad −25 %
- **Botín y misiones**: probabilidades, poción del jefe, multiplicadores de élite, misiones únicas y recompensas
- **Mazmorra**: salas deterministas por semilla, descanso/tesoro/élite, antorcha y oscuridad, mejor piso
- **Acciones**: tienda, venta, equipar/desequipar, pociones, bomba, antídoto, destinos de viaje válidos
- **Resolución**: recompensas con subida de nivel y derrota (aldea, −25 % de oro, HP al máximo)
- **Jugador**: creación por clase, level up, curación, experiencia
- **Saves**: guardado/carga JSON, múltiples slots, archivos corruptos, migración de partidas antiguas (esquema 2)
- **Semilla y puntuación**: reto diario determinista, puntuación creciente
- **Localización es/en**: catálogo inglés de objetos, misiones, localizaciones, habilidades, enemigos, intenciones y acciones; normalización de códigos de idioma, evento de cambio y vuelta al español
- **Pixel art**: personajes 64×64 y enemigos 32×32 con detalle, contorno y paleta rica, diseños distintos por clase/enemigo, mapeo bilingüe de enemigos, efectos multicolor y mezcla de color
- **Esqueletos**: cada esqueleto nombra solo piezas que tiene y, en reposo, sus piezas recomponen el sprite original

**12 tests de componentes Razor** (bUnit): título con reto diario/marca/copia, panel de combate con habilidad y objetos (y sin habilidad si no quedan usos), inventario con misiones y equipar/desequipar, tienda con compra/venta, panel de copia de seguridad, título/combate en inglés, iconos SVG sin emojis, creación de personaje con tres clases y miniaturas animadas, selección de clase, semilla opcional que solo acepta dígitos y reto diario con la semilla de hoy.

GitHub Actions ejecuta ambos proyectos y compila el escritorio y la demo web en cada push a `master` y en cada pull request.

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
| Habilidad de clase | 1 uso por combate. Guerrero: Embestida (golpe seguro sin crítico que aturde un turno). Mago: Misil arcano (daño fijo ATK+5 que ignora escudo, defensa, esquiva y crítico). Pícaro: Puñalada trapera (crítico ×2 garantizado que ignora escudo y defensa) |
| Escudado | −50 % de daño durante sus 2 primeros golpes recibidos |
| Venenoso | Aplica veneno: 3 HP por turno durante 3 turnos |
| Berserker | Al bajar del 50 % de HP ataca con ×1,5 |
| Jefe | Carga 2 turnos (daño a la mitad) y desata su aliento (×3); se enfurece al 30 % de HP (×1,5) |
| Oscuridad | Con la antorcha a 0, todo el daño que infliges se multiplica por 0,75 |
| Botín | 25 % de probabilidad por combate (45 % poción pequeña, 30 % antídoto, 25 % bomba); el jefe suelta siempre poción grande |
| Venta | Mitad del precio de compra (mínimo 1 de oro) |
| Derrota | Despiertas en la aldea con el HP al máximo y pierdes el 25 % de tu oro |

## Mazmorra, misiones y guardado

- **Antorcha**: empiezas con 100; cada combate gasta 15 y cada piso 10. La sala de descanso recupera 25 de antorcha y un 25 % del HP máximo.
- **Salas**: en los pisos 2–4 eliges entre 2 salas distintas generadas de forma determinista con la semilla: Salón común, Sala de descanso, Cámara del tesoro (20 + 10 × piso de oro) o Guarida de élite (enemigo ×1,2 de stats y nombre "Élite · …", recompensas ×1,5).
- **Misiones**: *Primera sangre* (gana un combate, +25 oro), *Explorador de la mazmorra* (alcanza el piso 3, poción grande) y *Cazador de dragones* (vence al jefe final, +200 oro).
- **Semilla y reto diario**: la semilla decide las salas; el reto diario usa la fecha (yyyyMMdd) como semilla. Las mejores marcas (puntuación = nivel ×100 + victorias ×10 + mejor piso ×50 + oro/10 + 500 si ganas) se guardan localmente (top 5).
- **Guardado**: esquema 2; `SaveMigrations.Normalize` completa partidas antiguas al cargarlas (semilla derivada de la fecha de creación, antorcha, usos de habilidad, listas nulas).
- **Copia de seguridad web**: menú `[8]` o título `[4]`; exporta el JSON al portapapeles o archivo y lo importa validándolo.
- **Idioma**: el diccionario inglés usa el texto español como clave (`Loc.T`/`Loc.F`), así que el español nunca cambia. En la web el idioma se guarda en `localStorage` (`TextRPG_lang`) y por defecto sigue al navegador; en escritorio parte del idioma del sistema. Al cargar una partida guardada se re-traducen los nombres y descripciones de los objetos por Id.

---

## Mejora visual (1.4.0)

La versión 1.4.0 rediseña el apartado gráfico a partir de referencias de pixel art y render 2D:

- **Sprites propios** — Héroes de 64×64 (antes 48×48) y enemigos de 32×32 (antes 16×16) dibujados con rampas de 3–5 tonos, luz superior izquierda, contorno oscuro de 1 px y detalles característicos; 6 efectos de combate multicolor (24×10–18).
- **Render web (`canvasRenderer.js`)** — Caché de sprites con hash de contenido y silueta coloreada para destellos de impacto, sombras elípticas, halos radiales, partículas de combate, barra de vida con degradado y fantasma de daño, registro con panel degradado y título animado con los tres héroes.
- **Fondos y atmósfera** — Capas lejanas con perspectiva atmosférica y capa viva por localización: nubes a la deriva, haces de luz, niebla, ondas en el agua, antorchas con parpadeo, motas de polvo y brasas ascendentes.
- **Escritorio (Raylib)** — Capa de atmósfera animada en `Backgrounds.cs`, sombras y resplandores en combate en `GameRenderer.cs`, y los mismos sprites del núcleo.
- **Interfaz web** — Paneles con degradado y bisel, botones con brillo al pasar el ratón, título con degradado y foco visible; se respeta `prefers-reduced-motion`.

El arte se previsualizó con un script local que compone hojas PNG a partir de las mismas coordenadas C#; la verificación visual en navegador o Raylib queda pendiente de revisión manual tras el despliegue, como se indica en [AUDITORIA.md](docs/AUDITORIA.md).

Referencias usadas para el diseño: [tiny-dungeon](https://github.com/FireZenk/tiny-dungeon) (lienzo 2D y máscara de luz), [pixel-art shading](https://makepixel.ai/guide/pixel-art-shading/) (foco único, rampas y brillos), [pixel-art animation](https://pixor.art/learn/pixel-art-animation/) (poses clave y squash & stretch), [técnicas de sprites](https://www.spritecook.ai/learn/techniques) (perspectiva atmosférica y agua), [fondos animados](https://www.skillleaderboard.com/skill/mengto/animated-pixel-backgrounds), [postprocesado en Raylib-cs](https://github.com/meatcorps/Documentation/blob/main/docs/raylibcs/postprocessing.md) y [Ebb visual polish](https://a327ex.com/logs/ebb-visual-polish).

---

## Interfaz, iconos y móvil (1.5.0)

La versión 1.5.0 se centra en la claridad y el aprovechamiento de la pantalla, especialmente en móvil:

- **Sin emojis** — La interfaz web usa un componente `Icon` con SVG vectoriales (stroke de 2 px, 29 iconos) en botones, títulos, avisos, tarjetas de clase y viaje; el canvas dibuja altavoz, luna y diana con trazados propios; el escritorio y el núcleo cambian los pictogramas por etiquetas textuales ([ENFURECIDO], [JEFE FINAL], ADVERTENCIA, Alerta: …) y el jefe pasa a llamarse «Dragón Ancestral».
- **Layout móvil a pantalla completa** — En pantallas de hasta 900 px se oculta el pie, el contenedor ocupa `100dvh`, el lienzo queda fijo arriba y el panel tiene su propio scroll; por debajo de 480 px se compactan las tarjetas y en horizontal (altura ≤ 560 px) se reparte en dos columnas lienzo + panel.
- **Selección de clase con animación** — El lienzo muestra a Guerrero, Mago y Pícaro en una sala con haces de luz, respiración idle y un tajo épico periódico con partículas; cada tarjeta incluye miniatura animada (idle + ataque), rol, descripción, HP/ATK/DEF y habilidad de clase.
- **Semilla comprensible** — La semilla queda oculta por defecto tras el interruptor «Jugar una aventura concreta (opcional)», con una explicación breve, campo que solo admite hasta 9 dígitos, botón «Aleatoria» y una pista que muestra la semilla elegida; el reto diario enseña la semilla de hoy sin pedir nada.
- **Viajes y ayuda** — El panel de viaje muestra icono, nombre, descripción y distintivo de Mazmorra; los menús separan la tecla pulsable del icono y el foco de texto.

---

## Combate épico por clase (1.6.0)

La versión 1.6.0 convierte cada ronda de combate en una coreografía propia, tanto en la web (lienzo 2D) como en el escritorio (Raylib):

- **Guerrero** — Ataque con carrera corta, estela de velocidad y tajo amplio de tres capas; Ataque Fuerte con salto, arco descendente, impacto sísmico, grieta en el suelo y doble onda; Embestida con arranque relámpago, ariete de energía, onda de choque y aturdimiento con estrellas.
- **Mago** — Círculo mágico bajo el héroe, orbe que crece en la mano, proyectil con estela y explosión de impacto; el Ataque Fuerte carga orbes en órbita y provoca una nova; la habilidad convoca tres orbes, dispara un haz arcano con ráfagas y culmina en nova con círculo bajo el enemigo.
- **Pícaro** — Desaparición con humo, dash con estelas fantasma y tajos en X; el Ataque Fuerte aparece detrás del enemigo y lo cruza con tres tajos; la habilidad se desvanece, apuñala desde atrás y reaparece en su posición.
- **Defensa y enemigo** — Burbuja de escudo con hexágonos y ondas al bloquear; el enemigo embiste con zarpazos, lanza globos venenosos, azota con un cono de fuego si es el jefe, muestra aura de furia, escudo rompible, salto de esquiva, estrellas de aturdimiento y disolución con ceniza al morir.
- **Impacto y ritmo** — Congelación de fotogramas (hit-stop), sacudida y destello de color por tipo de golpe, partículas por impacto, números flotantes de daño/crítico/curación/esquiva y respeto a `prefers-reduced-motion`.
- **Selección de clase y miniaturas** — Guerrero, Mago y Pícaro se presentan con su ataque propio (tajo, orbe con círculo mágico, dash con X) tanto en la escena como en las tarjetas.
- **Verificación** — `node --check` al canvas, prueba de humo en Node con canvas simulado (132 escenarios de clase/acción/estado y 17 340 fotogramas sin errores) y 4 tests nuevos de `WebRenderer.GetRenderState` (acción, clase, crítico, esquiva, escudo, aturdimiento, furia, aliento y muerte) en GitHub Actions; recursos versionados (`?v=160`).

---

## Movimiento real del pixel art (1.7.0)

La versión 1.7.0 ataca la queja de que las animaciones seguían siendo planas: los sprites ya no se deslizan como una imagen rígida, sino que se deforman por bandas (inclinación, curvatura, zancada y ondeo de capa) con poses clave por clase y acción, y el impacto se siente con cámara.

- **Poses sobre el sprite real** — `drawSpriteFlexOn` dibuja el mismo pixel art oficial en 16 bandas horizontales (8 en los enemigos) con `lean`, `bend`, `step`, `wave/waveAmp`, rotación y escala: el guerrero se agazapa, corre inclinado y aterriza con el arma; el mago levita con la capa ondeando y tiembla al cargar; el pícaro se desvanece, reaparece y acuchilla; el enemigo retrocede, se tambalea aturdido, salta para esquivar o gira y se disuelve al morir.

- **Cámara de impacto** — `cameraPunch` añade un golpe de zoom alrededor del punto de impacto (con `imageSmoothingEnabled = false` para no emborronar el pixel art) que decae en unas décimas de segundo y se suma a la sacudida y al hit-stop.

- **Coreografía por clase y acción** — Ataque normal, Ataque Fuerte, habilidad y Defensa tienen tiempos y efectos propios: carrera con líneas de velocidad y arcos de tajo que caben en pantalla, salto con polvo y ondas sísmicas, círculos mágicos con runas, orbe y haz arcano con rayos y anillos viajeros, teletransporte con humo, puñalada y estelas fantasma, burbuja de escudo, cono de fuego del jefe y garras o veneno del enemigo.

- **Idle en todo el juego** — La escena principal, la selección de clase y las miniaturas usan las mismas poses flexibles, así que el sprite respira, se balancea y la capa ondea también fuera del combate.

- **Capturas de la nueva versión** — Generadas desde el render real con los sprites del núcleo y el estado de combate que consume `canvasRenderer.js`:

| Guerrero: Ataque Fuerte | Mago: Misil arcano |
|---|---|
| ![Guerrero ejecutando un ataque fuerte con arco de tajo, impacto y ondas en el suelo](docs/capturas/combate-guerrero.webp) | ![Mago lanzando un haz arcano contra un esqueleto entre círculos mágicos](docs/capturas/combate-mago.webp) |

| Pícaro: ataque con tajo gemelo | Jefe: cono de fuego contra el escudo |
|---|---|
| ![Pícaro lanzándose al ataque con estelas de velocidad y explosión de impacto](docs/capturas/combate-picaro.webp) | ![Dragón lanzando su cono de fuego contra el héroe protegido por una burbuja de escudo](docs/capturas/combate-dragon.webp) |

- **Verificación** — `node --check` al canvas, prueba de humo en Node con canvas simulado (132 escenarios y 31 860 fotogramas sin errores) y capturas revisadas una a una en un banco de pruebas local determinista con el render real; recursos versionados (`?v=170`). El escritorio (Raylib) conserva la coreografía 1.6.0.

---

## Vida en todo el juego (1.8.0)

La versión 1.8.0 saca el movimiento del combate y lo lleva al resto del juego, con sello propio para cada criatura:

- **Título animado** — Los tres héroes del título usan poses flexibles (respiran, se inclinan y la capa ondea) y, cada pocos segundos, cada clase ensaya su ataque con su propio efecto: el guerrero lanza un tajo con estela, el mago enciende un orbe sobre un círculo mágico y el pícaro se lanza en un dash con tajo en X.

- **Cada enemigo se mueve a su aire** — La rata da saltitos nerviosos, el goblin rebota al andar, el esqueleto traquetea y se tambalea, el orco respira pesado con zancada lenta y el dragón flota con aleteo y vaivén; el sello se atenúa mientras la criatura ataca para no tapar su embestida. Se reconoce por el nombre del enemigo en español o inglés y el resto usa una pose genérica.

- **Captura de la nueva versión** — Pantalla de título con el mago invocando su orbe:

![Pantalla de título con el guerrero, el mago con un orbe y círculo mágico, y el pícaro](docs/capturas/titulo.webp)

- **Verificación** — `node --check` al canvas y prueba de humo en Node con canvas simulado (132 escenarios y 31 860 fotogramas sin errores); sin cambios en C# y recursos versionados (`?v=180`).

---

## La descripción del lugar, entera (1.12.1)

En el lienzo web, la descripción del lugar se cortaba a unos 21 caracteres y «Ruinas del Antiguo Reino» se salía por el borde. Ahora nombre y descripción se reparten en varias líneas dentro del panel del lugar, que crece con el texto.

## Leyendas de Valdumbra (1.12.0)

La 1.12.0 cambia el nombre del juego y el tono de sus textos; las reglas, las cifras y los botones no cambian:

- **Nombre nuevo.** El juego se llama «Leyendas de Valdumbra» («Legends of Valdumbra» en inglés), con el lema «Forja tu leyenda antes de que caiga la noche.». En la pantalla de título se lee «LEYENDAS DE» sobre «VALDUMBRA» para que quepa en un móvil de 320 px; cambian también la pestaña del navegador, la página de carga y la ventana de escritorio.
- **Textos con más peso.** Valdumbra es el reino donde ocurre todo. Se reescriben, en español e inglés, la pantalla de título, la creación de personaje y las tres clases, las descripciones de las seis localizaciones (mazmorra incluida), el inicio de combate, la victoria, la derrota, las tres misiones y el final.
- **Lo que no cambia.** El repositorio y sus direcciones, los proyectos `TextRPG.*` y las claves de guardado (`TextRPG_save` en el navegador y la carpeta `TextRPG` en escritorio): las partidas guardadas siguen cargando.

## El escritorio también por piezas (1.11.0)

La 1.11.0 lleva el combate articulado de la web a la aplicación de escritorio (Raylib); las reglas no cambian:

- **Mismos cuerpos y mismos golpes.** Héroes y monstruos se mueven por piezas con la coreografía de la 1.10.0: brazo armado hacia atrás, descarga y recuperación, rodillas que se doblan, piernas que dan zancadas al cargar, reacción al golpe y desplome al morir. También respiran por piezas en el título y en la creación de personaje.
- **El escritorio vuelve a compilar.** Un error de tipos de la 1.6.0 impedía compilarlo y la integración continua no lo veía porque no lo compilaba; ahora lo hace en cada cambio.
- **Enemigo nuevo a la vista.** Tras matar a un enemigo, el siguiente ya no aparecía hasta el primer golpe.
- **Diferencias con la web.** En escritorio los giros no se ajustan a la rejilla de píxeles, no hay parpadeo ni balanceo del torso y la magia del mago no sigue la punta del bastón.

## Combate articulado (1.10.0)

La 1.10.0 rehace cómo se mueven héroes y monstruos en el lienzo web; las reglas no cambian:

- **Cuerpos por piezas.** Cada sprite se trocea en cabeza, brazos, piernas y arma, y cada pieza gira sobre su articulación (el arma cuelga del brazo). Ya nada se desplaza como un bloque ni se estira como gelatina: al encogerse doblan las rodillas y al andar mueven las piernas desde la cadera.
- **Golpes con peso.** Cada ataque arma el brazo hacia atrás, descarga pasándose de largo y recupera. El guerrero tala de arriba abajo con zancada, el mago alza el bastón y lo voltea entero en el conjuro pesado, y el pícaro da dos estocadas alternas y cruza las dagas al defender. Al recibir un golpe la cabeza y los brazos acusan el impacto.
- **Monstruos con gesto propio.** La rata se encabrita y muerde, el goblin clava la daga desde arriba, el esqueleto (al que le castañetea la mandíbula) y el orco dan un tajo de molinete por encima de la cabeza, y el dragón abre las alas al cargar y adelanta la cabeza al soplar. Al morir se desarman: sueltan el arma y dejan caer cabeza y brazos.
- **La magia sale del bastón.** El orbe, las chispas y el rayo del mago nacen de la punta del bastón, que ahora se mueve.
- **Semilla opcional.** Al crear personaje, la casilla de «aventura concreta» ya no aparece marcada con el texto `_seedInput`.

## Confirmación antes de sustituir la partida y furia a tiempo (1.9.2)

La 1.9.2 cierra lo que la 1.9.1 dejó a medias, sin contenido nuevo:

- **Guardado.** Crear un personaje cuando ya hay una partida guardada pide confirmación antes de sustituirla, con ratón o con teclado. En escritorio, si el guardado manual falla (disco lleno o protegido) el menú lo dice en vez de cerrarse el juego.
- **Combate.** Una bomba que deja al Berserker o al jefe bajo su umbral los enfurece en el acto: la intención cambia al momento y su siguiente golpe ya pega ×1,5 (antes esa furia llegaba una ronda tarde).

## Partidas a salvo y reglas que cuadran (1.9.1)

La 1.9.1 corrige lo que encontró la auditoría del código, sin contenido nuevo:

- **Guardado.** Recargar la página en mitad de un combate de mazmorra retoma ese combate en vez de dar el piso por superado. En el título, Enter continúa la partida guardada; crear un personaje nuevo avisa de que la sustituye y tiene botón de volver. Si el navegador no deja guardar, el juego lo dice.
- **Combate.** La furia del Berserker y del jefe empieza en la ronda siguiente al golpe que la provoca. La Embestida gasta el escudo como cualquier golpe. Un enemigo venenoso que muere en esa ronda ya no envenena. Pociones y curandero no se cobran con la vida llena. La antorcha no se rellena al recargar.
- **Mazmorra web.** La Araña y el Berserker tienen su propio sprite y movimiento en lugar del goblin.
- **Escritorio.** ESC es «Volver» y solo cierra el juego desde el título; al cerrar se autoguarda fuera de la mazmorra. Tres slots de guardado fijos y la carga abre la partida que se elige.

## Píxel nítido, movimiento articulado y fondos detallados (1.9.0)

La versión 1.9.0 rehace cómo se dibuja y se mueve todo lo que aparece en el lienzo:

- **Píxeles que no bailan** — Cada sprite se compone a su resolución nativa y se amplía por un factor entero (héroes ×2, enemigos ×3), con la posición ajustada a la rejilla del propio sprite. El lienzo se amplía también por un factor entero según la pantalla y el navegador solo lo reduce, así que ya no hay columnas de píxeles de anchos distintos ni parpadeo al moverse.

- **Movimiento articulado** — Los héroes dejan de flotar y de deformarse como gelatina: pisan el suelo con su sombra, respiran, parpadean y dan pasos reales al correr (las piernas siguen la distancia recorrida). La espada y el escudo del guerrero, el bastón del mago y las dos dagas del pícaro giran por separado al atacar y al defender. Los enemigos bípedos (goblin, esqueleto y orco) también dan pasos al embestir.

- **Fondos en píxel art con mucho detalle** — Las seis localizaciones se pintan de nuevo a 400×225 con el mismo grano que los personajes y un suelo en perspectiva: aldea al atardecer (casas de entramado con ventanas encendidas, iglesia, molino, pozo y faroles), bosque con rayos de luz, cueva de cristales con charcas, ruinas a contraluz, delta de noche con luna y palafito, y mazmorra con antorchas, estandartes y alfombra. Cada una tiene su capa animada: humo, llamas, luciérnagas, hojas, gotas, niebla, pájaros o reflejos.

- **Viaje andando** — Al viajar, el héroe sale caminando del lugar de origen y entra en el de destino tras un fundido.

- **Igual a cualquier velocidad de pantalla** — El temblor de cámara, las partículas y el viaje avanzan por tiempo y no por fotograma, así que se ven igual a 60 que a 144 Hz.

![Pantalla de título con la aldea al atardecer y los tres héroes](docs/capturas/titulo.webp)

![Pícaro asestando un golpe crítico en la mazmorra, con antorchas, estandartes y alfombra](docs/capturas/combate-mazmorra.webp)

- **Verificación** — `node --check` a los dos archivos JS y recorrido con la compilación real de Blazor en un servidor local: título, selección de clase, escena principal, viaje y combates con las tres clases en cueva, ruinas, delta y mazmorra, sin errores de consola; sin cambios en C# y recursos versionados (`?v=190`). Las cuatro capturas de combate de la sección anterior son de la 1.7.0 y conservan los fondos antiguos.

---

## Documentación

- [Auditoría](docs/AUDITORIA.md): bugs críticos y altos encontrados, correcciones, optimizaciones y trabajo pendiente.
- [Comparativa con otros RPG](docs/COMPARATIVA.md): análisis de juegos de mercado y de GitHub, matriz de características y hoja de ruta (estado tras 1.9.2).
- [Ideas](docs/IDEAS.md): lista de mejoras por hacer.

---

## GitHub Pages

La demo se actualiza sola: con cada cambio en `src/`, el workflow `gh-pages.yml` pasa los tests, compila la demo y la sube a la carpeta `docs/` de la rama `gh-pages`, que es la que sirve GitHub Pages.

---

## Tecnologías

- **[.NET 8](https://dotnet.microsoft.com/)** — Runtime y SDK
- **[Raylib-cs](https://github.com/ChrisDill/Raylib-cs)** — Renderizado 2D con aceleración hardware y audio
- **[Blazor WASM](https://dotnet.microsoft.com/apps/aspnet/web-apps/blazor)** — Versión web para GitHub Pages
- **[xUnit](https://xunit.net/)** — Tests unitarios
- **[bUnit](https://bunit.dev/)** — Tests de componentes Razor
- **System.Text.Json** — Serialización de partidas
- **WebAudio** — Efectos de sonido sintetizados en el navegador

---

## Licencia

[MIT](LICENSE)
