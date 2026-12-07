"""Catalogue management (catalog.manage): add, edit and hide car brands/models/variants, services and add-ons.

Prices of existing services and add-ons are changed in routers/catalog.py (pricing.manage)."""
from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_permission
from ..models import Addon, CatalogService, User
from ..schemas import AddonIn, AddonUpdateIn, BrandIn, BrandUpdateIn, CatalogServiceIn, CatalogServiceUpdateIn
from ..services import catalog_admin
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/catalog", tags=["catalog management"])
_manager = require_permission("catalog.manage")


@router.post("/brands", status_code=status.HTTP_201_CREATED)
def add_brand(body: BrandIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.add_brand(db, user, body))


@router.put("/brands/{name}")
def update_brand(name: str, body: BrandUpdateIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.update_brand(db, user, name, body))


@router.get("/manage/services")
def all_services(user: User = Depends(_manager), db: Session = Depends(get_db)):
    """Every service, hidden ones too (the public /api/services lists only active ones)."""
    return serialize_many(db.scalars(select(CatalogService).order_by(CatalogService.title)))


@router.post("/services", status_code=status.HTTP_201_CREATED)
def add_service(body: CatalogServiceIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.add_service(db, user, body))


@router.put("/services/{service_id}")
def update_service(service_id: str, body: CatalogServiceUpdateIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.update_service(db, user, service_id, body))


@router.get("/manage/addons")
def all_addons(user: User = Depends(_manager), db: Session = Depends(get_db)):
    """Every add-on, hidden ones too."""
    return serialize_many(db.scalars(select(Addon).order_by(Addon.title)))


@router.post("/addons", status_code=status.HTTP_201_CREATED)
def add_addon(body: AddonIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.add_addon(db, user, body))


@router.put("/addons/{addon_id}")
def update_addon(addon_id: str, body: AddonUpdateIn, user: User = Depends(_manager), db: Session = Depends(get_db)):
    return serialize(catalog_admin.update_addon(db, user, addon_id, body))
