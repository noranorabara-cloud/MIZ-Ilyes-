# NIGHTFALL: ECLIPSE

A 2.5D gothic anime action roguelite built with TypeScript, HTML5 Canvas, React, Web Audio synthesis, native Gamepad API support, and multi-touch landscape controls.

## Platform Scope & Environment Honesty

This Google AI Studio workspace is provisioned as a **Web (React + Vite + TypeScript)** runtime without the Android SDK, Gradle, Kotlin compiler, or APK packager. Accordingly, the playable game is implemented using native Web technologies (HTML5 Canvas 2D, Web Audio API, Gamepad API, Multi-Touch Pointer Events, and offline `localStorage` persistence) rather than Kotlin / Jetpack Compose / `.apk` binaries.

## Core Systems Implemented

- **Three Distinct Weapon Systems** (`src/game/data/weapons.ts`):
  - **Nocturne Edge (Sword)**: 4-step light chain, Crimson Cleave, Eclipse Uppercut launcher, Helm Breaker dive slam, Shadow Piercer dash attack, and *Eclipse Sever* special.
  - **Vespera Reaper (Scythe)**: Sweeping Reap, *Soul Hook Pull* (pulls foes inward), 360° Eclipse Reap, Gallow Lift, Guillotine Harvest, and *Abyssal Maelstrom* vortex special.
  - **Twin Dusk Fangs (Dual Blades)**: Multi-hit rapid flurries, Shadow Backslash, Cyclone Spin, X-Rend Finisher, Meteor Fang Dive, and *Phantom Barrage* special.
- **Combat State Machine** (`src/game/engine/GameEngine.ts`):
  - Startup / active / recovery frame windows, input buffering, animation canceling, coyote time, hit-stop (30–80ms), slow-motion moments, decaying camera shake, pooled particle bursts, and optional debug hitbox/hurtbox visualization.
- **Defensive Mechanics**:
  - Dodge with i-frames, Perfect Dodge slow-mo + Astral Counter relic synergy, Parry, Perfect Parry (shatters enemy poise, restores Energy, reflects projectiles, opens Counterattack window), and clear golden/crimson attack windup telegraphs.
- **8 Enemy Archetypes & 3 Multi-Phase Bosses** (`src/game/data/enemies.ts`):
  - Thrall, Ashen Stalker, Iron Executioner, Blood Acolyte (ranged), Crypt Gargoyle (flying), Bastion Warden (front shield), Crimson Inquisitor, Veil Harbinger (mini-boss), plus **Malakor, Choir of Ash**, **Lord Vaelen**, and **Seraphiel**.
- **4 Gothic Locations** (`src/game/data/progression.ts`):
  - The Forgotten Cathedral, The Ashen Forest, The Cursed Castle, and The Abyssal Temple, each with custom generated artwork, parallax depth, volumetric moonlight, and atmospheric particles.
- **Roguelite Progression & Style Rank**:
  - `D` through `SSS` dynamic style rank scoring, 8 run Relics, 6 equippable Runes, 6 permanent upgrades funded by Eclipse Shards, and offline `localStorage` save persistence.
