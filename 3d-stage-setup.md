# Wiring Your 3D Coach Stage (`coach-3d.js`) into `index.html`

Since your uploaded `index_RwAILA.html` was unloaded in context, here are the exact two `<script>` tags to add right before `</body>` in your `index.html`:

```html
  <script src="./voice.js"></script>
  <script src="./coach-3d.js"></script>
  <script src="./coach.js"></script>
</body>
```

## Quick 3D Stage Verification Checklist
1. Place **`coach-3d.js`** in your `C:\Mega Drive\Contractor work\Leanne\leannes-wellmess\Option2-addon-version` folder alongside `index.html`.
2. Ensure **`coach-3d.glb`** is in that same folder (check `Documents` for `coach-3d.glb` or `Untitled.glb` from your Blender export).
3. Place your 5 Mixamo animation files inside an **`anims/`** subfolder (`Talking.fbx`, `Head Nod Yes.fbx`, `Arm Stretching.fbx`, `Squat.fbx`, `Clapping.fbx`).
4. To preview your 3D coach live right on your N150 mini PC, run a local server in your PowerShell window:
   ```powershell
   python -m http.server 8080
   ```
   Then open **`http://localhost:8080`** in Chrome or Edge.
