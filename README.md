# Interactive Stories

## 1. Локальний запуск
Розпакуйте архів і відкрийте index.html. Офлайн-режим і встановлення працюють лише через HTTPS або localhost: `python3 -m http.server`, далі http://localhost:8000.

## 2–4. GitHub Pages і посилання
1. На github.com створіть безкоштовний акаунт і публічний репозиторій.
2. Add file → Upload files: перетягніть вміст розпакованої папки (index.html має бути в корені), потім Commit changes.
3. Settings → Pages → Deploy from a branch → main, / (root) → Save.
4. Через кілька хвилин посилання з'явиться там само: https://ЛОГІН.github.io/РЕПОЗИТОРІЙ/

## 5–6. Android та iPad
Відкрийте посилання. Android (Chrome): меню ⋮ → «Встановити застосунок» або «Додати на головний екран». iPad (Safari): «Поділитися» → «На початковий екран».

## 7. APK
Після публікації вставте посилання на pwabuilder.com і згенеруйте пакет для Android (безкоштовно). Публікація в Google Play платна, але не потрібна для встановлення APK вручну.

## Дані
Все зберігається в браузері. Кнопка «Резервна копія» створює ZIP із книгами, зображеннями, прогресом, нотатками та голосами; для відновлення імпортуйте його. Очищення даних браузера все видаляє.

## Нове
- **Слоти:** під текстом книги. Експорт слота створює .slot.json. Особисті дані (прогрес, нотатки, слоти) входять лише в «Резервну копію», а не в ZIP/JSON окремої книги.
- **Маркери:** `[CONDITION: has Оборотень]`, `[CONDITION: lacks Оборотень]`, `[MUSIC: forest.mp3]`, `[SOUND: door.wav]`. Аудіо імпортуйте разом із TXT.
- **Навички, квести, стосунки** задаються своїми змінними: `[ITEM: +Оборотень]`, `[SET: Trust.Amy += 1]`, `[SET: Quest.Well = 1]`, умови `Trust.Amy >= 2`.
- **AI:** «Створити / AI», увімкніть, введіть endpoint сумісного з OpenAI API (напр. https://api.groq.com/openai/v1 або https://openrouter.ai/api/v1), модель і ключ. Безкоштовність моделі перевірте в провайдера. Ключ живе лише в памʼяті вкладки; текст запиту надсилається провайдеру. Якщо провайдер блокує запити з браузера (CORS), потрібен власний проксі.

## P2P
Обидва пристрої відкривають «P2P». A: виберіть книги → «Створити запрошення» → надішліть код. B: вставте код → «Підключитися за кодом» → надішліть відповідь A. A: вставте її → «Прийняти відповідь». B вибирає книги. Прогрес і нотатки не передаються. Для пошуку адрес використовується безкоштовний публічний STUN-сервер Google; у деяких мережах (мобільний інтернет, суворий NAT) без TURN-сервера зʼєднання не встановиться.

## Озвучення
«Озвучення» → рушій: голос браузера (типово), Supertonic 3 або зовнішній API.

**Supertonic 3** (експериментально, реальне озвучення не перевірене). Репозиторій заархівовано 9.09.2026. Код прикладу: MIT. Ваги: OpenRAIL-M (є обмеження використання, прочитайте LICENSE перед публікацією). Модель (~400 МБ) не входить у застосунок і завантажується з Hugging Face лише після згоди. Код рушія завантажується з jsDelivr. 10 голосів F1–F5, M1–M5; висота не регулюється.

**API:** OpenAI-сумісний `/audio/speech`.

**ElevenLabs:** розгорніть `server/elevenlabs-worker.js` як Cloudflare Worker, задайте секрети ELEVENLABS_API_KEY, ACCESS_TOKEN і ALLOWED_ORIGIN (напр. https://логін.github.io). У застосунку: endpoint `https://ваш-worker.workers.dev/v1`, модель `eleven_multilingual_v2`, у полі ключа ACCESS_TOKEN, голоси `NARRATOR=voice_id`. Квоти й права перевірте в умовах ElevenLabs.

**Piper** не вбудований. Локальний сервер із сумісним `/audio/speech` можна підключити як API (не перевірено).

## Спорядження, квести, персонажі
Блоки перед сценами, по одному `поле: значення` в рядку:
```
[ITEM_DEF: Ring]
name: Каблучка
slot: рука
category: магія
bonus: power 2
[END_ITEM_DEF]
[QUEST: well]
title: Криниця
start: has Map
done: power >= 2
fail: Trust.Fox < 0
reward: Medal
[END_QUEST]
[CHARACTER: Fox]
name: Лис
portrait: fox.png
description: Хитрий
when: has Map
[END_CHARACTER]
```
Предмет отримують через `[ITEM: +Ring]`. `use: health 2` робить його витратним. `hidden: yes` ховає квест до виконання, `optional: yes` позначає додатковий. `Trust.Fox` показується в анкеті Fox.

## Тести
`node tests/unit.js` та `python3 tests/e2e.py`
## Формат книг (UTF-8 TXT), see samples/
Header: TITLE, TYPE (STANDARD | INTERACTIVE | LIVE_STORY), COVER (0 or file name). Optional: AUTHOR, GENRE, LANGUAGE, DESCRIPTION, BOOKCASE, SHELF. Each marker goes on its own line.

- [CHAPTER: id] [CHAPTER_TITLE: text] ... [END_CHAPTER] (chapters continue in order)
- [SCENE: id] ... [END_SCENE] (START is the first scene)
- [CHOICE] [OPTION: A] text [CONDITION: x >= 5 | has Item] [GOTO: id] [END_CHOICE]
- [GOTO: id] outside an option: "Continue" to that place (joins branches). A scene without GOTO or CHOICE ends there.
- [ENDING: id] ... [END_ENDING] (ids starting SECRET are secret)
- [IMAGE: file], [NARRATOR: id], [S:id] ... [E:id]
- [STATS] "name: number" lines [END_STATS] (also holds skill levels), [INVENTORY: a, b]
- Inside a scene, applied on entry: [SET: x += 1], [ITEM: +Name] / [ITEM: -Name], [EVOLVE: Skill >= 3 -> New Skill]

Unknown markers give a warning and are ignored.

## ZIP layout
Books/Book_001/book.txt and Books/Book_001/Images/*.png|jpg|webp (export also adds data.json with progress, bookmarks, notes). With TXT import, select images in the same file picker.

