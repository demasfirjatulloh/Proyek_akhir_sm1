from app.core.database import SessionLocal
from app.models.models import Category

def seed_data():
    db = SessionLocal()
    
    # Daftar kategori awal MVP
    initial_categories = [
        {"name": "Makanan Berat"},
        {"name": "Minuman"},
        {"name": "Snack"}
    ]

    try:
        for cat_data in initial_categories:
            # Cek apakah kategori sudah ada berdasarkan nama
            existing = db.query(Category).filter(Category.name == cat_data["name"]).first()
            if not existing:
                new_category = Category(name=cat_data["name"])
                db.add(new_category)
                print(f"Kategori '{cat_data['name']}' berhasil ditambahkan.")
            else:
                print(f"Kategori '{cat_data['name']}' sudah ada di database.")
        
        db.commit()
        print("Proses seeding kategori selesai.")
    except Exception as e:
        db.rollback()
        print(f"Terjadi kesalahan saat seeding: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()