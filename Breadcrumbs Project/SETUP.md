# Setting up on a fresh machine

**Platform:** Breadcrumbs | Enterprise Compliance & Record Verification Platform

## Requirements

| Need | Why | Note |
|---|---|---|
| Python **3.10-3.12** | Ledger, API, and 18 KB CPU triage model | Use 3.12 or lower for PyTorch CPU wheels |
| Node **18+** | Bilingual (`বাংলা \| EN`) web frontend | Required only for building/running the UI |
| Docker + ~16 GB RAM | Optional Hyperledger Fabric peer network | Everything else runs natively without Docker |

## One-command setup

```bash
cd "Breadcrumbs Project"
make setup
```

That creates `.venv`, installs the Python package with `[ml,api,dev]` extras, and installs frontend `node_modules`. Then:

```bash
make demo     # 12-act end-to-end ledger walkthrough
make test     # full model + backend test suite
make api      # FastAPI on :8000, docs at /docs
make web      # React UI on :5173
```

Or launch both API and web app together from the repository root:

```bash
python3 run.py
```

On Windows without `make`:

```bash
python -m venv .venv
.venv\Scripts\pip install -e ".[ml,api,dev]"
.venv\Scripts\python -m model.demo
```

If Python 3.12 is not your default interpreter, pass `make setup PY=python3.12`.

## Training the CPU anomaly triage model

The API starts cleanly even without trained weights and reports `"trained": false` directly. To train the 18 KB CPU model (~25 seconds, 5 seeds, no GPU):

```bash
python -m model.run train
```

This writes `model/artefacts/` (`detector-replay.pt`, `scale-replay.npz`, `operating-point-replay.json`, `training.json`). Run `python -m model.run --help` for evaluation and benchmark commands.

## Authentication & persistence defaults

- **Evaluation sign-in (default)**: `BREADCRUMBS_ENFORCE_TOTP=false` enables 1-click passwordless role sign-in via `/api/auth/quick-login` (and 6-digit evaluation codes on `/api/auth/verify`).
- **Production security**: Set `BREADCRUMBS_SECRET_KEY`, `BREADCRUMBS_FIELD_ENCRYPTION_KEY` (AES-Fernet vault encryption), `BREADCRUMBS_LEDGER_PATH` (persistent SQLite block & world-state store), and `BREADCRUMBS_ENFORCE_TOTP=true` + `BREADCRUMBS_TOTP_SECRET`.
- See `DEPLOY.md` and `ENTERPRISE_DEPLOYMENT.md` for Docker and production configuration.

## Troubleshooting

- **`ModuleNotFoundError: model`**: Run `make setup` or `.venv/bin/pip install -e .` from `Breadcrumbs Project/`.
- **Port already in use**: Run `python3 run.py --api-port 8010 --web-port 5174` to move both ports and update CORS automatically.
- **Cold start takes ~40 seconds**: Startup commits 688 corpus documents, runs the accumulator ceremony, computes VDF proofs, and trains the Continuity Gate models on a background thread while `/api/health` responds immediately.
- **Reset local evaluation files**: `backend/ledger.db` and `backend/breadcrumbs.db` are gitignored and rebuilt cleanly on restart.
