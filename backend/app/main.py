import os

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.errors import validation_exception_handler

app = FastAPI(
    title="Smart Canteen API",
    version="1.0.0",
    description="Backend API untuk Proyek Smart Canteen UI"
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

app.add_exception_handler(
    RequestValidationError,
    validation_exception_handler,
)


@app.get("/")
def root():
    return {"message": "Selamat datang di Smart Canteen API v1"}


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "smart-canteen-api",
        "version": "1.0.0"
    }