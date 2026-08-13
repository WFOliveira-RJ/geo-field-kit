#!/usr/bin/env python3
"""Gera a base sintética de CEPs com DISPERSÃO medida (web-demo/ceps.json).

Espelha o padrão do ADR-002: cada CEP carrega centroide + dispersao_km, e a UI
decide — CEP confiável vira pin rotulado; CEP geral de município vira aviso.
Determinístico (seed 2026). CEPs 100% fictícios (prefixo 27540, região fictícia).
"""
import json
import random
from pathlib import Path

random.seed(2026)
WEB = Path(__file__).resolve().parent.parent / "web-demo"

# bbox aproximado da reserva fictícia
LAT0, LAT1 = -22.52, -22.28
LNG0, LNG1 = -44.95, -44.65

ceps = []
# 1 CEP "geral do município": dispersão enorme — NUNCA vira pin (o caso do ADR-002)
ceps.append({"cep": "27540000", "lat": -22.400000, "lng": -44.800000,
             "dispersao_km": 182.4, "n": 40312})
# 13 CEPs "confiáveis" espalhados pela reserva
for i in range(1, 14):
    ceps.append({
        "cep": f"27540{i:03d}",
        "lat": round(random.uniform(LAT0, LAT1), 6),
        "lng": round(random.uniform(LNG0, LNG1), 6),
        "dispersao_km": round(random.uniform(0.12, 1.8), 2),
        "n": random.randint(18, 900),
    })

(WEB / "ceps.json").write_text(json.dumps(ceps, ensure_ascii=False), encoding="utf-8")
print(f"{len(ceps)} CEPs → web-demo/ceps.json (1 geral de município, 13 confiáveis)")
