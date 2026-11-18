# 📋 NeoRepurpose — File Coverage Checklist

Every file in the repo. A box is ticked (✅) only after it has been fully
documented in `docs/CODEBASE_GUIDE.md`.

## Skipped directories (generated/vendor)
- `node_modules/` — NPM vendor packages
- `.venv/` — Python virtual environment
- `__pycache__/` — Python bytecode cache (multiple locations)
- `.git/` — Git version control internals
- `.chroma_db/` — ChromaDB persistence files (binary database)
- Binary data files: `*.pth`, `*.pt`, `*.npz`, `*.db`, `*.sqlite`, `*.sqlite3`, `*.log`, `kg.csv` (981 MB raw data)

---

## Root / Config
- [x] `.vscode/settings.json`
- [x] `files/.env`
- [x] `files/.gitignore`
- [x] `files/README.md`
- [x] `files/requirements.txt`
- [x] `files/technical_details.txt`
- [x] `files/docker-compose.yml`
- [x] `files/test_e2e.py`

## ML Pipeline — `models/`
- [x] `models/gnn_model.py`
- [x] `models/inference.py`

## ML Pipeline — `scripts/`
- [x] `scripts/00_download_data.py`
- [x] `scripts/00b_clean_data.py`
- [x] `scripts/01_featurize_molecules.py`
- [x] `scripts/02_build_hetero_graph.py`
- [x] `scripts/03_train.py`
- [x] `scripts/04_explain.py`
- [x] `scripts/05_demo_inference.py`
- [x] `scripts/debug_n2v.py`
- [x] `scripts/download_sample.py`
- [x] `scripts/generate_mock_kg.py`
- [x] `scripts/populate_smiles.py`
- [x] `scripts/run_phase2.py`
- [x] `scripts/run_phase3.py`
- [x] `scripts/run_phase4.py`

## Data Files — `data/`
- [x] `data/kg.csv` (raw PrimeKG — 981 MB)
- [x] `data/nodes_drug.csv`
- [x] `data/nodes_disease.csv`
- [x] `data/nodes_protein.csv`
- [x] `data/edges_targets.csv`
- [x] `data/edges_treats.csv`
- [x] `data/edges_associates.csv`
- [x] `data/hetero_graph.pt`
- [x] `data/id_maps.json`
- [x] `data/drug_embeddings.npz`
- [x] `data/wal.jsonl`

## Backend — Config & Entry
- [x] `backend/.env`
- [x] `backend/Dockerfile`
- [x] `backend/requirements.txt`
- [x] `backend/alembic.ini`
- [x] `backend/alembic/env.py`
- [x] `backend/alembic/script.py.mako`
- [x] `backend/alembic/README`
- [x] `backend/test_backend.py`
- [x] `backend/test_integration.py`

## Backend — `app/`
- [x] `backend/app/__init__.py`
- [x] `backend/app/main.py`
- [x] `backend/app/config.py`
- [x] `backend/app/test_backend.py`

## Backend — `app/database/`
- [x] `backend/app/database/__init__.py`
- [x] `backend/app/database/postgres.py`
- [x] `backend/app/database/neo4j.py`
- [x] `backend/app/database/chroma.py`

## Backend — `app/models/`
- [x] `backend/app/models/__init__.py`
- [x] `backend/app/models/user.py`
- [x] `backend/app/models/project.py`
- [x] `backend/app/models/history.py`
- [x] `backend/app/models/twin.py`

## Backend — `app/schemas/`
- [x] `backend/app/schemas/__init__.py`
- [x] `backend/app/schemas/user.py`

## Backend — `app/routers/`
- [x] `backend/app/routers/__init__.py`
- [x] `backend/app/routers/auth.py`
- [x] `backend/app/routers/prediction.py`
- [x] `backend/app/routers/search.py`
- [x] `backend/app/routers/molecule.py`
- [x] `backend/app/routers/explain.py`
- [x] `backend/app/routers/dashboard.py`
- [x] `backend/app/routers/task.py`

## Backend — `app/services/`
- [x] `backend/app/services/__init__.py`
- [x] `backend/app/services/auth_service.py`
- [x] `backend/app/services/blackout_manager.py`
- [x] `backend/app/services/graph_service.py`
- [x] `backend/app/services/model_service.py`
- [x] `backend/app/services/molecule_service.py`
- [x] `backend/app/services/prediction_service.py`

## Backend — `app/workers/`
- [x] `backend/app/workers/__init__.py`
- [x] `backend/app/workers/celery_app.py`
- [x] `backend/app/workers/tasks.py`

## Backend — `scripts/`
- [x] `backend/scripts/ingest_neo4j.py`
- [x] `backend/scripts/init_neo4j.py`
- [x] `backend/scripts/setup_chroma.py`
- [x] `backend/scripts/setup_neo4j.py`

## Frontend — Config
- [x] `frontend/.env`
- [x] `frontend/.gitignore`
- [x] `frontend/.oxlintrc.json`
- [x] `frontend/Dockerfile`
- [x] `frontend/README.md`
- [x] `frontend/index.html`
- [x] `frontend/package.json`
- [x] `frontend/postcss.config.js`
- [x] `frontend/tailwind.config.js`
- [x] `frontend/vite.config.js`

## Frontend — `src/`
- [x] `frontend/src/main.jsx`
- [x] `frontend/src/App.jsx`
- [x] `frontend/src/App.css`
- [x] `frontend/src/index.css`

## Frontend — `src/api/`
- [x] `frontend/src/api/client.js`
- [x] `frontend/src/api/auth.js`
- [x] `frontend/src/api/prediction.js`
- [x] `frontend/src/api/search.js`
- [x] `frontend/src/api/molecule.js`
- [x] `frontend/src/api/explain.js`

## Frontend — `src/store/`
- [x] `frontend/src/store/index.js`

## Frontend — `src/hooks/`
- [x] `frontend/src/hooks/usePrediction.js`

## Frontend — `src/components/`
- [x] `frontend/src/components/BlackoutController.jsx`
- [x] `frontend/src/components/ExplainabilityGraph.jsx`
- [x] `frontend/src/components/MoleculeViewer.jsx`
- [x] `frontend/src/components/layout/Layout.jsx`
- [x] `frontend/src/components/layout/Navbar.jsx`
- [x] `frontend/src/components/layout/Sidebar.jsx`

## Frontend — `src/pages/`
- [x] `frontend/src/pages/Dashboard.jsx`
- [x] `frontend/src/pages/PredictionNew.jsx`
- [x] `frontend/src/pages/History.jsx`
- [x] `frontend/src/pages/DigitalTwin.jsx`

## Frontend — `src/assets/`
- [x] `frontend/src/assets/hero.png`
- [x] `frontend/src/assets/react.svg`
- [x] `frontend/src/assets/vite.svg`

## Frontend — `public/`
- [x] `frontend/public/favicon.svg`
- [x] `frontend/public/icons.svg`

---

**Total files tracked: 96**
**Coverage: 96/96 (100%)**
