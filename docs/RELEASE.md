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

GitHub Actions repeats the tests before publishing the [release](https://github.com/The-User-Of-The-Universe/polka/releases/latest). Verify the README links and the hashes in SHA256SUMS.txt.

- Polka.html opens directly in the browser. Polka.zip adds guides and plugin examples.
- Polka-Covers.zip contains the gallery and covers.
- bootstrap-hub.sh contains the Hub and collectors. Server installation is separate.

For static hosting use only dist/index.html. The development build at build/Polka.html includes sample data.
