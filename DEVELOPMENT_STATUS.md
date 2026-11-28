# Development Status — NIGHTFALL: ECLIPSE

## Environment Note
- **Runtime**: Web (React 19 + Vite 8 + TypeScript + HTML5 Canvas) on Port 3000.
- **Native Android Status**: Not compiled in this workspace because `java`, `kotlinc`, `gradle`, and `adb` are unavailable in the container. No native `.kt` files or `.apk` artifacts are fabricated.

## Feature Checklist

| System | Status | Notes |
| --- | --- | --- |
| 2.5D Canvas Rendering & Parallax Biomes | Implemented | Fixed 1280x720 virtual coordinates, DPR scaling, 4 generated biome artworks |
| Articulated Protagonist Animation | Implemented | Spring-physics Victorian coat & hair, squash/stretch, weapon hand attachments, afterimages |
| Three Weapon Combo Trees | Implemented | Sword, Scythe (with enemy pull), Dual Blades (multi-hit), aerials, dash attacks, finishers, specials |
| Combat State Machine & Defense | Implemented | Startup/active/recovery frames, input buffering, dodge, perfect dodge, parry, perfect parry, counterattacks |
| 8 Enemy Archetypes + 3 Bosses | Implemented | Melee, fast, heavy, ranged, flying, front-shielded, elite, mini-boss + 3 two-phase bosses |
| Roguelite Progression & Save | Implemented | 8 Relics, 6 Runes, 6 Permanent Upgrades, offline `localStorage` persistence |
| Style Rank (`D` – `SSS`) | Implemented | Variety-weighted combo scoring, weapon-switch bonus, hit penalty |
| Procedural Web Audio | Implemented | Title/Combat/Boss adaptive synth soundtrack + synchronized combat SFX + volume/mute |
| Controls (KB / Mouse / Gamepad / Touch) | Implemented | Keyboard + Mouse, native `navigator.getGamepads()`, multi-touch virtual stick & action buttons |
| Quality & FPS Options | Implemented | Low/Medium/High quality, 30/60 FPS cap, Hitbox debug toggle |
