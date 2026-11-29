"""
Розділ «Схема фасаду»: креслення фасаду макета, поділене на сектори A1–C3.

- A — верхній ряд, C — нижній; 1–3 — колонки зліва направо (як ArUco-мітки ID 0–8).
- Колір сектора — за кількістю ПІДТВЕРДЖЕНИХ тріщин: зелений 0, жовтий 1–2, червоний 3+.
- Вибери сектор під схемою — з'явиться список його знахідок.
Ця сама схема потрапляє в PDF-звіт.
"""
import streamlit as st

from core import analysis, config, db, stats
from ui import style

# Розміри креслення (в умовних одиницях SVG)
W, H = 720, 500          # усе полотно
X0, Y0 = 70, 100         # лівий верхній кут фасаду
FW, FH = 600, 360        # ширина і висота фасаду
CW, CH = FW / 3, FH / 3  # розмір одного сектора


def _tint(hex_color, alpha):
    """Світлий відтінок кольору (для заливки сектора)."""
    r, g, b = (int(hex_color[i:i + 2], 16) for i in (1, 3, 5))
    mix = lambda c: round(255 - (255 - c) * alpha)
    return f"#{mix(r):02X}{mix(g):02X}{mix(b):02X}"


def facade_svg(by_sector, selected):
    ink, muted, line = style.INK, style.MUTED, style.LINE
    parts = [f'<svg viewBox="0 0 {W} {H}" xmlns="http://www.w3.org/2000/svg" '
             f'style="width:100%;max-width:640px;height:auto;display:block;margin:0 auto;font-family:Montserrat,sans-serif">']

    # Чайки над дахом — просто для настрою (дрон же «Чайка»)
    for gx, gy, gw in ((X0 + FW - 215, Y0 - 58, 44), (X0 + FW - 160, Y0 - 66, 30)):
        k = gw / 48   # той самий малюнок, що й style.gull(), лише зменшений
        parts.append(f'<path transform="translate({gx} {gy}) scale({k:.3f})" '
                     f'd="M2 11 Q 13 -1 24 14 Q 35 -1 46 11" fill="none" stroke="{muted}" '
                     f'stroke-width="{2.4 / k:.2f}" stroke-linecap="round" stroke-linejoin="round"/>')
    # Дах і парапет
    parts.append(f'<rect x="{X0 - 12}" y="{Y0 - 26}" width="{FW + 24}" height="26" '
                 f'fill="#E4EAF2" stroke="{ink}" stroke-width="1.5"/>')
    # Чайка-талісман сидить на даху (лапи — на парапеті)
    gw = 66
    parts.append(style.mascot_in_svg(X0 + 6, Y0 - 26 - gw * 120 / 130 * 0.91, gw))
    # Цоколь і земля
    parts.append(f'<rect x="{X0 - 6}" y="{Y0 + FH}" width="{FW + 12}" height="16" '
                 f'fill="#C9D3DF" stroke="{ink}" stroke-width="1.5"/>')
    parts.append(f'<line x1="20" y1="{Y0 + FH + 16}" x2="{W - 20}" y2="{Y0 + FH + 16}" '
                 f'stroke="{ink}" stroke-width="2"/>')
    for i in range(14):   # штрихування землі
        x = 30 + i * 49
        parts.append(f'<line x1="{x}" y1="{Y0 + FH + 16}" x2="{x - 12}" y2="{Y0 + FH + 28}" '
                     f'stroke="{muted}" stroke-width="1"/>')

    # Сектори
    for i, name in enumerate(config.SECTOR_NAMES):
        r, c = divmod(i, 3)
        x, y = X0 + c * CW, Y0 + r * CH
        s = by_sector[name]
        color = s["color"]
        fill = _tint(color, 0.28) if s["confirmed"] else "#FFFFFF"
        parts.append(f'<rect x="{x}" y="{y}" width="{CW}" height="{CH}" fill="{fill}" '
                     f'stroke="{line}" stroke-width="1"/>')
        # Вікна — ледь помітно, щоб було схоже на фасад
        for wx in (x + CW * 0.22, x + CW * 0.58):
            parts.append(f'<rect x="{wx:.1f}" y="{y + CH * 0.56:.1f}" width="{CW * 0.2:.1f}" '
                         f'height="{CH * 0.34:.1f}" fill="none" stroke="#D5DDE8" stroke-width="1"/>')
        # Кольорова смужка статусу зверху сектора
        parts.append(f'<rect x="{x + 1}" y="{y + 1}" width="{CW - 2}" height="5" fill="{color}"/>')
        parts.append(f'<text x="{x + 14}" y="{y + 34}" font-size="22" font-weight="800" '
                     f'fill="{ink}">{name}</text>')
        parts.append(f'<text x="{x + 14}" y="{y + 54}" font-size="12" fill="{muted}">'
                     f'підтв. {s["confirmed"]} · знімків {s["images"]}</text>')
        if s["pending"]:
            parts.append(f'<text x="{x + CW - 12}" y="{y + 34}" font-size="12" text-anchor="end" '
                         f'fill="#B07800">не перевір. {s["pending"]}</text>')

    # Контур фасаду і межі поверхів (поверх секторів)
    parts.append(f'<rect x="{X0}" y="{Y0}" width="{FW}" height="{FH}" fill="none" '
                 f'stroke="{ink}" stroke-width="2"/>')

    # Вибраний сектор — синя рамка
    if selected in config.SECTOR_NAMES:
        r, c = divmod(config.SECTOR_NAMES.index(selected), 3)
        parts.append(f'<rect x="{X0 + c * CW + 2}" y="{Y0 + r * CH + 2}" width="{CW - 4}" '
                     f'height="{CH - 4}" fill="none" stroke="{style.BLUE}" stroke-width="4"/>')

    # Підписи рядів і колонок
    for c in range(3):
        parts.append(f'<text x="{X0 + c * CW + CW / 2}" y="{Y0 - 36}" font-size="13" '
                     f'text-anchor="middle" font-weight="700" fill="{muted}">{c + 1}</text>')
    for r, letter in enumerate("ABC"):
        parts.append(f'<text x="{X0 - 30}" y="{Y0 + r * CH + CH / 2 + 5}" font-size="13" '
                     f'text-anchor="middle" font-weight="700" fill="{muted}">{letter}</text>')
    parts.append("</svg>")
    return "".join(parts)


def render():
    st.subheader("Схема фасаду")
    st.caption("Фасад макета поділено на 9 секторів (як ArUco-мітки: ID 0–8 = A1…C3). "
               "Колір — за кількістю підтверджених тріщин.")
    survey_id = db.get_active_survey_id()
    by_sector = stats.by_sector(survey_id)
    selected = st.session_state.get("facade_sector")

    with st.container(border=True):
        style.html(facade_svg(by_sector, selected))
        style.html(style.pill("0 підтверджених", stats.GREEN) + style.pill("1–2", stats.YELLOW)
                   + style.pill("3 і більше", stats.RED))

    sel = st.pills("Сектор", config.SECTOR_NAMES, key="facade_sector",
                   help="Вибери сектор, щоб побачити його знахідки.")
    if sel:
        sector_findings(sel, by_sector[sel])
    else:
        st.caption("Вибери сектор, щоб побачити його знахідки.")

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
