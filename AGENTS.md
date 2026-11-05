# Photo Collage Maker

Pure vanilla JS app with no build step. Open `index.html` directly in a browser to run.

## Architecture

- `index.html` - single entry point, loads `style.css` and `script.js`
- `script.js` - all app logic (photo upload, drag-drop reordering, cropping, canvas rendering)
- `style.css` - all styles

No dependencies, no build tools, no package manager.
