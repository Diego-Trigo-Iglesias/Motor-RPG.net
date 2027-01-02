/// <summary>
/// Orquestador principal del juego. Bucle 60fps con state machine (Scr enum).
/// NO contiene lógica de juego - delega en:
///   - Menus    : construcción de menús de texto
///   - Actions  : ejecución de operaciones (combate, viaje, etc.)
///   - Renderer : dibujado de todo
/// El estado se pasa por referencia a las acciones que lo modifican.
/// </summary>

using Raylib_cs;
using TextRPG.Core;
using TextRPG.Core.Constants;
using TextRPG.Core.Enums;
using TextRPG.Core.Models;
using TextRPG.Core.Engine;
using TextRPG.Core.SaveSystem;
using TextRPG.Rendering;
using TextRPG.Input;
using TextRPG.Screens;
using TextRPG.Audio;
using static Raylib_cs.Raylib;

namespace TextRPG;

/// <summary>Orquestador principal. Bucle 60fps, state machine, delega en Menus y Actions.
public sealed class Game : IDisposable
{
    private const int SW = GameConstants.ScreenWidth, SH = GameConstants.ScreenHeight;

    private enum Scr
    {
        Title, CreateChar, Main, Combat, CombatAnim, CombatResult,
        Travel, TravelAnim, Shop, Inv, GameOver, Save, Load,
        // Nuevas pantallas
        DungeonEntrance, DungeonFloor, Victory
    }

    private readonly GameRenderer _ren = new();
    private readonly InputManager _inp = new();
    private readonly CombatEngine _combat = new();
    private readonly SoundFx _sfx = new();
    private readonly SaveManager _saveManager;
    private GameState? _gs;
    private Player? _pl => _gs?.Player;
    private Location? _loc;
    private Enemy? _enemy;
    private Scr _scr = Scr.Title;
    private float _stimer;
    private bool _running = true;
    private string _pName = "";
    private string _saveMsg = "";
    private string[] _saveSlots = [];
    private string[] _slotNames = []; // archivo real de cada línea del menú de guardar/cargar
    private static readonly string[] FixedSlots = ["slot_1", "slot_2", "slot_3"];
    private string _pendingTravelDest = "";

    public Game()
    {
        Loc.SetLanguage(System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
        var saveDir = System.IO.Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "TextRPG", "saves");
        _saveManager = new SaveManager(saveDir);
    }

    public void Run()
    {
        SetConfigFlags(ConfigFlags.Msaa4xHint | ConfigFlags.VSyncHint);
        InitWindow(SW, SH, "TextRPG - Terminal RPG");
        SetExitKey(KeyboardKey.Null); // ESC es «Volver»: sin esto Raylib cierra la ventana por su cuenta
        SetTargetFPS(60);
        _ren.Init(SW, SH);
        Menus.ShowTitle(_ren);
        _ren.ShowTitle();

        while (!WindowShouldClose() && _running)
        {
            _inp.Update();
            if (_scr != Scr.CreateChar && _inp.WasMPressedThisFrame) _sfx.ToggleMute();
            Update(GetFrameTime());
            BeginDrawing(); ClearBackground(new Color(12, 16, 30, 255)); Draw(); EndDrawing();
            if (_scr == Scr.Title && IsKeyPressed(KeyboardKey.Escape)) _running = false;
        }
        AutoSaveOnExit();
        CloseWindow();
    }

    /// <summary>Al cerrar la ventana guarda en el slot «autosave» lo jugado desde el último guardado manual.</summary>
    private void AutoSaveOnExit()
    {
        // shortcut: solo fuera de la mazmorra; guardarla a medias exige retomar el combate al cargar, como hace la web.
        if (_gs == null || _gs.IsInDungeon || _gs.Player.CurrentHp <= 0) return;
        try { _saveManager.Save(_gs, "autosave"); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { }
    }

    private void Update(float dt)
    {
        _stimer += dt;
        switch (_scr)
        {
            case Scr.Title:
                if (_inp.WasLPressedThisFrame) Loc.SetLanguage(Loc.IsEnglish ? Loc.Spanish : Loc.English);
                else if (_inp.WasPressedThisFrame) { _pName = ""; _scr = Scr.CreateChar; _ren.ShowCreate(); Menus.ShowCreate(_ren); }
                break;

            case Scr.CreateChar:
                HandleCreateCharInput();
                break;

            case Scr.Main:
                HandleMainInput();
                break;

            case Scr.Combat:
                HandleCombatInput();
                break;

            case Scr.CombatAnim:
                if (_stimer > GameConstants.AttackAnimDuration) { _scr = Scr.Combat; _stimer = 0; if (_enemy != null) Menus.ShowCombat(_ren, _enemy); }
                break;

            case Scr.CombatResult:
                if (_stimer > GameConstants.CombatResultDuration)
                {
                    _stimer = 0;

                    // Limpiar el enemigo ya sea que esté vivo o muerto
                    _enemy = null;
                    _ren.ClearEnemy();

                    if (_gs != null && _gs.IsInDungeon)
                    {
                        // Verificar si es victoria (jefe derrotado = piso final superado)
                        if (_gs.DungeonFloor >= GameConstants.DungeonFloorCount)
                        {
                            // El jefe fue derrotado → VICTORIA!
                            _scr = Scr.Victory;
                            Actions.WinGame(_ren, _gs);
                            Menus.ShowVictory(_ren, _gs);
                        }
                        else
                        {
                            // Piso superado, mostrar transición y salas del siguiente
                            _scr = Scr.DungeonFloor;
                            Menus.ShowDungeonFloorTransition(_ren, _gs);
                        }
                    }
                    else
                    {
                        IrMain();
                    }
                }
                break;

            case Scr.Travel:
                HandleTravelInput();
                break;

            case Scr.TravelAnim:
                const float travelDuration = 1.8f;
                if (_stimer >= travelDuration)
                {
                    Actions.TravelTo(_ren, ref _gs!, ref _loc!, _pendingTravelDest);
                    if (_loc?.IsDungeon == true)
                    {
                        // Mostrar pantalla de entrada a la mazmorra
                        _scr = Scr.DungeonEntrance;
                    }
                    else
                    {
                        IrMain();
                    }
                }
                break;

            case Scr.Shop:
                HandleShopInput();
                break;

            case Scr.Inv:
                HandleInventoryInput();
                break;

            case Scr.Save:
                HandleSaveInput();
                break;

            case Scr.Load:
                HandleLoadInput();
                break;

            case Scr.GameOver:
                HandleGameOverInput();
                break;

            //  Nuevas pantallas 

            case Scr.DungeonEntrance:
                HandleDungeonEntranceInput();
                break;

            case Scr.DungeonFloor:
                HandleDungeonFloorInput();
                break;

            case Scr.Victory:
                if (_stimer > 1.0f && _inp.WasPressedThisFrame)
                {
                    _gs = null;
                    _scr = Scr.Title;
                    _ren.ShowTitle();
                    Menus.ShowTitle(_ren);
                }
                break;
        }
    }

    // ══════════════════════════════════════════════════
    //   DRAW
    // ══════════════════════════════════════════════════

    private void Draw()
    {
        switch (_scr)
        {
            case Scr.Title: _ren.DrawTitle(); break;
            case Scr.CreateChar: _ren.DrawCreate(_pName); break;
            case Scr.Main: case Scr.Inv: if (_pl != null && _loc != null) _ren.DrawMain(_pl, _loc); break;
            case Scr.Combat:
            case Scr.CombatAnim:
            case Scr.CombatResult:
                if (_pl != null && _enemy != null) _ren.DrawCombat(_pl, _enemy); break;
            case Scr.Travel: _ren.DrawTravel(); break;
            case Scr.TravelAnim: _ren.DrawTravelAnim(SW, SH); break;
            case Scr.Shop: _ren.DrawShop(); break;
            case Scr.Save: _ren.DrawSave(_saveSlots, _saveMsg); break;
            case Scr.Load: _ren.DrawLoad(_saveSlots, _saveMsg); break;
            case Scr.GameOver: _ren.DrawGameOver(); break;
            // Nuevas
            case Scr.DungeonEntrance: _ren.DrawDungeonEntrance(); break;
            case Scr.DungeonFloor: if (_pl != null) _ren.DrawDungeonFloor(_pl, _gs); break;
            case Scr.Victory: _ren.DrawVictory(_gs); break;
        }
    }

    // ══════════════════════════════════════════════════
    //   MANEJADORES DE INPUT
    // ══════════════════════════════════════════════════

    private void HandleCreateCharInput()
    {
        int key = GetCharPressed();
        // 1, 2 y 3 eligen clase: si además se escribieran, el héroe acabaría llamándose «Ana2».
        while (key > 0) { if (_pName.Length < GameConstants.MaxNameLength && key >= 32 && key <= 126 && (key < '1' || key > '3')) _pName += (char)key; key = GetCharPressed(); }
        if (IsKeyPressed(KeyboardKey.Backspace) && _pName.Length > 0) _pName = _pName[..^1];
        if (_inp.WasNumberPressed(1)) Crear(CharacterClass.Warrior);
        else if (_inp.WasNumberPressed(2)) Crear(CharacterClass.Mage);
        else if (_inp.WasNumberPressed(3)) Crear(CharacterClass.Rogue);
    }

    private void HandleMainInput()
    {
        // En la Mazmorra «Explorar» abre la entrada: antes salía un enemigo de superficie al azar.
        if (_inp.WasNumberPressed(1) && (_loc?.IsDungeon ?? false) && !_gs!.IsInDungeon) { _scr = Scr.DungeonEntrance; Menus.ShowDungeonEntrance(_ren, _gs!); }
        else if (_inp.WasNumberPressed(1) && (_loc?.HasEnemies ?? false) && !_gs!.IsInDungeon) IniciarCombate();
        else if (_inp.WasNumberPressed(2)) IniciarViaje();
        else if (_inp.WasNumberPressed(3) && (_loc?.HasShop ?? false)) IrTienda();
        else if (_inp.WasNumberPressed(4) && (_loc?.HasHealer ?? false)) Curar();
        else if (_inp.WasNumberPressed(5)) MostrarInventario();
        else if (_inp.WasNumberPressed(6) && (_pl != null && GameActions.HasUsablePotion(_pl))) UsarPocion();
        else if (_inp.WasSPressedThisFrame) { _scr = Scr.Save; _saveMsg = ""; _saveSlots = []; CargarSlotsGuardado(true); Menus.ShowSave(_ren, _saveSlots, _saveMsg); }
        else if (_inp.WasLPressedThisFrame) { _scr = Scr.Load; _saveMsg = ""; _saveSlots = []; CargarSlotsGuardado(false); Menus.ShowLoad(_ren, _saveSlots, _saveMsg); }
    }

    private void HandleCombatInput()
    {
        if (_pl == null || _enemy == null) return;
        if (_inp.WasNumberPressed(1)) EjecutarAccion(PlayerAction.Attack);
        else if (_inp.WasNumberPressed(2)) EjecutarAccion(PlayerAction.HeavyAttack);
        else if (_inp.WasNumberPressed(3)) EjecutarAccion(PlayerAction.Defend);
        else if (_inp.WasNumberPressed(4) && _pl.SkillUsesRemaining > 0) EjecutarAccion(PlayerAction.ClassSkill);
        else if (_inp.WasNumberPressed(5) && GameActions.HasUsablePotion(_pl)) EjecutarAccion(PlayerAction.UsePotion);
        else if (_inp.WasNumberPressed(6) && GameActions.HasCombatItem(_pl, "bomb")) EjecutarItem("bomb");
        else if (_inp.WasNumberPressed(7) && _pl.PoisonTurnsRemaining > 0 && GameActions.HasCombatItem(_pl, "antidote")) EjecutarItem("antidote");
        else if (_inp.WasNumberPressed(8)) EjecutarAccion(PlayerAction.Flee);
    }

    private void HandleTravelInput()
    {
        var dests = World.Locations.Where(l => l.Id != _gs?.CurrentLocationId).ToList();
        for (int i = 0; i < dests.Count; i++)
            if (_inp.WasNumberPressed(i + 1))
            {
                string fromId = _gs!.CurrentLocationId;
                _ren.PlayTravel(fromId, dests[i].Id);
                _stimer = 0;
                _scr = Scr.TravelAnim;
                _pendingTravelDest = dests[i].Id;
                return;
            }
        if (_inp.WasBPressedThisFrame) IrMain();
    }

    private void HandleShopInput()
    {
        for (int i = 0; i < ShopCatalog.Items.Length; i++)
            if (_inp.WasNumberPressed(i + 1)) { Comprar(i); return; }
        if (_inp.WasVPressedThisFrame) { VenderPrimero(); return; }
        if (_inp.WasBPressedThisFrame) IrMain();
    }

    private void HandleInventoryInput()
    {
        if (_inp.WasUPressedThisFrame && (_pl != null && GameActions.HasUsablePotion(_pl))) { UsarPocion(); MostrarInventario(); }
        else if (_inp.WasEPressedThisFrame && _pl != null) { Actions.EquipFirst(_ren, _pl); MostrarInventario(); }
        else if (_inp.WasPressedThisFrame)
        {
            if (_gs != null && _gs.IsInDungeon)
                IrDungeonFloor();
            else
                IrMain();
        }
    }

    private void HandleSaveInput()
    {
        for (int i = 0; i < _saveSlots.Length; i++)
            if (_inp.WasNumberPressed(i + 1))
            { EjecutarGuardado(i); return; }
        if (_inp.WasBPressedThisFrame) IrMain();
    }

    private void HandleLoadInput()
    {
        for (int i = 0; i < _saveSlots.Length; i++)
            if (_inp.WasNumberPressed(i + 1))
            { EjecutarCarga(i); return; }
        if (_inp.WasBPressedThisFrame) IrMain();
    }

    private void HandleGameOverInput()
    {
        if (_stimer > GameConstants.GameOverDuration && _inp.WasPressedThisFrame)
        {
            if (_gs == null) return;

            // Morir nunca deja la partida bloqueada: el héroe despierta en la aldea con parte
            // de su oro perdido (GameActions.ResolveDefeat, compartido con la versión web).
            string msg = Actions.HandleDefeat(_ren, _gs, ref _loc!);
            IrMain();
            _ren.AddMsg(msg);
        }
    }

    // ══════════════════════════════════════════════════
    //   MANEJADORES DE MAZMORRA
    // ══════════════════════════════════════════════════

    private void HandleDungeonEntranceInput()
    {
        if (_inp.WasNumberPressed(1))
        {
            // Entrar a la mazmorra
            Actions.EnterDungeon(_ren, _gs!);
            _enemy = null;
            _ren.ClearEnemy();
            // Ir directamente al primer combate
            IniciarCombateDungeon();
        }
        else if (_inp.WasNumberPressed(2) || _inp.WasBPressedThisFrame)
        {
            IrMain();
        }
    }

    private void HandleDungeonFloorInput()
    {
        if (_gs == null) return;

        int nextFloor = _gs.DungeonFloor + 1;
        DungeonRoomType[] choices = nextFloor < GameConstants.DungeonFloorCount
            ? GameActions.GetDungeonRoomChoices(_gs, nextFloor)
            : Array.Empty<DungeonRoomType>();

        if (_inp.WasNumberPressed(1))
        {
            if (_gs.DungeonFloor >= GameConstants.DungeonFloorCount)
            {
                // Jefe final (partida cargada en el piso del jefe)
                _gs.DungeonRoom = DungeonRoomType.Normal;
                IniciarCombateDungeon();
            }
            else if (choices.Length > 0)
            {
                EmpezarSala(choices[0]);
            }
            else
            {
                GameActions.AdvanceDungeonFloor(_gs);
                _gs.DungeonRoom = DungeonRoomType.Normal;
                IniciarCombateDungeon();
            }
        }
        else if (_inp.WasNumberPressed(2) && choices.Length > 1)
        {
            EmpezarSala(choices[1]);
        }
        else if (_inp.WasNumberPressed(4) && _pl != null && GameActions.HasUsablePotion(_pl))
        {
            UsarPocion();
            Menus.ShowDungeonFloorTransition(_ren, _gs);
        }
        else if (_inp.WasNumberPressed(8))
        {
            Actions.ExitDungeon(_ren, _gs, ref _loc);
            IrMain();
        }
    }

    /// <summary>Avanza al piso siguiente con la sala elegida y arranca el combate.</summary>
    private void EmpezarSala(DungeonRoomType room)
    {
        if (_gs == null) return;
        GameActions.AdvanceDungeonFloor(_gs);
        string msg = GameActions.ChooseDungeonRoom(_gs, room);
        IniciarCombateDungeon();
        if (!string.IsNullOrEmpty(msg)) _ren.AddMsg(msg);
    }

    // ══════════════════════════════════════════════════
    //   ACCIONES
    // ══════════════════════════════════════════════════

    private void Crear(CharacterClass cls) { Actions.CreatePlayer(_ren, ref _gs, ref _loc, _pName, cls); _scr = Scr.Main; }

    private void IniciarCombate()
    {
        _scr = Scr.Combat;
        _stimer = 0;
        Actions.StartCombat(_ren, _gs!, ref _enemy, _combat);
    }

    private void IniciarCombateDungeon()
    {
        _scr = Scr.Combat;
        _stimer = 0;
        Actions.StartDungeonCombat(_ren, _gs!, ref _enemy, _combat);
    }

    private void IniciarViaje() { _scr = Scr.Travel; Menus.ShowTravel(_ren, _gs); }
    private void IrTienda() { _scr = Scr.Shop; Menus.ShowShop(_ren, _pl?.Gold ?? 0, _pl); }

    private void EjecutarAccion(PlayerAction action)
    {
        if (_pl == null || _enemy == null) return;

        if (action == PlayerAction.Flee)
        {
            Actions.ExecuteAction(_ren, _gs!, ref _enemy, _combat, action);
            _enemy = null;
            _ren.ClearEnemy();
            if (_gs!.IsInDungeon)
            {
                // Huir de combate en mazmorra = perder progreso
                _gs.ResetDungeon();
                _gs.CurrentLocationId = "village";
                _gs.Player.ClearStatusEffects();
                _loc = _gs.CurrentLocation;
                _ren.SetLocation("village", _loc.Name, _loc.Description);
                _ren.AddMsg(Loc.T("Has huido de la mazmorra. Progreso perdido."));
                IrMain();
            }
            else
            {
                IrMain();
            }
            return;
        }

        if (action == PlayerAction.UsePotion)
        {
            Actions.ExecuteAction(_ren, _gs!, ref _enemy, _combat, action);
            _sfx.Play("heal");
            _ren.ClearMenu();
            Menus.ShowCombat(_ren, _enemy);
            return;
        }

        bool result = Actions.ExecuteAction(_ren, _gs!, ref _enemy, _combat, action);
        if (result)
        {
            // Victoria — el enemigo tiene 0 HP pero el objeto sigue existiendo
            _scr = Scr.CombatResult;
            _stimer = 0;
            _sfx.Play("victory");
        }
        else if (!_pl.IsAlive)
        {
            _scr = Scr.GameOver;
            _stimer = 0;
            _ren.ResetGameOver();
            _sfx.Play("defeat");
        }
        else
        {
            _scr = Scr.CombatAnim;
            _stimer = 0;
            _sfx.Play(action == PlayerAction.ClassSkill ? "hit" : "attack");
        }
    }

    /// <summary>Usa una bomba o un antídoto durante el combate.</summary>
    private void EjecutarItem(string itemId)
    {
        if (_pl == null || _enemy == null) return;
        if (!GameActions.HasCombatItem(_pl, itemId)) return;

        bool victory = Actions.UseCombatItem(_ren, _gs!, ref _enemy, itemId);
        if (victory)
        {
            _scr = Scr.CombatResult;
            _stimer = 0;
            _sfx.Play("victory");
        }
        else
        {
            _sfx.Play(itemId == "bomb" ? "hit" : "heal");
        }
    }

    private void Curar() { if (_pl == null) return; Actions.Heal(_ren, _pl); _sfx.Play("heal"); }
    private void Comprar(int idx)
    {
        if (_pl == null) return;
        bool ok = Actions.BuyItem(_ren, _pl, idx);
        Menus.ShowShop(_ren, _pl.Gold, _pl);
        if (ok) _sfx.Play("coin");
    }
    private void VenderPrimero()
    {
        if (_pl == null || _pl.Inventory.Count == 0) return;
        bool ok = Actions.SellItem(_ren, _pl, 0);
        Menus.ShowShop(_ren, _pl.Gold, _pl);
        if (ok) _sfx.Play("coin");
    }
    private void UsarPocion() { if (_pl == null) return; Actions.UsePotion(_ren, _pl); _sfx.Play("heal"); }

    private void MostrarInventario()
    {
        if (_pl != null) Menus.ShowInventory(_ren, _pl, _gs);
        _scr = Scr.Inv;
    }

    private void IrMain()
    {
        _scr = Scr.Main;
        _ren.ShowGame();
        Menus.ShowMain(_ren, _pl, _loc);
    }

    private void IrDungeonFloor()
    {
        _scr = Scr.DungeonFloor;
        Menus.ShowDungeonFloorTransition(_ren, _gs!);
    }

    // ══════════════════════════════════════════════════
    //   GUARDADO / CARGA
    // ══════════════════════════════════════════════════

    /// <summary>Prepara el menú: al guardar, tres slots fijos; al cargar, las partidas que existen (autoguardado incluido).
    /// <c>_slotNames</c> guarda el archivo de cada línea para que la tecla pulsada abra justo esa partida.</summary>
    private void CargarSlotsGuardado(bool forSaving)
    {
        var saves = _saveManager.ListSaves();
        static string Info(SaveInfo s) => s.PlayerInfo + "  (" + s.LastSavedAt.ToString("yyyy-MM-dd HH:mm") + ")";

        if (forSaving)
        {
            _slotNames = FixedSlots;
            _saveSlots = FixedSlots.Select((slot, i) =>
            {
                var existing = saves.FirstOrDefault(s => s.Slot == slot);
                return "[" + (i + 1) + "] " + (existing != null ? Info(existing) : Loc.T("(vacío)"));
            }).ToArray();
            return;
        }

        _slotNames = saves.Select(s => s.Slot).ToArray();
        _saveSlots = saves.Count > 0
            ? saves.Select((s, i) => "[" + (i + 1) + "] " + Info(s)).ToArray()
            : [Loc.T("(No hay partidas guardadas)")];
    }

    private void EjecutarGuardado(int index)
    {
        if (_gs == null || index >= _slotNames.Length) return;
        try
        {
            _saveManager.Save(_gs, _slotNames[index]);
            _saveMsg = Loc.T("Partida guardada correctamente.");
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        { _saveMsg = Loc.T("No se pudo guardar la partida."); } // antes, un disco lleno o protegido cerraba el juego con la excepción
        CargarSlotsGuardado(true);
        Menus.ShowSave(_ren, _saveSlots, _saveMsg);
    }

    private void EjecutarCarga(int index)
    {
        GameState? loaded = null;
        try
        {
            if (index < _slotNames.Length) loaded = _saveManager.Load(_slotNames[index]);
            if (loaded == null) _saveMsg = Loc.T("Esa partida no existe.");
        }
        catch (InvalidDataException) { _saveMsg = Loc.T("La partida está dañada y no se puede cargar."); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        { _saveMsg = Loc.T("No se pudo leer el archivo de la partida."); }

        if (loaded == null)
        {
            Menus.ShowLoad(_ren, _saveSlots, _saveMsg);
            return;
        }
        _gs = loaded;
        _loc = _gs.CurrentLocation;
        _ren.SetPlayer(_gs.Player);
        _ren.SetLocation(_gs.CurrentLocationId, _loc.Name, _loc.Description);
        _enemy = null;
        _ren.ClearEnemy();
        _ren.AddMsg(Loc.F("Partida cargada. Bienvenido de vuelta, {0}!", _gs.Player.Name));
        IrMain();
    }

    public void Dispose()
    {
        _sfx.Dispose();
        _ren.Dispose();
    }
}
