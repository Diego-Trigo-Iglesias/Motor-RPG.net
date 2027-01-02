# Auditoría de TextRPG (Motor-RPG.net)

Fecha: 31 de diciembre de 2026 · Versión auditada: 1.0.0 · Versión tras los cambios: 1.12.1

Esta auditoría revisa el código de `TextRPG.Core`, la versión de escritorio (Raylib), la demo web (Blazor WebAssembly + canvas) y los tests. Cada hallazgo indica lo que pasaba, por qué importa y cómo ha quedado. Los cambios están cubiertos por tests en `src/TextRPG.Tests` y `src/TextRPG.Web.Tests`, y las propuestas de mejora se detallan en [COMPARATIVA.md](COMPARATIVA.md).

La primera parte documenta la auditoría de la versión 1.0.0 y su corrección en la 1.1.0. La sección **Iteración 1.2.0** recoge la implementación de la hoja de ruta (puntos 1–9) y el único bug nuevo que encontraron los tests de interfaz. La sección **Iteración 1.3.0** recoge la internacionalización es/en (punto 10). La sección **Iteración 1.4.0** recoge la mejora visual (sprites 64×64/32×32, animaciones, atmósfera y UI). La sección **Iteración 1.5.0** recoge la mejora de interfaz (iconos vectoriales sin emojis, layout móvil a pantalla completa, selección de clase animada y semilla explicada). La sección **Iteración 1.6.0** recoge las animaciones de combate épicas y distintas por clase y acción, y mantiene la limitación de verificación visual. La sección **Iteración 1.7.0** recoge el movimiento real del pixel art en el canvas (poses por bandas del sprite, cámara de impacto) y las capturas revisadas en un banco de pruebas local. La sección **Iteración 1.8.0** recoge la vida fuera del combate: el título con poses y ataques de exhibición y una personalidad de movimiento propia para cada enemigo.

## Resumen

| Severidad | Encontrados | Corregidos en esta iteración |
|-----------|-------------|------------------------------|
| Crítica   | 6           | 6                            |
| Alta      | 6           | 6                            |
| Media     | 8           | 8                            |
| Baja / UX | 5           | 5                            |

El juego compartía la lógica de dominio entre escritorio y web, pero la **resolución de victoria y derrota estaba duplicada en cada interfaz**, y esa duplicación escondía varios bugs que solo aparecían en tiempo de ejecución. La corrección estructural ha sido centralizar ambas transiciones en `GameActions` y hacer que las dos interfaces las consuman.

---

## Críticos

### C1. Morir dejaba la partida bloqueada (web) o la borraba (escritorio)

- **Dónde:** `src/TextRPG.Web/Pages/Game.razor` (rama de derrota de `DoCombatAction`) y `src/TextRPG/Game.cs` (`HandleGameOverInput`).
- **Qué pasaba:** la web autoguardaba el estado con el héroe a **0 HP**. Al recargar y pulsar "Continuar partida" se jugaba con 0 HP y cualquier encuentro terminaba en derrota inmediata. En escritorio, morir fuera de la mazmorra devolvía al título perdiendo la partida; morir dentro volvía a la aldea **con 0 HP**.
- **Corrección:** nueva regla única `GameActions.ResolveDefeat`: el héroe despierta en la aldea con el HP al máximo, pierde el 25 % de su oro (`GameConstants.DefeatGoldLossFraction`), se limpian los efectos de estado y se reinicia la mazmorra. Escritorio y web la usan; al cargar una partida antigua con 0 HP se aplica también (`TryAutoLoad`).
- **Tests:** `GameplayRulesTests.ResolveDefeat_RevivesInVillage_AndLosesGoldAndDungeonProgress`.

### C2. Un enemigo muerto seguía contraatacando

- **Dónde:** `src/TextRPG.Core/Engine/CombatEngine.cs`, `ApplyRound`.
- **Qué pasaba:** se aplicaba el daño del jugador y el del enemigo aunque el enemigo hubiera llegado a 0 HP en esa ronda. La interfaz solo mostraba el contraataque si el enemigo seguía vivo, así que era **daño invisible** que podía matar al jugador en la misma ronda en que ganaba (y otorgaba la victoria igualmente).
- **Corrección:** el contraataque solo se aplica si el enemigo sigue vivo tras el golpe. Además `ResolveVictory` limpia los efectos de estado al terminar el combate.
- **Tests:** `ApplyRound_EnemyFalls_DoesNotCounterAttack` y `ApplyRound_EnemySurvives_AppliesCounterAttack`.

### C3. El aviso de subida de nivel nunca aparecía

- **Dónde:** rama de victoria de `Game.razor` y de `src/TextRPG/Core/Actions.cs`.
- **Qué pasaba:** `prevLevel` se guardaba **después** de llamar a `GainExperience`, así que la comparación `Level > prevLevel` siempre era falsa. El héroe subía de nivel pero no se anunciaba en ninguna de las dos versiones.
- **Corrección:** `GameActions.ResolveVictory` captura el nivel antes de repartir la experiencia y devuelve `BattleReward.LevelsGained`; ambas interfaces lo usan.
- **Tests:** `ResolveVictory_GrantsRewards_CleansEffects_AndReportsLevelUps`.

### C4. El escudo convertía un golpe esquivado en 1 de daño y gastaba un turno

- **Dónde:** `src/TextRPG.Core/Models/Enemy.cs`, `ApplyDefense`.
- **Qué pasaba:** con `Shielded` activo, `ApplyDefense(0)` devolvía `Math.Max(1, 0 / 2) = 1` y decrementaba `ShieldTurns`. Un ataque esquivado hacía daño y consumía escudo.
- **Corrección:** si el daño entrante es 0 no se toca el escudo; con daño real se aplica `ShieldDamageReduction` de las constantes.
- **Tests:** `Shielded_DodgedAttack_DealsNothing_AndKeepsTheShield`.

### C5. El teclado en Victoria/Derrota rompía el flujo (web)

- **Dónde:** `Game.razor`, `HandleKeyDown`.
- **Qué pasaba:** pulsar Enter en Victoria o Derrota llamaba a `BackToMain`, no a `DoContinueAfterBattle` ni a la resolución de derrota. En la mazmorra se saltaba la pantalla de transición de piso, dejando `_currentEnemy` sin limpiar y el autoguardado sin actualizar. Pulsar el botón sí funcionaba: la misma acción se comportaba distinto según el dispositivo de entrada.
- **Corrección:** Enter/Espacio en Victoria continúa al siguiente piso o al menú; en Derrota vuelve a la aldea (`DoContinueAfterDefeat`). El botón de derrota ahora dice "[Enter] Volver a la aldea".
- **Tests:** revisión cruzada del código y prueba de teclado; pendiente prueba automatizada de UI (ver "Trabajo pendiente").

### C6. Guardar en la mazmorra y continuar dejaba la partida en un estado incoherente

- **Dónde:** `Game.razor`, `TryAutoLoad` y `DoExplore`.
- **Qué pasaba:** al cargar una partida guardada dentro de la mazmorra se abría el menú principal de la localización "dungeon" con la opción "Explorar", que creaba un **enemigo aleatorio de superficie**, ignoraba el piso y dejaba el contador de piso desincronizado. Tampoco se podía entrar a la mazmorra desde la localización sin pelear antes un enemigo aleatorio.
- **Corrección:** al cargar se restaura la pantalla correcta según el estado (victoria, piso de mazmorra, entrada a la mazmorra o menú principal). `DoExplore` en la localización de la mazmorra ya no genera enemigos aleatorios: muestra la entrada o continúa en el piso actual.
- **Tests:** revisión del flujo; pendiente prueba de UI.

---

## Altos

### A1. El registro de combate del escritorio se borraba cada ronda

- **Dónde:** `src/TextRPG/Screens/Menus.cs`, `ShowCombat`.
- **Qué pasaba:** `Actions.ExecuteAction` añadía los mensajes de la ronda y acto seguido `Menus.ShowCombat` llamaba a `r.ClearMsgs()`. El jugador solo veía el mensaje mientras duraba la animación (0,5 s). También se borraba el aviso de aparición del enemigo al iniciar el combate.
- **Corrección:** `ShowCombat` ya no limpia el registro (`DrawLog` muestra las últimas líneas y hace scroll). El registro se limpia al iniciar cada combate y al cambiar de pantalla. `ShowCombat` añade ahora una línea con HP e intención del enemigo.

### A2. El Ataque Fuerte no tenía ningún coste

- **Dónde:** `CombatEngine.SimulateRound`, textos de `CombatPanel.razor`, `Menus.cs` y comentario de `PlayerAction`.
- **Qué pasaba:** el Ataque Fuerte multiplicaba el daño por 1,5 sin contrapartida (los textos decían "recibes contraataque" y el enum "el enemigo ataca primero si sobrevive", pero el motor no lo aplicaba). En la práctica dominaba al Ataque normal, que solo servía para no gastar nada.
- **Corrección:** con Ataque Fuerte el héroe **no puede esquivar** el contraataque de esa ronda (abre la guardia). Se mantiene el riesgo/recompensa y los textos son coherentes. El daño crítico usa `GameConstants.CritMultiplier`.
- **Tests:** `HeavyAttack_ExposesThePlayer_WhileNormalAttackCanDodge`.

### A3. Las clases no tenían pasivas: "evasión" y "alto daño" eran solo números

- **Dónde:** `Player`, `CombatEngine`, `GameConstants`.
- **Qué pasaba:** la creación de personaje prometía "Pícaro — evasión" y "Mago — alto daño", pero todas las tiradas usaban las mismas constantes (10 % evasión, 15 % crítico) para cualquier clase.
- **Corrección:** `Player.CritChance` (Mago: +10 %) y `Player.EvasionChance` (Pícaro: +10 %) son propiedades de dominio; el motor las usa. El Guerrero mantiene su ventaja en HP (120) y defensa (10), ya reflejada en las estadísticas iniciales.
- **Tests:** `Classes_HaveTheirPassiveBonuses`.

### A4. El veneno sobrevivía al final del combate

- **Dónde:** `Game.razor` y `Actions.cs`.
- **Qué pasaba:** al vencer no se llamaba a `ClearStatusEffects`. El veneno seguía activo en el menú (la UI lo mostraba) y se descontaba en el siguiente combate, incluso contra otro enemigo.
- **Corrección:** `ResolveVictory` y `ResolveDefeat` limpian los efectos de estado; la huida ya lo hacía.

### A5. Usar una poción en combate no actualizaba la barra de HP (web)

- **Dónde:** `Game.razor`, rama `PlayerAction.UsePotion`.
- **Qué pasaba:** `Renderer.PlayerHp` solo se refrescaba en `PrintCombatHeader` y `PrintCombatRound`, así que la barra del héroe seguía mostrando el HP anterior a la poción hasta la ronda siguiente.
- **Corrección:** tras usar la poción se llama a `Renderer.PrintStatus`, que recalcula la barra y el estado de veneno.

### A6. El inventario no se cerraba con Escape/B (web)

- **Dónde:** `Game.razor`, `HandleInventoryKey`.
- **Qué pasaba:** `B`/`Escape` volvían atrás en tienda y viaje, pero no en el inventario (solo Enter/Espacio).
- **Corrección:** se aceptan las cuatro teclas.

---

## Medios (rendimiento, limpieza y consistencia)

### M1. Clonado doble del estado en cada acción web
`canvasRenderer.js` hacía `state = JSON.parse(JSON.stringify(s))` sobre el objeto que Blazor acaba de deserializar. Con cuatro sprites de hasta 48×48 píxeles, cada clic duplicaba el trabajo de serialización. **Ahora** `state = s`: el objeto ya es una copia nueva por llamada de interoperabilidad.

### M2. Clave de caché de sprites recalculada en cada fotograma
`_getSpriteKey` recorría hasta 50 píxeles por sprite en cada fotograma (60 fps). **Ahora** se memoiza por objeto con un `WeakMap` (la entrada desaparece con el sprite).

### M3. Menú dibujado en el canvas fuera de los límites
`drawMenu` pintaba botones desde `y = 420` con 26 px de alto: con más de una opción se salía del lienzo de 450 px y tapaba las dos últimas líneas del registro (`y = 340..450`). La interacción real ya la dan los botones DOM de Blazor, así que la función y sus llamadas se han eliminado.

### M4. Colores del registro web incompletos
Se buscaban `CRITICO`, `Victoria` y `oro`, pero los mensajes reales usan `¡GOLPE CRÍTICO!`, `¡VICTORIA!`, `Oro` o `¡SUBISTE...!`. **Ahora** se reconocen mayúsculas, minúsculas y acentos, además de veneno e intención.

### M5. Números mágicos duplicados en `Enemy`
El ×3 del aliento, ×1,5 de furia, 50 % de escudo y carga, umbrales 50 %/30 %, 2 turnos de escudo/carga y el 0,15 por piso de mazmorra estaban escritos a mano aunque existían constantes en `GameConstants`. **Ahora** todo usa las constantes (se añaden `BossChargeTurns` y `CritMultiplier`). Los valores no cambian: los tests de comportamiento existentes siguen validando la misma aritmética.

### M6. Reserva innecesaria en `Enemy.Random`
Cada encuentro hacía `Templates.Take(n).ToArray()` para elegir un enemigo. **Ahora** se genera un índice directo sobre `Templates` con `Math.Clamp`.

### M7. Código muerto en la web y en el núcleo
- `WebRenderer` conservaba `SelectMenuAsync`, `PromptAsync`, `ConfirmAsync`, `WaitAsync`, `Pause` y el estado asociado (`_menuTcs`, `_inputTcs`, `_confirmTcs`…): nunca se llamaban porque `Game.razor` gestiona las pantallas directamente. Eliminados (~90 líneas y varios `TaskCompletionSource`).
- `IRenderer.cs` era una interfaz sin ninguna implementación; `Animations.cs` y `Animation.cs` no se referenciaban desde ningún sitio. Eliminados (63 + 77 + 59 líneas).

### M8. `TravelTo` aceptaba destinos inexistentes
`GameState.CurrentLocationId` quedaba con un id inválido aunque `World.Get` devolviera la aldea por defecto. **Ahora** `GameActions.TravelTo` valida el destino y no mueve al jugador si no existe o si ya está allí.

---

## Bajos / experiencia de usuario

### B1. HUD web sin HP numérico ni experiencia
El canvas dibujaba la barra de HP sin cifras y no mostraba la experiencia. **Ahora** muestra `HP actual/máximo` sobre la barra y `EXP actual/siguiente` en el panel de estadísticas.

### B2. Sin señal persistente de lo que hará el enemigo
Solo el jefe avisaba por mensajes. **Ahora** `Enemy.IntentText` describe la próxima acción (aliento ×3, carga, escudo restante, veneno, furia) y se muestra en el panel de combate web, en el canvas y en el menú de escritorio. Ver [COMPARATIVA.md](COMPARATIVA.md).

### B3. Accesibilidad
- Se añade `:focus-visible` para botones e inputs (navegación con teclado visible).
- `prefers-reduced-motion`: se desactivan temblor de pantalla, destello de impacto y transiciones CSS; las animaciones de ataque se mantienen porque son informativas.
- El registro usa mayor contraste y color para los mensajes de daño, veneno y victoria.

### B4. Texto incorrecto del Berserker
Decía "duplica su ataque"; el multiplicador real es ×1,5. Corregido en `WebRenderer` y `Actions`.

### B5. Documentación desactualizada
El README no mencionaba las reglas de combate, la derrota, las pasivas ni la intención enemiga. Actualizado, junto con la versión (1.1.0) y los enlaces a esta auditoría y a la comparativa.

---

## Iteración 1.2.0 (hoja de ruta 1–9)

Implementada en la rama `feat/roadmap-v1.2.0` (PR #23) sin hallazgos críticos nuevos. Resumen de lo que cambió respecto a la auditoría anterior:

- **Dominio:** `GameConstants`, `DungeonRoomType`, `QuestCatalog`, objetos `Antidote` y `Bomb`, `Player.SkillUsesRemaining`/`IsInDarkness`, `PlayerAction.ClassSkill`, `CombatRound` con habilidad/aturdimiento/escudo perforado, `CombatEngine.SimulateRound` con las tres habilidades, `GameActions` con semilla (`CreatePlayer(..., seed, daily)`), `GetDailySeed`, `ComputeScore`, `EnterDungeon`, `AdvanceDungeonFloor`, `GetDungeonRoomChoices`, `ChooseDungeonRoom`, `CreateDungeonEnemy`, `ResolveVictory` con botín, `CheckQuests`, `SellItem`, `EquipFromInventory`, `UnequipSlot`, `UseCombatItem`.
- **Guardado:** `GameState.SchemaVersion = 2` y `SaveSystem/SaveMigrations.Normalize`, aplicado en `SaveManager.ReadState`; las partidas antiguas se migran (semilla derivada, antorcha, rangos, listas, usos de habilidad).
- **Web:** `CombatPanel` (acciones [1]–[8]), `TitleScreen` (reto diario, copia de seguridad, mejor marca), `CharacterCreation` (semilla), `InventoryPanel` (equipar/desequipar y misiones), `ShopPanel` (venta), `SaveTransferPanel` (exportar/importar), `MainMenuScreen`, `Game.razor` (flujo de salas/antorcha/puntuación/sonido/mute) y `canvasRenderer.js` (WebAudio, marcas locales, semilla/antorcha/oscuridad, exportar/copiar/descargar).
- **Escritorio:** `Audio/SoundFx.cs`, WAV sintetizados en `src/TextRPG/Assets/`, `InputManager` (E/V/M), `Menus.cs`, `Actions.cs`, `Game.cs` y `GameRenderer.cs` con las acciones, salas, antorcha, venta, inventario y misiones.
- **Tests:** `RoadmapFeaturesTests` (28 tests de dominio, total **97**) y `TextRPG.Web.Tests` (bUnit 1.40, **6 tests** de componentes Razor) ejecutados en CI.

### Hallazgo nuevo corregido: la tienda web compraba siempre el último artículo

- **Dónde:** `src/TextRPG.Web/Pages/ShopPanel.razor`.
- **Qué pasaba:** el botón de cada artículo se generaba dentro de un `@for` con `@onclick="() => OnBuy.InvokeAsync(idx)"`, capturando la variable del bucle. Al hacer clic, el closure leía el valor final de `idx` (7, fuera del array de 7 artículos), así que cualquier compra fallaba. Es el mismo patrón que ya se evitaba en la lista de venta con `int index = i;`.
- **Cómo se detectó:** el test bUnit `ShopPanel_ListsItems_AndInvokesBuyAndSell` falló en CI con `Expected: 0, Actual: 7`.
- **Corrección:** copiar el índice a una variable local (`int index = idx;`) antes de crear el botón, y usarlo en `OnBuy.InvokeAsync(index)`. El test ajusta además el aviso de oscuridad al texto real del componente ("Antorcha apagada").
- **Lección:** los tests de componente sí cazan bugs de flujo que xUnit no cubre; el punto 8 de la hoja de ruta (bUnit) ya ha amortizado su coste.

## Iteración 1.3.0 (internacionalización es/en, punto 10)

Implementada en la rama `feat/i18n-v1.3.0` sin regresiones: todos los textos del dominio, la web y el escritorio se resolvieron con `Loc.T`/`Loc.F` usando el texto español como clave y diccionarios ingleses por área (`LocEnglishCore`, `LocEnglishWeb`, `LocEnglishDesktop`), de modo que el comportamiento en español y los tests previos no cambian.

- **Dominio:** `src/TextRPG.Core/Localization/` (`Loc`, `LocEnglish` y diccionarios); catálogos convertidos en propiedades que recrean objetos con el idioma activo (`ItemCatalog`, `QuestCatalog`, `World.Locations`, `Enemy.Templates`, `ShopCatalog.Items`); `Enemy.IntentText`, `Player.SkillName`/`SkillDescription`, `GameActions`, `CombatEngine` y `SaveMigrations` localizados (`TryGetById` re-traduce objetos guardados).
- **Web:** `WebRenderer`, componentes Razor y `Game.razor` localizados; botón `🌐 Español / English`, tecla `L` y persistencia en `localStorage['TextRPG_lang']`; `canvasRenderer.js` con `L`, `getLanguage`, `setLanguageAndReload` y colores del log bilingües.
- **Escritorio:** `Menus.cs`, `Actions.cs`, `GameRenderer.cs`, `UIElements.cs` y `Game.cs` localizados; idioma inicial desde `CultureInfo.CurrentUICulture` y tecla `L` en el título.
- **Tests:** `LocalizationTests` (13 casos) y test bUnit de título/combate en inglés → **110 tests de dominio + 7 bUnit**.

### Limitación de verificación

No existe SDK .NET en el entorno de desarrollo ni navegador controlable, por lo que la compilación, los tests y el despliegue se validan en GitHub Actions y la revisión visual/manual de la interfaz (Raylib y canvas) queda pendiente de una pasada humana tras el despliegue.

## Iteración 1.4.0 (mejora visual)

Implementada en la rama `feat/visual-v1.4.0`: el objetivo era dejar atrás el aspecto plano aumentando resolución, detalle, animación y riqueza de escenarios sin cambiar el dominio ni el sistema de localización.

- **Sprites procedurales (`TextRPG.Core/PixelArt`):** héroes rediseñados a **64×64** (Guerrero, Mago y Pícaro con paletas por rampas, contorno de 1 px, sombreado y detalles propios) y enemigos a **32×32** (Rata, Goblin, Esqueleto, Orco y Dragón con brillos, armas y contorno). `SpriteHelpers` incorpora bounds dinámicos, `Ellipse`, `FillGrad`, `Outline` y `Tri` correcto; `PixelColor` añade `Mix`, `Lighten`, `Darken` y `WithAlpha`; `EffectSprites` pasa a efectos ASCII multicapa de 20–24 px (Slash, Crítico, Curación, Fuego, Esquiva, Victoria).
- **Web (`canvasRenderer.js`, `WebRenderer.cs`):** partículas, crítico y golpe al jugador, barra de HP fantasma animada, caché de sprites por hash FNV-1a, túnel de estrellas al viajar, y una capa `drawAtmosphere` con nubes/halos, luz volumétrica, motas, luciérnagas, goteras, niebla, cordilleras y nieve/estrellas por localización. Escenas de título, combate, registro y menús enriquecidas (plataformas, sombras, glows, estelas, squash, paneles enmarcados, degradados y sombra de texto). `titleSprites` expone los tres héroes al canvas. CSS 1.4.0 con fondo radial, halo del canvas, títulos con degradado y estilos responsive y `prefers-reduced-motion`.
- **Escritorio (Raylib):** `Backgrounds.DrawAtmosphere` añade nubes, halos, haces de luz, motas, ondas, antorchas y brasas por localización; `GameRenderer` dibuja sombras elípticas y glows circulares en combate.
- **Tests:** nuevo `PixelArtTests` (13 casos): tamaño 64×64 de personajes, contorno y umbral de colores, `ForClass`, `ForName` bilingüe y 32×32 de enemigos, diseños distintos, efectos multicolor, `PixelColor` y bounds → **123 tests de dominio + 7 bUnit**.
- **Documentación:** `README.md` (sección "Mejora visual (1.4.0)"), `docs/COMPARATIVA.md` (§7 con referencias de pixel art consultadas) y este documento.

### Limitación de verificación

El arte procedural se revisó con un previsualizador Node local (renderiza los sprites a PNG y cuenta colores/píxeles) y la sintaxis del canvas con `node --check`. La compilación C#, los tests y el despliegue se validan en GitHub Actions; el render real en Raylib y en navegador no se ha podido inspeccionar en este entorno y queda pendiente de una pasada humana tras el despliegue.

## Iteración 1.5.0 (interfaz, iconos y móvil)

Implementada en la rama `feat/ui-v1.5.0`: el objetivo era aprovechar toda la pantalla en móvil, eliminar los emojis en favor de iconos reales, hacer la selección de clase visual y animada y simplificar la semilla para jugadores nuevos.

- **Iconos vectoriales:** nuevo `Components/Icon.razor` (SVG stroke, 29 iconos) usado en todos los paneles web; en `canvasRenderer.js` se añaden `drawIconOn`/`drawIcon` para altavoz, luna y diana (sin emojis en el lienzo); en escritorio y núcleo se eliminan `★`, `⚠`, `☠`, `⚔`, `✓` y `○` de textos y render, el jefe se llama «Dragón Ancestral» y los estados usan etiquetas `[...]`.
- **Layout móvil:** CSS 1.5.0 con `100dvh`, ocultación del pie, scroll interno del panel, canvas fijo arriba y modo horizontal a dos columnas; compactado por debajo de 480 px.
- **Selección de clase:** tarjetas con miniatura animada (`initClassPreviews`/`renderClassPreviews`: idle, ataque y tajo), datos reales de `Player` y escena `drawCharacterSelect` en el lienzo con haces de luz, pedestales y `drawSlashFx`.
- **Semilla:** oculta tras el interruptor «Jugar una aventura concreta (opcional)» con explicación, solo dígitos (máx. 9), botón aleatorio, pista dinámica; el reto diario muestra la semilla de hoy sin campo.
- **Viaje y menús:** descripciones de destinos, distintivo de Mazmorra, iconos en todos los botones, separación de la tecla y el icono, y claves es→en añadidas en `LocEnglishWeb.cs` (reescrito sin emojis) y actualizadas en `LocEnglishDesktop.cs`/`LocEnglishCore.cs`.
- **Tests:** 5 nuevos tests bUnit (iconos SVG sin emojis en título/combate, tres clases con miniaturas animadas, callback de selección de clase, semilla opcional solo con dígitos, reto diario con semilla de hoy) → **123 tests de dominio + 12 bUnit**.
- **Documentación:** `README.md` (sección "Interfaz, iconos y móvil (1.5.0)"), `docs/COMPARATIVA.md` (§8) y este documento.

### Limitación de verificación

La sintaxis del canvas se valida con `node --check` y la compilación Razor/C#, los tests y el despliegue se validan en GitHub Actions; el aspecto real en móvil y escritorio (iconos, layout a pantalla completa, animaciones de clase y semilla) no se ha podido inspeccionar en navegador ni Raylib en este entorno y queda pendiente de una pasada humana tras el despliegue.

## Iteración 1.6.0 (combate épico por clase)

Implementada en la rama `feat/combat-fx-v1.6.0`: el objetivo era que cada ataque dejara de verse plano e idéntico, con animaciones detalladas y distintas por clase y acción.

- **Estado de animación:** `WebRenderer.GetRenderState` expone en `animations` la acción (`attack`/`heavy`/`defend`/`skill`), la clase, el nombre de la habilidad, crítico, esquivas, aturdimiento, escudo, furia, aliento del jefe, defensa, daños y comportamiento enemigo.
- **Canvas (`canvasRenderer.js`):** nuevo motor `startCombatFx`/`updateCombatFx` con línea temporal, hit-stop, números flotantes y efectos por clase: Guerrero (carrera + tajo triple, salto sísmico con grieta y ondas, embestida con ariete y aturdimiento), Mago (círculos mágicos, orbe cargado, proyectil con estela, orbes en órbita, haz arcano y nova), Pícaro (humo, después de imágenes, tajos en X, puñalada desde atrás), Defensa (burbuja con ondas) y fase enemiga (zarpazos, globo venenoso, cono de fuego del jefe, aura de furia, escudo rompible, esquivas, estrellas de aturdimiento y disolución al morir). `drawCharacterSelect` y `renderClassPreviews` usan el ataque propio de cada clase.
- **Escritorio (Raylib):** `Effects.cs` incorpora la misma línea temporal con posturas, flash de impacto y dibujo de efectos con primitivas; `GameRenderer.DrawCombat` integra posiciones animadas, rotación/escala de sprites, estelas y sombras dinámicas. Claves es→en añadidas en `LocEnglishCore.cs` (`¡ESQUIVADO!`, `¡CRÍTICO!`, `BLOQUEADO`).
- **Tests:** nuevo `CombatFxRenderStateTests` con 4 casos sobre el estado de animación (habilidad, ataque fuerte/defensa, esquivas/escudo, aliento del jefe y enemigo derrotado) → **123 tests de dominio + 16 bUnit**.
- **Verificación local:** `node --check` sobre el canvas y prueba de humo en Node con canvas simulado (132 combinaciones de clase/acción/estado, 17 340 fotogramas) sin errores de ejecución.
- **Documentación:** `README.md` (sección "Combate épico por clase (1.6.0)"), `docs/COMPARATIVA.md` (§9) y este documento.

### Limitación de verificación

La sintaxis del canvas se valida con `node --check` y la prueba de humo en Node comprueba que ninguna combinación lanza excepciones, pero no evalúa el resultado visual; la compilación C#, los tests y el despliegue se validan en GitHub Actions. El aspecto real de las animaciones en navegador y Raylib queda pendiente de una pasada humana tras el despliegue.

## Iteración 1.7.0 (movimiento real del pixel art)

Implementada en la rama `feat/combat-motion-v1.7.0`: tras la 1.6.0 las animaciones aún se percibían planas, así que el canvas pasó de mover efectos alrededor del sprite a animar el propio sprite.

- **Sprite flexible:** `drawSpriteFlexOn`/`drawGhostSprite` dibujan el pixel art en bandas con `lean`, `bend`, `step`, `wave/waveAmp`, rotación, escala y alfa; `idlePose`, `playerPoseAt` y `enemyPoseAt` definen las poses por clase y acción (carga, carrera, salto, aterrizaje, levitación con capa, teletransporte, puñalada, retroceso, esquiva, aturdimiento, muerte, furia).

- **Cámara:** `cameraPunch` y el zoom en `loop()` recortan y amplían el encuadre en el impacto sin suavizado (pixel art nítido), junto al hit-stop y la sacudida.

- **Coreografía afinada:** el salto del Ataque Fuerte del guerrero se limita para no salir del lienzo, los arcos de tajo son más cortos y llevan halo cálido con núcleo blanco, la insignia «Ronda» se reubica arriba y los anillos de choque pasan a elipses continuas; el haz arcano con anillos viajeros, el orbe del mago, el humo del pícaro y el cono del jefe usan la nueva línea temporal.

- **Escenas fuera de combate:** la escena principal y la selección de clase respiran con las mismas poses flexibles.

- **Capturas y documentación:** cuatro capturas reales en `docs/capturas/` (`combate-guerrero.webp`, `combate-mago.webp`, `combate-picaro.webp`, `combate-dragon.webp`), generadas con el render real en un banco local determinista, usadas en `README.md` (sección "Movimiento real del pixel art (1.7.0)") y en el portfolio.

- **Verificación:** `node --check` y prueba de humo en Node (132 escenarios, 31 860 fotogramas) sin errores; sin cambios en C# (los 123 tests de dominio y 16 bUnit siguen vigentes) y recursos versionados (`?v=170`). El escritorio conserva la coreografía 1.6.0.

## Iteración 1.8.0 (vida en todo el juego)

Implementada en la rama `feat/title-enemy-motion-v1.8.0`: el movimiento real del pixel art sale del combate y cada enemigo deja de compartir la misma respiración.

- **Título:** `drawTitle` dibuja a los tres héroes con `drawSpriteFlex` e `idlePose` y añade un ataque de exhibición por clase cada pocos segundos (tajo con estela del guerrero, orbe sobre círculo mágico del mago, dash con tajo en X del pícaro), con resplandor y pedestal que reaccionan al gesto.

- **Personalidad enemiga:** `enemyKind` reconoce Rata/Rat, Goblin, Esqueleto/Skeleton, Orco/Orc y Dragón/Dragon por el nombre mostrado (con pose genérica para el resto) y `applyEnemyKind` aplica su sello: saltitos de rata, rebote de goblin, traqueteo de esqueleto, respiración pesada de orco y aleteo flotante del dragón; el sello se atenúa durante las acciones ofensivas.

- **Captura y documentación:** nueva captura `docs/capturas/titulo.webp` (título con el mago invocando su orbe) usada en `README.md` (sección "Vida en todo el juego (1.8.0)") y en la galería del portfolio.

- **Verificación:** `node --check` y prueba de humo en Node (132 escenarios, 31 860 fotogramas) sin errores; sin cambios en C# (123 tests de dominio y 16 bUnit siguen vigentes) y recursos versionados (`?v=180`). El escritorio conserva la coreografía 1.6.0.

## Iteración 1.12.1 — descripción del lugar completa

- **Lienzo web:** `wrapLines` parte por palabras el nombre y la descripción del lugar según el ancho real de la fuente, y el panel del emblema se alarga para que el texto se lea sobre fondos claros. Cierra el pendiente de la 1.12.0. Sin cambios en C# ni en el escritorio.

## Iteración 1.12.0 — Leyendas de Valdumbra

Cambio de nombre y de textos; ni reglas ni cifras ni etiquetas de botones.

- **Nombre:** «TEXTRPG / RPG de Texto Premium» pasa a «LEYENDAS DE VALDUMBRA / Forja tu leyenda antes de que caiga la noche.» (`LEGENDS OF VALDUMBRA` en inglés) en `TitleScreen.razor`, el lienzo (`canvasRenderer.js`), `index.html`, `404.html`, `App.razor`, `MainLayout.razor`, `WebRenderer`, y en escritorio `GameRenderer.DrawTitle`, `Menus.ShowTitle` y el título de la ventana. El título va en dos líneas (`.game-title-top`) y la pestaña toma el nombre del idioma activo.
- **Textos:** 32 frases reescritas en español con su entrada inglesa (`Loc.T` usa el español como clave): título, creación y clases, seis localizaciones, inicio de combate, victoria, derrota, tres misiones y final. Los nombres de lugares, misiones, enemigos y objetos no cambian.
- **Compatibilidad:** se conservan las claves `TextRPG_*` de `localStorage`, la carpeta de guardado `TextRPG` del escritorio, los nombres de archivo de la copia de seguridad, los espacios de nombres y el objeto `window.TextRPG`.
- **Tests:** `LocalizationTests` comprueba el nombre y el lema en inglés y la misión reescrita → 152 tests de dominio y 21 bUnit en verde.
- **Verificación:** compilación publicada probada en el navegador en español e inglés: título a 320 px y en escritorio (sin desbordes), creación de personaje, panel de viaje con las seis descripciones, inicio de combate, victoria y misión completada, y una partida guardada antes del cambio que sigue cargando. Título y panel de ubicación del escritorio revisados en capturas del renderizador real, en los dos idiomas. No se han visto en pantalla la derrota ni el final (solo sus cadenas y traducciones).
- **Pendiente:** el lienzo web recorta la descripción del lugar a unos 21 caracteres (ya pasaba con los textos anteriores).

## Iteración 1.11.0 — el escritorio también por piezas

Lleva la animación de la 1.10.0 a la aplicación Raylib; las reglas y la web no cambian.

- **Esqueletos en el núcleo:** `SpriteRig` (en `TextRPG.Core`) describe las mismas piezas, articulaciones, parches y poses de reposo que `RIGS` en `canvasRenderer.js`, y `Cut` trocea un sprite en cuerpo y piezas. Son dos copias de los mismos datos: quien cambie una debe cambiar la otra.
- **Dibujo:** `SpriteLoader` carga una textura por pieza y `RigDraw` las compone con la pila de matrices de rlgl: giro en la articulación, el arma colgada del brazo, piernas que giran desde la cadera y el encogimiento vertical convertido en flexión de rodillas. `GameRenderer` lo usa en el título, la creación de personaje y el combate (sprites, estelas y destellos de golpe).
- **Coreografía:** `Effects.GetPlayerLimbs` y `GetEnemyLimbs` reproducen `heroLimbs` y `enemyLimbs` sobre la línea de tiempo que el escritorio ya tenía. No se portan el ajuste de giros a la rejilla de píxeles, el balanceo por filas, el parpadeo, el salto propio de cada monstruo ni el origen de la magia en la punta del bastón.
- **El escritorio no compilaba:** desde la 1.6.0 `Effects.cs` pasaba un `float` a `DrawCircle` donde va un `int`. La CI no lo veía porque `dotnet test` sobre la solución solo compila los proyectos de test y sus dependencias; se añade un paso que compila el escritorio.
- **Estado entre combates:** la línea de tiempo del último golpe seguía viva al empezar otro combate y el enemigo nuevo heredaba la muerte del anterior (invisible hasta el primer ataque). Poner `CombatRound` a 0 ahora la reinicia.
- **Tests:** `SpriteRigTests` (17 casos) comprueba que cada esqueleto nombra solo piezas que tiene y que, en reposo, cuerpo y piezas recomponen el sprite → **152 tests de dominio + 21 bUnit**.
- **Verificación:** solución compilada y tests en verde en local. El dibujo se revisó en capturas del renderizador real del escritorio, sacadas con un arnés fuera del repositorio que lo ejecuta en una ventana oculta: las tres clases en ataque, ataque pesado, habilidad y defensa; rata, goblin, esqueleto, orco y dragón embistiendo, recibiendo y muriendo; aliento del dragón; título y creación de personaje; y un combate nuevo tras una muerte. No se ha jugado una partida entera en la ventana real ni se ha medido el rendimiento.

## Iteración 1.10.0 — combate articulado

Cambia `canvasRenderer.js` y una línea de `Game.razor`; las reglas no cambian.

- **Esqueletos:** `RIGS` describe cada sprite (tres héroes y rata, goblin, esqueleto, orco y dragón) como piezas con sus rectángulos, su articulación y, si cuelgan de otra, su pieza madre; `patch` rellena con un color muestreado el hueco que deja cada corte. `getRigLayers` trocea el sprite una vez y `drawSpriteFlexOn` coloca cada pieza con giro cuantizado a 1/16 rad y desplazamientos en texels enteros. Las piernas giran desde la cadera y el estirón vertical se convierte en flexión de rodillas. Se retiran `ENEMY_RIGS` y el bamboleo del sprite entero.
- **Coreografía:** `heroLimbs` y `enemyLimbs` suman a la pose de reposo de cada esqueleto una envolvente de anticipación, descarga con sobrepaso y recuperación, más reacción al golpe, aturdimiento y desplome al morir. `mageOrb` calcula la punta del bastón para que orbe, partículas y rayo salgan de ella.
- **Verificación:** `node --check` y revisión a mano en un banco local con los sprites y estados reales: las tres clases en ataque, ataque pesado, habilidad y defensa; los cinco monstruos en reposo, embestida, golpe recibido, aturdimiento y muerte; aliento del dragón; título, selección de clase y escena principal, sin errores de consola. Una autocomprobación con `console.assert` valida al arrancar que cada esqueleto solo nombra piezas que tiene. Con el SDK de .NET 8 ya en local: `dotnet test` en verde (135 tests de dominio y 21 bUnit) y la compilación publicada de esta versión probada en el navegador (título, creación, viaje, combate y confirmación al sustituir la partida). No se ha probado en un móvil real ni se ha medido el rendimiento. El escritorio conserva la coreografía 1.6.0.
- **Semilla opcional:** `Game.razor` pasaba a `CharacterCreation` el texto literal `_seedInput` en lugar del valor del campo (faltaba la `@`), así que la casilla de «aventura concreta» salía marcada y con ese texto. Corregido; la partida siempre usó la semilla correcta.

## Iteración 1.9.2 — lo que la 1.9.1 dejó a medias

Sin contenido nuevo. Repaso de cinco hallazgos de la auditoría contra el código de la 1.9.1:

| Hallazgo | Estado en 1.9.1 | Cambio en 1.9.2 |
|---|---|---|
| Recargar en un combate de mazmorra saltaba el piso | Arreglado | Test de la página completa (`Continue_InTheMiddleOfADungeonFight_ResumesIt_InsteadOfClearingTheFloor`) |
| «Iniciar Aventura» pisaba la única partida sin avisar | Solo un aviso: elegir clase seguía sustituyéndola sin preguntar | `Game.razor` pide confirmación (`confirm` del navegador) antes de crear el personaje, con ratón o teclado |
| Un guardado fallido no se notaba | Arreglado en la web; en escritorio el guardado manual lanzaba la excepción y cerraba el juego | `Game.cs` captura el fallo y lo muestra en el menú de guardado; test de la web (`FailedSave_IsShownToThePlayer`) |
| Furia una ronda tarde | Arreglado tras un golpe; tras una bomba seguía llegando una ronda tarde | `GameActions.UseCombatItem` comprueba la furia y `CombatEngine` la comprueba antes de calcular el golpe del enemigo |
| Enemigos de mazmorra con sprite de goblin en la web | Arreglado: no hay sprite de araña ni de berserker, así que usan el del Esqueleto y el del Orco | Test de que los cinco pisos muestran sprites distintos |

Sigue pendiente: en escritorio, cerrar la ventana dentro de la mazmorra no autoguarda (falta retomar el combate al cargar, como hace la web).

- **Verificación:** recarga en mazmorra, aviso de guardado fallido y sprite de la Araña comprobados a mano en el navegador sobre la compilación 1.9.1 desplegada, servida en local. Los cambios de esta versión se compilaron y probaron después, junto con la 1.10.0.

## Iteración 1.9.1 — arreglos de la auditoría de código

Sin contenido nuevo. Cerrado en esta versión:

| Hallazgo | Arreglo |
|---|---|
| Recargar en un combate de mazmorra saltaba el piso | `GameState.DungeonCombatPending`; al cargar se retoma el combate (`GameActions.ResumeDungeonEnemy`) |
| «Iniciar Aventura» pisaba la única partida sin avisar | Enter continúa si hay partida; aviso y botón «Volver» en la creación de personaje |
| Un guardado fallido no se notaba | `saveGame` devuelve su resultado y el registro avisa una vez |
| Escritorio: ESC cerraba sin guardar | ESC solo sale desde el título; autoguardado al cerrar fuera de la mazmorra |
| Furia una ronda tarde, Embestida contra escudo, veneno de un enemigo muerto | `CombatEngine`, con tests en `SaveAndCombatFixesTests` |
| Poción y curandero cobraban con la vida llena; recargar rellenaba la antorcha | `GameActions` y `SaveMigrations` |
| Enemigos de mazmorra con sprite de goblin en la web | `EnemySprites.ForName` y `enemyKind()` |
| Los héroes del título viajaban a JS en cada acción | `titleSprites` solo en título y creación |
| El despliegue no ejecutaba los tests de componentes | `gh-pages.yml` |

Sigue pendiente de esa auditoría: el azar sembrado por completo (la semilla solo fija las salas), unificar el texto de ronda entre escritorio y web, y el código sin uso que lista el informe.

## Iteración 1.9.0 (píxel nítido, movimiento articulado y fondos detallados)

Implementada en la rama `feat/pixel-art-fondos-v1.9.0`, solo en la web (`canvasRenderer.js`, nuevo `backgrounds.js` y CSS).

- **Causa del mal aspecto:** los sprites se ampliaban por factores no enteros (64→120 y 32→88), se giraban y estiraban ya ampliados, se colocaban en posiciones con decimales y el CSS volvía a estirar el lienzo con `image-rendering: pixelated`. El resultado eran píxeles de tamaños mezclados que parpadeaban al moverse. Además los personajes flotaban sobre el fondo (la sombra del enemigo quedaba 44 px por debajo de sus pies).

- **Motor de sprites:** `drawSpriteFlexOn` compone la pose en la rejilla nativa del sprite (filas, piernas y piezas con desplazamientos enteros), cuantiza giro y estirón con `snapPose` y amplía por un factor entero con el pivote en la rejilla. `RIGS` separa espada y escudo del guerrero, bastón del mago y dagas del pícaro, que giran sobre su propio pivote; las piernas dan pasos según la distancia recorrida. `fitCanvas` amplía el lienzo por un entero (1–4) según el tamaño en pantalla.

- **Fondos:** `backgrounds.js` pinta una vez cada localización a 400×225 (ruido determinista, tramado ordenado y suelo en perspectiva) y añade por fotograma solo las capas animadas. Sustituye unas 900 líneas de fondos vectoriales. Medido en local: unos 40 ms para pintar una escena y menos de 1 ms por fotograma.

- **Correcciones de paso:** `enemyKind` ya reconoce «Giant Rat» y «Orc» aunque no estén al principio del nombre; la animación de viaje, el temblor y las partículas avanzan por tiempo; el héroe ya no sale aplastado en el viaje; se retira código muerto (`LOC_PALETTES`, `lerpColor`, `drawSpriteFlash`).

- **Verificación:** `node --check` y recorrido manual con la compilación real de Blazor en un servidor local (tres clases, cinco localizaciones con combate, mazmorra, viaje, título y selección) sin errores de consola; dos autocomprobaciones con `console.assert` (cuantización de pose y fondo sin huecos). Sin cambios en C#. No se ha ejecutado la prueba de humo en Node de versiones anteriores ni se ha probado en un móvil real.

## Trabajo pendiente (actualizado tras 1.9.0)

| Idea | Estado | Motivo / dónde encaja |
|------|--------|-----------------------|
| Mochila/equipo interactivo (desequipar, vender) | **Hecho en 1.2.0** | `InventoryPanel` + `ShopPanel` (web) y `Menus.ShowShop`/inventario (escritorio) |
| Misiones | **Hecho en 1.2.0** | `QuestCatalog` + `CheckQuests` + UI |
| Habilidades activas por clase | **Hecho en 1.2.0** | `CombatEngine.SimulateRound` + acción [4] en ambas interfaces |
| Guardado con versión de formato y migraciones | **Hecho en 1.2.0** | `SchemaVersion = 2` + `SaveMigrations.Normalize` + copia de seguridad web |
| Efectos de sonido | **Hecho en 1.2.0** | WebAudio en web; `SoundFx` (Raylib) en escritorio; tecla M |
| Pruebas de UI con bUnit | **Hecho en 1.2.0 / ampliado en 1.3.0** | 7 tests en `src/TextRPG.Web.Tests`, en CI |
| Pruebas Playwright del canvas (teclado, derrota, carga en mazmorra) | **Pendiente** | bUnit cubre componentes Razor; falta extremo a extremo en navegador real (no disponible en este entorno) |
| Balance con simulación Monte Carlo (antorcha, élites, botín, jefe) | **Pendiente** | Los valores nuevos usan constantes y están testeados en casos límite, pero no se han medido con datos |
| Internacionalización es/en (punto 10 de la hoja de ruta) | **Hecho en 1.3.0** | `Loc` + diccionarios por área; cambio con `L` en web y escritorio; detalle en [COMPARATIVA.md](COMPARATIVA.md) §6 |
| Mejora visual (sprites, animación, atmósfera, UI) | **Hecho en 1.4.0** | Sprites 64×64/32×32, partículas y atmósfera en canvas, sombras/glows en escritorio; detalle en [COMPARATIVA.md](COMPARATIVA.md) §7 |
| Interfaz sin emojis, móvil a pantalla completa, clases animadas y semilla explicada | **Hecho en 1.5.0** | Componente `Icon` SVG + iconos en canvas, CSS `100dvh`, escena y miniaturas de clase animadas, semilla opcional explicada; detalle en [COMPARATIVA.md](COMPARATIVA.md) §8 |
| Animaciones de combate épicas y distintas por clase y acción | **Hecho en 1.6.0** | Motor de coreografía en canvas y escritorio (Guerrero, Mago, Pícaro, Defensa, enemigo/jefe), hit-stop, números flotantes y ataque propio en la selección de clase; detalle en [COMPARATIVA.md](COMPARATIVA.md) §9 |
| Movimiento real del pixel art (poses, cámara de impacto y capturas) | **Hecho en 1.7.0** | Sprite deformado por bandas con poses por clase/acción, zoom de impacto sin suavizado, idle en escena principal y selección de clase, 4 capturas revisadas en banco local; detalle en [COMPARATIVA.md](COMPARATIVA.md) §10 |
| Vida en todo el juego: título animado y personalidad por enemigo | **Hecho en 1.8.0** | Título con poses flexibles y ataque de exhibición por clase; sello de movimiento propio para Rata, Goblin, Esqueleto, Orco y Dragón; captura del título en README y portfolio; detalle en [COMPARATIVA.md](COMPARATIVA.md) §11 |
| Píxel nítido, movimiento articulado y fondos detallados | **Hecho en 1.9.0** | Escala entera, piezas articuladas, pasos reales, seis fondos en píxel art con capas animadas y viaje andando; detalle en [COMPARATIVA.md](COMPARATIVA.md) §12 |
| Pruebas visuales automatizadas (capturas del canvas) | **Pendiente** | `PixelArtTests` cubre el arte procedural; falta comparar capturas reales del render (no hay navegador controlable en este entorno) |

*Nota de verificación: `dotnet test` se ejecuta en GitHub Actions (workflow CI) sobre la solución completa; pasan los **123 tests de dominio** (`TextRPG.Tests`, 13 de localización y 13 de pixel art) y los **16 tests bUnit** (`TextRPG.Web.Tests`), y la demo web y el escritorio se compilan en el mismo flujo (el escritorio, de verdad, desde la 1.11.0). Las pruebas manuales de interfaz (escritorio Raylib y navegador) no se han podido ejecutar en el entorno de desarrollo por no haber SDK .NET local ni navegador controlable; se recomienda una pasada manual tras el despliegue de GitHub Pages (especialmente sprites, animaciones, atmósfera, idioma, audio, copia de seguridad y salas de mazmorra). En la 1.7.0 el canvas de combate sí se revisó visualmente en un banco de pruebas local determinista con los sprites y estados reales; el resto de pantallas sigue pendiente de esa pasada humana.*
