from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import FRONTEND_ORIGIN
from routes import scan

app = FastAPI(title="ShelfLife API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(scan.router)
# TODO: inventory and recipes routes return once the inventory database is built


@app.get("/health")
def health():
    return {"status": "ok"}
