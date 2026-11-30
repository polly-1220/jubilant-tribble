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
.rb-hero p {{ margin: 6px 0 0; font-size: 1rem; color: #C9D8EE; max-width: 520px; }}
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
.rb-hero .rb-flock {{ position: absolute; right: 170px; top: 14px; width: 260px; height: 120px; color: #D6E5FB; pointer-events: none; }}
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
.rb-mascot {{ position: absolute; right: 26px; bottom: -6px; width: 128px; pointer-events: auto; }}
.rb-mascot svg {{ display: block; width: 100%; height: auto; transform-origin: 50% 90%;
  animation: rb-gull-life 8s ease-in-out infinite; filter: drop-shadow(0 4px 6px rgba(0,0,0,.25)); }}
/* Цикл 8 с: чайка кліває головою, потім присідає... і робить «бомбочку» */
@keyframes rb-gull-life {{
  0%, 14%, 30%, 58%, 76%, 100% {{ transform: rotate(0) scale(1, 1); }}
  20% {{ transform: rotate(-7deg); }}  25% {{ transform: rotate(2deg); }}
  62% {{ transform: scale(1.04, .93); }}  68% {{ transform: scale(1.05, .9) rotate(-3deg); }}
  72% {{ transform: scale(.98, 1.04); }}
}}
.rb-drop, .rb-splat {{ position: absolute; opacity: 0; pointer-events: none; }}
.rb-drop {{ left: 82%; top: 58%; width: 10%; aspect-ratio: 3 / 4; background: #FFFFFF;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; box-shadow: inset -1px -1px 0 #C9D3DF;
  animation: rb-drop 8s ease-in infinite; }}
@keyframes rb-drop {{
  0%, 69% {{ opacity: 0; transform: translateY(0); }}
  70% {{ opacity: 1; transform: translateY(0); }}
  80% {{ opacity: 1; transform: translateY(200%); }}
  81%, 100% {{ opacity: 0; transform: translateY(200%); }}
}}
.rb-splat {{ left: 72%; top: 84%; width: 26%; height: 8%; background: #FFFFFF; border-radius: 50%;
  box-shadow: -9px 2px 0 -2px #FFFFFF, 10px 3px 0 -2px #FFFFFF, 0 -4px 0 -3px #FFFFFF; animation: rb-splat 8s ease-out infinite; }}
@keyframes rb-splat {{
  0%, 79% {{ opacity: 0; transform: scale(.2); }}
  82% {{ opacity: 1; transform: scale(1.15); }}
  86%, 95% {{ opacity: 1; transform: scale(1); }}
  100% {{ opacity: 0; transform: scale(1); }}
}}
@media (prefers-reduced-motion: reduce) {{ .rb-mascot svg {{ animation: none; }} .rb-drop, .rb-splat {{ display: none; }} }}
@media (max-width: 900px) {{ .rb-mascot {{ width: 92px; right: 12px; }} .rb-hero p {{ padding-right: 90px; }} }}

/* Наведи мишку на чайку — вона підстрибне і щось скаже */
.rb-mascot {{ cursor: pointer; transition: transform .2s; }}
.rb-mascot:hover {{ transform: translateY(-6px); }}
.rb-say {{
  position: absolute; right: 150px; bottom: 74px; max-width: 230px; z-index: 2;
  background: #FFFFFF; color: {INK}; font-size: .82rem; font-weight: 700; line-height: 1.3;
  padding: 8px 12px; border-radius: 12px; box-shadow: 0 6px 16px rgba(0,0,0,.25);
  opacity: 0; transform: translateY(6px) scale(.95); transform-origin: 100% 100%;
  transition: opacity .18s, transform .18s; pointer-events: none;
}}
.rb-say::after {{ content: ""; position: absolute; right: -7px; bottom: 12px; border: 8px solid transparent;
  border-left-color: #FFFFFF; border-right: 0; }}
.rb-mascot:hover ~ .rb-say {{ opacity: 1; transform: none; }}
@media (max-width: 900px) {{ .rb-say {{ right: 108px; bottom: 56px; max-width: 170px; }} }}

/* Чайка, яка іноді пролітає через увесь банер */
.rb-flyby {{ position: absolute; top: 22px; left: -80px; width: 56px; color: #FFFFFF; opacity: .85;
  pointer-events: none; animation: rb-flyby 17s linear infinite; animation-delay: 3s; }}
.rb-flyby svg {{ display: block; animation: rb-flap .5s ease-in-out infinite; transform-origin: 50% 60%; }}
@keyframes rb-flyby {{
  0% {{ left: -80px; top: 30px; }}
  30% {{ left: calc(100% + 80px); top: 4px; }}
  100% {{ left: calc(100% + 80px); top: 4px; }}
}}
@media (prefers-reduced-motion: reduce) {{ .rb-flyby {{ display: none; }} .rb-mascot:hover {{ transform: none; }} }}

/* ---------- Каракулі «від руки» ---------- */
.rb-doodle {{ position: absolute; pointer-events: none; color: #FFD447; }}
.rb-doodle svg {{ display: block; width: 100%; height: auto; overflow: visible; }}
.rb-doodle path {{ fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }}
.rb-hand {{ font-style: italic; font-weight: 700; letter-spacing: .01em; }}
.rb-note-arrow {{ right: 138px; bottom: 6px; width: 100px; }}
.rb-note-arrow .rb-hand {{ position: absolute; right: 100%; top: -2px; margin-right: 4px; font-size: .9rem; transform: rotate(-5deg); white-space: nowrap; }}
.rb-hero h1 .rb-spark {{ display: inline-block; width: .42em; margin-left: .12em; vertical-align: .9em; color: #FFD447; }}
.rb-hero h1 .rb-spark.small {{ width: .26em; margin-left: .02em; vertical-align: 1.5em; color: #FFFFFF; }}
.rb-hero h1 .rb-spark svg {{ display: block; width: 100%; height: auto; }}
.rb-hero h1 .rb-spark path {{ fill: none; stroke: currentColor; stroke-linecap: round; }}
@media (max-width: 900px) {{ .rb-note-arrow {{ display: none; }} }}

/* Підкреслення маркером під заголовками розділів */
[data-testid="stMain"] h3 {{
  display: inline-block; padding-bottom: 8px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 12' preserveAspectRatio='none'%3E%3Cpath d='M3 8 C 40 3, 80 11, 120 6 S 180 4, 197 7' fill='none' stroke='%23FFD447' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E") left bottom / 100% 12px no-repeat;
}}

/* Наліпка-записка в бічній панелі */
.rb-sticky {{
  position: relative; margin: 18px 6px 6px; padding: 16px 14px 12px;
  background: #FFF3A8; color: #3B3320; font-size: .84rem; line-height: 1.55;
  transform: rotate(-2deg); box-shadow: 0 6px 12px rgba(15,42,74,.15);
  border-radius: 2px 2px 14px 2px;
}}
.rb-sticky::before {{ content: ""; position: absolute; top: -9px; left: 50%; width: 70px; height: 18px;
  transform: translateX(-50%) rotate(3deg); background: rgba(190, 215, 255, .75); }}
.rb-sticky b {{ display: block; font-style: italic; margin-bottom: 4px; }}
.rb-sticky s {{ opacity: .6; }}
.rb-credit {{ font-size: .78rem; color: {MUTED}; font-style: italic; margin-top: 4px; }}
.rb-empty .rb-pet {{ display: block; margin: 0 auto 4px; width: 62px; }}
.rb-empty .rb-pet svg, .rb-footer .rb-pet svg {{ display: block; width: 100%; height: auto; }}
.rb-footer .rb-pet {{ width: 40px; flex: none; }}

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


# Чайка-талісман: стоїть боком, дивиться ліворуч.
# Біле тіло, сіре крило з чорним кінчиком, жовтий дзьоб з червоною плямкою, помаранчеві лапи.
MASCOT_SVG = """
<svg viewBox="0 0 130 120" xmlns="http://www.w3.org/2000/svg" role="img">
  <title>Чайка — талісман ReBuildDrone</title>
  <!-- лапи -->
  <g stroke="#E8913A" stroke-width="3.2" stroke-linecap="round" fill="none">
    <path d="M62 86 L60 106 M60 106 L52 108 M60 106 L64 109"/>
    <path d="M72 86 L74 106 M74 106 L66 108 M74 106 L80 109"/>
  </g>
  <!-- хвіст -->
  <path d="M100 66 L124 62 L118 72 L104 76 Z" fill="#2B3440"/>
  <!-- тіло з головою -->
  <path d="M30 40 C30 28 40 21 50 22 C61 23 66 32 64 42 C63 47 65 50 72 51
           C88 52 104 58 112 66 C104 80 86 90 66 88 C46 86 36 74 38 62
           C39 55 33 50 31 46 Z"
        fill="#FFFFFF" stroke="#0F2A4A" stroke-width="2.4" stroke-linejoin="round"/>
  <!-- крило -->
  <path d="M60 60 C76 52 98 56 114 66 L124 70 L110 74 C94 80 72 80 60 70 Z"
        fill="#AFBCCB" stroke="#0F2A4A" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M108 64 L124 70 L110 74 Z" fill="#2B3440"/>
  <circle cx="114" cy="69.5" r="1.4" fill="#FFFFFF"/>
  <path d="M70 64 C80 61 92 62 102 66" stroke="#8B9AAD" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <!-- дзьоб -->
  <path d="M32 37 L12 42 L31 45 Z" fill="#F5B82E" stroke="#0F2A4A" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M31 41.5 L13 42" stroke="#C88A12" stroke-width="1.2"/>
  <circle cx="19" cy="43.4" r="1.8" fill="#E3473C"/>
  <!-- око -->
  <circle cx="42" cy="33" r="3" fill="#0F2A4A"/>
  <circle cx="43" cy="32" r="1" fill="#FFFFFF"/>
</svg>"""


def _mascot():
    """Чайка без коментарів і переносів рядків (щоб Streamlit не зламав HTML)."""
    import re
    return re.sub(r"<!--.*?-->", "", MASCOT_SVG).replace("\n", " ")


def mascot_svg():
    """Чайка-талісман як рядок SVG (для JavaScript-схеми фасаду)."""
    return _mascot()


def mascot_html(width):
    """Чайка-талісман для вставки в текст (ширина в пікселях)."""
    return f'<span class="rb-pet" style="width:{width}px">{_mascot()}</span>'


def mascot_in_svg(x, y, width):
    """Чайка-талісман всередині іншого SVG-малюнка (x, y — лівий верхній кут)."""
    height = width * 120 / 130
    return _mascot().replace('<svg viewBox="0 0 130 120"',
                             f'<svg x="{x:.1f}" y="{y:.1f}" width="{width:.1f}" '
                             f'height="{height:.1f}" viewBox="0 0 130 120"', 1)


# Каракулі «від руки»: кривенька стрілка і зірочка-блискітка
ARROW_SVG = ('<svg viewBox="0 0 120 50" xmlns="http://www.w3.org/2000/svg">'
             '<path d="M6 10 C 30 34, 70 44, 108 30"/>'
             '<path d="M96 22 L 110 29 L 99 41"/></svg>')
SPARK_SVG = ('<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">'
             '<path d="M12 2 L12 22 M2 12 L22 12 M5 5 L19 19 M19 5 L5 19" '
             'style="stroke-width:2.2"/></svg>')


def sticky_note():
    """Жовта записка-наліпка зі списком справ (для бічної панелі)."""
    html('<div class="rb-sticky"><b>Справи на сьогодні:</b>'
         '<s>1. зібрати дрон</s><br>'
         '<s>2. написати програму</s><br>'
         '3. знайти всі тріщини<br>'
         '4. не впустити дрон<br>'
         '5. погодувати чайку</div>')


# Що каже чайка, якщо навести на неї мишку (одна фраза на сесію)
GULL_PHRASES = [
    "Ка-ка! Я тут головна по тріщинах.",
    "Не дивись на мене, дивись на фасад.",
    "Я теж дрон. Просто органічний.",
    "Тріщину бачу, хліба не бачу. Непорядок.",
    "Тримай дрон рівно, я ж тримаю.",
    "Звіт буде. Хліб принесеш?",
    "Ця крапля внизу — не тріщина. Не підтверджуй.",
    "Я б перевірила сектор B2. Просто відчуття.",
]


def gull_says():
    """Одна жартівлива фраза чайки на всю сесію (не міняється від кліків)."""
    import random
    if "gull_phrase" not in st.session_state:
        st.session_state["gull_phrase"] = random.choice(GULL_PHRASES)
    return st.session_state["gull_phrase"]


def hero(title_plain, title_color, subtitle, tag_text):
    """Банер угорі сторінки."""
    st.markdown(
        f"""<div class="rb-hero">
        <div class="rb-flock"><span class="rb-gull g1">{gull()}</span>
        <span class="rb-gull g2">{gull()}</span><span class="rb-gull g3">{gull()}</span></div>
        <span class="rb-flyby">{gull()}</span>
        <div class="rb-mascot">{_mascot()}<i class="rb-drop"></i><i class="rb-splat"></i></div>
        <div class="rb-say">{gull_says()}</div>
        <div class="rb-doodle rb-note-arrow"><span class="rb-hand">це Чайка</span>{ARROW_SVG}</div>
        <span class="rb-tag">{tag_text}</span>
        <h1>{title_plain}<span>{title_color}</span><i class="rb-spark">{SPARK_SVG}</i><i class="rb-spark small">{SPARK_SVG}</i></h1>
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
    html(f'<div class="rb-empty">{mascot_html(62)}{text}</div>')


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
