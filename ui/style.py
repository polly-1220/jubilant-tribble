"""
Дизайн застосунку: строгий інженерний стиль у синіх тонах (як дрон «Чайка»).
Тонкі рамки, м'які тіні, один шрифт Manrope, без жартів і зайвих прикрас.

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

.rb-footer {{ font-size: .78rem; color: {MUTED}; margin-top: 8px; }}
</style>
"""


def inject():
    """Підключає стилі на сторінку (викликати один раз на початку app.py)."""
    st.markdown(CSS, unsafe_allow_html=True)


def hero(title_plain, title_color, subtitle, tag_text):
    """Банер угорі сторінки."""
    st.markdown(
        f"""<div class="rb-hero">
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
    html(f'<div class="rb-empty">{text}</div>')
