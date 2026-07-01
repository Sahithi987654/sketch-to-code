# SketchToCode 🎨💻

An interactive, browser-based prototyping tool that instantly transforms freehand sketches or dragged-and-dropped elements into clean, production-ready HTML, CSS, and React code.

## 🚀 Live Demo
You can view and test the live application here:
👉 **[Launch SketchToCode Application](https://sketch-to-code-red.vercel.app/)**

---

## ✨ Core Features

* **Intelligent Shape Correction:** Converts rough freehand mouse or touch strokes into crisp geometric bounding shapes (rectangles, circles, lines).
* **Drag-and-Drop Stage:** Drop UI elements like Buttons, Cards, Inputs, and Navbars straight onto a style-synchronized workspace canvas.
* **Dynamic Themes:** Swap design styles instantly between Clean, Bold, Warm, and Mono color presets.
* **Real-time Inspector:** Micro-manage position coordinates, dimensions, typography, and container fills on the fly with immediate feedback.
* **Undo/Redo Tracking:** Stable snapshot-based design history tracking with automatic browser storage backup.
* **Multi-Framework Export:** Extract clean code structures instantly for **React Components**, **HTML5**, and standalone **CSS3**.

---

## 🛠️ Tech Stack

* **Frontend:** Semantic HTML5, Vanilla JavaScript (ES6+)
* **Styling:** Modern CSS3 using native custom properties for the theme switching engine
* **Canvas API:** Low-level HTML5 Canvas rendering for high-performance touch and pointer tracking

---

## 💻 Local Run Setup

Since this application is built completely on a lightweight static frontend stack, you can clone it and run it locally in seconds without installing any package dependencies:

1. Clone the repository:
   ```bash
   git clone [https://github.com/Sahithi987654/sketch-to-code.git](https://github.com/Sahithi987654/sketch-to-code.git)
   cd sketch-to-code
2. Open index.html directly in your browser, or spin up a lightweight local server:
   ```bash
   python -m http.server 8000
3. Navigate to http://localhost:8000 in your web browser.
