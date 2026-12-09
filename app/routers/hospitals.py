from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from .. import crud, schemas
from ..database import get_db
from ..models import User
from .auth import require_overall_admin

router = APIRouter(prefix="/api/hospitals", tags=["hospitals"])


@router.get("", response_model=List[schemas.HospitalResponse])
def list_all_hospitals(db: Session = Depends(get_db)):
    return crud.list_hospitals(db)


@router.post("", response_model=schemas.HospitalResponse, status_code=201)
def create_hospital(
    hospital_in: schemas.HospitalCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_overall_admin),
):
    created = crud.create_hospital(db, hospital_in)
    serialized = crud.get_hospital(db, created.id)
    if not serialized:
        raise HTTPException(status_code=500, detail="Failed to load created hospital")
    return serialized


@router.get("/nearby", response_model=List[schemas.HospitalResponse])
def get_nearby_hospitals(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
    radius_km: float = Query(default=25.0, gt=0.0, le=500.0),
    min_icu_beds: int = Query(default=0, ge=0),
    min_general_beds: int = Query(default=0, ge=0),
    min_specialists: int = Query(default=0, ge=0),
    min_ambulances: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    return crud.search_nearby_hospitals(
        db=db,
        latitude=lat,
        longitude=lon,
        radius_km=radius_km,
        min_icu_beds=min_icu_beds,
        min_general_beds=min_general_beds,
        min_specialists=min_specialists,
        min_ambulances=min_ambulances,
    )


@router.get("/{hospital_id}", response_model=schemas.HospitalResponse)
def get_hospital_detail(
    hospital_id: int,
    db: Session = Depends(get_db),
):
    hospital = crud.get_hospital(db, hospital_id)
    if not hospital:
        raise HTTPException(status_code=404, detail="Hospital not found")
    return hospital
