# Выпуск Polka

[English](RELEASE.md) · [Установка Hub](../hub/INSTALL.ru.md)

1. Обновите версию в package.json и package-lock.json и внесите изменения в CHANGELOG.md.
2. Выполните [проверки проекта](../CONTRIBUTING.md). Команда `python3 hub/packaging/build-bootstrap.py` после `npm run build` создаёт `hub-release/bootstrap-hub.sh`. Проверьте установщик командой `sh hub-release/bootstrap-hub.sh --check`.
3. Проверьте изменения перед отправкой. Не включайте личные выгрузки, ключи, локальные настройки, базы данных и собранные файлы.
4. Дождитесь прохождения проверок в main. Для нового релиза выполните на проверенном коммите следующие команды.

```sh
tag="v$(node -p 'require("./package.json").version')"
git tag "$tag"
git push origin "$tag"
```

GitHub Actions повторяет тесты и публикует [релиз](https://github.com/The-User-Of-The-Universe/polka/releases/latest) только при их успешном завершении. Проверьте ссылки из README и контрольные суммы из SHA256SUMS.txt.

- Polka.html открывается в браузере. Polka.zip также содержит инструкции и примеры плагинов.
- Polka-Covers.zip содержит галерею и обложки.
- bootstrap-hub.sh содержит Hub и сборщики. Установка на сервер выполняется отдельно.

Для статического хостинга используйте только dist/index.html. Файл build/Polka.html предназначен для демонстрации.
