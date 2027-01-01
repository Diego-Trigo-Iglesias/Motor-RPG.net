# Comparativa con otros RPG y análisis de mejoras

Fecha: 31 de diciembre de 2026. Esta comparativa se hizo junto a la auditoría ([AUDITORIA.md](AUDITORIA.md)) para decidir qué mejoras merecía la pena incorporar a TextRPG (Motor-RPG.net) y cuáles dejar como hoja de ruta. Se ha actualizado tras implementar la versión 1.3.0 (internacionalización es/en, punto 10) la versión 1.4.0, una mejora visual profunda de sprites, animaciones, fondos y UI guiada por proyectos de pixel art y render 2D referenciados al final, la versión 1.5.0, centrada en la interfaz (iconos vectoriales sin emojis, layout móvil a pantalla completa, selección de clase animada y semilla explicada), la versión 1.6.0, centrada en animaciones de combate épicas y distintas por clase y acción, y la versión 1.7.0, centrada en el movimiento real del pixel art (poses por bandas del sprite, cámara de impacto y coreografía afinada), y la versión 1.8.0, centrada en la vida en todo el juego (título animado con ataques de exhibición y personalidad de movimiento por enemigo). Los datos de repositorios son los que devuelve la API de GitHub en esa fecha; los de juegos comerciales proceden de los análisis y wikis enlazados al final.

## 1. Dónde está TextRPG en el panorama

TextRPG es un **RPG por turnos de un solo personaje**, con combate 1 contra 1, seis localizaciones, una mazmorra de cinco pisos con jefe final y tres clases. Su mayor fortaleza técnica es la separación entre dominio (`TextRPG.Core`) y presentación (Raylib en escritorio, Blazor WASM + canvas 2D en web), con tests xUnit sobre el dominio. Su mayor debilidad de producto es la **profundidad táctica y de construcción**: pocas decisiones por ronda, equipo limitado a cinco objetos de tienda y clases que solo se diferenciaban por números.

## 2. Juegos de referencia

### 2.1 Roguelikes y RPG de mazmorra de código abierto (GitHub)

| Proyecto | Lenguaje | Estrellas | Última actualización | Qué hace bien | Qué adoptar en TextRPG |
|----------|----------|-----------|----------------------|----------------|------------------------|
| [Shattered Pixel Dungeon](https://github.com/00-Evan/shattered-pixel-dungeon) | Java (libGDX) | 7.033 | dic-2026 | 6 héroes, 12 subclases, 5 regiones, 150+ objetos y 50+ enemigos; partidas aleatorias, retos y ejecuciones diarias | Identidad de clase (subclases/pasivas), variedad de objetos, semillas y retos |
| [Dungeon Crawl Stone Soup](https://github.com/crawl/crawl) | C++ | 3.127 | dic-2026 | Enorme variedad de especies y trasfondos, mazmorra por ramas y versión WebTiles jugable en navegador | Profundidad de construcción y una mazmorra con decisiones, no solo pisos fijos |
| [Brogue CE](https://github.com/BrogueCE/BrogueCE) | C | 1.564 | dic-2026 | Diseño minimalista centrado en gestión de recursos, consumibles y objetos desconocidos/malditos | Consumibles como decisión táctica (no solo "curar") |
| [Cataclysm: Dark Days Ahead](https://github.com/CleverRaven/Cataclysm-DDA) | C++ | 13.716 | dic-2026 | Simulación de mundo abierto, crafteo y sistemas emergentes | Fuera de alcance para un juego pequeño; sirve de contraste: TextRPG debe apostar por sesiones cortas |
| [RogueSharp](https://github.com/FaronBracy/RogueSharp) | C# | 637 | ago-2024 | Librería de roguelike para .NET (mapas, FOV, pathfinding) | Referencia si algún día la mazmorra pasa a ser procedural; hoy no aporta |
| [SadConsole](https://github.com/Thraka/SadConsole) | C# | 1.390 | nov-2026 | Consola ASCII/retro para .NET | Alternativa a Raylib si se quisiera una versión de terminal |
| [Raylib-cs](https://github.com/raylib-cs/raylib-cs) | C# | 1.482 | dic-2026 | Enlaces de Raylib usados por la versión de escritorio | Mantenerlo; actualizar versión cuando toque |

### 2.2 RPG y tácticos comerciales

| Juego | Mecánica destacada | Lección para TextRPG |
|-------|--------------------|----------------------|
| **Slay the Spire** | Las intenciones de los enemigos se muestran antes de actuar (ataque, defensa, mejora) y el combate es un estado determinista con orden de fases | Enseñar lo que hará el enemigo convierte cada ronda en una decisión informada |
| **Into the Breach** | Los enemigos anuncian exactamente lo que harán el turno siguiente; el juego es información perfecta | El azar debe estar antes de la decisión (crítico/esquiva), no como sorpresa después |
| **Rift Wizard** | "Libro abierto": estadísticas exactas de todos los enemigos visibles y combate determinista | Mostrar números reales (HP, daño de la intención) en lugar de ocultarlos |
| **Darkest Dungeon** | Recurso de estrés (100 → aflicción/virtud, 200 → infarto) y luz de antorcha como presión de mazmorra | Un segundo recurso de mazmorra (estrés, antorcha) añade tensión sin más estadísticas |
| **Caves of Qud** | Más de 70 mutaciones y construcción de personaje muy amplia; historia procedural | La construcción de personaje es el principal motor de rejugabilidad |
| **Brogue (diseño)** | Los consumibles escasos y los objetos desconocidos/malditos hacen que gastar sea una decisión | Introducir botín y consumibles con coste de oportunidad |

### 2.3 Lectura de los datos

- Los roguelikes con más vida en GitHub son los que tienen **contenido abundante y actualizaciones frecuentes** (Shattered PD, CDDA), no los que tienen mejor arquitectura. TextRPG no puede competir en volumen: debe competir en **claridad táctica** y en ser un RPG de navegador pulido y rápido.
- Todos los tácticos citados coinciden en una idea: **información clara antes de decidir**. TextRPG tenía la mitad del camino (el jefe avisaba de su carga por mensajes) pero no la hacía visible de forma permanente ni para el resto de enemigos.
- En el ecosistema C#/.NET, Raylib-cs y Blazor WASM son una base razonable y poco common; no hay necesidad de cambiar de stack.

## 3. Matriz de características

| Capacidad | TextRPG 1.0.0 | TextRPG 1.1.0 | TextRPG 1.2.0 | TextRPG 1.3.0 | TextRPG 1.4.0 (esta iteración) |
|-----------|---------------|---------------|-------------------------------|------|------|
| Combate por turnos 1v1 | Sí | Sí | Sí, con habilidad de clase | Igual | Igual |
| Acciones tácticas | Atacar, Fuerte, Defender, Poción, Huir | Igual, con coste real en Ataque Fuerte (sin esquiva) | **8 acciones**: Atacar, Fuerte, Defender, Habilidad, Poción, Bomba, Antídoto y Huir | Igual | Igual |
| Intención enemiga visible | Parcial (solo mensajes del jefe) | Sí (todos los enemigos; panel, canvas y escritorio) | Igual | Igual | Igual |
| Identidad de clase | Solo estadísticas iniciales | Stats + pasiva (Mago +10 % crítico, Pícaro +10 % evasión) | **Stats + pasiva + habilidad activa** (1 uso por combate): Embestida aturde, Misil arcano ignora escudo/defensa/esquiva, Puñalada trapera crítico ×2 | Igual | Igual |
| Efectos de estado | Veneno y escudo | Igual, se limpian al terminar el combate | Igual + aturdimiento enemigo y **oscuridad** (antorcha apagada: −25 % daño del héroe) | Igual | Igual |
| Derrota | Bloqueo de partida (bug) | Reaparece en la aldea, pierde 25 % del oro y la mazmorra | Igual + registro de la puntuación en las marcas locales | Igual | Igual |
| Guardado | Autoguardado web + slots escritorio | Igual, con carga correcta en mazmorra | **Esquema versionado (v2) con migración** + exportar/importar copia de seguridad en web | Igual | Igual |
| Objetos | 5 (2 pociones, 3 equipo) | Igual | **7 en tienda** (+ Antídoto y Bomba), **botín al vencer** (25 %; el jefe garantiza Poción grande), **venta** a mitad de precio y equipar/desequipar desde el inventario | Igual | Igual |
| Localizaciones | 6 | 6 | 6 | Igual | Igual |
| Mazmorra | 5 pisos + jefe | Igual, con carga coherente | **Salas por piso** (normal, descanso, tesoro y élite; dos opciones deterministas por semilla), **antorcha** como recurso (100; −10 por piso, −15 por combate, +25 al descansar), piso récord | Igual | Igual |
| Misiones | — | — | **3 misiones** con recompensa: Primera sangre (+25 oro), Explorador de la mazmorra (Poción grande al llegar al piso 3) y Cazador de dragones (+200 oro al ganar) | Igual | Igual |
| Semilla y reto diario | — | — | **Semilla opcional** en la creación, **reto diario** (`yyyyMMdd`), puntuación (nivel ×100 + victorias ×10 + mejor piso ×50 + oro/10 + 500 si gana) y mejores marcas locales | Igual | Igual |
| Sonido | No | No | **WebAudio sintetizado en web** (silencio persistente) y **Raylib en escritorio** (WAV en `Assets/`), tecla M | Igual | Igual |
| Accesibilidad | Teclado básico | focus-visible, reduced-motion, más contraste, Esc/B coherente | Igual + teclas [1]–[8], [E], [V], [M] y botones de equipar/desequipar | Igual | Igual |
| HUD | HP y stats parciales | HP numérico y EXP en el canvas | Igual + semilla, antorcha, aviso de oscuridad, habilidad y estado de silencio | Igual | **Barras con degradado y fantasma de daño, paneles enmarcados, registro con marcador de color** |
| Tests | 58 de dominio | 69 de dominio | **97 de dominio + 6 bUnit** de componentes Razor en CI | **110 de dominio + 7 bUnit** (incluye 13 tests de localización) | **123 de dominio + 7 bUnit** (incluye 13 tests de pixel art) |
| Idioma | Español | Español | Español | **Español / English** en dominio, web (canvas y componentes) y escritorio; cambio en caliente con `L`, persistencia en web | Igual |
| Rendimiento web | Clonado doble del estado, clave de sprite por fotograma, menú fuera del lienzo | Corregido | Se mantiene | Igual | Clave de sprite con hash de contenido y caché de 64 sprites |
| Apartado visual (sprites, animaciones, fondos, UI) | Sprites planos 48×48 / 16×16 y fondos de siluetas | Igual | Igual | Igual | **Sprites 64×64 y 32×32 con rampas, sombreado y contorno; 6 efectos multicolor; estela, squash & stretch, destellos y partículas de combate; fondos con capas de atmósfera, luces y viñeta radial; UI con degradados y título animado** |

## 4. Mejoras implementadas en esta iteración (1.1.0)

Todas nacen de un hallazgo de la auditoría o de una idea de la tabla anterior y están cubiertas por tests cuando son de dominio:

1. **Intención enemiga (telegraph)** — `Enemy.IntentText` + UI en web (panel y canvas) y escritorio. Inspirado en Slay the Spire, Into the Breach y Rift Wizard. El jefe anuncia el aliento ×3, el berserker avisa de la furia, el escudado indica cuántos golpes le quedan y el venenoso recuerda su efecto.
2. **Ataque Fuerte con riesgo** — antes era estrictamente mejor que Atacar. Ahora impide esquivar el contraataque, así que Atacar/Defender/Fuerte forman un triángulo real. Inspirado en el diseño de decisiones con coste de los roguelikes.
3. **Pasivas de clase** — Mago +10 % de crítico, Pícaro +10 % de evasión (refuerza lo que la interfaz ya prometía). Alineado con la identidad de héroe de Shattered Pixel Dungeon y la construcción de personaje de Caves of Qud.
4. **Derrota con penalización, nunca bloqueo** — `ResolveDefeat`: aldea, HP al máximo, −25 % de oro, mazmorra reiniciada. Evita la pérdida total de la partida (estilo "hamlet" de Darkest Dungeon) y arregla el bug crítico que dejaba el héroe a 0 HP.
5. **Resolución de combate compartida** — `ResolveVictory` y `ResolveDefeat` en el dominio; escritorio y web dejan de duplicar reglas. Es la misma lección de arquitectura de Shattered Pixel Dungeon (núcleo independiente de la plataforma).
6. **Correcciones de combate** — un enemigo muerto no contraataca; el escudo ya no convierte esquivas en 1 de daño; la experiencia anuncia subidas de nivel; el veneno no se hereda entre combates.
7. **Carga y flujo de mazmorra** — continuar una partida guardada en mazmorra te devuelve al piso correcto; "Explorar" en la Mazmorra Profunda ya no crea enemigos de superficie; el teclado funciona igual que los botones en Victoria y Derrota.
8. **Registro de combate de escritorio** — deja de borrarse en cada ronda.
9. **HUD y accesibilidad** — HP numérico y EXP en el canvas, foco visible, respeto por `prefers-reduced-motion`, colores del registro corregidos.
10. **Rendimiento y limpieza** — sin clonado doble del estado en JS, clave de sprites memoizada, sin menú fuera de límites, sin código muerto (≈90 líneas en `WebRenderer` y tres archivos sin uso en Core), constantes en lugar de números mágicos, destino de viaje validado.

## 5. Mejoras implementadas en la iteración 1.2.0 (puntos 1–9 de la hoja de ruta)

Todas las reglas nuevas viven en `TextRPG.Core` y están cubiertas por tests de dominio (`RoadmapFeaturesTests`, 28 tests nuevos), salvo la interfaz, que se cubre con bUnit:

1. **Botín y consumibles con decisión (prioridad 1)** — dos objetos nuevos en `ShopCatalog` (7 artículos): **Antídoto** (12 oro, cura el veneno) y **Bomba** (30 oro, 30 de daño directo). Al vencer hay un 25 % de botín (`LootDropChance`): 45 % Poción pequeña, 30 % Antídoto, 25 % Bomba; el jefe garantiza Poción grande. La tienda permite **vender** cualquier objeto a mitad de precio (`SellPriceFraction`) y el inventario permite **equipar/desequipar** sin depender de la tienda. En combate hay acciones propias para bomba y antídoto.
2. **Habilidades activas por clase (prioridad 2)** — `PlayerAction.ClassSkill` con **1 uso por combate** (`SkillUsesPerCombat`): Guerrero **Embestida** (aturde al enemigo: no contraataca ni aplica veneno), Mago **Misil arcano** (daño fijo `TotalAttack + 5`, ignora escudo, defensa, esquiva y crítico) y Pícaro **Puñalada trapera** (crítico ×2 que ignora escudo). El orden de las tiradas RNG no cambia, así que los combates existentes siguen siendo deterministas.
3. **Mazmorra con decisiones (prioridad 3)** — cada piso ofrece dos salas deterministas derivadas de la semilla (`GetDungeonRoomChoices`): **Normal**, **Descanso** (+25 % HP y +25 antorcha), **Tesoro** (20 + 10 × piso de oro) y **Élite** (enemigo ×1,2 stats, recompensa ×1,5, prefijo "Élite · "). Los pisos 1 y 5 no tienen elección (el 5 es el trono del jefe). El piso máximo alcanzado se guarda en `DungeonBestFloor`.
4. **Segundo recurso de mazmorra (prioridad 4)** — **antorcha** (`DungeonTorch`, máximo 100): −10 por piso, −15 por combate, +25 al descansar. Si llega a 0, el héroe queda **a oscuras** (`IsInDarkness`) y su daño se multiplica por 0,75 (`DarknessAttackMultiplier`); el aviso se muestra en panel, canvas y escritorio.
5. **Misiones (prioridad 5)** — `QuestCatalog` con tres misiones y recompensa automática (`CheckQuests`): **Primera sangre** (+25 oro, primer combate ganado), **Explorador de la mazmorra** (Poción grande, alcanzar el piso 3) y **Cazador de dragones** (+200 oro, ganar la partida). Se muestran en el inventario web y en el menú de escritorio.
6. **Guardado con versión y migraciones (prioridad 6)** — `GameState.SchemaVersion` (actual: 2) y `SaveSystem/SaveMigrations.Normalize`, que se aplica al leer cualquier partida: deriva una semilla si falta, restaura la antorcha si faltaba, ajusta rangos y listas nulas y completa los usos de habilidad. En web hay copia de seguridad: exportar (copiar al portapapeles o descargar JSON) e importar con validación y migración.
7. **Semilla y reto diario (prioridad 7)** — semilla opcional en la creación de personaje (determinista en todo lo aleatorio), **reto diario** con semilla `yyyyMMdd` (`GetDailySeed`), puntuación por partida (`ComputeScore`: nivel ×100 + victorias ×10 + mejor piso ×50 + oro/10 + 500 si se gana) y **mejores marcas locales** por héroe (en `localStorage` en web; la mejor marca se muestra en el título).
8. **Tests de interfaz (prioridad 8)** — nuevo proyecto `src/TextRPG.Web.Tests` con **bUnit 1.40** y 6 tests de componentes Razor (título, combate con habilidad y objetos, aviso de oscuridad, inventario y misiones, tienda con compra/venta, importación de copia), ejecutados en el workflow CI. bUnit encontró un bug real en la tienda web: los botones de compra capturaban la variable del bucle y siempre enviaban el índice final; se corrigió en `ShopPanel.razor` copiando el índice a una variable local. **Playwright sobre el canvas queda pendiente** (necesita navegador y no se ha podido ejecutar en este entorno); se documenta en la hoja de ruta restante.
9. **Sonido opcional (prioridad 9)** — en web, `WebAudio` sintetizado en `canvasRenderer.js` (ataque, golpe, victoria, derrota, curación, moneda) con silencio persistente (`TextRPG_muted`) y tecla M; en escritorio, `Audio/SoundFx.cs` con Raylib y seis WAV sintetizados en `src/TextRPG/Assets/`, también con tecla M. El audio nunca bloquea la interacción y está encapsulado en `try/catch`.

El punto 10 de la hoja de ruta (**internacionalización es/en**) se implementó en la versión 1.3.0; se detalla en la sección siguiente.

## 6. Mejoras implementadas en la iteración 1.3.0 (punto 10: internacionalización es/en)

Se ha localizado todo el juego sin duplicar plantillas: el texto español es la clave (`Loc.T("texto")` / `Loc.F("texto {0}", args)`) y un diccionario inglés por área (`LocEnglishCore`, `LocEnglishWeb`, `LocEnglishDesktop`, fusionados en `LocEnglish`) devuelve la traducción cuando el idioma activo es `en`. Si falta una clave o el idioma es español, se devuelve el texto original, de modo que los tests existentes siguen esperando exactamente las mismas cadenas en español.

1. **Núcleo (`TextRPG.Core.Localization`)** — `Loc` expone `Language`, `IsEnglish`, `SetLanguage`, `Normalize` (cualquier variante `en*` → inglés; el resto → español), `T`, `F` y el evento `LanguageChanged`. Los catálogos (`ItemCatalog`, `QuestCatalog`, `World.Locations`, `Enemy.Templates`, `ShopCatalog.Items`) pasan de campos estáticos a **propiedades** que se recrean con el idioma activo, por lo que el cambio se aplica en caliente a objetos, misiones, lugares, enemigos y tienda. Las partidas guardadas re-traducen nombre y descripción de los objetos por `Id` en `SaveMigrations.Normalize`.
2. **Web (Blazor WASM + canvas)** — `WebRenderer`, los ocho componentes Razor y `Game.razor` usan `Loc`; el título muestra un botón `🌐 Español / English` y la tecla `L` cambia el idioma desde cualquier pantalla. `canvasRenderer.js` añade `L(es, en)`, `getLanguage()` (almacenado en `localStorage['TextRPG_lang']` o, por defecto, `navigator.language`), `setLanguageAndReload()` y palabras clave inglesas para colorear el registro de combate. `document.documentElement.lang` refleja el idioma activo.
3. **Escritorio (Raylib)** — `Menus.cs`, `Core/Actions.cs`, `Rendering/GameRenderer.cs`, `Drawing/UIElements.cs` y `Game.cs` usan `Loc`; el idioma inicial sale de `CultureInfo.CurrentUICulture` y la tecla `L` alterna en la pantalla de título. El dibujo de sprites enemigos y el color del registro aceptan nombres e intenciones en inglés.
4. **Tests y verificación** — nuevo `LocalizationTests` (13 casos: diccionario de dominio, normalización, evento de cambio, acciones y vuelta al español) y un test bUnit que renderiza título y combate en inglés; total **110 tests de dominio + 7 bUnit**. La ejecución en CI valida ambos. **No se ha podido verificar visualmente** la interfaz ni el canvas en un navegador real en este entorno (sin SDK .NET local ni navegador controlable): la compilación, los tests y el despliegue se validan en GitHub Actions.

## 7. Mejoras implementadas en la iteración 1.4.0 (mejora visual profunda)

La 1.4.0 se centró en el detalle gráfico tras revisar proyectos y guías de pixel art y render 2D (fuentes al final):

1. **Sprites de personajes 64×64** — `PlayerSprites` pasa de 48×48 a 64×64 con paletas por rampas (rojo/acero/oro del Guerrero, azul/púrpura/oro del Mago, verde/cuero/acero del Pícaro), luz superior izquierda, contorno oscuro de 1 px (`SpriteHelpers.Outline`) y motivos propios: armadura, capa, escudo y espada; sombrero puntiagudo, barba, túnica estrellada y bastón con orbe; capucha, capa, correas y dagas gemelas.
2. **Enemigos 32×32 y efectos multicolor** — Rata, Goblin, Esqueleto, Orco y Dragón rediseñados al doble de resolución con 15–24 colores, sombreado y contorno. Los 6 efectos de combate pasan a 20–24 px de ancho y 3–5 colores con degradado.
3. **Helpers de dibujo** — `SpriteHelpers` usa los límites reales de cada sprite (ya no 48 fijo), añade `Ellipse`, `FillGrad` y `Outline`; `PixelColor` gana `Mix`, `Lighten`, `Darken` y `WithAlpha`.
4. **Animación y render web** — `canvasRenderer.js`: partículas de combate por ronda (chispas doradas en críticos), estela y squash & stretch del héroe, squash y destello blanco del enemigo, sombras y halos radiales, viñeta radial, barra de vida con degradado/divisiones/fantasma de daño, registro con marcador y degradado, título con degradado y los tres héroes sobre pedestales, túnel de estrellas en el viaje. Caché de sprites con hash FNV y silueta coloreada.
5. **Fondos con atmósfera** — capas lejanas (montañas, templos, copas, techos, muros de ladrillo) y una capa animada por localización: nubes a la deriva, haces de luz, niebla, ondas en el agua, antorchas con parpadeo, motas y brasas; detalles de primer plano (césped, helechos, rocas, juncos, losas).
6. **Escritorio (Raylib)** — los sprites compartidos se actualizan solos; `Backgrounds.cs` añade `DrawAtmosphere` (nubes, luces, motas, brasas); `GameRenderer.cs` añade sombras elípticas y resplandores en el combate.
7. **UI web** — capa CSS 1.4.0 con fondo radial, marco de lienzo con halo, paneles y botones con degradado/bisel/brillo, título con degradado; recursos versionados (`?v=140`).
8. **Tests y verificación** — nuevo `PixelArtTests` (13 casos: tamaños, píxeles opacos, colores distintos, contorno, mapeo bilingüe, efectos, mezcla de color) hasta **123 tests de dominio + 7 bUnit**. El arte se validó con un previsualizador local que compone hojas PNG desde las coordenadas C#; al no haber SDK .NET local ni navegador controlable, la compilación y los tests se confirman en GitHub Actions y la revisión visual final (canvas y Raylib) queda para una pasada humana tras el despliegue.

## 8. Mejoras implementadas en la iteración 1.5.0 (interfaz, iconos, móvil, clases y semilla)

La 1.5.0 responde a la revisión de uso real en móvil: pantalla desaprovechada, pictogramas tipo emoji, tarjetas de clase planas y una semilla confusa para jugadores nuevos.

1. **Iconos vectoriales sin emojis** — Nuevo componente `src/TextRPG.Web/Components/Icon.razor` con SVG `stroke` de 2 px y viewBox 24×24 (globo, trofeo, diana, espada, escudo, calavera, rayo, corona, luna, estrella, aviso, altavoz, llama, corazón, frasco, gota, bomba, mochila, mapa, tienda, guardar, descargar, check, círculo, dado, info, play, flecha, pin) usado en título, combate, menú principal, viaje, inventario, creación de personaje y juego. El canvas dibuja altavoz, luna y diana con trazados propios (`drawIconOn`, `drawIcon`) y el escritorio sustituye símbolos por etiquetas textuales: el jefe pasa a ser "Dragón Ancestral" (sin ★), `⚠` desaparece de acciones, avisos y render, y los estados se muestran como `[ENFURECIDO]`, `[JEFE ENFURECIDO]`, `[JEFE FINAL]`; los iconos de comportamiento devuelven claves (`shield`, `skull`, `bolt`, `crown`, `sword`).
2. **Layout móvil a pantalla completa** — CSS 1.5.0: en `max-width: 900px` se oculta el pie, `html/body` y `.layout` pasan a `100dvh` sin scroll del documento, el lienzo queda fijo arriba y `.menu-overlay` hace scroll interno; en `max-width: 480px` se compactan tarjetas y texto; en horizontal (`max-height: 560px`) se reparte en dos columnas lienzo (56 %) + panel (44 %). El canvas retira su `style` inline.
3. **Selección de clase animada** — `CharacterCreation.razor` muestra tres tarjetas (`.class-card`) con miniatura `<canvas class="class-preview" data-class-preview="0..2">` animada desde `canvasRenderer.js` (`initClassPreviews` + `renderClassPreviews`: respiración idle, embestida, tajo en arco y partículas), nombre, rol, descripción, chips de HP/ATK/DEF (calculados con `Player.Create`) y habilidad de clase. En el lienzo principal, la pantalla `CreateCharacter` dibuja `drawCharacterSelect`: sala con pilares, haces de luz por clase, pedestales y tajo épico periódico con `drawSlashFx`.
4. **Semilla comprensible** — La semilla se oculta por defecto tras el interruptor «Jugar una aventura concreta (opcional)» con explicación breve, campo saneado (solo dígitos, máximo 9), botón «Aleatoria» (`Random.Shared.Next(1, 1_000_000)`), pista dinámica con la semilla elegida y nota específica del reto diario con la semilla de hoy sin campo de entrada.
5. **Viaje y menús** — `TravelPanel` añade icono, descripción de cada localización y distintivo «Mazmorra»; `MainMenuScreen` separa `.action-key` del icono; `TitleScreen` añade introducción, pista del reto diario y récord con trofeo; `InventoryPanel` marca misiones con check/círculo.
6. **Localización y tests** — `LocEnglishWeb.cs` reescrito sin emojis y con todas las claves nuevas; `LocEnglishDesktop.cs` y `LocEnglishCore.cs` actualizados. Nuevos tests bUnit (iconos SVG sin emojis, clases con miniaturas, selección de clase, semilla opcional solo con dígitos y reto diario) hasta **12 tests bUnit** junto a **123 tests de dominio**.
7. **Verificación** — Sintaxis del canvas con `node --check`; compilación Razor/C#, tests y despliegue en GitHub Actions con recursos versionados (`?v=150`).

## 9. Mejoras implementadas en la iteración 1.6.0 (combate épico por clase)

La 1.6.0 responde a la queja de que todos los ataques se veían iguales y planos: cada clase y cada acción tiene ahora su propia coreografía con varios tiempos (preparación, golpe, impacto, recuperación) y una línea temporal compartida con el turno enemigo.

1. **Motor de coreografía y estado de animación** — `WebRenderer.GetRenderState` amplía `animations` con `action` (attack/heavy/defend/skill), `playerClass`, `skillName`, `isCritical`, `enemyDodged`, `playerDodged`, `enemyStunned`, `ignoredShield`, `shieldActive`, `enemyEnraged`, `bossUnleashing`, `defending`, `damageToEnemy`, `damageToPlayer` y `enemyBehavior`. En el canvas, `startCombatFx`/`updateCombatFx` dirigen la ronda: hit-stop congelando la línea temporal en el impacto, sacudida, destello con tinte, partículas y números flotantes de daño, crítico, curación, bloqueo y esquiva.
2. **Guerrero** — Ataque: retroceso, carrera hasta el enemigo con estelas fantasma, tajo de tres capas (halo, cuerpo degradado y núcleo blanco), segundo tajo y explosión de impacto. Ataque Fuerte: salto en arco, tajo descendente, aterrizaje con grieta ramificada, doble onda de choque y nubes de polvo. Embestida: arranque instantáneo, ariete de energía, onda de choque, impacto crítico y estrellas de aturdimiento sobre el enemigo.
3. **Mago** — Círculo mágico giratorio bajo el héroe y bajo el enemigo en la habilidad; orbe de carga que crece en la mano; proyectil con estela de orbes fantasma y trayectoria curva; Ataque Fuerte con orbes en órbita y nova; habilidad con tres orbes que convergen, haz arcano de doble capa con rayos secundarios, ráfagas de partículas y nova final.
4. **Pícaro** — Desvanecimiento con humo y dash con estela verde; ataque con doble tajo en X; Ataque Fuerte apareciendo detrás del enemigo para cruzarlo con triple tajo; habilidad con desaparición, puñalada desde la espalda, humo y reaparición en su sitio.
5. **Defensa y fase enemiga** — Burbuja de escudo azul con hexágonos y ondas al bloquear; el enemigo embiste (zarpazos), el venenoso lanza un globo con estela, el jefe desata un cono de fuego por capas con ascuas, el enfurecido ataca con zarpazo amplio; se dibujan aura de furia, escudo rompible, salto de esquiva del enemigo, esquiva del jugador, estrellas de aturdimiento y disolución con polvo y ceniza al morir.
6. **Selección de clase y miniaturas** — `drawCharacterSelect` y `renderClassPreviews` usan el ataque propio de cada clase (tajo del guerrero, círculo + orbe del mago, estela + X del pícaro) en lugar de un arco idéntico para los tres.
7. **Escritorio (Raylib)** — `Drawing/Effects.cs` añade la misma línea temporal con posturas (`GetPlayerPose`/`GetEnemyPose`), `DrawCombatGround`, `DrawCombatFront` y `EnemyFlash`; `GameRenderer.DrawCombat` dibuja estelas fantasma, sprites rotados/escalados, destellos de impacto, sombras dinámicas y efectos por clase con primitivas de Raylib. Se añaden las claves es→en `¡ESQUIVADO!`, `¡CRÍTICO!` y `BLOQUEADO` en `LocEnglishCore.cs`.
8. **Tests y verificación** — Nuevo `CombatFxRenderStateTests` (4 casos: habilidad de clase con crítico/aturdimiento/escudo perforado/furia, ataque fuerte vs defensa, esquivas y escudo activo, aliento del jefe y enemigo derrotado) hasta **123 tests de dominio + 16 bUnit**. La sintaxis del canvas se valida con `node --check` y se ejecutó una prueba de humo en Node con canvas simulado (132 escenarios y 17 340 fotogramas) sin errores; compilación y despliegue en GitHub Actions con recursos versionados (`?v=160`).

## 10. Mejoras implementadas en la iteración 1.7.0 (movimiento real del pixel art)

La 1.7.0 responde a la segunda queja sobre las animaciones: seguían viéndose planas. El cambio clave es que el sprite deja de ser una imagen rígida que se desplaza y pasa a deformarse con poses, mientras la cámara acompaña el golpe.

1. **Sprite animado por bandas** — `drawSpriteFlexOn` dibuja el sprite oficial del núcleo en 16 bandas (8 en los enemigos) aplicando `lean`, `bend`, `step`, `wave/waveAmp`, rotación, escala y alfa; `drawGhostSprite` genera las estelas fantasma con las mismas poses. `idlePose`, `playerPoseAt` y `enemyPoseAt` describen preparación, carrera, salto, aterrizaje, levitación, teletransporte, puñalada, retroceso, esquiva, aturdimiento, muerte y furia.

2. **Cámara de impacto** — `cameraPunch` guarda el punto de impacto y `loop()` aplica un zoom breve con recorte centrado e `imageSmoothingEnabled = false`; se suma a la sacudida y al hit-stop ya existentes.

3. **Coreografía afinada** — Tras revisar capturas: el salto del Ataque Fuerte del guerrero cabe en el lienzo, los arcos de tajo son más cortos y llevan halo cálido con núcleo blanco, la insignia «Ronda» se mueve arriba y los anillos de choque son elipses continuas. El haz arcano con anillos viajeros, el orbe del mago, el humo del pícaro y el cono del jefe comparten la nueva línea temporal.

4. **Fuera de combate** — La escena principal y la selección de clase usan las poses flexibles; las miniaturas de clase mantienen su ataque propio.

5. **Capturas y verificación** — Banco de pruebas local determinista (canvas real 800×450, `requestAnimationFrame` simulado, sprites transpilados del núcleo) para revisar fotograma a fotograma y generar las cuatro capturas de `docs/capturas/`; `node --check` y prueba de humo (132 escenarios, 31 860 fotogramas) sin errores; sin cambios en C# y recursos versionados (`?v=170`).

## 11. Mejoras implementadas en la iteración 1.8.0 (vida en todo el juego)

La 1.8.0 continúa la línea de movimiento real del pixel art fuera del combate y da a cada enemigo un sello de movimiento propio.

1. **Título animado** — `drawTitle` sustituye el sprite estático por `drawSpriteFlex` con `idlePose` y añade un ataque de exhibición por clase cada pocos segundos: tajo con estela del guerrero, orbe sobre círculo mágico del mago y dash con tajo en X del pícaro, con el resplandor y el pedestal reaccionando al gesto.

2. **Personalidad por enemigo** — `enemyKind` identifica Rata/Rat, Goblin, Esqueleto/Skeleton, Orco/Orc y Dragón/Dragon por el nombre mostrado y `applyEnemyKind` aplica saltitos de rata, rebote de goblin, traqueteo de esqueleto, respiración pesada de orco o aleteo flotante del dragón; el sello se atenúa mientras la criatura ataca. El resto de enemigos usa una pose genérica.

3. **Capturas y verificación** — Nueva captura `docs/capturas/titulo.webp` revisada en el banco de pruebas local; `node --check` y prueba de humo (132 escenarios, 31 860 fotogramas) sin errores; sin cambios en C# y recursos versionados (`?v=180`).

## 12. Mejoras implementadas en la iteración 1.9.0 (píxel nítido, movimiento articulado y fondos detallados)

La 1.9.0 ataca la queja principal sobre la demo: píxeles que bailaban, personajes que flotaban y fondos planos.

1. **Escala entera de punta a punta** — Pose compuesta a resolución nativa, ampliación entera (héroes ×2, enemigos ×3) y lienzo ampliado por un entero que el navegador solo reduce.

2. **Movimiento articulado** — Arma, escudo y dagas giran por separado; las piernas dan pasos reales; respiración y parpadeo en reposo; personajes y sombras apoyados en el suelo.

3. **Fondos en píxel art** — Seis escenas a 400×225 con suelo en perspectiva y capas animadas (humo, fuego, luciérnagas, hojas, gotas, niebla, pájaros, reflejos), pintadas una sola vez y guardadas en caché.

4. **Viaje andando y tiempos reales** — El héroe camina entre localizaciones; temblor, partículas y viaje ya no dependen de la frecuencia de la pantalla.

5. **Capturas y verificación** — `titulo.webp` renovada y nueva `combate-mazmorra.webp`; `node --check` y recorrido con la compilación real de Blazor sin errores de consola; sin cambios en C# y recursos versionados (`?v=190`).

## 13. Hoja de ruta restante (no implementada)

| Prioridad | Mejora | Por qué | Esfuerzo |
|-----------|--------|---------|----------|
| 1 | **Tests Playwright sobre el canvas** (teclado, derrota, carga en mazmorra, copia de seguridad) | bUnit cubre componentes Razor, no el canvas ni la interacción real del navegador; los bugs C5 y C6 de la auditoría siguen sin test automático de extremo a extremo | Medio |
| 2 | **Balance con simulación Monte Carlo** (antorcha, élites, botín, jefe) | Los valores son razonables pero no se han medido con datos | Bajo-medio |
| 3 | **Más profundidad de construcción**: subclases, estados adicionales (quemadura, sangrado) y encuentros propios por localización | La construcción de personaje es el principal motor de rejugabilidad según Caves of Qud y Shattered PD | Medio |
| 4 | **Música de fondo y remapeo de teclas** | Pulido de experiencia | Bajo |

## 13. Fuentes consultadas

- Repositorios y métricas (API de GitHub, 31-12-2026): [00-Evan/shattered-pixel-dungeon](https://github.com/00-Evan/shattered-pixel-dungeon), [crawl/crawl](https://github.com/crawl/crawl), [BrogueCE/BrogueCE](https://github.com/BrogueCE/BrogueCE), [CleverRaven/Cataclysm-DDA](https://github.com/CleverRaven/Cataclysm-DDA), [FaronBracy/RogueSharp](https://github.com/FaronBracy/RogueSharp), [Thraka/SadConsole](https://github.com/Thraka/SadConsole), [raylib-cs/raylib-cs](https://github.com/raylib-cs/raylib-cs).
- [Shattered Pixel Dungeon — ficha con características](https://pixeldungeon.fandom.com/wiki/Shattered_Pixel_Dungeon)
- [Brogue Wiki — Traditional roguelikes via Brogue](https://brogue.wiki/wiki/Traditional_roguelikes_via_Brogue)
- [Slay the Spire — Combat: Energy, Block & Enemy Intent](https://teemo.dev/game-design/slay-the-spire/systems/combat-energy-block-and-enemy/)
- [Into the Breach — Design Codex](https://hayao.dev/docs/codex/anchor-into-the-breach)
- [Rift Wizard — análisis sobre su diseño determinista](https://rankeno.com/games/rift-wizard-1778424948653)
- [Darkest Dungeon — Stress, Torchlight, Camping and Retreat](https://gemelog.jp/en/games/darkest-dungeon/stress/)
- [Caves of Qud — análisis de RPGFan](https://www.rpgfan.com/review/caves-of-qud/)
- **Mejora visual 1.4.0:** [FireZenk/tiny-dungeon](https://github.com/FireZenk/tiny-dungeon) (lienzo 2D y máscara de luz), [MakePixel — pixel art shading](https://makepixel.ai/guide/pixel-art-shading/) (foco único, rampas y brillos), [Pixor — pixel art animation](https://pixor.art/learn/pixel-art-animation/) (poses clave y squash & stretch), [SpriteCook — techniques](https://www.spritecook.ai/learn/techniques) (perspectiva atmosférica y agua), [Animated pixel backgrounds](https://www.skillleaderboard.com/skill/mengto/animated-pixel-backgrounds) (capas vivas), [Raylib-cs postprocessing](https://github.com/meatcorps/Documentation/blob/main/docs/raylibcs/postprocessing.md) y [Ebb visual polish](https://a327ex.com/logs/ebb-visual-polish) (cielo, nubes y atmósfera)
