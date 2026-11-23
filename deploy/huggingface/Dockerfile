# ShelfLife on Hugging Face Spaces: the React website, the FastAPI backend and the YOLO food
# model in one container. Built from the folder stage.sh assembles (backend/, frontend/ and
# recipes-api/, the USDA shelf-life data and TheMealDB client).

# 1. Build the website. VITE_API_URL="" makes it call the API on its own address.
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN VITE_API_URL="" npm run build

# 2. The backend, with CPU-only PyTorch (Spaces' free hardware has no GPU; CUDA wheels add ~2 GB).
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1000 user
WORKDIR /app
COPY backend/requirements.txt backend/requirements-yolo.txt ./
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements-yolo.txt
COPY backend/ ./
COPY recipes-api/ /recipes-api/
COPY --from=web /web/dist ./web

ENV FRONTEND_DIST=/app/web \
    RECIPES_API_DIR=/recipes-api \
    DETECTOR=yolo \
    YOLO_CONFIG_DIR=/tmp/Ultralytics \
    PYTHONUNBUFFERED=1
USER user
EXPOSE 7860
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "7860"]
