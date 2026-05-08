"""
TIX ID Greedy Scheduler — Flask Backend
Implementasi Greedy Algorithm (Earliest Finish Time)
untuk Optimasi Pemilihan Jadwal Film

Authors : Auliya Nadya Putri & Refa Adinda Putri
Dept.   : Informatika — Universitas Siliwangi
"""

from flask import Flask, render_template, jsonify, request
import time
import math

app = Flask(__name__)

# ─────────────────────────────────────────────────────────
#  DATASET (diadaptasi dari TIX ID)
# ─────────────────────────────────────────────────────────

DATASET = [
    {"id": 1,  "title": "Ghost in the Cell",           "start": "14:35", "end": "16:21", "duration": 106},
    {"id": 2,  "title": "Ghost in the Cell",           "start": "16:40", "end": "18:26", "duration": 106},
    {"id": 3,  "title": "Ghost in the Cell",           "start": "18:45", "end": "20:31", "duration": 106},
    {"id": 4,  "title": "Ghost in the Cell",           "start": "20:50", "end": "22:36", "duration": 106},
    {"id": 5,  "title": "Salmokji: Whispering Water",  "start": "14:50", "end": "16:25", "duration": 95},
    {"id": 6,  "title": "Salmokji: Whispering Water",  "start": "16:40", "end": "18:15", "duration": 95},
    {"id": 7,  "title": "Salmokji: Whispering Water",  "start": "18:30", "end": "20:05", "duration": 95},
    {"id": 8,  "title": "Salmokji: Whispering Water",  "start": "20:20", "end": "21:55", "duration": 95},
    {"id": 9,  "title": "Ayah, Ini Arahnya Kemana?",   "start": "14:45", "end": "16:28", "duration": 103},
    {"id": 10, "title": "Ayah, Ini Arahnya Kemana?",   "start": "16:50", "end": "18:33", "duration": 103},
    {"id": 11, "title": "Ayah, Ini Arahnya Kemana?",   "start": "18:55", "end": "20:38", "duration": 103},
    {"id": 12, "title": "Ayah, Ini Arahnya Kemana?",   "start": "21:00", "end": "22:43", "duration": 103},
    {"id": 13, "title": "The Devil Wears Prada 2",     "start": "16:05", "end": "18:04", "duration": 119},
    {"id": 14, "title": "The Devil Wears Prada 2",     "start": "20:25", "end": "22:24", "duration": 119},
    {"id": 15, "title": "Kupeluk Kamu Selamanya",      "start": "14:05", "end": "15:48", "duration": 103},
    {"id": 16, "title": "Kupeluk Kamu Selamanya",      "start": "18:20", "end": "20:03", "duration": 103},
    {"id": 17, "title": "Dilan ITB 1997",              "start": "14:25", "end": "16:15", "duration": 110},
    {"id": 18, "title": "Dilan ITB 1997",              "start": "16:30", "end": "18:20", "duration": 110},
    {"id": 19, "title": "Dilan ITB 1997",              "start": "18:35", "end": "20:25", "duration": 110},
    {"id": 20, "title": "Dilan ITB 1997",              "start": "20:40", "end": "22:30", "duration": 110},
]


# ─────────────────────────────────────────────────────────
#  HELPERS
# ─────────────────────────────────────────────────────────

def time_to_minutes(t: str) -> int:
    h, m = map(int, t.split(":"))
    return h * 60 + m

def minutes_to_time(total: int) -> str:
    return f"{total // 60:02d}:{total % 60:02d}"


# ─────────────────────────────────────────────────────────
#  GREEDY ALGORITHM — EARLIEST FINISH TIME
#  Kompleksitas Waktu : O(n log n)
#  Kompleksitas Ruang : O(n)
# ─────────────────────────────────────────────────────────

def greedy_schedule(user_start: str, user_end: str):
    t0    = time.perf_counter()
    s_min = time_to_minutes(user_start)
    e_min = time_to_minutes(user_end)

    # 1. Filter jadwal dalam rentang waktu pengguna
    in_range  = [m for m in DATASET
                 if time_to_minutes(m["start"]) >= s_min
                 and time_to_minutes(m["end"])   <= e_min]
    out_range = [m for m in DATASET if m not in in_range]
    out_ids   = [m["id"] for m in out_range]

    # 2. Sort by end time — O(n log n)
    sorted_j = sorted(in_range, key=lambda x: time_to_minutes(x["end"]))

    steps    = []
    result   = []
    last_end = s_min

    steps.append({
        "type": "sort",
        "message": (
            f"<b>Langkah 1 — Sorting:</b> Dataset diurutkan berdasarkan "
            f"<em>earliest finish time</em> (ascending). "
            f"<b>{len(sorted_j)} jadwal</b> dalam rentang {user_start}–{user_end}. "
            f"{len(out_range)} jadwal di luar rentang waktu."
        ),
        "selected_ids": [], "current_id": None,
        "last_end": minutes_to_time(last_end), "out_ids": out_ids,
    })

    steps.append({
        "type": "init",
        "message": (
            f"<b>Langkah 2 — Inisialisasi:</b> R ← ∅ (himpunan kosong). "
            f"last_end ← <b>{minutes_to_time(last_end)}</b>"
        ),
        "selected_ids": [], "current_id": None,
        "last_end": minutes_to_time(last_end), "out_ids": out_ids,
    })

    # 3. Iterasi seleksi — O(n)
    for i, movie in enumerate(sorted_j):
        ms       = time_to_minutes(movie["start"])
        me       = time_to_minutes(movie["end"])
        prev_end = minutes_to_time(last_end)

        if ms >= last_end:
            result.append(movie)
            last_end = me
            steps.append({
                "type": "pick",
                "message": (
                    f"<b>Iterasi {i+1}:</b> Periksa <b>{movie['title']}</b> "
                    f"({movie['start']}–{movie['end']}). "
                    f"s={movie['start']} ≥ last_end={prev_end} "
                    f"→ <span class='log-pick'>✓ DIPILIH</span>. "
                    f"last_end ← <b>{movie['end']}</b>"
                ),
                "selected_ids": [m["id"] for m in result],
                "current_id": movie["id"],
                "last_end": movie["end"], "out_ids": out_ids,
            })
        else:
            steps.append({
                "type": "skip",
                "message": (
                    f"<b>Iterasi {i+1}:</b> Periksa <em>{movie['title']}</em> "
                    f"({movie['start']}–{movie['end']}). "
                    f"s={movie['start']} &lt; last_end={prev_end} "
                    f"→ <span class='log-skip'>✗ KONFLIK, DILEWATI</span>"
                ),
                "selected_ids": [m["id"] for m in result],
                "current_id": movie["id"],
                "last_end": minutes_to_time(last_end), "out_ids": out_ids,
            })

    elapsed = round((time.perf_counter() - t0) * 1000, 4)

    steps.append({
        "type": "done",
        "message": (
            f"<b>🏆 Selesai!</b> Terpilih <b>{len(result)} film optimal</b> "
            f"dari {len(sorted_j)} kandidat ({len(DATASET)} total). "
            f"Waktu eksekusi: <b>{elapsed} ms</b>"
        ),
        "selected_ids": [m["id"] for m in result],
        "current_id": None,
        "last_end": minutes_to_time(last_end), "out_ids": out_ids,
    })

    return {
        "selected":       result,
        "total_dataset":  len(DATASET),
        "total_in_range": len(in_range),
        "total_conflict": len(in_range) - len(result),
        "total_out":      len(out_range),
        "steps":          steps,
        "sorted_dataset": sorted_j,
        "out_range":      out_range,
        "exec_time_ms":   elapsed,
        "user_start":     user_start,
        "user_end":       user_end,
    }


# ─────────────────────────────────────────────────────────
#  ROUTES
# ─────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/dataset")
def api_dataset():
    return jsonify({"data": DATASET, "total": len(DATASET)})

@app.route("/api/run", methods=["POST"])
def api_run():
    body = request.get_json(force=True)
    user_start = body.get("start", "14:00")
    user_end   = body.get("end",   "23:00")
    try:
        s = time_to_minutes(user_start)
        e = time_to_minutes(user_end)
        if e <= s + 30:
            return jsonify({"error": "Rentang waktu terlalu sempit (min 30 menit)."}), 400
    except Exception:
        return jsonify({"error": "Format waktu tidak valid."}), 400
    return jsonify(greedy_schedule(user_start, user_end))

@app.route("/api/complexity")
def api_complexity():
    ns = [1, 5, 10, 20, 50, 100, 200, 500, 1000]
    return jsonify({
        "n_values": ns,
        "o_n":     [n for n in ns],
        "o_nlogn": [round(n * math.log2(n), 1) if n > 1 else 0 for n in ns],
        "o_n2":    [n * n for n in ns],
        "scalability": {
            "labels": ["n=6","n=20","n=50","n=100","n=500","n=1000"],
            "times":  [0.001, 0.004, 0.012, 0.028, 0.21, 0.50],
        }
    })

if __name__ == "__main__":
    print("=" * 50)
    print("  TIX ID Greedy Scheduler")
    print("  Buka: http://127.0.0.1:5000")
    print("=" * 50)
    app.run(debug=True, port=5000)
