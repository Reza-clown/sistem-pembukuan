"""Smart Summary: monthly numbers computed here, then put into words by Gemini.

The numbers never come from the LLM. compute_metrics() is checked against the DS team's
validated monthly recap (data-science/dataset/agregat_bulanan.csv) in test_api.py; Gemini only writes
the text around them.
"""
import json
import os
import socket
import urllib.error
import urllib.request

RAW_MATERIAL_CATEGORIES = {'bahan baku', 'raw_materials'}
RAW_MATERIAL_ALERT_PCT = 46  # DS analysis: share above 46% is a warning sign (sec. 4)
DAYS_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']


def _add(bucket, key, **values):
    row = bucket.setdefault(key, {k: 0 for k in values})
    for k, v in values.items():
        row[k] += v


def compute_metrics(period, transactions):
    """transactions: dicts with date (datetime.date), type, category, product, qty, amount, channel."""
    income = expense = 0
    sales_count = 0
    products, channels, expenses, weekdays = {}, {}, {}, {}
    for t in transactions:
        if t['type'] == 'income':
            income += t['amount']
            sales_count += 1
            _add(products, t['product'] or 'Lainnya', revenue=t['amount'], qty=t['qty'] or 0)
            _add(channels, t['channel'] or 'Lainnya', revenue=t['amount'], transactions=1)
            _add(weekdays, DAYS_ID[t['date'].weekday()], revenue=t['amount'])
        else:
            expense += t['amount']
            _add(expenses, t['category'], amount=t['amount'])

    raw = sum(v['amount'] for k, v in expenses.items() if k.strip().lower() in RAW_MATERIAL_CATEGORIES)
    raw_pct = round(raw / expense * 100, 1) if expense else 0.0
    for c in channels.values():
        c['avg_per_transaction'] = round(c['revenue'] / c['transactions'])

    def ranked(bucket, key):
        return dict(sorted(bucket.items(), key=lambda kv: -kv[1][key]))

    return {
        'period': period,
        'total_income': income,
        'total_expense': expense,
        'profit': income - expense,
        'profit_margin_pct': round((income - expense) / income * 100, 2) if income else 0.0,
        'sales_transactions': sales_count,
        'products': ranked(products, 'revenue'),
        'channels': ranked(channels, 'revenue'),
        'expense_categories': ranked(expenses, 'amount'),
        'revenue_by_weekday': {d: weekdays[d]['revenue'] for d in DAYS_ID if d in weekdays},
        'raw_material_share_pct': raw_pct,
        'raw_material_alert': raw_pct > RAW_MATERIAL_ALERT_PCT,
    }


SYSTEM_PROMPT = """Kamu adalah asisten keuangan untuk pemilik UMKM Pumpkinut Food (oleh-oleh: Brownies, Eggroll, Kecimpring, Opak, Stik; dijual lewat Toko Fisik, Shopee, WhatsApp).
Tugasmu: menulis ringkasan bulanan dari data JSON yang diberikan.

Aturan:
- Pakai HANYA angka yang ada di data. Jangan menghitung angka baru selain selisih/persentase sederhana, dan jangan mengarang.
- Bahasa Indonesia yang santai tapi sopan, untuk pemilik usaha, bukan untuk akuntan. Tulis rupiah seperti "Rp7,4 juta".
- Jika raw_material_alert bernilai true, wajib sebut bahwa porsi bahan baku di atas 46% dari pengeluaran.
- Jika total_income 0, katakan belum ada penjualan tercatat di periode itu dan berhenti.

Format jawaban (tanpa judul, tanpa markdown tebal):
1 kalimat pembuka tentang laba bulan ini.
Temuan:
- 3 poin singkat (produk, channel, pengeluaran).
Saran:
- 2 poin yang bisa langsung dilakukan minggu depan."""

FEW_SHOT_USER = json.dumps({
    'period': '2025-06', 'total_income': 7350000, 'total_expense': 4410000, 'profit': 2940000,
    'profit_margin_pct': 40.0, 'sales_transactions': 177,
    'products': {'Eggroll': {'revenue': 3400000, 'qty': 189}, 'Opak': {'revenue': 600000, 'qty': 44}},
    'channels': {'Toko Fisik': {'revenue': 3300000, 'transactions': 90, 'avg_per_transaction': 36667},
                 'WhatsApp': {'revenue': 2000000, 'transactions': 25, 'avg_per_transaction': 80000}},
    'expense_categories': {'Bahan Baku': {'amount': 2100000}, 'Upah Karyawan': {'amount': 900000}},
    'raw_material_share_pct': 47.6, 'raw_material_alert': True,
}, ensure_ascii=False)

FEW_SHOT_ANSWER = """Juni 2025 untung Rp2,9 juta dari pemasukan Rp7,4 juta, margin 40%.
Temuan:
- Eggroll paling laku dengan Rp3,4 juta (189 pcs), Opak paling rendah Rp600 ribu.
- WhatsApp cuma 25 transaksi tapi rata-rata Rp80 ribu per pesanan, lebih dari 2x Toko Fisik.
- Bahan baku menyerap 47,6% pengeluaran, di atas batas waspada 46%.
Saran:
- Tawarkan paket hampers lewat WhatsApp untuk pelanggan yang biasa beli banyak.
- Cek ulang harga pemasok bahan baku sebelum belanja berikutnya."""


class GenAIError(Exception):
    def __init__(self, code, status):
        super().__init__(code)
        self.code, self.status = code, status


def ask_gemini(metrics, timeout=20):
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        raise GenAIError('GENAI_NOT_CONFIGURED', 503)
    # flash-lite: ~2 s and follows the format; gemini-flash-latest (a thinking model) hung for 60 s+ on 2026-12-05.
    model = os.environ.get('GEMINI_MODEL', 'gemini-flash-lite-latest')
    body = {
        'systemInstruction': {'parts': [{'text': SYSTEM_PROMPT}]},
        'contents': [
            {'role': 'user', 'parts': [{'text': FEW_SHOT_USER}]},
            {'role': 'model', 'parts': [{'text': FEW_SHOT_ANSWER}]},
            {'role': 'user', 'parts': [{'text': json.dumps(metrics, ensure_ascii=False)}]},
        ],
        # Thinking models spend output tokens on thinking; 800 cut gemini-3.5-flash to one sentence.
        'generationConfig': {'temperature': 0.3, 'maxOutputTokens': 4096},
    }
    req = urllib.request.Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
        data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', 'x-goog-api-key': key},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = json.load(resp)
    except urllib.error.HTTPError as e:
        raise GenAIError('GENAI_QUOTA' if e.code == 429 else 'GENAI_FAILED', 503 if e.code == 429 else 502) from e
    except (TimeoutError, socket.timeout) as e:
        raise GenAIError('GENAI_TIMEOUT', 504) from e
    except urllib.error.URLError as e:
        is_timeout = isinstance(e.reason, (TimeoutError, socket.timeout))
        raise GenAIError('GENAI_TIMEOUT' if is_timeout else 'GENAI_FAILED', 504 if is_timeout else 502) from e

    parts = (data.get('candidates') or [{}])[0].get('content', {}).get('parts', [])
    text = ''.join(p.get('text', '') for p in parts).strip()
    if not text:  # blocked by safety filter or empty reply
        raise GenAIError('GENAI_FAILED', 502)
    return text, model
