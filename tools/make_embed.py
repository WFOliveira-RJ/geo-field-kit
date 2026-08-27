#!/usr/bin/env python3
"""Gera web-demo/data.js — fallback de dados embutidos.

Garante que a demo NUNCA abra vazia: se fetch falhar (ex.: aberta via file://)
e não houver região no IndexedDB, o app usa window.DADOS_EMBUTIDOS.
Rodar sempre que base-cartografica.json / nascentes.json / ceps.json mudarem.
"""
import json
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent / "web-demo"

dados = {
    "base": json.loads((WEB / "base-cartografica.json").read_text(encoding="utf-8")),
    "pontos": json.loads((WEB / "nascentes.json").read_text(encoding="utf-8")),
    "ceps": json.loads((WEB / "ceps.json").read_text(encoding="utf-8")),
}
js = "window.DADOS_EMBUTIDOS=" + json.dumps(dados, ensure_ascii=False, separators=(",", ":")) + ";\n"
(WEB / "data.js").write_text(js, encoding="utf-8")
print(f"data.js: {len(js)/1024:.1f} KB")
