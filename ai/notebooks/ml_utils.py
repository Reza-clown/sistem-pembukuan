"""proses helper oleh modelling.ipynb dan sentimen.ipynb"""
import json
import os
import re


def tfjs_weight_name(layer, weight):
    """'bidirectional/forward_gru/gru_cell/kernel:0' -> 'bidirectional/forward_gru/kernel' (nama yang dicari TF.js)"""
    parts = weight.name.split(':')[0].split('/')
    return '/'.join([layer.name] + [p for p in parts[1:-1] if not p.endswith('_cell')] + [parts[-1]])


def save_tfjs_layers_model(model, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    weights = [(tfjs_weight_name(layer, w), w.numpy().astype('<f4'))
               for layer in model.layers for w in layer.weights]
    names = [n for n, _ in weights]
    assert len(set(names)) == len(names), f'nama bobot dobel: {names}'
    with open(f'{out_dir}/group1-shard1of1.bin', 'wb') as f:
        for _, arr in weights:
            f.write(arr.tobytes())
    manifest = [{'paths': ['group1-shard1of1.bin'],
                 'weights': [{'name': n, 'shape': list(a.shape), 'dtype': 'float32'} for n, a in weights]}]
    with open(f'{out_dir}/model.json', 'w') as f:
        json.dump({'format': 'layers-model', 'generatedBy': 'ml_utils.save_tfjs_layers_model',
                   'modelTopology': json.loads(model.to_json()), 'weightsManifest': manifest}, f)
    return [n for n, _ in weights]


README_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'README.md')


def update_readme_block(name, markdown, path=README_PATH):
    """ganti teks antara <!-- {name}:start --> dan <!-- {name}:end --> di README"""
    with open(path, encoding='utf-8') as f:
        text = f.read()
    start, end = f'<!-- {name}:start -->', f'<!-- {name}:end -->'
    pattern = re.compile(re.escape(start) + r'.*?' + re.escape(end), re.S)
    if not pattern.search(text):
        raise ValueError(f'README tidak ada blok {start} ... {end}')
    text = pattern.sub(lambda _: f'{start}\n{markdown.strip()}\n{end}', text)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)
