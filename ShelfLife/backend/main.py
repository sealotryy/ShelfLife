import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from config import FRONTEND_ORIGIN
from routes import scan, inventory, recipes, shopping

app = FastAPI(title="ShelfLife API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(scan.router)
app.include_router(inventory.router)
app.include_router(recipes.router)
app.include_router(shopping.router)


@app.get("/health")
def health():
    return {"status": "ok"}


# Deployed as one app (see deploy/huggingface): FRONTEND_DIST points at the built website
# (`npm run build`), served from the same address as the API. Registered last so API routes win.
FRONTEND_DIST = os.getenv("FRONTEND_DIST")
if FRONTEND_DIST and Path(FRONTEND_DIST, "index.html").is_file():
    _dist = Path(FRONTEND_DIST).resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def website(path: str, request: Request):
        file = (_dist / path).resolve()
        if path and file.is_file() and _dist in file.parents:
            return FileResponse(file)   # JS, CSS, images
        if "text/html" in request.headers.get("accept", ""):
            return FileResponse(_dist / "index.html")   # a page like /scan: the React app routes it
        return JSONResponse({"detail": "Not Found"}, status_code=404)   # an API call with no route
