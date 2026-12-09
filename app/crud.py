from datetime import datetime, timezone
from typing import List, Optional
from geoalchemy2 import Geometry
from geoalchemy2.elements import WKTElement
from geoalchemy2.functions import ST_Distance, ST_DWithin, ST_X, ST_Y
from sqlalchemy.orm import Session
from .models import Hospital
from .schemas import HospitalCreate, ResourceUpdate


def _point_wkt(latitude: float, longitude: float) -> WKTElement:
    return WKTElement(f"POINT({longitude} {latitude})", srid=4326)


def _compose_notes(facilities: Optional[List[str]], notes: Optional[str]) -> Optional[str]:
    clean_facilities = [f.strip() for f in (facilities or []) if f and f.strip()]
    clean_notes = (notes or "").strip()
    parts = []
    if clean_facilities:
        parts.append("Facilities: " + ", ".join(clean_facilities))
    if clean_notes:
        parts.append(clean_notes)
    return " | ".join(parts) if parts else None


def create_hospital(db: Session, hospital_in: HospitalCreate) -> Hospital:
    composed_notes = _compose_notes(hospital_in.facilities, hospital_in.specialist_notes)
    hospital = Hospital(
        name=hospital_in.name.strip(),
        facility_level=hospital_in.facility_level.strip(),
        address=hospital_in.address.strip() if hospital_in.address else None,
        phone=hospital_in.phone.strip() if hospital_in.phone else None,
        location=_point_wkt(hospital_in.latitude, hospital_in.longitude),
        icu_beds_available=hospital_in.icu_beds_available,
        general_beds_available=hospital_in.general_beds_available,
        specialists_available=hospital_in.specialists_available,
        specialist_notes=composed_notes,
        ambulances_available=hospital_in.ambulances_available,
        last_updated_at=datetime.now(timezone.utc),
    )
    db.add(hospital)
    db.commit()
    db.refresh(hospital)
    return hospital


def list_hospitals(db: Session) -> List[dict]:
    rows = (
        db.query(
            Hospital,
            ST_Y(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lat"),
            ST_X(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lon"),
        )
        .order_by(Hospital.id.asc())
        .all()
    )
    return [_serialize_hospital(h, lat=lat, lon=lon, distance_m=None) for h, lat, lon in rows]


def get_hospital(db: Session, hospital_id: int) -> Optional[dict]:
    row = (
        db.query(
            Hospital,
            ST_Y(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lat"),
            ST_X(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lon"),
        )
        .filter(Hospital.id == hospital_id)
        .first()
    )
    if not row:
        return None
    hospital, lat, lon = row
    return _serialize_hospital(hospital, lat=lat, lon=lon, distance_m=None)


def search_nearby_hospitals(
    db: Session,
    latitude: float,
    longitude: float,
    radius_km: float = 25.0,
    min_icu_beds: int = 0,
    min_general_beds: int = 0,
    min_specialists: int = 0,
    min_ambulances: int = 0,
) -> List[dict]:
    origin = _point_wkt(latitude, longitude)
    radius_m = radius_km * 1000.0
    distance_expr = ST_Distance(Hospital.location, origin).label("distance_m")

    query = (
        db.query(
            Hospital,
            ST_Y(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lat"),
            ST_X(Hospital.location.cast(Geometry(geometry_type="POINT", srid=4326))).label("lon"),
            distance_expr,
        )
        .filter(ST_DWithin(Hospital.location, origin, radius_m))
        .filter(Hospital.icu_beds_available >= min_icu_beds)
        .filter(Hospital.general_beds_available >= min_general_beds)
        .filter(Hospital.specialists_available >= min_specialists)
        .filter(Hospital.ambulances_available >= min_ambulances)
        .order_by(distance_expr.asc())
    )

    results = []
    for hospital, lat, lon, dist_m in query.all():
        results.append(
            _serialize_hospital(hospital, lat=lat, lon=lon, distance_m=dist_m)
        )
    return results


def update_hospital_resources(
    db: Session, hospital_id: int, payload: ResourceUpdate
) -> Optional[dict]:
    hospital = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hospital:
        return None

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(hospital, field, value)

    hospital.last_updated_at = datetime.now(timezone.utc)
    db.add(hospital)
    db.commit()
    db.refresh(hospital)
    return get_hospital(db, hospital_id)


def _serialize_hospital(
    hospital: Hospital,
    lat: float,
    lon: float,
    distance_m: Optional[float] = None,
) -> dict:
    return {
        "id": hospital.id,
        "name": hospital.name,
        "facility_level": hospital.facility_level,
        "address": hospital.address,
        "phone": hospital.phone,
        "latitude": float(lat),
        "longitude": float(lon),
        "distance_km": round(float(distance_m) / 1000.0, 2)
        if distance_m is not None
        else None,
        "icu_beds_available": hospital.icu_beds_available,
        "general_beds_available": hospital.general_beds_available,
        "specialists_available": hospital.specialists_available,
        "specialist_notes": hospital.specialist_notes,
        "ambulances_available": hospital.ambulances_available,
        "last_updated_at": hospital.last_updated_at,
    }
