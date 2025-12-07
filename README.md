# 3D Product Configurator

An AI-powered 3D product configurator built with Next.js and Three.js. Generate 3D models from images using AI, then customize materials in real-time.

![3D Configurator](https://img.shields.io/badge/Next.js-14-black?logo=next.js) ![Three.js](https://img.shields.io/badge/Three.js-r158-black?logo=three.js) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)

## ✨ Features

- **AI Model Generation** - Upload an image and generate a 3D model using Tripo3D API
- **Real-time Material Editing** - Customize color, roughness, and metalness
- **Auto Mesh Segmentation** - Automatically split single-mesh models into editable parts
- **Material Library** - Save and reuse custom materials with localStorage persistence
- **Undo/Redo** - Full history support with Ctrl+Z / Ctrl+Shift+Z
- **Segment Groups** - Group parts together for bulk material editing
- **GLB/GLTF Upload** - Load your own 3D models

## 🛠️ Tech Stack

- **Framework**: Next.js 14 (App Router)
- **3D Engine**: Three.js + React Three Fiber + Drei
- **State Management**: Zustand + Zundo (undo/redo)
- **Styling**: Tailwind CSS
- **AI API**: Tripo3D (image-to-3D generation)
- **Language**: TypeScript

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- Tripo3D API key (get one at [tripo3d.ai](https://tripo3d.ai))

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/3d-configurator.git
cd 3d-configurator

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local

# Add your Tripo3D API key to .env.local
TRIPO_API_KEY=your_api_key_here

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## 📖 Usage

1. **Generate a Model**: Go to "Generate" tab, upload an image, and click "Generate 3D Model"
2. **Edit Materials**: Click on model parts to select them, then adjust color/roughness/metalness
3. **Auto-Segment**: For single-mesh models, use "Auto-Segment" to split into parts
4. **Save Materials**: Save your favorite materials to the library for reuse
5. **Download**: Export the customized model as GLB

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Z` | Undo |
| `Ctrl+Shift+Z` | Redo |
| `Ctrl+G` | Create segment from selection |
| `Escape` | Deselect |

## 📁 Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes (generate, model proxy)
│   └── page.tsx           # Main page
├── components/
│   ├── canvas/            # 3D components (Experience, Model)
│   └── ui/                # UI components (Sidebar, Panels)
├── hooks/                 # Custom hooks
├── stores/                # Zustand store
├── types/                 # TypeScript types
└── utils/                 # Utilities (mesh segmentation)
```

## 🔧 Environment Variables

| Variable | Description |
|----------|-------------|
| `TRIPO_API_KEY` | Your Tripo3D API key for AI model generation |

## 📄 License

MIT License - feel free to use this project for personal or commercial purposes.

## 🙏 Acknowledgments

- [Tripo3D](https://tripo3d.ai) for the AI model generation API
- [React Three Fiber](https://docs.pmnd.rs/react-three-fiber) for the React + Three.js integration
- [Zustand](https://zustand-demo.pmnd.rs/) for state management
