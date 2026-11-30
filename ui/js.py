"""
Python-«місток» до JavaScript-частин застосунку (папка ui/js_components).

Streamlit показує сторінку ui/js_components/index.html у віконці і передає їй дані.
JavaScript малює і, якщо треба, повертає відповідь у Python (наприклад, вибраний сектор).
"""
from pathlib import Path

import streamlit.components.v1 as components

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
