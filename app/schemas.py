from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class HospitalBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    facility_level: str = Field(..., min_length=1, max_length=50)
    address: Optional[str] = Field(default=None, max_length=255)
    phone: Optional[str] = Field(default=None, max_length=50)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    facilities: Optional[List[str]] = Field(default=None)
    icu_beds_available: int = Field(default=0, ge=0)
    general_beds_available: int = Field(default=0, ge=0)
    specialists_available: int = Field(default=0, ge=0)
    specialist_notes: Optional[str] = None
    ambulances_available: int = Field(default=0, ge=0)


class HospitalCreate(HospitalBase):
    pass


class ResourceUpdate(BaseModel):
    icu_beds_available: Optional[int] = Field(default=None, ge=0)
    general_beds_available: Optional[int] = Field(default=None, ge=0)
    specialists_available: Optional[int] = Field(default=None, ge=0)
    specialist_notes: Optional[str] = None
    ambulances_available: Optional[int] = Field(default=None, ge=0)


class HospitalResponse(BaseModel):
    id: int
    name: str
    facility_level: str
    address: Optional[str] = None
    phone: Optional[str] = None
    latitude: float
    longitude: float
    distance_km: Optional[float] = None
    icu_beds_available: int
    general_beds_available: int
    specialists_available: int
    specialist_notes: Optional[str] = None
    ambulances_available: int
    last_updated_at: datetime

    class Config:
        from_attributes = True
