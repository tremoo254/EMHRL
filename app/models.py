from sqlalchemy import func
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from geoalchemy2 import Geography
from .database import Base


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False, index=True)
    facility_level = Column(String(50), nullable=False)
    address = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)

    location = Column(Geography(geometry_type="POINT", srid=4326), nullable=False)

    icu_beds_available = Column(Integer, default=0, nullable=False)
    general_beds_available = Column(Integer, default=0, nullable=False)
    specialists_available = Column(Integer, default=0, nullable=False)
    specialist_notes = Column(Text, nullable=True)
    ambulances_available = Column(Integer, default=0, nullable=False)

    last_updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), default="public", nullable=False)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)


class ContactMessage(Base):
    __tablename__ = "contact_messages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), nullable=False)
    phone = Column(String(50), nullable=True)
    subject = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
