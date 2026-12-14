# Этап 0 — спайк рисков

Цель: до основной работы убедиться, что три рискованные вещи вообще работают.

| Что проверяем | Чем | Статус |
| --- | --- | --- |
| iOS-виджет читает данные приложения после переподписи AltStore (App Group) | `app/targets/widget`, `app/modules/shared-store`, кнопка «Отправить в виджет» | код готов, нужна сборка .ipa и iPhone |
| Android-виджет показывает текст из приложения | `react-native-android-widget`, виджет «Scriptorium — проверка» | код готов, нужна сборка APK |
| Вход Google в приложении + файл `Scriptorium/spike.md` в Drive | `app/src/drive.ts`, кнопка «Войти и записать» | код готов, нужны OAuth-клиенты |
| Сервер (Web-клиент того же Google-проекта) видит файл приложения при скоупе `drive.file` | `mcp-spike/` | код готов и проверен локально без Google; нужен Web-клиент |

## Что проверено без телефона
- `tsc --noEmit` — без ошибок (app и mcp-spike).
- `expo prebuild` для iOS и Android проходит: цель `ScriptoriumWidget` попадает в Xcode-проект, App Group `group.com.vladbahlai.scriptorium` есть в entitlements приложения и виджета, Android-виджет прописан в манифесте.
- `mcp-spike` запускается в `wrangler dev`, страница и редирект на вход Google работают.

## Чего я не проверил и почему
- Компиляцию Swift и сборку .ipa — нужен macOS (GitHub Actions, по команде Влада).
- Предположение про AltStore: при переподписи он меняет имя App Group и записывает настоящее в `Info.plist` (ключ `ALTAppGroups`). Я не сверял это с документацией — поэтому виджет и приложение перебирают все варианты и показывают на экране, какая группа сработала (✓ / ✗). Это и есть ответ спайка.
- Виджет требует iOS 17+ (нужно для современного фона виджета). Уточнить версию iOS у Али.

## Android-ключ подписи
Создан постоянный ключ (лежит у Влада в `notes/секреты/`, в репозиторий НЕ попадает). Его SHA-1 нужен для Android-клиента Google:
`B5:1E:DF:52:6A:17:47:3E:46:82:80:D6:E7:D9:14:5F:BB:AC:08:67`

## Что осталось (по порядку)
1. Репозиторий `Vladyslav-Bahlai/scriptorium`, секреты `ANDROID_KEYSTORE_BASE64` и `ANDROID_KEYSTORE_PASSWORD`.
2. Google Cloud: один проект, экран согласия, три клиента:
   - Android: пакет `com.vladbahlai.scriptorium`, SHA-1 выше;
   - iOS: bundle id `com.vladbahlai.scriptorium`;
   - Web: redirect `http://localhost:8787/callback`.
   Идентификаторы → `app/config/google.json` и `mcp-spike/.dev.vars`.
3. По команде Влада — сборки `android` и `ios`, установка на телефоны.
4. Проверка: виджеты на обоих телефонах, вход Google, `spike.md` в Drive, затем `mcp-spike` видит этот файл.
5. Отчёт «что работает, что нет» и, если нужно, правка плана.


## Результаты (14.12.2026)
- ✓ Android-виджет показывает текст из приложения.
- ✓ Вход Google на Android (проект `scriptorium-517708`, режим Testing, тестовые пользователи: Влад и Аля), приложение создало `Scriptorium/spike.md` в Drive.
- ✓ Web-клиент того же проекта (будущий сервер для Claude) со скоупом `drive.file` видит и читает этот файл; refresh token выдаётся. Запасной путь из плана не нужен.
- ⏳ iOS: виджет после AltStore и вход Google — ждёт проверки на iPhone (.ipa 0.0.2).
- Для проверки у Web-клиента добавлен redirect `https://example.com/scriptorium-callback` (код читается из адреса страницы); на настоящем сервере будет его собственный адрес.
