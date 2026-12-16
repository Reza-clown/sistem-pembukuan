"""REST API for the Pumpkinut Food AI features. Run: uvicorn main:app --reload (from ai/api/).

Swagger UI: /docs · OpenAPI JSON: /openapi.json
"""
import os
import datetime as dt
import urllib.error
import urllib.request
from pathlib import Path
from typing import Literal, Optional
from zoneinfo import ZoneInfo

import numpy as np
from fastapi import FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from inference import LayersModel, encode_review, forecast, nb_quantile, review_error
from summary import GenAIError, ask_gemini, compute_metrics

ENV_FILE = Path(__file__).resolve().parent / '.env'
if ENV_FILE.exists():  # local dev, pada host, gunakan environment variables yang sudah disesuaikan
    for line in ENV_FILE.read_text().splitlines():
        key, sep, value = line.partition('=')
        if sep and not key.strip().startswith('#') and value.strip():
            os.environ.setdefault(key.strip(), value.strip())

MODEL_DIR = Path(os.environ.get('MODEL_DIR', Path(__file__).resolve().parents[2] / 'public' / 'model'))
WIB = ZoneInfo('Asia/Jakarta')

MESSAGES = {
    'AUTH_REQUIRED': 'Sesi login tidak valid. Silakan login ulang.',
    'AUTH_UNAVAILABLE': 'Server login (Supabase) tidak bisa dihubungi. Coba lagi.',
    'INPUT_INVALID': 'Format data yang dikirim tidak sesuai.',
    'INPUT_EMPTY': 'Tulis ulasannya dulu.',
    'INPUT_TOO_SHORT': 'Ulasan terlalu pendek. Tulis minimal 2 kata.',
    'INPUT_TOO_LONG': 'Ulasan terlalu panjang. Maksimal 1000 karakter.',
    'PREDICTION_FAILED': 'Model AI gagal memproses data. Coba lagi.',
    'GENAI_NOT_CONFIGURED': 'Ringkasan AI belum diaktifkan di server (GEMINI_API_KEY belum diisi).',
    'GENAI_QUOTA': 'Kuota gratis layanan AI sedang habis. Coba lagi beberapa menit lagi.',
    'GENAI_TIMEOUT': 'Layanan AI terlalu lama merespons. Coba lagi.',
    'GENAI_FAILED': 'Layanan AI sedang bermasalah. Coba lagi beberapa saat lagi.',
}

app = FastAPI(
    title='Pumpkinut Food AI API',
    version='1.0.0',
    description='Prediksi penjualan harian, klasifikasi sentimen ulasan, dan Smart Summary (Gemini). '
                'Semua error berbentuk `{"error": {"code", "message"}}`.',
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get('ALLOWED_ORIGINS', 'http://localhost:5173').split(','),
    allow_methods=['GET', 'POST'],
    allow_headers=['Content-Type', 'Authorization'],
)

demand_model = LayersModel(MODEL_DIR / 'demand')
sentiment_model = LayersModel(MODEL_DIR / 'sentiment')
word_index = {w: i for i, w in enumerate(sentiment_model.meta['vocab'])}


def error(code, status, **extra):
    return JSONResponse(status_code=status, content={'error': {'code': code, 'message': MESSAGES[code]}, **extra})


def auth_error(authorization):
    """Error code if the bearer token is not a live Supabase session, else None.

    /summary spends the Gemini quota, so only logged-in app users may call it.
    shortcut: no check when SUPABASE_URL is unset (tests, offline dev); always set it on a public host.
    """
    url = os.environ.get('SUPABASE_URL', '').rstrip('/')
    if not url:
        return None
    token = (authorization or '').removeprefix('Bearer ').strip()
    if not token:
        return 'AUTH_REQUIRED'
    req = urllib.request.Request(f'{url}/auth/v1/user', headers={
        'apikey': os.environ.get('SUPABASE_ANON_KEY', ''), 'Authorization': f'Bearer {token}'})
    try:
        urllib.request.urlopen(req, timeout=5).close()
    except urllib.error.HTTPError:
        return 'AUTH_REQUIRED'
    except (urllib.error.URLError, TimeoutError):
        return 'AUTH_UNAVAILABLE'
    return None


@app.exception_handler(RequestValidationError)
def invalid_request(_: Request, exc: RequestValidationError):
    details = [{'loc': list(e['loc']), 'msg': e['msg']} for e in exc.errors()]
    return error('INPUT_INVALID', 422, details=details)


# ---------- schemas

class Sale(BaseModel):
    date: dt.date
    product: str = Field(min_length=1, max_length=100)
    qty: float = Field(ge=0, le=10_000)


class DemandRequest(BaseModel):
    date: Optional[dt.date] = Field(None, description='Tanggal yang diprediksi. Kosong = hari ini (WIB).')
    sales: list[Sale] = Field(max_length=5000, description='Penjualan 14 hari sebelum `date`, boleh per transaksi.')

    model_config = {'json_schema_extra': {'examples': [{
        'date': '2026-11-01',
        'sales': [{'date': '2026-10-31', 'product': 'Eggroll', 'qty': 4},
                  {'date': '2026-10-25', 'product': 'Brownies', 'qty': 2}],
    }]}}


class SentimentRequest(BaseModel):
    text: str = Field(max_length=5000)

    model_config = {'json_schema_extra': {'examples': [{'text': 'brownies nya enak banget, lembut dan manisnya pas'}]}}


class Transaction(BaseModel):
    date: dt.date
    type: Literal['income', 'expense']
    category: str = Field(max_length=100)
    product: Optional[str] = Field(None, max_length=100)
    qty: Optional[float] = Field(None, ge=0)
    amount: float = Field(ge=0)
    channel: Optional[str] = Field(None, max_length=50)


class SummaryRequest(BaseModel):
    period: str = Field(pattern=r'^\d{4}-(0[1-9]|1[0-2])$', description='Bulan, format YYYY-MM.')
    transactions: list[Transaction] = Field(max_length=20_000, description='Transaksi bulan itu (tidak termasuk yang dibatalkan).')

    model_config = {'json_schema_extra': {'examples': [{
        'period': '2026-10',
        'transactions': [
            {'date': '2026-10-31', 'type': 'income', 'category': 'Penjualan Eggroll', 'product': 'Eggroll',
             'qty': 4, 'amount': 72000, 'channel': 'Shopee'},
            {'date': '2026-10-25', 'type': 'expense', 'category': 'Bahan Baku', 'amount': 572600},
        ],
    }]}}


# ---------- endpoints

@app.get('/health')
def health():
    return {'status': 'ok', 'genai_configured': bool(os.environ.get('GEMINI_API_KEY'))}


@app.post('/predict/demand')
def predict_demand(req: DemandRequest):
    day = req.date or dt.datetime.now(WIB).date()
    totals, pred = forecast(demand_model, [s.model_dump() for s in req.sales], day)
    if not np.isfinite(pred).all():
        return error('PREDICTION_FAILED', 500)
    meta = demand_model.meta
    items = []
    for name, q in zip(meta['products'], pred):
        qty = max(0.0, float(q))
        item = {'name': name, 'qty': qty}
        if meta.get('dispersion', 0) > 0:  # meta.json from before the range was added has none
            item['low'], item['high'] = (nb_quantile(qty, meta['dispersion'], rq) for rq in meta['rangeQuantiles'])
        items.append(item)
    return {
        'date': day.isoformat(),
        'testMae': meta['testMae'],
        'rangeCoverage': meta.get('rangeCoverage'),
        'stockCoverage': meta.get('stockCoverage'),
        'hasHistory': bool(totals),
        'items': items,
    }


@app.post('/predict/sentiment')
def predict_sentiment(req: SentimentRequest):
    if code := review_error(req.text):
        return error(code, 422)
    meta = sentiment_model.meta
    ids, unknown_ratio = encode_review(meta, word_index, req.text)
    probs = sentiment_model.predict(np.array([ids]))[0]
    if not np.isfinite(probs).all():
        return error('PREDICTION_FAILED', 500)
    best = int(probs.argmax())
    return {
        'label': meta['labels'][best],
        'confidence': float(probs[best]),
        'probabilities': {label: float(p) for label, p in zip(meta['labels'], probs)},
        'unknownRatio': unknown_ratio,
        'testMacroF1': meta['testMacroF1'],
    }


@app.post('/summary')
def smart_summary(req: SummaryRequest, authorization: Optional[str] = Header(None)):
    if code := auth_error(authorization):
        return error(code, 401 if code == 'AUTH_REQUIRED' else 503)
    rows = [t.model_dump() for t in req.transactions if t.date.strftime('%Y-%m') == req.period]
    metrics = compute_metrics(req.period, rows)
    if not metrics['total_income'] and not metrics['total_expense']:
        return {'period': req.period, 'summary': 'Belum ada transaksi tercatat di bulan ini.', 'model': None, 'metrics': metrics}
    try:
        text, model = ask_gemini(metrics)
    except GenAIError as e:
        # data angka masih benar tanpa LLM, jadi UI masih bisa memunculkan metriknya
        return error(e.code, e.status, metrics=metrics)
    return {'period': req.period, 'summary': text, 'model': model, 'metrics': metrics}
