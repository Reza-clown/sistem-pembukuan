"""Run from ai/api/: pytest -q"""
import csv
import io
import json
import socket
import urllib.error
from datetime import date
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

import main
import summary
from inference import demand_features, encode_review

ROOT = Path(__file__).resolve().parents[2]
client = TestClient(main.app)


@pytest.fixture(autouse=True)
def no_supabase_auth(monkeypatch):
    # ai/api/.env may set SUPABASE_URL; tests must not call the real Supabase.
    monkeypatch.delenv('SUPABASE_URL', raising=False)


def fixture(name):
    return json.loads((ROOT / 'src' / 'utils' / name).read_text())


# ---------- the numpy forward pass gives what Keras gave in the notebooks

def test_demand_matches_notebook():
    fx = fixture('demandForecast.fixture.json')
    totals = fx['totals']
    X = demand_features(main.demand_model.meta, totals, date.fromisoformat(fx['date']))
    np.testing.assert_allclose(X, fx['X'], atol=1e-5)
    np.testing.assert_allclose(main.demand_model.predict(X).ravel(), fx['pred'], atol=1e-4)


def test_demand_endpoint_matches_notebook():
    fx = fixture('demandForecast.fixture.json')
    sales = [{'date': k.split('|')[0], 'product': k.split('|')[1], 'qty': v} for k, v in fx['totals'].items()]
    r = client.post('/predict/demand', json={'date': fx['date'], 'sales': sales})
    assert r.status_code == 200
    body = r.json()
    assert body['hasHistory'] is True
    np.testing.assert_allclose([i['qty'] for i in body['items']], np.maximum(fx['pred'], 0), atol=1e-4)
    # same range as scipy nbinom.ppf in the notebook
    assert [[i['low'], i['high']] for i in body['items']] == fx['range']
    assert body['rangeCoverage'] == main.demand_model.meta['rangeCoverage']
    assert body['stockCoverage'] == main.demand_model.meta['stockCoverage']


def test_sentiment_matches_notebook():
    fx = fixture('sentiment.fixture.json')
    meta = main.sentiment_model.meta
    ids = [encode_review(meta, main.word_index, t)[0] for t in fx['texts']]
    assert ids == fx['ids']
    np.testing.assert_allclose(main.sentiment_model.predict(np.array(ids)), fx['probs'], atol=1e-4)


# ---------- input validation and error format

@pytest.mark.parametrize('text,code', [('   ', 'INPUT_EMPTY'), ('mantap', 'INPUT_TOO_SHORT'), ('a ' * 600, 'INPUT_TOO_LONG')])
def test_sentiment_rejects_bad_text(text, code):
    r = client.post('/predict/sentiment', json={'text': text})
    assert r.status_code == 422
    assert r.json()['error']['code'] == code


def test_sentiment_ok():
    r = client.post('/predict/sentiment', json={'text': 'brownies nya enak banget, lembut dan manisnya pas'})
    assert r.status_code == 200
    assert r.json()['label'] == 'positive'


def test_malformed_body_is_input_invalid():
    r = client.post('/predict/demand', json={'sales': [{'date': 'kemarin', 'product': 'Eggroll', 'qty': -1}]})
    assert r.status_code == 422
    assert r.json()['error']['code'] == 'INPUT_INVALID'


# ---------- Smart Summary numbers match the DS team's validated monthly recap

def load_transactions():
    with open(ROOT / 'data-science' / 'dataset' / 'transaksi_bersih.csv', encoding='utf-8') as f:
        for r in csv.DictReader(f):
            yield {
                'date': date.fromisoformat(r['tanggal']),
                'type': 'income' if r['jenis'] == 'Pemasukan' else 'expense',
                'category': r['kategori'],
                'product': r['produk'] or None,
                'qty': float(r['qty']) if r['qty'] else None,
                'amount': float(r['nominal']),
                'channel': r['channel'] or None,
            }


def test_metrics_match_agregat_bulanan():
    by_month = {}
    for t in load_transactions():
        by_month.setdefault(t['date'].strftime('%Y-%m'), []).append(t)
    with open(ROOT / 'data-science' / 'dataset' / 'agregat_bulanan.csv', encoding='utf-8') as f:
        recap = list(csv.DictReader(f))
    assert len(recap) == 22
    for row in recap:
        m = summary.compute_metrics(row['periode'], by_month[row['periode']])
        assert m['total_income'] == float(row['total_pemasukan'])
        assert m['total_expense'] == float(row['total_pengeluaran'])
        assert m['profit'] == float(row['laba_rugi'])
        assert m['sales_transactions'] == int(row['jumlah_transaksi_penjualan'])
        assert abs(m['profit_margin_pct'] - float(row['profit_margin_persen'])) < 0.01


def month_payload(period='2026-10'):
    return {'period': period, 'transactions': [
        {**t, 'date': t['date'].isoformat()} for t in load_transactions() if t['date'].strftime('%Y-%m') == period
    ]}


# ---------- Gemini failures give a clear code and still return the numbers

def test_summary_without_key(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    r = client.post('/summary', json=month_payload())
    assert r.status_code == 503
    assert r.json()['error']['code'] == 'GENAI_NOT_CONFIGURED'
    assert r.json()['metrics']['total_income'] > 0


def test_summary_ok(monkeypatch):
    monkeypatch.setattr(main, 'ask_gemini', lambda metrics: ('Oktober untung.', 'fake-model'))
    r = client.post('/summary', json=month_payload())
    assert r.status_code == 200
    assert r.json()['summary'] == 'Oktober untung.'


def test_summary_empty_month_skips_gemini(monkeypatch):
    monkeypatch.setattr(main, 'ask_gemini', lambda metrics: pytest.fail('Gemini must not be called'))
    r = client.post('/summary', json={'period': '2030-01', 'transactions': []})
    assert r.status_code == 200


# ---------- /summary only answers logged-in users once SUPABASE_URL is set

def test_summary_requires_token(monkeypatch):
    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setattr(main, 'ask_gemini', lambda metrics: pytest.fail('Gemini must not be called'))
    r = client.post('/summary', json=month_payload())
    assert r.status_code == 401
    assert r.json()['error']['code'] == 'AUTH_REQUIRED'


def test_summary_rejects_bad_token(monkeypatch):
    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setattr(main, 'ask_gemini', lambda metrics: pytest.fail('Gemini must not be called'))

    def supabase_says_no(req, timeout):
        assert req.full_url == 'https://example.supabase.co/auth/v1/user'
        raise urllib.error.HTTPError(req.full_url, 401, 'bad jwt', {}, io.BytesIO())

    monkeypatch.setattr(main.urllib.request, 'urlopen', supabase_says_no)
    r = client.post('/summary', json=month_payload(), headers={'Authorization': 'Bearer forged'})
    assert r.status_code == 401


def test_summary_accepts_valid_token(monkeypatch):
    monkeypatch.setenv('SUPABASE_URL', 'https://example.supabase.co')
    monkeypatch.setattr(main, 'ask_gemini', lambda metrics: ('Oktober untung.', 'fake-model'))
    seen = {}

    def supabase_says_yes(req, timeout):
        seen['auth'] = req.get_header('Authorization')
        return io.BytesIO(b'{"id": "u1"}')

    monkeypatch.setattr(main.urllib.request, 'urlopen', supabase_says_yes)
    r = client.post('/summary', json=month_payload(), headers={'Authorization': 'Bearer good'})
    assert r.status_code == 200
    assert seen['auth'] == 'Bearer good'


@pytest.mark.parametrize('exc,code', [
    (urllib.error.HTTPError('u', 429, 'quota', {}, io.BytesIO()), 'GENAI_QUOTA'),
    (urllib.error.HTTPError('u', 500, 'boom', {}, io.BytesIO()), 'GENAI_FAILED'),
    (urllib.error.URLError(socket.timeout('timed out')), 'GENAI_TIMEOUT'),
    (TimeoutError(), 'GENAI_TIMEOUT'),
])
def test_gemini_errors_are_mapped(monkeypatch, exc, code):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')

    def fail(*args, **kwargs):
        raise exc

    monkeypatch.setattr(summary.urllib.request, 'urlopen', fail)
    with pytest.raises(summary.GenAIError) as info:
        summary.ask_gemini({'period': '2026-10'})
    assert info.value.code == code
