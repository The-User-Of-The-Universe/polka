# Polka и Google Calendar для публичной версии Chrome

## Какие сборки нужны

- Обычный `polka.zip` с GitHub оставляем без поля `key` и общего клиента. Для обновления распакованной Полки сохраняйте прежнюю папку и профиль Chrome. Пользователи этой версии могут продолжать работу без миграции.
- Отдельный `polka-github-calendar.zip` используется для проверки входа Google в отдельном профиле Chrome. В манифест включаются открытый ключ и публичный Client ID. Скрыть эти два значения от получателей расширения невозможно. Закрытые ключи, секреты и токены туда не входят.
- Для Chrome Web Store готовим отдельный пакет на основе проверенного магазинного ZIP. ID определяет карточка. Распакованный вариант с её ключом и магазинная версия имеют одинаковый ID. Не устанавливайте их одновременно в один профиль. Перед сменой способа установки сделайте резервную копию.
- Тестовый проект Google Cloud и аккаунты тестировщиков оставьте для разработки. Для выпуска создайте отдельный проект, например Polka Production. Используйте проект выпуска только для боевых клиентов.

## Безопасный переход пользователей GitHub

Для перехода дождитесь выхода версии с мастером в [Chrome Web Store](https://chromewebstore.google.com/detail/polka-new-tab-bookmarks/ddehfnejjmnjlnkchaghichgfbjejbap). Промежуточный ZIP не требуется. Мастер работает только в новой установке без сохранённых данных и подключённых файлов.

1. В старой Полке запишите ID из `chrome://extensions`. Если он уже равен `ddehfnejjmnjlnkchaghichgfbjejbap`, остановитесь. Проверьте способ установки и сохраните резервную копию перед любыми изменениями. Магазинная версия получит обновление автоматически.
2. При другом ID скачайте локальную копию JSON через «Настройки → Данные и копии → JSON». Храните её отдельно от рабочего файла и папки расширения. Дождитесь окончания синхронизации. Закройте вкладки Полки и отключите старое расширение переключателем. Не удаляйте его.
3. Установите Полку из магазина и откройте новую вкладку. До изменения настроек нажмите «Перенести из старой Полки» и выберите скачанную копию. Если кнопки нет, проверьте версию и наличие данных. Не подключайте пустую Полку к рабочему JSON.
4. Для зашифрованной копии введите пароль. Сверьте сводку и нажмите «Восстановить». Ссылки внутри закрытых групп не входят в число видимых. Шифрование сохраняется, после перезагрузки понадобится тот же пароль. Проверьте профили, обложки, ссылки и открытие закрытых групп.
5. Только после сверки подключите существующий JSON или WebDAV. При конфликте сравните версии. Не позволяйте двум установкам одновременно записывать в один файл. Заново выдайте разрешения, подключите календарь и при необходимости обновите разрешённый ID Windows Helper.
6. Если что-то не совпало, отключите новую копию и снова включите старую. Сохраните резервный JSON до завершения перехода.

[Хранилище расширений Chrome](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies) · [Постоянный ID](https://developer.chrome.com/docs/extensions/reference/manifest/key)

## Шаг 1. Получите постоянный ID, даже пока карточка на проверке

Откройте [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole), выберите уже созданную карточку Polka. Не создавайте вторую карточку для того же расширения. Скопируйте Item ID из 32 букв. В разделе Package нажмите View public key и скопируйте открытый ключ. Публикация для этого не требуется. Если кабинет недоступен, подготовьте следующие шаги и дождитесь доступа. Не используйте ID распакованной локальной копии для общего клиента.

[Руководство Chrome по OAuth](https://developer.chrome.com/docs/extensions/how-to/integrate/oauth)

## Шаг 2. Подготовьте проект выпуска и домен

1. В [Google Cloud](https://console.cloud.google.com/projectcreate) создайте проект выпуска или выберите уже выделенный для выпуска. Проверяйте проект вверху после каждого перехода. Оставьте личный тестовый клиент в проекте разработки.
2. Включите [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com) и проверьте его в [Enabled APIs](https://console.cloud.google.com/apis/dashboard).
3. Подтвердите свой домен через [Search Console](https://search.google.com/search-console) с аккаунтом Owner или Editor проекта. Опубликуйте доступную без входа страницу продукта и политику конфиденциальности. Используйте собственный домен, например поддомен вашего сайта, только если вы им управляете. Ссылку на GitHub можно оставить для загрузки и исходников.
4. На главной странице покажите назначение Полки, снимок плитки, как подключить и отключить Google Calendar, ссылку на установку, поддержку и политику. URL политики должен совпадать с указанным в Branding. В политике раскройте чтение, использование, хранение, передачу и удаление данных, включая локально сохранённые идентификаторы календарей. Проверьте текст всей политики для актуальной сборки перед публикацией.

[Политики Google OAuth](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance) · [Требования к сайту](https://support.google.com/cloud/answer/13464321)

## Шаг 3. Настройте Google Auth Platform

1. [Branding](https://console.cloud.google.com/auth/branding) → Get started. Укажите Polka, рабочий адрес поддержки, контакт разработчика, главную страницу, политику конфиденциальности, при наличии условия использования и Authorized domains. Согласуйте имя и значок с продуктом.
2. [Audience](https://console.cloud.google.com/auth/audience) → External. Для предварительной настройки в Testing добавляйте только нужные аккаунты в Test users. В этом режиме для календаря разрешение истекает через семь дней, доступ ограничен сотней тестировщиков. Не раздавайте эту сборку всем пользователям.
3. [Data Access](https://console.cloud.google.com/auth/scopes) → Add or remove scopes. Добавьте обе строки ниже, затем Update → Save. Сверьте категории доступа в консоли.
4. [Clients](https://console.cloud.google.com/auth/clients) → Create client → Chrome Extension. Имя Polka Chrome. Item ID из шага 1. Скопируйте Client ID. Он должен оканчиваться на `.apps.googleusercontent.com`. Для этого варианта не требуются Client Secret и ручной ввод redirect URL.

### Тексты обоснований для Google

`https://www.googleapis.com/auth/calendar.calendarlist.readonly`

Polka lists the calendars the signed-in user can access so the user can choose which calendars to display in a new-tab tile. We store the selected calendar IDs in that Chrome profile. A single primary calendar cannot support selection across personal, shared and work calendars. Polka does not modify calendars.

`https://www.googleapis.com/auth/calendar.events.readonly`

Polka reads upcoming events from the calendars selected by the user for today, today and tomorrow, or seven days. The tile displays event titles, times, a countdown and available Google Meet links. Free/busy access would omit the titles and meeting links. Events are processed in memory in the browser. Polka does not edit events or send event data to the developer.

[Режимы публикации Google](https://support.google.com/cloud/answer/15549945) · [Разрешения Calendar API](https://developers.google.com/workspace/calendar/api/auth)

## Шаг 4. Соберите отдельную версию

В папке проекта создайте `build/calendar-production/` и сохраните три текстовых файла UTF-8. Эта папка исключена из Git.

| Файл | Содержимое |
|---|---|
| extension-id.txt | Item ID из Chrome Web Store |
| public-key.txt | View public key из той же карточки, можно с заголовком BEGIN PUBLIC KEY |
| client-id.txt | Публичный OAuth Client ID для Chrome Extension проекта выпуска |

Запустите `npm run build:calendar`. Сборщик проверит совпадение ключа с ID и создаст отдельный `release/polka-github-calendar.zip`. Обычный пакет не получает общий ключ. Проверяйте в чистом профиле Chrome. В настройках плитки должна быть кнопка Connect Google Calendar без настройки манифеста. При установке на другом компьютере проверьте совпадение ID.

Для магазина сначала подготовьте актуальный чистый Chrome ZIP с кодом календаря. Команда `python polka/package_calendar.py --store путь-к-архиву.zip` добавляет OAuth в этот пакет и создаёт `release/polka-chrome-calendar.zip`. Это только шаг настройки OAuth. Проверьте политику магазина, разрешение identity, описание передачи данных и предоставьте инструкции для проверки. Обновляйте существующую карточку после проверки пакета.

## Шаг 5. Пройдите проверку Google OAuth

1. Подготовьте рабочую сборку, контакты, сайт и политику. В Audience проекта выпуска выберите Publish app для перехода в In production. Это отдельное действие от отправки расширения в Chrome Web Store. Статус In production сам по себе не означает завершения проверки.
2. В Branding нажмите Verify branding. Исправьте замечания. При статусе Ready to publish нажмите Publish branding в срок, указанный в консоли.
3. Запишите демонстрацию на тестовом аккаунте с вымышленными встречами. Интерфейс экрана согласия Google переключите на English. Покажите новую вкладку, добавление календаря, Connect Google Calendar, весь экран согласия с обоими разрешениями, выбор двух календарей, сохранение и события со временем и ссылкой Meet. Покажите смену периода и Disconnect tile → Save. Скрывайте пароли и личные сведения. Не включайте в запись реальные события пользователей.
4. Разместите ролик по доступной проверяющим ссылке, например YouTube Unlisted. Проверьте доступ без входа. В [Verification Center](https://console.cloud.google.com/auth/verification) откройте проверку Data access. Приложите обоснования обоих разрешений, ссылку на видео, адрес доступной сборки, пошаговую установку и тестирование. При установке через GitHub прямо укажите, что это unpacked Chrome extension. Если Google запросит подтверждение публикации или владения, следуйте требованиям проверяющего.
5. Отправьте запрос на проверку. Следите за письмами и статусом. До одобрения чувствительных разрешений возможны предупреждения и ограничения числа пользователей. Общедоступный выпуск запланируйте после успешной проверки. Проверка магазина проходит отдельно.

[Проверка доступа Google](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) · [Требования к видео](https://support.google.com/cloud/answer/13804565)
