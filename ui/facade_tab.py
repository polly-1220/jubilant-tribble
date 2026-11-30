"""
Розділ «Схема фасаду»: креслення фасаду макета, поділене на сектори A1–C3.

- A — верхній ряд, C — нижній; 1–3 — колонки зліва направо (як ArUco-мітки ID 0–8).
- Колір сектора — за кількістю ПІДТВЕРДЖЕНИХ тріщин: зелений 0, жовтий 1–2, червоний 3+.
- Клікни на сектор на схемі — з'явиться список його знахідок.
- Сама схема — на JavaScript: ui/js_components/facade.js.
Ця сама схема потрапляє в PDF-звіт.
"""
import streamlit as st

from core import analysis, config, db, stats
from ui import js, style

def render():
    st.subheader("Схема фасаду")
    st.caption("Фасад макета поділено на 9 секторів (як ArUco-мітки: ID 0–8 = A1…C3). "
               "Колір — за кількістю підтверджених тріщин.")
    survey_id = db.get_active_survey_id()
    by_sector = stats.by_sector(survey_id)

    # Сама схема намальована на JavaScript (ui/js_components/facade.js):
    # наведення мишки, підказка і клік по сектору працюють прямо в браузері
    sector_stats = {name: {k: by_sector[name][k] for k in
                           ("confirmed", "pending", "rejected", "images", "color")}
                    for name in config.SECTOR_NAMES}
    with st.container(border=True):
        sel = js.facade(sector_stats, st.session_state.get("facade_sector"))
        style.html(style.pill("0 підтверджених", stats.GREEN) + style.pill("1–2", stats.YELLOW)
                   + style.pill("3 і більше", stats.RED))
    st.session_state["facade_sector"] = sel

    if sel:
        sector_findings(sel, by_sector[sel])

    no_sector = by_sector[None]["images"]
    if no_sector:
        st.caption(f"Знімків без сектора: {no_sector}. Сектор можна вибрати вручну в розділі «Зйомка».")


def sector_findings(name, s):
    st.markdown(f"#### Сектор {name}")
    style.html(style.pill(f"знімків: {s['images']}", style.BLUE)
               + style.status_pill(stats.CONFIRMED, s["confirmed"])
               + style.status_pill(stats.PENDING, s["pending"])
               + style.status_pill(stats.REJECTED, s["rejected"])
               + style.pill(f"рівень: {stats.sector_level(s['confirmed'])}", s["color"]))
    if not s["findings"]:
        st.caption("Знахідок у цьому секторі немає.")
        return
    order = {stats.CONFIRMED: 0, stats.PENDING: 1, stats.REJECTED: 2}
    items = sorted(s["findings"], key=lambda f: (order[f["status"]], f["image_time"], f["n"]))
    cols = st.columns(3)
    for i, f in enumerate(items):
        with cols[i % 3], st.container(border=True):
            st.image(analysis.crop_finding(f["image_id"], f), width="stretch")
            style.html(f"<b>№{f['n']}</b> &nbsp;" + style.status_pill(f["status"]))
            st.caption(f"Знімок {f['image_time'].replace('T', ' ')} · впевненість "
                       f"{f['confidence']:.2f} (впевненість моделі, не оцінка небезпеки)")
            if f["comment"]:
                st.caption(f"Коментар: {f['comment']}")
    st.caption("Змінити рішення можна в розділі «AI-аналіз».")
