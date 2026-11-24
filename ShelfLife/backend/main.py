from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
