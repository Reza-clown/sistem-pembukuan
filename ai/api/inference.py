"""Menjalankan dua model hasil ekspor (public/model/*) pakai numpy.

Notebook menyimpan tiap model dalam format TF.js layers-model (model.json + file bobot .bin).
Isinya cuma layer kecil (Embedding, Dense, Bidirectional GRU/LSTM), sehingga forward pass-nya dihitung langsung
dengan numpy, tanpa perlu memuat TensorFlow (~600 MB) di server. test_api.py mencocokkan
hasilnya dengan prediksi Python/Keras yang disimpan di src/utils/*.fixture.json.
"""
import json
import math
import re
from datetime import date, timedelta
from pathlib import Path

import numpy as np

ACTIVATIONS = {
    'linear': lambda x: x,
    'relu': lambda x: np.maximum(x, 0),
    'softplus': lambda x: np.logaddexp(0, x),
    'softmax': lambda x: (e := np.exp(x - x.max(axis=-1, keepdims=True))) / e.sum(axis=-1, keepdims=True),
}


class LayersModel:
    """Forward pass untuk model Sequential yang disimpan lewat ml_utils.save_tfjs_layers_model."""

    def __init__(self, model_dir):
        model_dir = Path(model_dir)
        spec = json.loads((model_dir / 'model.json').read_text())
        self.meta = json.loads((model_dir / 'meta.json').read_text())

        manifest = spec['weightsManifest'][0]
        buf = np.fromfile(model_dir / manifest['paths'][0], dtype='<f4')
        weights, offset = {}, 0
        for w in manifest['weights']:
            size = math.prod(w['shape'])
            weights[w['name']] = buf[offset:offset + size].reshape(w['shape'])
            offset += size
        if offset != buf.size:
            raise ValueError(f'{model_dir}: weights file size does not match manifest')

        self.steps = []
        for layer in spec['modelTopology']['config']['layers']:
            kind, cfg = layer['class_name'], layer['config']
            name = cfg['name']
            if kind in ('InputLayer', 'Dropout'):  # dropout tidak aktif saat inferensi
                continue
            if kind == 'Dense':
                kernel, bias, act = weights[f'{name}/kernel'], weights[f'{name}/bias'], ACTIVATIONS[cfg['activation']]
                self.steps.append(lambda x, k=kernel, b=bias, a=act: a(x @ k + b))
            elif kind == 'Embedding':
                table, mask_zero = weights[f'{name}/embeddings'], cfg.get('mask_zero', False)
                self.steps.append(lambda x, t=table, mz=mask_zero: (t[x], x != 0) if mz else t[x])
            elif kind == 'GlobalAveragePooling1D':
                self.steps.append(lambda x: x.mean(axis=1))
            elif kind == 'Bidirectional' and cfg['merge_mode'] == 'concat':
                rnn = cfg['layer']['class_name']
                rcfg = cfg['layer']['config']
                if (rcfg['activation'], rcfg['recurrent_activation']) != ('tanh', 'sigmoid') or rcfg.get('reset_after'):
                    raise ValueError(f'{model_dir}: {rnn} needs tanh/sigmoid and reset_after=False (TF.js)')
                inner = rcfg['name']
                fw, bw = ([weights[f'{name}/{d}_{inner}/{w}'] for w in ('kernel', 'recurrent_kernel', 'bias')]
                          for d in ('forward', 'backward'))
                self.steps.append(lambda x, r=rnn, f=fw, b=bw: np.concatenate(
                    [rnn_last_state(r, *(x if isinstance(x, tuple) else (x, None)), *f),
                     rnn_last_state(r, *(x if isinstance(x, tuple) else (x, None)), *b, backwards=True)], axis=-1))
            else:
                raise ValueError(f'{model_dir}: layer {kind} is not supported')

    def predict(self, x):
        for step in self.steps:
            x = step(x)
        return x


def sigmoid(x):
    return 1 / (1 + np.exp(-x))


def rnn_last_state(kind, x, mask, kernel, recurrent, bias, backwards=False):
    """State akhir GRU (reset_after=False) / LSTM Keras; langkah yang di-mask (padding) membawa state lama."""
    n, steps, _ = x.shape
    units = recurrent.shape[0]
    h, c = np.zeros((n, units)), np.zeros((n, units))
    mask = np.ones((n, steps), bool) if mask is None else mask
    xw = x @ kernel + bias
    for t in (reversed(range(steps)) if backwards else range(steps)):
        if kind == 'GRU':
            xz, xr, xh = np.split(xw[:, t], 3, axis=-1)
            uz, ur, uh = np.split(recurrent, 3, axis=-1)
            z, r = sigmoid(xz + h @ uz), sigmoid(xr + h @ ur)
            new_h, new_c = z * h + (1 - z) * np.tanh(xh + (r * h) @ uh), c
        elif kind == 'LSTM':
            i, f, g, o = np.split(xw[:, t] + h @ recurrent, 4, axis=-1)
            new_c = sigmoid(f) * c + sigmoid(i) * np.tanh(g)
            new_h = sigmoid(o) * np.tanh(new_c)
        else:
            raise ValueError(f'RNN {kind} is not supported')
        keep = mask[:, t:t + 1]
        h, c = np.where(keep, new_h, h), np.where(keep, new_c, c)
    return h


# ---------- prediksi penjualan (sama dengan build_X di ai/notebooks/modelling.ipynb dan src/utils/demandForecast.js)

def daily_totals(sales):
    """sales: daftar {date, product, qty} -> {'YYYY-MM-DD|produk': jumlah unit}."""
    totals = {}
    for s in sales:
        key = f"{s['date']}|{s['product'].strip().lower()}"
        totals[key] = totals.get(key, 0) + s['qty']
    return totals


def demand_features(meta, totals, day):
    def qty(days_ago, product):
        return totals.get(f'{(day - timedelta(days=days_ago)).isoformat()}|{product.lower()}', 0)

    rows = []
    n = len(meta['products'])
    season = [math.sin(2 * math.pi * day.month / 12), math.cos(2 * math.pi * day.month / 12)]
    for p, product in enumerate(meta['products']):
        roll7 = sum(qty(d, product) for d in range(1, 8)) / 7
        numeric = [(v - m) / s for v, m, s in zip(
            [qty(1, product), qty(7, product), qty(14, product), roll7], meta['mean'], meta['std'])]
        rows.append(numeric + list(np.eye(7)[day.weekday()]) + season + list(np.eye(n)[p]))
    return np.array(rows, dtype='float32')


def nb_quantile(mean, k, q):
    """n terkecil yang memenuhi P(X <= n) >= q, dengan X ~ binomial negatif (variansi = mean + mean^2 / k).

    Loop-nya sama dengan nbQuantile di src/utils/demandForecast.js; hasilnya sama dengan scipy nbinom(k, k / (k + mean)).ppf(q).
    """
    p = k / (k + mean)
    pmf = cdf = p ** k
    n = 0
    while cdf < q and n < 10_000:
        pmf *= (n + k) / (n + 1) * (1 - p)
        n += 1
        cdf += pmf
    return n


def forecast(model, sales, day: date):
    totals = daily_totals(sales)
    pred = model.predict(demand_features(model.meta, totals, day)).ravel()
    return totals, pred


# ---------- sentimen (sama dengan tokenize/encode di ai/notebooks/sentimen.ipynb dan src/utils/sentiment.js)

MAX_REVIEW_CHARS = 1000


def tokenize(text):
    return re.sub(r'[^a-z0-9]+', ' ', text.lower()).split()


def review_error(text):
    """Aturan dan kode error-nya sama dengan validateReview di src/utils/sentiment.js."""
    if not text.strip():
        return 'INPUT_EMPTY'
    if len(text) > MAX_REVIEW_CHARS:
        return 'INPUT_TOO_LONG'
    if len(tokenize(text)) < 2:
        return 'INPUT_TOO_SHORT'
    return None


def join_negations(words, negators):
    """Menyambung kata negasi dengan kata sesudahnya ("tidak enak" -> "tidak_enak"), sama seperti di notebook."""
    out = []
    for w in words:
        if out and out[-1] in negators:
            out[-1] += '_' + w
        else:
            out.append(w)
    return out


def encode_review(meta, word_index, text):
    words = join_negations(tokenize(text), set(meta.get('negators', [])))
    ids = [word_index.get(w, 1) for w in words][:meta['maxLen']]
    unknown_ratio = ids.count(1) / len(ids) if ids else 1.0
    return ids + [0] * (meta['maxLen'] - len(ids)), unknown_ratio
