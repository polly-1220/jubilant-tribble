"""
Дизайн застосунку: строгий інженерний стиль у синіх тонах (як дрон «Чайка»).
Тонкі рамки, м'які тіні, один шрифт Montserrat, без жартів і зайвих прикрас.

Основні кольори і шрифт — у .streamlit/config.toml, а тут — додаткові стилі (CSS)
і маленькі функції, які повертають шматочки HTML.
"""
import streamlit as st

INK = "#0F2A4A"      # темно-синій: заголовки, основний текст
BLUE = "#1E6BFF"     # головний колір
LINE = "#D3DDEA"     # тонкі рамки
MUTED = "#5E7391"    # другорядний текст
NAVY = "#0B2140"     # фон банера

# Кольори статусів (однакові по всьому застосунку)
STATUS_COLORS = {"очікує": "#FFC83D", "підтверджено": "#FF4D6D", "відхилено": "#B4BFCC"}

CSS = f"""
<style>
/* ---------- Фон ---------- */
.stApp {{ background: #F4F7FB; }}
[data-testid="stSidebar"] {{ background: #EAF0F8; border-right: 1px solid {LINE}; }}
[data-testid="stHeader"] {{ background: transparent; }}

/* ---------- Кнопки ---------- */
.stButton > button, .stDownloadButton > button {{
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 42, 74, .08);
}}

/* ---------- Картки, метрики, розгортки ---------- */
[data-testid="stMetric"] {{
  background: #FFFFFF;
  border: 1px solid {LINE};
  border-radius: 10px;
  padding: 10px 16px;
  box-shadow: 0 1px 3px rgba(15, 42, 74, .06);
}}
[data-testid="stMetricValue"] {{ font-weight: 700; font-variant-numeric: tabular-nums; }}
[data-testid="stExpander"] details {{ background: #FFFFFF; border-radius: 10px; }}
[data-testid="stImage"] img {{ border-radius: 8px; }}

/* ---------- Заголовок-банер ---------- */
.rb-hero {{
  position: relative;
  padding: 22px 26px 20px;
  margin: 4px 0 14px;
  border-radius: 12px;
  background: linear-gradient(115deg, {NAVY} 0%, #123A6B 60%, #1C4F8F 100%);
  color: #FFFFFF;
  overflow: hidden;
}}
/* ледь помітна «креслярська» сітка на банері */
.rb-hero::before {{
  content: ""; position: absolute; inset: 0; opacity: .12;
  background-image:
    linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px);
  background-size: 28px 28px;
}}
.rb-hero > * {{ position: relative; }}
.rb-hero h1 {{
  font-weight: 800;
  font-size: clamp(1.8rem, 4vw, 2.6rem);
  line-height: 1.1;
  margin: 0;
  padding: 0;
  letter-spacing: -0.02em;
  color: #FFFFFF;
}}
.rb-hero h1 span {{ color: #7FB2FF; }}
.rb-hero p {{ margin: 6px 0 0; font-size: 1rem; color: #C9D8EE; max-width: 640px; }}
.rb-tag {{
  display: inline-block; margin-bottom: 10px;
  font-size: .72rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase;
  padding: 3px 10px; border-radius: 4px;
  border: 1px solid rgba(255,255,255,.35); color: #DCE8FA;
}}

/* ---------- Позначки статусів ---------- */
.rb-pill {{
  display: inline-flex; align-items: center; gap: 6px;
  padding: 2px 10px; margin: 2px 4px 2px 0;
  border: 1px solid {LINE}; border-radius: 6px;
  background: #FFFFFF; font-size: .84rem; font-weight: 600; color: {INK};
}}
.rb-dot {{ display: inline-block; width: 8px; height: 8px; border-radius: 50%; flex: none; }}

/* ---------- Великий індикатор стабільності ---------- */
.rb-status {{
  border: 1px solid {LINE};
  border-left-width: 6px;
  border-radius: 10px;
  padding: 14px 20px 12px;
  background: #FFFFFF;
  color: {INK};
}}
.rb-status b {{
  display: block;
  font-weight: 800;
  font-size: clamp(1.4rem, 3.4vw, 2.1rem); letter-spacing: .02em;
  font-variant-numeric: tabular-nums;
}}
.rb-status small {{ font-size: .92rem; color: {MUTED}; }}

/* ---------- Порожній стан ---------- */
.rb-empty {{
  border: 1px dashed #B7C6DA; border-radius: 10px; padding: 18px;
  text-align: center; color: {MUTED}; background: #FFFFFF;
}}

.rb-footer {{ font-size: .78rem; color: {MUTED}; margin-top: 8px; display: flex; align-items: center; gap: 6px; }}

/* ---------- Чайки (бо дрон називається «Чайка») ---------- */
.rb-gull {{ display: inline-block; vertical-align: middle; flex: none; }}
.rb-gull path {{ fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }}
.rb-hero .rb-flock {{ position: absolute; right: 28px; top: 18px; width: 260px; height: 120px; color: #D6E5FB; pointer-events: none; }}
.rb-flock .rb-gull {{ position: absolute; animation: rb-glide 9s ease-in-out infinite; }}
.rb-flock .rb-gull svg {{ animation: rb-flap 1.4s ease-in-out infinite; transform-origin: 50% 60%; }}
.rb-flock .g1 {{ left: 10px; top: 46px; width: 70px; }}
.rb-flock .g2 {{ left: 110px; top: 10px; width: 48px; animation-delay: -3s; opacity: .8; }}
.rb-flock .g2 svg {{ animation-delay: -.5s; }}
.rb-flock .g3 {{ left: 190px; top: 60px; width: 34px; animation-delay: -6s; opacity: .6; }}
.rb-flock .g3 svg {{ animation-delay: -.9s; }}
@keyframes rb-glide {{ 0%, 100% {{ transform: translate(0, 0); }} 50% {{ transform: translate(-14px, -8px); }} }}
@keyframes rb-flap {{ 0%, 100% {{ transform: scaleY(1); }} 50% {{ transform: scaleY(.55); }} }}
@media (prefers-reduced-motion: reduce) {{ .rb-flock .rb-gull, .rb-flock .rb-gull svg {{ animation: none; }} }}
@media (max-width: 700px) {{ .rb-hero .rb-flock {{ display: none; }} }}
.rb-empty .rb-gull {{ display: block; margin: 0 auto 6px; width: 34px; color: #9DB0C8; }}

/* ---------- Картки-лічильники (AI-аналіз) ---------- */
.rb-stats {{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 4px 0 8px; }}
@media (max-width: 760px) {{ .rb-stats {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }} }}
.rb-stat {{
  background: #FFFFFF; border: 1px solid {LINE}; border-top: 4px solid var(--c);
  border-radius: 10px; padding: 10px 14px 12px;
}}
.rb-stat .lbl {{ font-size: .78rem; font-weight: 600; color: {MUTED}; text-transform: uppercase; letter-spacing: .05em; }}
.rb-stat .val {{ font-size: 1.9rem; font-weight: 800; color: {INK}; line-height: 1.2; font-variant-numeric: tabular-nums; }}
.rb-stat .val small {{ font-size: 1rem; font-weight: 600; color: {MUTED}; }}

/* ---------- Таблиця «назва — значення» ---------- */
.rb-kv {{
  display: grid; grid-template-columns: auto 1fr; gap: 6px 14px;
  background: #FFFFFF; border: 1px solid {LINE}; border-radius: 10px; padding: 12px 16px;
  font-size: .9rem; margin-bottom: 10px;
}}
.rb-kv dt {{ color: {MUTED}; font-weight: 600; }}
.rb-kv dd {{ margin: 0; color: {INK}; }}

/* ---------- Смужка впевненості ---------- */
.rb-meter {{ display: flex; align-items: center; gap: 10px; margin: 6px 0 2px; }}
.rb-meter .bar {{ flex: 1; height: 8px; background: #E4EBF4; border-radius: 4px; overflow: hidden; }}
.rb-meter .bar i {{ display: block; height: 100%; background: {BLUE}; border-radius: 4px; }}
.rb-meter b {{ font-variant-numeric: tabular-nums; min-width: 2.6em; text-align: right; }}
.rb-note {{ font-size: .78rem; color: {MUTED}; }}
.rb-card-title {{ display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 1.05rem; color: {INK}; }}
</style>
"""


def inject():
    """Підключає стилі на сторінку (викликати один раз на початку app.py)."""
    st.markdown(CSS, unsafe_allow_html=True)


def gull(width="100%"):
    """Чайка: дві вигнуті лінії-крила (SVG). Колір — як у тексту навколо."""
    return (f'<svg viewBox="0 0 48 20" width="{width}" xmlns="http://www.w3.org/2000/svg">'
            '<path d="M2 11 Q 13 -1 24 14 Q 35 -1 46 11"/></svg>')


def hero(title_plain, title_color, subtitle, tag_text):
    """Банер угорі сторінки."""
    st.markdown(
        f"""<div class="rb-hero">
        <div class="rb-flock"><span class="rb-gull g1">{gull()}</span>
        <span class="rb-gull g2">{gull()}</span><span class="rb-gull g3">{gull()}</span></div>
        <span class="rb-tag">{tag_text}</span>
        <h1>{title_plain}<span>{title_color}</span></h1>
        <p>{subtitle}</p></div>""",
        unsafe_allow_html=True,
    )


def dot(color):
    return f'<span class="rb-dot" style="background:{color}"></span>'


def pill(text, color):
    """Позначка: кольорова крапка + текст."""
    return f'<span class="rb-pill">{dot(color)}{text}</span>'


def status_pill(status, count=None):
    label = status if count is None else f"{status}: {count}"
    return pill(label, STATUS_COLORS[status])


def html(s):
    st.markdown(s, unsafe_allow_html=True)


def empty(text):
    html(f'<div class="rb-empty"><span class="rb-gull">{gull()}</span>{text}</div>')


def stats_row(cards):
    """Ряд карток-лічильників. cards — список (назва, значення, колір)."""
    html('<div class="rb-stats">' + "".join(
        f'<div class="rb-stat" style="--c:{color}"><div class="lbl">{label}</div>'
        f'<div class="val">{value}</div></div>' for label, value, color in cards) + "</div>")


def kv(rows):
    """Акуратна табличка «назва — значення». rows — список пар (назва, значення)."""
    html('<dl class="rb-kv">' + "".join(f"<dt>{k}</dt><dd>{v}</dd>" for k, v in rows) + "</dl>")


def meter(value, note=""):
    """Смужка від 0 до 1 (наприклад, впевненість моделі) з числом праворуч."""
    pct = max(0.0, min(1.0, float(value))) * 100
    html(f'<div class="rb-meter"><div class="bar"><i style="width:{pct:.0f}%"></i></div>'
         f'<b>{value:.2f}</b></div>' + (f'<div class="rb-note">{note}</div>' if note else ""))
