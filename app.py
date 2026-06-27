# -*- coding: utf-8 -*-
import json
import os
import string
import threading
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import telebot
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request
from telebot.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

load_dotenv()

BOT_TOKEN: str = os.environ.get("BOT_TOKEN", "")
# This should be your Frontend URL (where the Mini App is hosted)
WEBAPP_URL: str = os.environ.get("WEBAPP_URL", "")
# This should be your Backend URL (your ngrok URL)
WEBHOOK_URL: str = os.environ.get("WEBHOOK_URL", WEBAPP_URL).rstrip('/')

if not BOT_TOKEN:
    raise RuntimeError("BOT_TOKEN is not set.")
if not WEBAPP_URL:
    raise RuntimeError("WEBAPP_URL is not set.")

app = Flask(__name__)
bot = telebot.TeleBot(BOT_TOKEN, parse_mode=None)

DATA_FILE: Path = Path(__file__).parent / "data.json"
REMINDERS_FILE: Path = Path(__file__).parent / "reminders.json"
reminders_lock = threading.Lock()


def load_data() -> dict[str, Any]:
    with DATA_FILE.open(encoding="utf-8") as fh:
        return json.load(fh)


def find_place(place_id: str) -> dict[str, Any] | None:
    data = load_data()
    for place in data.get("places", []):
        if place["id"] == place_id:
            return place
    return None


# --- ВЕБ-ІНТЕРФЕЙС ТА API ---
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/webhook", methods=["POST"])
def webhook():
    if request.headers.get('content-type') == 'application/json':
        json_string = request.get_data().decode('utf-8')
        update = telebot.types.Update.de_json(json_string)
        bot.process_new_updates([update])
        return '', 200
    else:
        return '', 403


@app.route("/api/places")
def api_places():
    return jsonify(load_data())


@app.route("/api/action", methods=["POST"])
def api_action():
    return jsonify({"status": "success"}), 200


@app.route("/api/remind", methods=["POST"])
def api_remind():
    data = request.json
    if not data:
        return jsonify({"error": "No data"}), 400

    chat_id = data.get("chat_id")
    title = data.get("title")
    dt_str = data.get("datetime")
    place = data.get("place")

    if not all([chat_id, title, dt_str, place]):
        return jsonify({"error": "Missing fields"}), 400

    new_reminder = {
        "chat_id": chat_id,
        "title": title,
        "datetime": dt_str,
        "place": place,
        "sent_week": False,
        "sent_day": False,
        "sent_hour": False
    }

    with reminders_lock:
        reminders = []
        if REMINDERS_FILE.exists():
            try:
                with open(REMINDERS_FILE, "r", encoding="utf-8") as f:
                    reminders = json.load(f)
            except json.JSONDecodeError:
                reminders = []
        
        reminders.append(new_reminder)

        with open(REMINDERS_FILE, "w", encoding="utf-8") as f:
            json.dump(reminders, f, ensure_ascii=False, indent=4)

    try:
        msg = f"Вітаю! Ви записались на подію *{title}*.\n\n*Дата та час:* {dt_str}\n*Місце:* {place}\n\nЯ нагадаю вам про неї за тиждень, за день та за годину до початку."
        bot.send_message(chat_id, msg, parse_mode="Markdown")
    except Exception as e:
        print(f"Failed to send confirmation message: {e}")

    return jsonify({"status": "success"}), 200


# --- ЛОГІКА БОТА ---
@bot.message_handler(commands=["start"])
def handle_start(message: telebot.types.Message) -> None:
    user_name = message.from_user.first_name if message.from_user.first_name else "друже"
    
    text = f"""Привіт, *{user_name}*! 👋
Я — Sambis, твій цифровий помічник у Самборі 🏛

Ось чим я можу бути корисним:
🧭 Відкрию путівник з найкращими кав'ярнями та пам'ятками
📅 Нагадаю про міські події (за тиждень, день та годину)
🔍 Знайду місце за ключовим словом
🗣 Спілкуюся трьома мовами: 🇺🇦 • 🇬🇧 • 🇵🇱

Тисни «РОЗПОЧАТИ» (Start) знизу 👇"""

    keyboard = InlineKeyboardMarkup(row_width=1)
    btn_guide = InlineKeyboardButton(text="🗺 Відкрити путівник", web_app=WebAppInfo(url=WEBAPP_URL))
    keyboard.add(btn_guide)

    bot.send_message(message.chat.id, text, reply_markup=keyboard, parse_mode="Markdown")


@bot.message_handler(content_types=["web_app_data"])
def handle_web_app_data(message: telebot.types.Message) -> None:
    raw = message.web_app_data.data
    payload = json.loads(raw)
    place_id = str(payload.get("id", ""))
    place = find_place(place_id)
    if place:
        bot.send_photo(message.chat.id, photo=place["image_url"], caption=f"*{place['name']}*", parse_mode="Markdown")


@bot.message_handler(func=lambda message: True, content_types=["text"])
def handle_text_message(message: telebot.types.Message) -> None:
    if message.text.startswith("/"):
        return

    text = message.text.lower()
    translator = str.maketrans("", "", string.punctuation)
    clean_text = text.translate(translator)
    user_words = set(clean_text.split())

    data = load_data()
    matched_places: list[dict[str, Any]] = []

    for place in data.get("places", []):
        # Collect all searchable words for this place across all languages
        search_domain: set[str] = set()

        # Tags (i18n dict of lists)
        tags_obj = place.get("tags", {})
        if isinstance(tags_obj, dict):
            for lang_tags in tags_obj.values():
                if isinstance(lang_tags, list):
                    search_domain.update(t.lower() for t in lang_tags)
        elif isinstance(tags_obj, list):
            search_domain.update(t.lower() for t in tags_obj)

        # Name (i18n dict)
        name_obj = place.get("name", {})
        if isinstance(name_obj, dict):
            for name_val in name_obj.values():
                search_domain.update(name_val.lower().translate(translator).split())
        elif isinstance(name_obj, str):
            search_domain.update(name_obj.lower().translate(translator).split())

        # Type
        p_type = place.get("type", "")
        if p_type:
            search_domain.add(p_type.lower())

        # Category (i18n dict)
        cat_obj = place.get("category", {})
        if isinstance(cat_obj, dict):
            for cat_val in cat_obj.values():
                for cw in cat_val.lower().translate(translator).split():
                    search_domain.add(cw)
        elif isinstance(cat_obj, str):
            for cw in cat_obj.lower().translate(translator).split():
                search_domain.add(cw)

        # Match: prefix matching for words >= 4 chars, exact for shorter
        match = False
        for uw in user_words:
            for sw in search_domain:
                if len(uw) >= 4 and len(sw) >= 4:
                    if uw.startswith(sw[:4]) or sw.startswith(uw[:4]):
                        match = True
                        break
                else:
                    if uw == sw:
                        match = True
                        break
            if match:
                break

        if match:
            matched_places.append(place)
            if len(matched_places) == 3:
                break

    keyboard = InlineKeyboardMarkup()
    keyboard.add(
        InlineKeyboardButton(
            text="\u0412\u0456\u0434\u043a\u0440\u0438\u0442\u0438 \u043f\u0443\u0442\u0456\u0432\u043d\u0438\u043a",
            web_app=WebAppInfo(url=WEBAPP_URL),
        )
    )

    if not matched_places:
        bot.send_message(
            message.chat.id,
            "\u041e\u0439, \u044f \u0449\u0435 \u043d\u0435 \u0437\u043d\u0430\u044e \u0442\u0430\u043a\u043e\u0433\u043e \u043c\u0456\u0441\u0446\u044f. \u0421\u043f\u0440\u043e\u0431\u0443\u0439\u0442\u0435 \u0441\u0444\u043e\u0440\u043c\u0443\u043b\u044e\u0432\u0430\u0442\u0438 \u0456\u043d\u0430\u043a\u0448\u0435 \u0430\u0431\u043e \u0432\u0456\u0434\u043a\u0440\u0438\u0439\u0442\u0435 \u043d\u0430\u0448 \u043f\u0443\u0442\u0456\u0432\u043d\u0438\u043a!",
            reply_markup=keyboard,
            parse_mode="Markdown",
        )
        return

    # Build formatted reply
    reply_lines: list[str] = ["\u0417\u0430 \u0432\u0430\u0448\u0438\u043c \u0437\u0430\u043f\u0438\u0442\u043e\u043c \u044f \u0437\u043d\u0430\u0439\u0448\u043e\u0432 \u0442\u0430\u043a\u0456 \u043c\u0456\u0441\u0446\u044f:\n"]
    for place in matched_places:
        # Pick icon based on category
        cat_en = ""
        cat_obj = place.get("category", {})
        if isinstance(cat_obj, dict):
            cat_en = cat_obj.get("en", "")
        elif isinstance(cat_obj, str):
            cat_en = cat_obj

        if place.get("type") == "education" or "Education" in cat_en:
            icon = "[Education]"
        elif "Restaurant" in cat_en or "Cafe" in cat_en:
            icon = "[Food]"
        elif "Landmark" in cat_en:
            icon = "[Landmark]"
        elif "Service" in cat_en:
            icon = "[Service]"
        else:
            icon = "[Location]"

        # Get name — prefer Ukrainian, fall back
        name_obj = place.get("name", {})
        if isinstance(name_obj, dict):
            p_name = name_obj.get("uk", name_obj.get("en", ""))
        else:
            p_name = str(name_obj)

        # Get working hours — prefer Ukrainian
        wh_obj = place.get("working_hours", {})
        if isinstance(wh_obj, dict):
            wh = wh_obj.get("uk", wh_obj.get("en", ""))
        elif isinstance(wh_obj, str):
            wh = wh_obj
        else:
            wh = ""

        reply_lines.append(f"{icon} *{p_name}*")
        if wh:
            reply_lines.append(f"{wh}\n")
        else:
            reply_lines.append("")

    bot.send_message(
        message.chat.id,
        "\n".join(reply_lines).strip(),
        reply_markup=keyboard,
        parse_mode="Markdown",
    )


# --- ЗАПУСК ---
def reminder_daemon() -> None:
    while True:
        time.sleep(60)
        with reminders_lock:
            if not REMINDERS_FILE.exists():
                continue
            
            try:
                with open(REMINDERS_FILE, "r", encoding="utf-8") as f:
                    reminders = json.load(f)
            except json.JSONDecodeError:
                continue

            now = datetime.now()
            updated = False
            active_reminders = []

            for r in reminders:
                try:
                    event_dt = datetime.strptime(r["datetime"], "%Y-%m-%d %H:%M")
                except ValueError:
                    active_reminders.append(r)
                    continue

                if now >= event_dt:
                    updated = True
                    continue
                
                active_reminders.append(r)
                time_diff = event_dt - now
                
                if time_diff <= timedelta(days=7) and not r.get("sent_week"):
                    try:
                        bot.send_message(
                            r["chat_id"], 
                            f"Нагадування: Подія *{r['title']}* у *{r['place']}* відбудеться через тиждень ({r['datetime']}).",
                            parse_mode="Markdown"
                        )
                        r["sent_week"] = True
                        updated = True
                    except Exception:
                        pass
                
                elif time_diff <= timedelta(days=1) and not r.get("sent_day"):
                    try:
                        bot.send_message(
                            r["chat_id"], 
                            f"Нагадування: Подія *{r['title']}* у *{r['place']}* відбудеться вже завтра ({r['datetime']})!",
                            parse_mode="Markdown"
                        )
                        r["sent_day"] = True
                        updated = True
                    except Exception:
                        pass
                
                elif time_diff <= timedelta(hours=1) and not r.get("sent_hour"):
                    try:
                        bot.send_message(
                            r["chat_id"], 
                            f"Нагадування: Подія *{r['title']}* у *{r['place']}* розпочнеться менш ніж за годину!",
                            parse_mode="Markdown"
                        )
                        r["sent_hour"] = True
                        updated = True
                    except Exception:
                        pass

            if updated:
                with open(REMINDERS_FILE, "w", encoding="utf-8") as f:
                    json.dump(active_reminders, f, ensure_ascii=False, indent=4)


def start_bot() -> None:
    try:
        bot.remove_webhook()
    except Exception:
        pass
    bot.infinity_polling(skip_pending=True)


if __name__ == "__main__":
    # Запускаємо бота в окремому потоці (Polling)
    bot_thread = threading.Thread(target=start_bot, daemon=True)
    bot_thread.start()

    # Запускаємо демона нагадувань
    reminder_thread = threading.Thread(target=reminder_daemon, daemon=True)
    reminder_thread.start()

    # Запускаємо Flask для веб-інтерфейсу
    app.run(host="0.0.0.0", port=5000, debug=False)