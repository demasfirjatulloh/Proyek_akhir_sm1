from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user, require_role, require_any_role, RoleEnum, User
from app.models.models import Category
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryResponse

router = APIRouter(prefix="/categories", tags=["Categories"])


def get_category(db: Session, category_id: int):
    return db.query(Category).filter(Category.id == category_id).first()


@router.get("/", response_model=List[CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.name).all()


@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(
    category_in: CategoryCreate,
    current_user: User = Depends(require_role(RoleEnum.ADMIN)),
    db: Session = Depends(get_db),
):
    existing = db.query(Category).filter(Category.name == category_in.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kategori dengan nama tersebut sudah terdaftar.",
        )
    new_category = Category(name=category_in.name)
    db.add(new_category)
    db.commit()
    db.refresh(new_category)
    return new_category


@router.patch("/{category_id}/", response_model=CategoryResponse)
def update_category(
    category_id: int,
    category_in: CategoryUpdate,
    current_user: User = Depends(require_role(RoleEnum.ADMIN)),
    db: Session = Depends(get_db),
):
    category = get_category(db, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan.")
    if category_in.name is not None:
        existing = (
            db.query(Category)
            .filter(Category.name == category_in.name, Category.id != category_id)
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Kategori dengan nama tersebut sudah terdaftar.",
            )
        category.name = category_in.name
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}/", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
    category_id: int,
    current_user: User = Depends(require_role(RoleEnum.ADMIN)),
    db: Session = Depends(get_db),
):
    category = get_category(db, category_id)
    if not category:
        raise HTTPException(status_code=404, detail="Kategori tidak ditemukan.")
    if len(category.menu_items) > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kategori tidak dapat dihapus karena masih memiliki menu.",
        )
    db.delete(category)
    db.commit()
    return None
