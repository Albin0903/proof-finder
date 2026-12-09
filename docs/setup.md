# Setup and configuration

Configure the Lean 4 execution environment, optional computational math and LaTeX tools, and
plugin settings.

## 1. Install Lean 4 and system tools

Inside Linux, macOS, or your Windows WSL distribution:

1. Install [`elan`](https://github.com/leanprover/elan#installation) (Lean 4 toolchain manager).
2. On Debian / Ubuntu / WSL, install search, sandboxing, and optional PDF rendering packages:

```bash
sudo apt-get update && sudo apt-get install -y ripgrep bubblewrap poppler-utils
```

For Phase C paper compilation, install [`tectonic`](https://tectonic-typesetting.github.io/) (or
`texlive` with `pdflatex`).

## 2. Optional `math_python` scientific environment

`math_python` automatically uses `<workspaces_root>/.pyvenv/bin/python` if present, falling back
to system `python3`. To give workers symbolic and SMT packages:

```bash
python3 -m venv ~/proof-finder-workspaces/.pyvenv
~/proof-finder-workspaces/.pyvenv/bin/pip install sympy numpy scipy mpmath z3-solver
```

## 3. Initialize the shared Mathlib base workspace

Open **Proofs** (`/proofs`) in Hermes Desktop and click **Setup Mathlib**. This creates
`<workspaces_root>/_base` using the configured `lean_toolchain` and downloads prebuilt Mathlib
`.olean` caches via `lake exe cache get`. New projects hardlink `.lake/packages` from `_base`
with near-zero extra disk usage.

If you already have a prebuilt Lean/Mathlib checkout on the same filesystem, point
`mathlib_template_dir` at it to skip downloading.

## 4. Plugin settings (`config.yaml`)

Configure under `plugins.entries.proof-finder.settings` (environment variables override config):

| Setting | Env override | Default | Description |
| --- | --- | --- | --- |
| `runner_mode` | `PROOF_FINDER_RUNNER_MODE` | `"auto"` | `"auto"` (`wsl` on Windows, `local` on Linux/macOS), `"local"`, or `"wsl"` |
| `wsl_distro` | `PROOF_FINDER_WSL_DISTRO` | `"Ubuntu"` | WSL distribution name on Windows; set `""` to use the default WSL distribution |
| `workspaces_root` | `PROOF_FINDER_WORKSPACES_ROOT` | `"~/proof-finder-workspaces"` | Directory inside the runner holding `_base` and per-project workspaces |
| `mathlib_template_dir` | `PROOF_FINDER_MATHLIB_TEMPLATE` | `""` | Optional existing prebuilt Mathlib template directory |
| `lean_toolchain` | `PROOF_FINDER_LEAN_TOOLCHAIN` | `"leanprover/lean4:v4.35.0"` | Lean 4 toolchain used when bootstrapping `_base` |
| `default_timeout_seconds` | — | `90` | Timeout for warm Lean LSP checks and goal queries |
| `comparator_timeout_seconds` | — | `7200` | Timeout for async `lake comparator` runs (`--paranoid` allows at least `14400`) |
| `paper_author_name` | `PROOF_FINDER_PAPER_AUTHOR` | `"Hermes Agent"` | Author name in Phase C LaTeX preambles and PDF metadata |
| `paper_author_affiliation` | `PROOF_FINDER_PAPER_AFFILIATION` | `""` | Optional affiliation line in Phase C LaTeX preambles and PDF metadata |
| `paper_referee_model` | `PROOF_FINDER_PAPER_REFEREE_MODEL` | `""` | Optional fallback cross-model referee ID for Phase C when none is set on the campaign |
| `paper_referee_provider` | `PROOF_FINDER_PAPER_REFEREE_PROVIDER` | `""` | Optional provider for `paper_referee_model` |

Example `config.yaml` snippet:

```yaml
plugins:
  enabled:
    - proof-finder
  entries:
    proof-finder:
      settings:
        runner_mode: auto
        workspaces_root: ~/proof-finder-workspaces
        paper_author_name: "Your Name"
        paper_author_affiliation: "Your Lab"
```

## 5. Ledger and board storage

- Proof ledger SQLite database: `<hermes home>/plugin-data/proof-finder/data.db`
- Campaign Kanban board: `<hermes home>/kanban/boards/proof-finder/kanban.db`
- Lean workspaces: `<workspaces_root>/<project-slug>/`
