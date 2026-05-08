# TIX ID — Greedy Scheduler Simulator

Simulasi interaktif **Greedy Algorithm (Earliest Finish Time)**  
untuk optimasi pemilihan jadwal film dari dataset TIX ID.

---

## Struktur Folder

```
tixid_greedy/
├── app.py                  ← Backend Flask + Algoritma Greedy
├── requirements.txt        ← Dependency Python
├── README.md
├── templates/
│   └── index.html          ← Halaman utama (Jinja2 template)
└── static/
    ├── css/
    │   └── style.css       ← Stylesheet (tema TIX ID)
    └── js/
        └── main.js         ← Frontend logic & Chart.js
```

---

## Cara Menjalankan

### 1. Install dependency
```bash
pip install -r requirements.txt
```

### 2. Jalankan server
```bash
python app.py
```

### 3. Buka browser
```
http://127.0.0.1:5000
```

---

## API Endpoints

| Method | Endpoint        | Deskripsi                          |
|--------|-----------------|------------------------------------|
| GET    | `/`             | Halaman simulator                  |
| GET    | `/api/dataset`  | Seluruh dataset jadwal film        |
| POST   | `/api/run`      | Jalankan algoritma greedy          |
| GET    | `/api/complexity` | Data analisis kompleksitas       |

### POST /api/run
**Request body:**
```json
{ "start": "14:00", "end": "23:00" }
```
**Response:**
```json
{
  "selected": [...],
  "steps": [...],
  "exec_time_ms": 0.021,
  ...
}
```

---

## Algoritma

```
ALGORITHM PemilihanJadwalFilm_Greedy
INPUT  : J = daftar jadwal film (f, s, e)
OUTPUT : R = himpunan jadwal terpilih

SORT J berdasarkan e ascending            // O(n log n)
R ← ∅   last_end ← 0
FOR i ← 1 TO n DO
  IF J[i].s >= last_end THEN
    R ← R ∪ {J[i]}
    last_end ← J[i].e
  END IF
END FOR
RETURN R
```

- **Time Complexity :** O(n log n)  
- **Space Complexity:** O(n)  
- **Complexity Class :** P (Polynomial)

---

## Authors

Auliya Nadya Putri · Refa Adinda Putri  
Departemen Informatika — Universitas Siliwangi
