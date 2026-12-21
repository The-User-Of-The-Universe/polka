# Releasing Polka

[Русский](RELEASE.ru.md) · [Hub setup](../hub/INSTALL.md)

1. Update the version in package.json and package-lock.json and record changes in CHANGELOG.md.
2. Follow the [project checks](../CONTRIBUTING.md). After `npm run build`, run `python3 hub/packaging/build-bootstrap.py` and verify the installer with `sh hub-release/bootstrap-hub.sh --check`.
3. Review changes before pushing. Keep personal exports, keys, settings, databases and generated files out of Git.
4. Wait for checks on main to pass. To publish a new version, run these commands on the tested commit.

```sh
tag="v$(node -p 'require("./package.json").version')"
git tag "$tag"
git push origin "$tag"
```

GitHub Actions repeats the tests before publishing the [release](https://github.com/The-User-Of-The-Universe/polka/releases/latest). Verify the README links and the hashes in sha256sums.txt.

- `python3 polka/package.py` creates release/polka.zip with the page, quick start and 40 covers.
- bootstrap-hub.sh contains the Hub and collectors. Server installation is separate.

For static hosting deploy the entire dist/ folder, including css/, js/, icons/, covers/ and previews/. The development build at build/polka.html includes sample data.

Add the exact version without v to polka/changes.json. Keep older entries. Use features and fixes arrays with one row per change in the same seven-language order as translations.json. The build checks this file.
