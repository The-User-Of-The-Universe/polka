# Publishing Polka

[Русская инструкция](RELEASE.ru.md)

## Prepare the repository

Extract Polka-GitHub.zip into its own directory outside any existing repository. The root should contain package.json, .gitignore and the hidden .github directory. Use Node.js 22 or newer. Node.js 24 is recommended.

```sh
npm run bootstrap
npm run setup:browsers
npm test
```

For the Linux Hub checks, see [Contributing](../CONTRIBUTING.md) and the [CI workflow](../.github/workflows/check.yml). The workflow uses a temporary local SSH server and test keys.

Review the repository visibility and licensing before publishing. No open-source license has been chosen. If you grant one, add the license text and update the README and npm metadata.

## First push to an empty repository

```sh
git init -b main
git add .
git diff --cached --stat
git diff --cached
```

Check that only the intended sources, documentation, artwork and test fixtures are staged. Never commit personal exports, deployment settings, database files, SSH keys, service credentials or generated distribution files. Replace OWNER and REPO with your GitHub account and repository name.

```sh
git commit -m "Prepare Polka and Polka Hub"
git remote add origin https://github.com/The-User-Of-The-Universe/polka.git
git push -u origin main
```

## Release assets

Push a new version tag such as `git push origin v0.1.0` after creating it locally. Only version tag pushes trigger automatic publication after successful tests. The Polka-Hub-Release artifact also contains bootstrap-hub.sh and its embedded Hub ZIP. Smoke-test the clean HTML in a fresh browser profile. Keep the source ZIP separate from the end-user downloads.

| File | Contents |
| --- | --- |
| Polka-Clean.zip | Empty offline start page and quick-start guides |
| Polka-Covers.zip | Offline English gallery and 13 optional covers |
| Polka-Hub.zip | Clean page, Hub, deployment tool, service files and bilingual setup guides |
| Polka-Target.zip | System and user collector installers, probe and bilingual guides |

## Static hosting

Use only the generated dist directory for static hosting. GitHub Pages can serve the standalone page. The optional Python Hub needs its own Linux host. The workflow does not deploy any servers.
