"""
Вкладка «AI-аналіз»: пошук тріщин і перевірка кожної знахідки людиною.
"""
import streamlit as st

from core import analysis, captures, config, detector
from ui import style

CONF_NOTE = "впевненість моделі, не оцінка небезпеки"


def render():
    st.subheader("AI-аналіз і перевірка людиною")

    # ---------- Яка модель працює ----------
    det = detector.get_detector()
    if detector.is_stub():
        style.html(style.pill("модель: заглушка (не AI)", "#FFC83D"))
        st.caption(f"Файл `models/{config.CRACK_MODEL_PATH.name}` не знайдено, тому працює простий "
                   "алгоритм пошуку темних ліній. Його числа «впевненості» умовні.")
    else:
        style.html(style.pill(f"модель: {det.name}", "#16B877"))

    items = captures.list_captures()
    if not items:
        style.empty("Ще немає знімків. Зроби їх у розділі «Зйомка».")
        return

    # ---------- Параметри і запуск аналізу ----------
    with st.container(border=True):
        c1, c2 = st.columns([3, 2], vertical_alignment="center")
        conf = c1.slider("Мінімальна впевненість моделі", 0.05, 0.95, 0.25, 0.05, key="conf_thr",
                         help="Знахідки з меншою впевненістю не показуються. " + CONF_NOTE + ".")
        skip_bad = c2.toggle("Пропускати кадри «перезняти»", value=True)
        new = [m for m in items if "analysis" not in m and (m["quality"]["ok"] or not skip_bad)]
        if st.button(f"Аналізувати нові знімки · {len(new)}", icon=":material/auto_awesome:",
                     type="primary", disabled=not new):
            bar = st.progress(0.0, text="Чайка придивляється…")
            for i, m in enumerate(new, start=1):
                analysis.analyze(m["id"], conf_thr=conf)
                bar.progress(i / len(new), text=f"Чайка придивляється до знімка {i} з {len(new)}…")
            st.rerun()

    # ---------- Загальна статистика ----------
    analyzed = [m for m in items if "analysis" in m]
    total = {analysis.PENDING: 0, analysis.CONFIRMED: 0, analysis.REJECTED: 0}
    for m in analyzed:
        for k, v in analysis.counts(m).items():
            total[k] += v
    colors = style.STATUS_COLORS
    style.stats_row([
        ("Проаналізовано", f"{len(analyzed)}<small> / {len(items)}</small>", style.BLUE),
        ("Чекають перевірки", total[analysis.PENDING], colors[analysis.PENDING]),
        ("Підтверджено", total[analysis.CONFIRMED], colors[analysis.CONFIRMED]),
        ("Відхилено", total[analysis.REJECTED], colors[analysis.REJECTED]),
    ])
    found = sum(total.values())
    if found:
        checked = found - total[analysis.PENDING]
        st.progress(checked / found, text=f"Перевірено людиною: {checked} з {found} знахідок")
        if checked == found:
            st.success("Усі знахідки перевірено. Чайка задоволена і пішла по хліб.")
            # Кульки — один раз за сесію, коли все перевірено
            if not st.session_state.get("all_checked_party"):
                st.session_state["all_checked_party"] = True
                st.balloons()
        else:
            st.session_state["all_checked_party"] = False

    if not analyzed:
        return

    # ---------- Вибір знімка для перевірки ----------
    st.divider()
    st.markdown("#### Перевірка знахідок")

    # Підпис у списку не повинен змінюватися після «Підтвердити»/«Відхилити»,
    # інакше Streamlit вважає список новим і перескакує на перший знімок.
    def label(m):
        sec = m["sector"]["name"] or "сектор ?"
        return f"{m['time'].replace('T', ' ')} · {sec} · знахідок {len(m['analysis']['findings'])}"

    ids = [m["id"] for m in analyzed]
    by_id = {m["id"]: m for m in analyzed}
    cap_id = st.selectbox("Знімок", ids, key="review_cap",
                          format_func=lambda i: label(by_id[i]))
    review_capture(cap_id, conf)


def review_capture(cap_id, conf):
    meta = captures.load(cap_id)
    a = meta["analysis"]
    left, right = st.columns([3, 2], gap="medium")
    with left:
        st.image(str(config.ANNOTATED_DIR / f"{cap_id}.jpg"), width="stretch")
    with right:
        c = analysis.counts(meta)
        q = meta["quality"]
        quality = ("добра" if q["ok"]
                   else "перезняти: " + ", ".join(q["reasons"]))
        style.kv([
            ("Сектор", meta["sector"]["name"] or "не визначено"),
            ("Знахідки", "".join(style.status_pill(k, v) for k, v in c.items())),
            ("Якість кадру", quality),
            ("Модель", a["model"]),
            ("Час аналізу", f"{a['ms']:.0f} мс"),
            ("Поріг", f"{a['conf_threshold']}"),
        ])
        if st.button("Проаналізувати знову", icon=":material/refresh:",
                     help="Увага: попередні рішення щодо знахідок цього знімка буде скинуто."):
            analysis.analyze(cap_id, conf_thr=conf)
            st.rerun()

    if not a["findings"]:
        style.empty("<b>На цьому знімку тріщин не знайдено.</b>")
        return

    st.write("")
    for f in a["findings"]:
        finding_card(cap_id, f)


def finding_card(cap_id, f):
    with st.container(border=True):
        c1, c2 = st.columns([2, 3], gap="medium")
        with c1:
            st.image(analysis.crop_finding(cap_id, f), width="stretch")
        with c2:
            style.html(f'<div class="rb-card-title">Знахідка №{f["n"]}'
                       f'{style.status_pill(f["status"])}</div>')
            style.meter(f["confidence"], "Впевненість моделі, не оцінка небезпеки.")
            style.html(f'<div class="rb-note" style="margin-top:4px">Довжина ≈ {f["length_px"]:.0f} px'
                       f' · площа маски {f["area_px"]} px</div>')

            b1, b2, b3 = st.columns(3)
            if b1.button("Підтвердити", icon=":material/check:", key=f"ok_{cap_id}_{f['n']}",
                         disabled=f["status"] == analysis.CONFIRMED, width="stretch"):
                analysis.set_review(cap_id, f["n"], status=analysis.CONFIRMED)
                st.rerun()
            if b2.button("Відхилити", icon=":material/close:", key=f"no_{cap_id}_{f['n']}",
                         disabled=f["status"] == analysis.REJECTED, width="stretch"):
                analysis.set_review(cap_id, f["n"], status=analysis.REJECTED)
                st.rerun()
            if b3.button("Скинути", icon=":material/undo:", key=f"reset_{cap_id}_{f['n']}",
                         disabled=f["status"] == analysis.PENDING, width="stretch"):
                analysis.set_review(cap_id, f["n"], status=analysis.PENDING)
                st.rerun()

            comment = st.text_input("Коментар", value=f["comment"],
                                    key=f"cm_{cap_id}_{f['n']}",
                                    placeholder="напр.: тріщина в штукатурці біля вікна")
            if comment != f["comment"]:
                analysis.set_review(cap_id, f["n"], comment=comment)
                st.toast("Коментар збережено")
