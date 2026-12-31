using Raylib_cs;

namespace TextRPG.Audio;

/// <summary>Efectos de sonido del escritorio con Raylib. Si no hay dispositivo de audio, queda desactivado en silencio.</summary>
public sealed class SoundFx : IDisposable
{
    private readonly Dictionary<string, Sound> _sounds = new();
    private readonly bool _ready;

    public bool Muted { get; private set; }

    public SoundFx()
    {
        try
        {
            Raylib.InitAudioDevice();
            _ready = true;
            Load("attack", "attack.wav");
            Load("hit", "hit.wav");
            Load("victory", "victory.wav");
            Load("defeat", "defeat.wav");
            Load("heal", "heal.wav");
            Load("coin", "coin.wav");
        }
        catch
        {
            _ready = false;
        }
    }

    private void Load(string key, string file)
    {
        var path = System.IO.Path.Combine(AppContext.BaseDirectory, "Assets", file);
        if (!System.IO.File.Exists(path)) return;
        var sound = Raylib.LoadSound(path);
        Raylib.SetSoundVolume(sound, 0.35f);
        _sounds[key] = sound;
    }

    public void Play(string key)
    {
        if (!_ready || Muted) return;
        try
        {
            if (_sounds.TryGetValue(key, out var sound))
                Raylib.PlaySound(sound);
        }
        catch { /* el audio nunca debe interrumpir el juego */ }
    }

    public void ToggleMute() => Muted = !Muted;

    public void Dispose()
    {
        if (!_ready) return;
        try
        {
            foreach (var sound in _sounds.Values)
                Raylib.UnloadSound(sound);
            Raylib.CloseAudioDevice();
        }
        catch { }
    }
}
