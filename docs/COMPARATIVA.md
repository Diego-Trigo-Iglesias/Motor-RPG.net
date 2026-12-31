# Comparativa con otros RPG y análisis de mejoras

Fecha: 31 de diciembre de 2026. Esta comparativa se hizo junto a la auditoría ([AUDITORIA.md](AUDITORIA.md)) para decidir qué mejoras merecía la pena incorporar a TextRPG (Motor-RPG.net) y cuáles dejar como hoja de ruta. Los datos de repositorios son los que devuelve la API de GitHub en esa fecha; los de juegos comerciales proceden de los análisis y wikis enlazados al final.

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

| Capacidad | TextRPG 1.0.0 | TextRPG 1.1.0 (esta iteración) | Hoja de ruta |
|-----------|---------------|-------------------------------|--------------|
| Combate por turnos 1v1 | Sí | Sí | Sí |
| Acciones tácticas | Atacar, Fuerte, Defender, Poción, Huir | Igual, con coste real en Ataque Fuerte (sin esquiva) | Habilidades por clase con usos/recursos |
| Intención enemiga visible | Parcial (solo mensajes del jefe) | **Sí** (todos los enemigos; panel, canvas y escritorio) | Daño numérico estimado de la intención |
| Identidad de clase | Solo estadísticas iniciales | **Stats + pasiva** (Mago +10 % crítico, Pícaro +10 % evasión) | Habilidad activa por clase, subclases |
| Efectos de estado | Veneno y escudo | Igual, pero se limpian al terminar el combate | Quemadura, sangrado, estrés |
| Derrota | Bloqueo de partida (bug) | **Reaparece en la aldea, pierde 25 % del oro y la mazmorra** | Modo hierro opcional |
| Guardado | Autoguardado web + slots escritorio | Igual, con carga correcta en mazmorra | Versión de formato y migraciones |
| Objetos | 5 (2 pociones, 3 equipo) | Igual | Botín, vender, consumibles con efecto táctico |
| Localizaciones | 6 | 6 | Encuentros propios por localización, mapa de decisiones |
| Mazmorra | 5 pisos + jefe | Igual, con carga coherente | Generación por semilla, salas y eventos |
| Accesibilidad | Teclado básico | **focus-visible, reduced-motion, más contraste, Esc/B coherente** | Remapeo de teclas, escalado de texto |
| HUD | HP y stats parciales | **HP numérico y EXP en el canvas** | Historial de daño, comparación de objetos |
| Tests | 57 de dominio | **68 (+11 de reglas nuevas)** | Tests de UI (bUnit/Playwright) y cobertura |
| Rendimiento web | Clonado doble del estado, clave de sprite por fotograma, menú fuera del lienzo | **Corregido** | Cachear fondos por capas si hiciera falta |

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

## 5. Hoja de ruta propuesta (no implementada)

Ordenada por relación impacto/esfuerzo para un proyecto de este tamaño:

| Prioridad | Mejora | Por qué | Esfuerzo |
|-----------|--------|---------|----------|
| 1 | **Botín y consumibles con decisión** (pociones de efecto: veneno, escudo, visión; vender objetos; 2-3 objetos nuevos) | Ataca la mayor carencia de profundidad con poco código y reutiliza tienda e inventario | Bajo-medio |
| 2 | **Habilidades activas por clase** (Guerrero: grito que reduce daño 1 ronda; Mago: proyectil que ignora escudo; Pícaro: golpe garantizado crítico), con 1 uso por combate | Convierte las clases en formas de jugar distintas, como las subclases de Shattered PD | Medio |
| 3 | **Mazmorra con decisiones** (elegir entre 2 salas, descanso/evento entre pisos, semilla visible) | Sustituye los 5 pisos lineales por una estructura con agencia, como el mapa de Slay the Spire | Medio |
| 4 | **Segundo recurso de mazmorra** (antorcha o estrés que suba por piso y baje con consumibles) | Tensión sin más estadísticas, inspirado en Darkest Dungeon | Medio |
| 5 | **Misiones** (usar `Player.CompletedQuests`: "derrota al jefe", "sobrevive a X combates") y recompensas | Da objetivo a las sesiones de exploración | Bajo-medio |
| 6 | **Guardado con versión y migraciones** + exportar/importar copia en web | Protege a los jugadores cuando cambie el modelo | Bajo |
| 7 | **Semilla y reto diario**, tabla local de mejores marcas | Rejugabilidad barata, como los retos y ejecuciones diarias de Shattered PD | Bajo |
| 8 | **Tests de interfaz** con bUnit (componentes Razor) y Playwright (canvas teclado/derrota/carga) | Los bugs de flujo detectados en la auditoría no los cubre xUnit | Medio |
| 9 | **Sonido opcional** (WebAudio en web, Raylib en escritorio) con botón de silencio | Pulido de experiencia; no bloquear la interacción | Medio |
| 10 | **Internacionalización es/en** | El portfolio y el perfil ya son bilingües; la demo solo está en español | Medio |

## 6. Fuentes consultadas

- Repositorios y métricas (API de GitHub, 31-12-2026): [00-Evan/shattered-pixel-dungeon](https://github.com/00-Evan/shattered-pixel-dungeon), [crawl/crawl](https://github.com/crawl/crawl), [BrogueCE/BrogueCE](https://github.com/BrogueCE/BrogueCE), [CleverRaven/Cataclysm-DDA](https://github.com/CleverRaven/Cataclysm-DDA), [FaronBracy/RogueSharp](https://github.com/FaronBracy/RogueSharp), [Thraka/SadConsole](https://github.com/Thraka/SadConsole), [raylib-cs/raylib-cs](https://github.com/raylib-cs/raylib-cs).
- [Shattered Pixel Dungeon — ficha con características](https://pixeldungeon.fandom.com/wiki/Shattered_Pixel_Dungeon)
- [Brogue Wiki — Traditional roguelikes via Brogue](https://brogue.wiki/wiki/Traditional_roguelikes_via_Brogue)
- [Slay the Spire — Combat: Energy, Block & Enemy Intent](https://teemo.dev/game-design/slay-the-spire/systems/combat-energy-block-and-enemy/)
- [Into the Breach — Design Codex](https://hayao.dev/docs/codex/anchor-into-the-breach)
- [Rift Wizard — análisis sobre su diseño determinista](https://rankeno.com/games/rift-wizard-1778424948653)
- [Darkest Dungeon — Stress, Torchlight, Camping and Retreat](https://gemelog.jp/en/games/darkest-dungeon/stress/)
- [Caves of Qud — análisis de RPGFan](https://www.rpgfan.com/review/caves-of-qud/)
