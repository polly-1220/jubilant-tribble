"""
Python-«місток» до JavaScript-частин застосунку (папка ui/js_components).

Streamlit показує сторінку ui/js_components/index.html у віконці і передає їй дані.
JavaScript малює і, якщо треба, повертає відповідь у Python (наприклад, вибраний сектор).
"""
import base64
from pathlib import Path

import cv2

import streamlit.components.v1 as components

from core import analysis
from ui import style

_component = components.declare_component(
    "rebuild_js", path=str(Path(__file__).parent / "js_components"))


def facade(stats, selected, key="facade_js"):
    """
    Інтерактивна схема фасаду (facade.js).
    stats — словник сектор -> {confirmed, pending, rejected, images, color}.
    Повертає назву сектора, на який клікнули, або None.
    """
    colors = {"ink": style.INK, "muted": style.MUTED, "line": style.LINE, "blue": style.BLUE}
    value = _component(kind="facade", stats=stats, selected=selected, colors=colors,
                       mascot=style.mascot_svg(), key=key, default=None)
    if value is None:
        return selected
    return value.get("sector")


def horizon(roll, pitch, stable, key="horizon_js"):
    """Живий прилад нахилу дрона (horizon.js)."""
    _component(kind="horizon", roll=roll, pitch=pitch, stable=stable, key=key, default=None)


def hero(title_plain, title_color, subtitle, tag_text, key="hero_js"):
    """Банер угорі сторінки з чайкою-талісманом (hero.js + hero.css)."""
    _component(kind="hero", title_plain=title_plain, title_color=title_color,
               subtitle=subtitle, tag=tag_text, mascot=style.mascot_svg(), gull=style.gull(),
               arrow=style.ARROW_SVG, spark=style.SPARK_SVG, phrases=style.GULL_PHRASES,
               key=key, default=None)


def charts(t, series, threshold, key="charts_js"):
    """Живі графіки кутів і гіроскопа за останні 10 секунд (charts.js)."""
    _component(kind="charts", t=t, threshold=threshold, key=key, default=None, **series)


def _crop_data_url(cap_id, finding):
    """Фрагмент фото навколо знахідки як картинка data:image/jpeg (щоб JS міг її показати)."""
    rgb = analysis.crop_finding(cap_id, finding)
    ok, jpg = cv2.imencode(".jpg", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 85])
    return "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode() if ok else ""


def findings(cap_id, items, note, key):
    """
    Картки знахідок з кнопками і коментарем (findings.js).
    Повертає останню дію людини: {"id", "action": "status"/"comment", "n", "status"/"comment"}.
    """
    data = [{"n": f["n"], "status": f["status"], "confidence": float(f["confidence"]),
             "length_px": float(f["length_px"]), "area_px": int(f["area_px"]),
             "comment": f["comment"] or "", "crop": _crop_data_url(cap_id, f)} for f in items]
    return _component(kind="findings", findings=data, note=note, key=key, default=None)
