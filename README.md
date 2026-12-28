# TreeSnap: Identify Any Tree

Take or upload a photo of a tree. TreeSnap AI identifies the species (common name, scientific name, family, genus, species), gives a **cautious age range**. You can download the whole analysis as a PDF report.

| Layer | Tech (open source) |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, lucide icons |
| Backend | Python, FastAPI, Uvicorn |
| AI | Groq vision model (free API key) |
| Image processing | OpenCV: quality checks, CLAHE enhancement, colour palette |
| Database / cache | Redis: results, photo cache, history, rate limiting |
| PDF | ReportLab |


## Setup (one time)

```bash
# Windows
setup.bat
```

## 3. Run

```bash
# Terminal 1 – backend
cd backend
.venv\Scripts\activate        # Windows
uvicorn app.main:app --reload --port 8000

# Terminal 2 – frontend
cd frontend
npm run dev
```
---

## How it works

```
Photo(s) ─► OpenCV ─────────────────► Groq vision model ─► Validation layer ─► Redis ─► UI / PDF
           • sharpness (Laplacian)      species, features,    • confidence × photo quality
           • brightness / contrast      girth & maturity cues • age range widened, never exact
           • foliage / bark detection   tree profile          • low confidence → ask for photos
           • CLAHE enhance, resize
```
