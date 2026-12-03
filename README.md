# Neuro's Arch Dotfiles
> _Version: β_ (the checkout currently says `2.46`)

> Lowkey I wanna call it _NeurOS_ OwO

### A Hyprland netrunner rice built with AGS / Astal

> Cyberpunk-inspired desktop shit with neons for NeurOS

---

## Table of Contents

- [What the fuck is this?](#what-the-fuck-is-this)
- [The desktop thingies](#the-desktop-thingies)
- [Shit to do](#shit-to-do)
- [Requirements](#requirements)
- [Install](#install)
- [Updating](#updating)
- [Keybinds](#keybinds)
- [Layout](#layout)
- [Credits](#credits)
- [Support the Original Author](#support-the-original-author)

---

## What the fuck is this?

NeurOS is a Hyprland desktop built on the original CyberArch dotfiles. It has an AGS/Astal shell, a bunch of HUD-inspired controls, a Quickshell lock screen and enough visual effects to make my GPU question my decisions.

> This is still a beta. The desktop review is complete and the update flow works; the current priority is design. Clean installation and wider hardware and session testing remain open.

## The desktop thingies

- **Edge trays** -> CPU/RAM, controls, and weather/markets each have a tab. Hover to reveal it, then click to open; hovering alone won't throw widgets in your face. The system tray opens the full monitor, controls hold audio, brightness, network, Bluetooth, music, recording and power, and the information tray holds weather and markets.
- **System monitor** -> Processes, system info, startup entries and logs (that you can primes in it). The CPU/RAM panel samples while it's visible and lets you open the full view.

- **Weather and markets** -> Current conditions and a seven-day forecast for your saved city, plus stocks, crypto and news. Click weather for the forecast, right-click to change city, and double-click markets for the full view. The checked-in city is Edogawa, Tokyo; change it in the UI.

- **App launcher, run menu and utility wheel** -> `SUPER + TAB` opens the searchable app menu. `SUPER + R` opens the NeurOS command runner: type a command and arguments, use arrows to select a PATH suggestion, Tab to complete, and Enter to run. Commands launch directly; shell operators such as pipes require an explicit shell. `SUPER + SPACE` opens the beta wheel: Q terminal, W forecast, E apps, A audio, S system and D player. These are fixed assignments for now, not a scratchpad.

- **Messages and notifications** -> The messages panel keeps notification history. The optional native C/GTK renderer gives popups cut corners (yes, I brought C to a notification fight). See the [notification guide](components/notifications/README.md) for setup, fallback and controls.

- **Music and capture** -> A Radioport-inspired media player, screenshots and screen recording. Kitty is the terminal; fish and its SAMURAI banner are optional installer choices.

- **Themes and effects** -> Palette switching, configurable motion and edge glow, plus optional CRT/VHS shader and a degauss burst. Secondary-color hover/focus treatment is currently on selected tray tabs, the CPU/RAM panel and standard glass dialogs; other surfaces still need work.

- **Updates** -> Package notices and a release banner bring updates to the HUD. The updater stages a release and can roll back if activation fails; details are below.

- **Lock screen** -> Quickshell handles locking. The installer also offers SDDM setup for login. (Prolly will change too)

## Shit to do

> Scope creep driven development is alive and well lmfao. Design is the current priority.

- [ ] Replace some of the current game sound effects with my own guitar recordings.
- [ ] Keep tweaking the UI and extending the secondary-color treatment.
- [ ] Figure out the launcher and system monitor redesigns.
- [ ] Test the wheel, trays, notifications, scaling, hotplug and installation across more hardware and Hyprland sessions.
- [ ] Investigate the included CyberSpace app and decide what to do with it.
- [ ] Explore a scratchpad; the utility wheel doesn't manage one yet.
- [X] Add optional color palettes and a toggleable CRT/VHS shader.
- [X] Keep Kitty as the terminal.
- [X] Complete the current desktop UI review.
- [X] Verify the update flow works.

---

## Requirements

- Arch Linux or an Arch-based distro, with **Hyprland ≥ 0.56**.
- Internet access, `sudo`, and a running Hyprland session for setup and applying the theme.
- `yay` or `paru` for AUR dependencies. The installer can offer to bootstrap `yay` if neither exists; check PKGBUILDs before installing shit from the AUR.
- AGS / Astal and the other desktop dependencies: the installer scans for missing packages and offers to install them. The native notification renderer also needs GTK 3, `gtk-layer-shell`, `pkgconf`, a C compiler and `libastal-notifd-git`.

---

## Install

```bash
git clone https://github.com/Neuro-Software-Distribution/Neuro-s-Arch-Dotfiles.git
cd Neuro-s-Arch-Dotfiles
chmod +x install.sh
./install.sh
```

Run it as your normal user and read the prompts. The installer can install packages, write system files and change display-manager and Hyprland configuration; it also offers optional fish and login setup. Back up your setup first if you have configs you care about. The installed theme lives at `~/.config/hypr/themes/cyberpunk`.

The installer builds the C notification renderer and selects it for new installations when the build succeeds. It starts after the NeurOS shell is ready; an existing explicit opt-out is preserved. If the shell is already running, use the notification setup command below or restart the shell after installation. A different notification server is left running if NeurOS cannot safely hand it off.

---

## Updating

```bash
cd ~/.config/hypr/themes/cyberpunk
./updater.sh
```

The HUD checks for a new release a few seconds after boot and offers the update itself: a
`NEW VERSION VX.Y.Z AVAILABLE` banner slides in with **`SUPER + SHIFT + Q`** to open the changelog and
`J` to dismiss it until the next login. The modal lists what changed and its `UPDATE NOW` button runs the
same `updater.sh` in a terminal so you can watch the whole flow.

`updater.sh` requires a clean checkout and a successful release lookup. It builds
the release in a temporary worktree before fast-forwarding, waits for HUD readiness,
and restores the previous commit if activation fails. Releases that change the
installer or dependencies require a separate installation or package upgrade.
Local edits are never automatically stashed.
When native notifications are selected, the updater also requires the C
renderer to build and become ready before accepting the release.

The GitHub repository configured as `origin` must have a published, non-prerelease
GitHub release with a version tag (for example `v2.46`). The tag must identify a
commit that can fast-forward the installed checkout. The updater fetches that Git
tag; it does not download release assets, so no packaged archive is required.
A repository with only branches, tags, drafts, or prereleases has no latest stable
release for this updater.


> Well I lowkey overengineered the version notation and now it uses greek letters and they're acceptable by the 
`updater.sh`

**Details for the nerds** : 
Versions may use a numeric major version or a Greek major version written as a
lowercase letter or its English name, followed by up to three numeric components
The 24 letters map in alphabetic order: `α`/`alpha` = 1, `β`/`beta` = 2,
through `ω`/`omega` = 24. Thus `β.46` equals `2.46`, and `β.47` is newer.
The optional `v` prefix works for both forms. Releases must advance the version:
renaming `v2.46` to `vβ.46` alone does not produce an update.

Existing installations running an older updater need a newer **numeric-tagged**
bridging release containing Greek-version support before Greek-tagged releases can
be offered to them. The previously published `v2.46` does not have that support.

If the HUD fails, open a terminal with the compositor keybind or switch to a TTY
and inspect `~/.local/state/cyberarch/shell.log`. Run
`~/.config/hypr/themes/cyberpunk/scripts/restart` from the graphical session after
repairing the error. Startup retries are bounded; restart prebuilds the replacement
and retains the last healthy bundle for recovery.

---

## Keybinds

The theme modifier is **`$themeMod = SUPER + SHIFT`**. You can change it on Theme Settings > Keybinds (or change it at the top of `config/keybinds.lua`). 
Open the full cheat-sheet with all keybinds anytime with **`SUPER+SHIFT+H`**.

### CRT / VHS effect

Press **`SUPER + ALT + V`** to toggle the CRT/VHS compositor effect. It is off
by default and its selection survives theme updates and Hyprland reloads. The
shader applies to the entire monitor output, including the HUD; it adds a mild
curved-tube vignette, scanlines, RGB separation, phosphor grille, and VHS
tracking bands. The grain and tracking drift slowly across the screen. This
requires redraw-on-every-frame while the effect is enabled, so it has a higher
GPU cost than the normal desktop.

For a quick magnetic coil burst, press **`SUPER + ALT + G`**. It temporarily
applies a stronger radial distortion and RGB separation, then restores the
effect state you had before. Enabling CRT/VHS also has a 20% chance to trigger
the burst for a little retro hardware mischief.

To enable it without the keybind, run:

```bash
~/.config/hypr/themes/cyberpunk/scripts/toggle-crt-vhs
```

### HUD & widgets

The top-left **CPU / RAM** tray opens downward with **SUPER + ALT + S**, or by
hovering over its edge tab and clicking. Two segmented meters show aggregate CPU
usage and RAM in use (including used/total GiB). Click the panel to open the full
system monitor; **SUPER + SHIFT + C** still opens that view directly. CPU needs
one sampling interval after opening; sampling runs once per second while visible
and stops when all system trays are closed.

The bottom-left **CONTROLS** tab peeks out from the screen edge when idle.
Hover to reveal the full tab; click it or press **SUPER + ALT + C** to open or
close volume, brightness, music, recording, Wi-Fi, Bluetooth, and power controls.
Hover alone never opens the widgets. An opened tray stays open when the pointer
leaves; after closing it, the tab retracts when the pointer moves away. Sliding
follows the modal animation setting. The shortcut targets the monitor under the
pointer and can be changed in Theme Settings > Keybinds. Trays start collapsed
after a shell restart. Individual utility shortcuts work even while the tray is
closed; messages remain available through **SUPER + SHIFT + M**. The global
widget visibility and recording rules also apply to the tray and its tab.

The right-center **WEATHER / MARKETS** tray opens leftward from a vertical edge
tab and follows the same peek, hover and click behavior, with **SUPER + ALT + W**
as its configurable shortcut. Click weather to
expand its forecast or double-click markets for the full market view. The direct
**SUPER + SHIFT + W** and **SUPER + SHIFT + G** shortcuts work even before the
tray has been opened. Weather and market background refreshes pause when both
their compact widgets and expanded views are hidden.

| Keybind | Action |
| --- | --- |
| `SUPER + ALT + C` | Toggle controls tray |
| `SUPER + ALT + W` | Toggle weather / markets tray |
| `SUPER + ALT + S` | Toggle CPU / RAM tray |
| `SUPER + Space` | Utility wheel beta — Q/W/E/A/S/D select, `Esc` cancels |
| `SUPER + Tab` | App launcher |
| `SUPER + R` | Run command |
| `SUPER + SHIFT + Z` | Toggle HUD above / below windows |
| `SUPER + ALT + H` | Hide / show all desktop widgets together (saved across restarts) |
| `SUPER + SHIFT + V` | Volume & Microphone modal |
| `SUPER + SHIFT + I` | Brightness modal |
| `SUPER + SHIFT + M` | Messages modal |
| `SUPER + SHIFT + O` | Music player |
| `SUPER + SHIFT + N` | Wi-Fi modal |
| `SUPER + SHIFT + G` | Netterminal: See Stocks, Crypto or News |
| `SUPER + SHIFT + X` | Dismiss Notifications |
| `SUPER + SHIFT + U` | System Upgrade modal |
| `SUPER + SHIFT + Q` | CyberArch update: version + changelog |
| `SUPER + SHIFT + B` | Bluetooth modal |
| `SUPER + SHIFT + P` | Power menu |
| `SUPER + SHIFT + W` | 7-day weather forecast (double-click the city to change location) |
| `SUPER + SHIFT + -` | System time: timezone, NTP sync, manual set |
| `SUPER + SHIFT + Y` | Battery modal |
| `SUPER + SHIFT + C` | CPU / RAM / system modal |
| `SUPER + SHIFT + H` | Keybind help |
| `SUPER + SHIFT + BACKSPACE` | Theme Settings |

## New shit drop

| `SUPER + ALT + P` | Next color palette |
| `SUPER + ALT + SHIFT + P` | Previous color palette |

---

Kitty follows the selected palette through `~/.config/kitty/cyberarch-colors.conf`
(or your `KITTY_CONFIG_DIRECTORY`). The generated include changes colors only; fonts,
padding, opacity, and keybindings stay in `kitty.conf`. Open Kitty windows reload
automatically using [Kitty’s configuration reload signal](https://sw.kovidgoyal.net/kitty/conf/).

> Well Dunst was bitchin about cut corners and I wanted cut corners...so I brought C with me to fix the problem
now NeurOS-Notf uses C for showing the fucking notificiations

Enable the C notification renderer with
`bash ~/.config/hypr/themes/cyberpunk/scripts/notifications enable`; see the
[notification guide](components/notifications/README.md) for controls, fallback
behavior, and setup for existing installations. To return to the NeurOS shell
popup and keep that choice through future installs, use the same command with
`disable` instead of `enable`.


### System & capture

| Keybind | Action |
| --- | --- |
| `SUPER + T` or `SUPER + SHIFT + T` | Kitty terminal |
| `SUPER + SHIFT + S` | Screenshot (region) |
| `SUPER + SHIFT + R` | Start / stop screen recording |
| `SUPER + SHIFT + L` | Lock screen |
| `SUPER + D` | Peek desktop (hide windows) |

### Window management

| Keybind | Action |
| --- | --- |
| `SUPER + SHIFT + F` | Fullscreen toggle |
| `SUPER + F` | Float / tile toggle |
| `SUPER + ALT + Page Up` | Increase focused-window opacity by %5 |
| `SUPER + ALT + Page Down` | Decrease focused-window opacity by %5 |
| `SUPER + ← → ↑ ↓` | Move focus |
| `SUPER + SHIFT + ← → ↑ ↓` | Move window |
| `CTRL + SHIFT + ← → ↑ ↓` | Resize window |
| `SUPER + 1…0` | Switch workspace (with the glitch transition) |
| `ALT + SHIFT + 1/2/3/4/5...` | Send window to workspace |
| 3-finger swipe (If using notebook)  ← / → | Previous / next workspace |

Opacity changes apply immediately to the focused window, including its inactive
and fullscreen states, within a **10%–100%** range(I mean...duh). They last for that window's
lifetime reopening the application uses its configured defaults. 
You don't need restart

These opacity and palette shortcuts use fixed `SUPER + ALT` modifiers ('cuz I am not fucking .ts developer ), independent
of `$themeMod`. To customize them, open **Theme Settings > Keybinds**; their defaults
are defined in [`config/keybinds.lua`](config/keybinds.lua).

---

## Layout

```text
cyberpunk/
├── core.ts                 # AGS shell entry point
├── env.ts                  # Environment and runtime helpers
├── theme.lua               # Hyprland theme
├── install.sh / updater.sh # Setup and release updates
├── config/                 # Keybinds, opacity and saved city
├── components/
│   ├── modules/            # Trays, menus, widgets and settings
│   ├── notifications/      # Native C notification renderer + guide
│   ├── login/              # Quickshell lock screen and SDDM theme
│   ├── apps/               # Included CyberSpace experiment
│   └── style/              # Shell styling
├── scripts/                # Launch, restart, capture, theme and setup helpers
├── shaders/                # CRT/VHS and degauss effects
├── assets/                 # Fonts, icons, audio, wallpapers and themes
├── concept_art/            # Design experiments
└── tests/                  # Isolated regression checks and harnesses
```

The repo license is [MIT](LICENSE).

---

## Credits

- Built on [Hyprland](https://hypr.land), [AGS / Aylur's GTK Shell](https://github.com/Aylur/ags), and [Astal](https://github.com/Aylur/astal).
- Lock screen: [Quickshell](https://quickshell.org). Terminal: [Kitty](https://sw.kovidgoyal.net/kitty/).
- The custom titlebars use a cairo-bevel patch over Hyprland's hyprbars plugin.
- CD Projekt Red for the Cyberpunk 2077 UI designs and aesthetics.
- And of course [ARCANGEL0's CyberArch Dotfiles](https://github.com/ARCANGEL0/CyberArch-dotfiles), where this whole thing started. Go give the original author some love.

<div align="center">

## Support the Original Author

> Fuck my obsession with Physically informed Galaga and gambling addiction with π. They got real cool shit go support the original author. Mwah.

[![Star on GitHub](https://img.shields.io/github/stars/ARCANGEL0/CyberArch-DotFiles?style=social)](https://github.com/ARCANGEL0/CyberArch-dotfiles)
[![Follow on GitHub](https://img.shields.io/github/followers/ARCANGEL0?style=social)](https://github.com/ARCANGEL0)
<br>

<a href='https://ko-fi.com/J3J7WTYV7' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi3.png?v=6' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>
<br>
<strong>Hack the world. Byte by Byte.</strong> ⛛ <br>
𝝺𝗿𝗰𝗮𝗻𝗴𝗲𝗹𝗼 @ 2026

</div>
sad
