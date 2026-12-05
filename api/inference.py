"""Runs the two exported models (public/model/*) with numpy.

The notebooks export each model as TF.js layers-model files (model.json + weights .bin).
Both models are small stacks of Dense/Embedding layers, so the forward pass is done here
with numpy instead of loading TensorFlow (~600 MB) on the server. test_api.py checks the
results against the predictions Python/Keras wrote to src/utils/*.fixture.json.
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
    """Forward pass for a Sequential model saved by ml_utils.save_tfjs_layers_model."""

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
            if kind in ('InputLayer', 'Dropout'):  # dropout is off at inference
                continue
            if kind == 'Dense':
                kernel, bias, act = weights[f'{name}/kernel'], weights[f'{name}/bias'], ACTIVATIONS[cfg['activation']]
                self.steps.append(lambda x, k=kernel, b=bias, a=act: a(x @ k + b))
            elif kind == 'Embedding':
                table = weights[f'{name}/embeddings']
                self.steps.append(lambda x, t=table: t[x])
            elif kind == 'GlobalAveragePooling1D':
                self.steps.append(lambda x: x.mean(axis=1))
            else:
                raise ValueError(f'{model_dir}: layer {kind} is not supported')

    def predict(self, x):
        for step in self.steps:
            x = step(x)
        return x


# ---------- demand forecast (mirrors build_X in ml/modelling.ipynb and src/utils/demandForecast.js)

def daily_totals(sales):
    """sales: iterable of {date, product, qty} -> {'YYYY-MM-DD|product': units}."""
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


def forecast(model, sales, day: date):
    totals = daily_totals(sales)
    pred = model.predict(demand_features(model.meta, totals, day)).ravel()
    return totals, pred


# ---------- sentiment (mirrors tokenize/encode in ml/sentimen.ipynb and src/utils/sentiment.js)

MAX_REVIEW_CHARS = 1000


def tokenize(text):
    return re.sub(r'[^a-z0-9]+', ' ', text.lower()).split()


def review_error(text):
    """Same rules and codes as validateReview in src/utils/sentiment.js."""
    if not text.strip():
        return 'INPUT_EMPTY'
    if len(text) > MAX_REVIEW_CHARS:
        return 'INPUT_TOO_LONG'
    if len(tokenize(text)) < 2:
        return 'INPUT_TOO_SHORT'
    return None


def join_negations(words, negators):
    """Glues each negation word to the next word ("tidak enak" -> "tidak_enak"), like the notebook."""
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
