import os
from datetime import datetime, timezone
from sqlalchemy import create_engine, text

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:1234@localhost:5434/hospital_locator",
)

ROWS = [('Kenyatta National Hospital', 'Level 6', 'Hospital Rd, Upper Hill, Nairobi', '+254 20 2726300', -1.3013, 36.807, 14, 85, 28, 'Trauma, Neurosurgery, Cardiothoracic, Critical Care', 8), ('The Nairobi Hospital', 'Level 5', 'Argwings Kodhek Rd, Nairobi', '+254 20 2845000', -1.2921, 36.8035, 10, 42, 22, 'Emergency Medicine, Cardiology, Orthopedics, ICU', 6), ('MP Shah Hospital', 'Level 5', 'Shivachi Rd, Parklands, Nairobi', '+254 20 4291000', -1.2636, 36.8097, 6, 34, 16, 'General Surgery, Pediatrics, Internal Medicine', 4), ('Aga Khan University Hospital Nairobi', 'Level 6', '3rd Parklands Ave, Nairobi', '+254 20 3662000', -1.2588, 36.8027, 12, 48, 25, 'Tertiary Trauma, Neurology, Oncology, Critical Care', 5), ('Mama Lucy Kibaki Hospital', 'Level 4', 'Kangundo Rd, Embakasi, Nairobi', '+254 711 582252', -1.2756, 36.8935, 4, 55, 10, 'Emergency Triage, Maternity, General Surgery', 3), ('Coast General Teaching & Referral Hospital', 'Level 6', 'Kisauni Rd, Mvita, Mombasa', '+254 41 2314201', -4.0547, 39.6636, 9, 70, 18, 'Regional Referral, Trauma, Surgery, High Dependency', 6), ('The Aga Khan Hospital Mombasa', 'Level 5', 'Vanga Rd, Nyali, Mombasa', '+254 41 2227710', -4.0345, 39.6795, 5, 28, 12, '24/7 Emergency, ICU, Internal Medicine, Pediatrics', 3), ('Mombasa Hospital', 'Level 4', 'Mama Ngina Dr, Mombasa', '+254 41 2312191', -4.0604, 39.6694, 4, 26, 9, 'Emergency Care, General Surgery, Orthopedics', 2), ('Kilifi County Hospital', 'Level 4', 'Hospital Rd, Kilifi Town, Kilifi County', '+254 41 7522064', -3.6305, 39.8499, 3, 45, 8, 'County Referral, Emergency Stabilization, Maternity', 3), ('Malindi Sub-County Hospital', 'Level 4', 'Lam Rd, Malindi, Kilifi County', '+254 42 2120284', -3.2192, 40.1169, 2, 38, 6, 'Emergency Care, General Medicine, Surgery', 2), ('Machakos Level 5 Hospital', 'Level 5', 'Mwatu wa Ngoma Rd, Machakos Town', '+254 44 2120160', -1.5177, 37.2634, 6, 64, 14, 'County Referral, Trauma, Surgery, Critical Care', 4), ('Athi River Shalom Community Hospital', 'Level 4', 'Mombasa Rd, Mavoko, Machakos County', '+254 722 827456', -1.4514, 36.9794, 2, 24, 7, 'Highway Trauma, Emergency Care, General Surgery', 2), ('Jaramogi Oginga Odinga Teaching & Referral Hospital', 'Level 6', 'Kondele, Kisumu Central, Kisumu County', '+254 57 2020801', -0.0886, 34.768, 8, 68, 20, 'Regional Referral, ICU, Surgery, Pediatrics', 5), ('Kisumu County Referral Hospital', 'Level 4', 'Oginga Odinga St, Kisumu', '+254 57 2020321', -0.1022, 34.7617, 3, 40, 9, 'Emergency Care, General Medicine, Maternity', 3), ('Nakuru Level 5 Hospital', 'Level 5', 'Nakuru-Nairobi Hwy, Nakuru Town East', '+254 51 2212101', -0.2827, 36.0667, 7, 60, 15, 'Rift Valley Referral, Trauma, ICU, Surgery', 4), ('Moi Teaching and Referral Hospital', 'Level 6', 'Nandi Rd, Eldoret, Uasin Gishu County', '+254 53 2033471', 0.5143, 35.2698, 15, 90, 26, 'National Referral, Trauma, Neurosurgery, ICU', 7), ('Nyeri County Referral Hospital', 'Level 5', 'Hospital Rd, Nyeri Central, Nyeri County', '+254 61 2030365', -0.4201, 36.9476, 5, 50, 11, 'Central Referral, Surgery, Internal Medicine', 3), ('Kakamega County General Teaching & Referral Hospital', 'Level 5', 'Kakamega-Webuye Rd, Lurambi, Kakamega County', '+254 56 2031750', 0.2827, 34.7519, 6, 58, 13, 'Western Referral, Emergency, Surgery, ICU', 4), ('Garissa County Referral Hospital', 'Level 5', 'Kismayu Rd, Garissa Township, Garissa County', '+254 46 2102020', -0.4532, 39.6461, 4, 44, 8, 'North Eastern Referral, Emergency, Surgery', 3)]

def seed():
    engine = create_engine(DATABASE_URL)
    now = datetime.now(timezone.utc)
    inserted = updated = 0

    with engine.begin() as conn:
        for name, level, addr, phone, lat, lon, icu, gen_beds, spec, notes, amb in ROWS:
            params = {
                "name": name,
                "facility_level": level,
                "address": addr,
                "phone": phone,
                "latitude": lat,
                "longitude": lon,
                "icu_beds_available": icu,
                "general_beds_available": gen_beds,
                "specialists_available": spec,
                "specialist_notes": notes,
                "ambulances_available": amb,
                "last_updated_at": now,
            }
            row = conn.execute(
                text("SELECT id FROM hospitals WHERE LOWER(name) = LOWER(:name)"),
                {"name": name},
            ).fetchone()

            if row:
                conn.execute(
                    text("""
                        UPDATE hospitals
                        SET facility_level = :facility_level,
                            address = :address,
                            phone = :phone,
                            location = ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326),
                            icu_beds_available = :icu_beds_available,
                            general_beds_available = :general_beds_available,
                            specialists_available = :specialists_available,
                            specialist_notes = :specialist_notes,
                            ambulances_available = :ambulances_available,
                            last_updated_at = :last_updated_at
                        WHERE id = :id
                    """),
                    {**params, "id": row[0]},
                )
                updated += 1
            else:
                conn.execute(
                    text("""
                        INSERT INTO hospitals (
                            name, facility_level, address, phone, location,
                            icu_beds_available, general_beds_available,
                            specialists_available, specialist_notes,
                            ambulances_available, last_updated_at
                        )
                        VALUES (
                            :name, :facility_level, :address, :phone,
                            ST_SetSRID(ST_MakePoint(:longitude, :latitude), 4326),
                            :icu_beds_available, :general_beds_available,
                            :specialists_available, :specialist_notes,
                            :ambulances_available, :last_updated_at
                        )
                    """),
                    params,
                )
                inserted += 1

    print(f"Seed complete: {inserted} inserted, {updated} updated across {len(ROWS)} hospitals.")

if __name__ == "__main__":
    seed()
