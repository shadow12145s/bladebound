# BLADEBOUND

An original, moddable 2.5D action-adventure platformer built with **Three.js (r160)** and pure ES modules — zero build step, zero CDN dependency, and a built-in **Mod Studio**.

Inspired by classic side-scrolling sword-and-sorcery platformers, featuring:
- **3 handcrafted biomes:** *Whispering Glade*, *Sunken Sanctum*, and *Citadel Spire*
- **Responsive movement & combat:** coyote time, jump buffering, double jump, Shadow Dash with i-frames, 3-hit sword combo with slash arcs & hitstop, and Arcane Bolt spell projectiles
- **Interactive world:** moving platforms, spikes, breakable crates, healing shrines (checkpoints), soul shards, and a 2-phase boss (**The Gilded Warden**)
- **Live Mod Studio:** edit player stats, hero/cloak/blade/spell colors, import/export raw mod JSON, or load custom level JSON straight into the game

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | `A`/`D` or `←`/`→` | D-pad buttons |
| Jump / Double Jump | `W` / `↑` / `Space` | `JUMP` |
| Sword Slash (3-hit combo) | `J` / `Z` | `SLASH` |
| Arcane Bolt Spell | `K` / `X` | `BOLT` |
| Shadow Dash | `L` / `Shift` | `DASH` |
| Pause | `Esc` | `❚❚` |
| Mute / Unmute | `M` | `♪` |
| Fullscreen | `F` | `⛶` |

## Modding Guide

### 1. Live In-Game Mod Studio
Click **MOD STUDIO** on the title screen (or **MODS** during gameplay / pause):
- **Stats & Style:** tweak HP, MP, speed, jump force, gravity, max jumps, sword/spell damage, and hero/blade colors.
- **Mod JSON:** paste or copy a complete mod JSON preset.
- **Custom Level JSON:** edit or import any level matching `mods/levels/*.json`.

### 2. Editing Repository Files Directly
- **Default tuning:** [`mods/example-mod.json`](mods/example-mod.json)
- **Level list:** [`mods/mod-manifest.json`](mods/mod-manifest.json)
- **Levels:** [`mods/levels/01-whispering-glade.json`](mods/levels/01-whispering-glade.json), `02-sunken-sanctum.json`, `03-citadel-spire.json`

## Run Locally & Test

```bash
# Serve static files (ES modules require HTTP, not file://)
python3 -m http.server 8080

# Run pure Node unit tests (no npm install required)
node --test tests/game-logic.test.js
```

## License

MIT — see [LICENSE](LICENSE). Bundled `vendor/three.module.js` is Three.js r160 (MIT License).
