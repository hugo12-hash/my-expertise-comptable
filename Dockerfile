# ─────────────────────────────────────────────────────────────
# Étape 1 : build du frontend React avec Node
# ─────────────────────────────────────────────────────────────
FROM node:20-slim AS frontend-build

WORKDIR /frontend

# Installer les dépendances (cache optimisé : package.json d'abord)
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install

# Copier le reste du frontend et compiler
COPY frontend/ ./
RUN npm run build
# Le résultat est dans /frontend/dist

# ─────────────────────────────────────────────────────────────
# Étape 2 : backend Python + frontend compilé
# ─────────────────────────────────────────────────────────────
FROM python:3.12-slim

# Variables d'environnement Python (pas de .pyc, logs non bufferisés)
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Dépendances système pour l'OCR (Tesseract + français) et la conversion
# PDF → image (poppler, requis par pdf2image).
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-fra \
    poppler-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dépendances Python
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Code du backend
COPY backend/ ./

# Récupérer le frontend compilé depuis l'étape 1, dans ./static
# (main.py sert ce dossier automatiquement s'il existe)
COPY --from=frontend-build /frontend/dist ./static

# Port 7860 par défaut ; Render impose le sien via la variable PORT
EXPOSE 7860

# Lancer l'API (qui sert aussi le frontend)
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860}"]
