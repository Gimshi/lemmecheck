# lemmecheck

A quiet 3D room for your day. Click the room to plan your tasks on the monitor or start a rest timer on the bed. The scene is built from scratch with Three.js, so it loads no model or texture files.

![Room reference](room_reference.jpg)

The reference image is kept at the project root as the visual guide for the warm light, olive textiles, wood desk, and green window.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the printed local URL. To make a production build:

```bash
npm run build
npm run preview
```

## Continue from your phone

The repo includes a `.devcontainer` setup, so it can run as a cloud workspace in GitHub Codespaces. You need a GitHub account that can open Codespaces. GitHub's included usage rules apply.

1. On your phone, sign in to GitHub as `Gimshi`.
2. Open https://codespaces.new/Gimshi/lemmecheck.
3. Wait for `npm ci` to finish. The dev server starts on port 5173. If it does not start, run `npm run dev` in the terminal.
4. Open the **Ports** tab and tap the forwarded address for port 5173 (the "lemmecheck dev server" preview).
5. Edit files in the Codespaces editor. Commit and push to `main`. On your laptop, run `git pull`.

The cloud workspace holds the code, terminal, dev server, and preview. Task and rest data still stay in each browser's local storage, so they do not move between the phone and laptop yet.

## What works now

### The room

- A dollhouse view of a bedroom and desk corner, built in code with Three.js.
- Click or tap a real object in the scene, or use the room tools at the bottom of the screen.
- Hover tooltips name each object and its action. The tools cover the same actions for keyboard and screen-reader users.
- The room is responsive from 320px phones to wide desktops. Phones use a bottom sheet for the monitor and rest setup, and a tighter camera view of the desk and bed.
- The window is a live sky dome drawn by one shader: sky gradient, drifting clouds, sun with rays, a textured moon, twinkling stars, and three hill ridges. Each day, evening, and night mood has its own sky, and the window sky blends with the room lights.
- The sun shadow map is rendered once because no shadow-casting object moves. Dust, leaves, curtains, and sky are soft animation only.

### Monitor: today's list and history

- Click the monitor, or use **Monitor** in the room tools.
- Add tasks with the input or Enter. Check a task to mark it done. Delete it with the × button.
- Tasks are saved by local date in `localStorage` under `lemmecheck.tasks.v1`.
- **History** shows each earlier day with its tasks and how many were done. Each day stays on its own page.
- The 3D monitor screen mirrors the top of today's list with a live canvas texture.

### Bed: rest timer and chime

- Click the bed, or use **Rest** in the room tools.
- Pick 1, 5, 15, or 25 minutes, or type 1 to 120 minutes.
- While resting, the room dims and the camera moves to the bed. The deck shows the countdown, end time, and progress.
- Pause keeps the remaining time. **Keep in background** minimizes the view while the timer continues. The room tool then shows the countdown, and the browser tab title shows the remaining time.
- At zero, the deck changes to **You're rested.** and a soft four-note chime repeats up to four times. **Back to the room** stops the chime.
- Timer state is stored in `lemmecheck.rest.v1`. A running timer survives a reload; a timer that ended while the page was closed opens in the finished state.
- Audio needs a user gesture. Starting a rest unlocks the chime before the timer starts.

### Lamp and curtains

- Click the desk lamp, or use **Lamp**, to switch the warm practical light on and off.
- Click the window, or use **Curtains**, to draw or open the olive curtains. Closed curtains cover the glass and cut the direct sunlight.
- Both states are saved in `lemmecheck.room.v1`.

### Access and fallbacks

- `Escape` closes a sheet, minimizes a running rest view, or closes the finished rest view.
- Dialogs trap focus, set the background `inert`, and return focus to the opener.
- `prefers-reduced-motion` turns off camera drift, leaf and dust motion, the loader pulse, and UI transitions. The scene then renders only when state changes.
- If WebGL is unavailable, the page shows a calm fallback and the monitor list and rest timer still work.
- If storage is blocked, the list and timer still work in memory and the monitor sheet says so.

## Stack

- **Vite** for the dev server and build.
- **React** for the tool layers and state.
- **Three.js** for the scene, materials, camera, raycasting, and shadows.
- **Fraunces** and **DM Sans** variable fonts, bundled with `@fontsource-variable`.
- **lucide-react** for the room tool icons.

The 3D scene is built directly with Three.js rather than a renderer wrapper. That keeps the scene, picking, camera framing, and animation loop in one readable class (`src/three/RoomWorld.js`) and avoids extra render-loop layers. The same built app can later go inside Tauri or Electron for desktop, and Capacitor or a PWA shell for mobile. This pass focuses on the web app only.

## Project map

```text
.devcontainer/
  devcontainer.json        Node 22 cloud workspace, opens port 5173
  start-dev.sh             starts the dev server when the workspace boots
src/
  App.jsx                  room state, overlays, dock, loader
  main.jsx                 entry and font imports
  styles.css               tokens, UI, motion, breakpoints
  components/
    RoomStage.jsx          canvas mount, world lifecycle, hover tooltip
    MonitorPanel.jsx       today's list and history sheet
    RestSetup.jsx          duration picker sheet
    RestMode.jsx           resting, paused, and finished overlay
  hooks/
    useTasks.js            daily tasks and history persistence
    useRestTimer.js        countdown, pause, resume, persistence
    useRoomPreferences.js  lamp and curtain persistence
    useTime.js             clock and local midnight rollover
    useDialogFocus.js      focus trap, Escape, focus return
  lib/
    alarm.js               Web Audio soft chime
    date.js                local date keys, labels, clock, duration format
  three/
    RoomWorld.js           renderer, camera framing, picking, loop, cleanup
    buildRoom.js           room shell, furniture, props, lights, runtime
    textures.js            code-drawn wood, plaster, floral, fabric, art, receipts
    shaders.js             cloth weave, sun shafts, and the live window sky
    monitorScreen.js       live canvas screen for the 3D monitor
```

## Interaction and design rules used

- One composed view: bed on the left, window and desk on the right, monitor and lamp as the practical focal points.
- Every clickable target has one action. Raycasting checks the nearest solid surface first, so a wall, desk, or chair blocks a click behind it. Invisible proxy boxes make the window and lamp easier to hit without changing the visuals.
- A click works only when the pointer moves less than 8px, so tiny hand shakes do not count as a second action.
- Camera moves, light fades, and curtain changes use one easing family. Reduced motion snaps to the final state instead.
- The UI uses one paper surface and one ink color family. Text labels do the work before containers; cards are limited to the sheet, the rest deck, and the tool dock.
- Copy is specific to the product. There are no invented users, metrics, quotes, or activity.

## Design audit

The first rendered pass was reviewed against the supplied reference and the anti-slop checklist. The full audit note is in [docs/audit-01.md](docs/audit-01.md).

The highest-impact fixes in this pass:

- Reframed the room camera so the window, foliage, and desk share the hero view instead of sitting off the right edge.
- Removed the orange cast and lifted the ceiling, then moved the lamp out from behind the monitor.
- Removed doubled preset copy in the rest sheet and a repeated hidden submit control.
- Hid the app chrome while a sheet is open so the brand, clock, and dock do not compete with the dialog.
- Kept the 3D monitor visible and readable behind the monitor sheet, including on phones.
- Made a phone hero framing of the desk and window, and a bed-centered rest view, instead of showing a cropped half-room.
- Confirmed that controls stay at least 44px on small screens, including icon-only lamp and curtain buttons below 380px.

## Follow-ups, ranked (not built yet)

1. **Sync or backup across devices.** Tasks, history, and rest state live in one browser's storage, so a phone and a laptop will not share them. Start with export/import files, then add optional account sync.
2. **Public hosting and an installable PWA with offline cache.** This lets you open the room from a phone home screen without a laptop or a Codespaces preview.
3. **Rest timer reliability on locked phones.** The timer catches up from the end time, but the chime only plays while the page is awake. Add local notifications and test lock-screen and background behavior.
4. **Real-device testing and adaptive 3D quality.** The scene is heavy for low-end phones. Measure frame rate, heat, and battery use, then lower pixel ratio or shadows when the device struggles.
5. **Undo for task delete and task editing.** A mistap on a phone currently deletes a task with no undo. These are small changes with high trust value.
6. **Automated checks on every push.** Add a CI workflow for the build and core task, timer, and focus flows, so edits made from a phone are safer.
7. **More working room objects from honest data.** A desk calendar for daily notes, a plant for care days, or a simple weather panel for the window. Add these only after the daily core is dependable.
8. **Desktop and mobile app shells.** Tauri for desktop and Capacitor for mobile, after the storage schema and backup path are stable.

## QA performed in this pass

The browser checks used a headless Edge session through Playwright against the dev server:

- Clicked the 3D monitor, bed, lamp, and window; confirmed tooltips, panel opening, lamp state, and curtain state. Clicked the floor and confirmed nothing opened.
- Added four tasks, checked one, opened History with seeded earlier days, closed the sheet, and reloaded to confirm persistence.
- Started a 1-minute rest, validated the custom input, paused, resumed, minimized, reopened, jumped the clock to zero, confirmed the chime oscillators were scheduled, confirmed the finished state and focus, restarted, and ended the rest.
- Checked 320×700, 390×844, 768×1024, 844×390, 1024×768, and 1440×900 for overflow and tool sizes.
- Checked reduced-motion styles and the WebGL fallback with the 2D tools still usable.
- Production build passes with `npm run build`.

## License

MIT. See [LICENSE](LICENSE).
