# Commit message convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
Use this format:

```text
<type>(<scope>): <description>
```

Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
`build`, `ci`, and `chore`.

Allowed scopes: `auth`, `api`, `ui`, and `navigation`.

Write the description in imperative mood and lowercase. Do not add a trailing
period, and keep the subject to at most 72 characters. Mark breaking changes
with `!` after the type or scope, for example:

```text
feat(api)!: remove the legacy endpoint
```

VS Code uses the same convention for Copilot-generated commit messages. Its
workspace instruction is configured in `.vscode/settings.json`.
