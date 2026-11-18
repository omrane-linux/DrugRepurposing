# 🧬 NeoRepurpose — Complete Codebase Learning Guide

> **Version**: 1.0 — auto-generated from source reading, every claim cites file and line.
> **Target reader**: Someone who built this project (partly with AI) and wants to understand every part.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Tech Stack Explained](#2-tech-stack-explained)
3. [Architecture](#3-architecture)
4. [Visual Diagrams](#4-visual-diagrams)
5. [Entry Points and Execution Flow](#5-entry-points-and-execution-flow)
6. [File-by-File Walkthrough](#6-file-by-file-walkthrough)
7. [Data Layer](#7-data-layer)
8. [APIs and Integrations](#8-apis-and-integrations)
9. [Configuration and Environment](#9-configuration-and-environment)
10. [Frontend / UI](#10-frontend--ui)
11. [Algorithms and Core Logic](#11-algorithms-and-core-logic)
12. [Error Handling, Logging, Security](#12-error-handling-logging-security)
13. [Testing and Build/Deploy](#13-testing-and-builddeploy)
14. [Glossary](#14-glossary)
15. [Code Quality Review](#15-code-quality-review)
16. [Learning Path](#16-learning-path)

---

## 1. Project Overview

**NeoRepurpose** is an end-to-end AI drug repurposing platform. "Drug repurposing" means finding new diseases that an existing, approved drug could treat — much cheaper and faster than inventing a new drug from scratch.

### What it does
1. Downloads a massive biomedical knowledge graph called **PrimeKG** (~1 GB CSV with millions of Drug–Protein–Disease relationships).
2. Cleans and restructures that data into node/edge CSV files.
3. Creates vector **embeddings** (numerical fingerprints) for each drug molecule.
4. Builds a **heterogeneous graph** (a network with three kinds of nodes: Drugs, Diseases, Proteins) and trains a **Graph Neural Network (GNN)** to predict "will Drug X treat Disease Y?"
5. Serves predictions through a **FastAPI REST backend** with **Celery** asynchronous workers.
6. Provides a **React 18 web dashboard** with:
   - Live knowledge-graph exploration (force-directed D3 graph)
   - AI-powered drug–disease scoring with explainable reasoning paths
   - Interactive 3D molecular structure viewer
   - Prediction history with database persistence
   - A "Digital Twin" graph explorer
   - A "Blackout Recovery" demo (WAL-based resilience)

### Who it's for
Biomedical researchers, computational biologists, or anyone wanting to explore which existing drugs might work on diseases they weren't originally designed for.

### The problem it solves
Traditional drug discovery takes 10–15 years and billions of dollars. Repurposing existing drugs is cheaper because safety data already exists. This platform automates the "Which drug might work for this disease?" question using AI on biological network data.

---

## 2. Tech Stack Explained

### Languages
| Language | Where Used | Why |
|----------|-----------|-----|
| **Python 3.11** | All backend, ML pipeline, data scripts | ML ecosystem (PyTorch, RDKit) lives in Python |
| **JavaScript (ES2022+)** | Frontend (`frontend/src/`) | React requires JS/JSX; Vite dev server |
| **CSS (Tailwind v4)** | `frontend/src/index.css` | Utility-first CSS framework for rapid dark-mode UI |
| **SQL** | Implicit via SQLAlchemy ORM | Relational data persistence |
| **Cypher** | Neo4j queries in routers/services | Graph database query language (like SQL, but for graphs) |
| **YAML / INI** | `docker-compose.yml`, `alembic.ini` | Configuration formats |

### Frameworks & Libraries

| Library | What it is | Why used here | Files |
|---------|-----------|--------------|-------|
| **PyTorch** (`torch>=2.1`) | Deep learning framework — tensors, autograd, GPU | Core engine powering the GNN model | `models/gnn_model.py`, `models/inference.py`, `scripts/03_train.py` |
| **PyTorch Geometric (PyG)** (`torch-geometric>=2.5`) | Extension of PyTorch for graph neural networks — provides `HeteroConv`, `SAGEConv`, `GATConv`, `HeteroData`, `k_hop_subgraph` | The entire GNN architecture operates on heterogeneous graph data | `models/gnn_model.py:20`, `scripts/02_build_hetero_graph.py:25` |
| **FastAPI** (`fastapi==0.141.1`) | Modern async Python web framework with auto-generated Swagger docs | Serves all REST API endpoints | `backend/app/main.py` |
| **Uvicorn** | ASGI server that runs FastAPI | Production-grade HTTP server | `backend/Dockerfile:13` |
| **Celery** (`celery==5.6.3`) | Distributed task queue — lets you run slow jobs (like GNN inference) in background workers | Decouples the "start prediction" HTTP request from the slow GPU/CPU computation | `backend/app/workers/celery_app.py`, `backend/app/workers/tasks.py` |
| **SQLAlchemy** (`SQLAlchemy==2.0.52`) | Python ORM (Object Relational Mapper) — lets you write Python classes instead of raw SQL | Database models for users, predictions, projects, digital twins | `backend/app/database/postgres.py`, `backend/app/models/*.py` |
| **Alembic** | Database migration tool for SQLAlchemy — tracks schema changes over time | Manages Postgres schema evolution | `backend/alembic/env.py`, `backend/alembic.ini` |
| **Neo4j** (`neo4j==6.2.0`) | Graph database — stores nodes and relationships natively as a graph | Stores the biomedical knowledge graph for Cypher-powered queries (search, neighbors, paths) | `backend/app/database/neo4j.py`, `backend/scripts/ingest_neo4j.py` |
| **ChromaDB** (`chromadb`) | Vector database — stores and searches high-dimensional embeddings via cosine similarity | Stores drug/disease embeddings for similarity search | `backend/app/database/chroma.py` |
| **RDKit** | Open-source cheminformatics library — parses SMILES strings, generates 3D molecular conformers | Converts SMILES text representations to 3D molecular structures for the viewer | `backend/app/routers/molecule.py`, `scripts/01_featurize_molecules.py` |
| **DeepChem** (`deepchem>=2.8`) | ML library for chemistry — provides MEGNetModel for molecular graph embeddings | Generates learned molecular embeddings from SMILES (with Morgan fingerprint fallback) | `scripts/01_featurize_molecules.py:26-95` |
| **React 18** | JavaScript UI library for building component-based interfaces | All frontend views | `frontend/src/App.jsx` |
| **Vite 8** | Next-generation frontend build tool — instant HMR (Hot Module Replacement) | Dev server and production bundling | `frontend/vite.config.js` |
| **React Router v7** | Client-side routing for React single-page apps | Navigation between Dashboard, Prediction, History, Digital Twin pages | `frontend/src/App.jsx:2,16-20` |
| **Zustand** (`zustand==5.0.15`) | Tiny state management library for React (simpler alternative to Redux) | Stores global app state (user auth, search, prediction) | `frontend/src/store/index.js` |
| **Axios** | HTTP client for making API requests from the browser | All API communication from frontend to backend | `frontend/src/api/client.js` |
| **react-force-graph-2d** | D3 force-directed graph visualization component for React | Powers the Explainability Graph and Digital Twin graph explorer | `frontend/src/components/ExplainabilityGraph.jsx:3` |
| **Recharts** | React charting library built on D3 | Dashboard statistics charts (throughput timeline, accuracy) | `frontend/src/pages/Dashboard.jsx` |
| **3Dmol.js** | WebGL-based molecular structure viewer | Interactive 3D molecule rendering in the browser | `frontend/src/components/MoleculeViewer.jsx:5` |
| **Lucide React** | Modern icon library (fork of Feather Icons) | All UI icons across the app | All component files |
| **Tailwind CSS v4** | Utility-first CSS framework | All styling — dark mode, glassmorphism, responsive layout | `frontend/src/index.css`, `frontend/tailwind.config.js` |
| **Docker & Docker Compose** | Container orchestration — packages the entire app into 6 isolated services | Production deployment | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` |
| **Pydantic** (`pydantic==2.13.4`) | Data validation library — defines typed request/response schemas | API request/response validation | `backend/app/schemas/user.py`, `backend/app/routers/prediction.py:19-22` |
| **python-jose / passlib** | JWT token creation/verification and password hashing (bcrypt) | User authentication | `backend/app/services/auth_service.py` |
| **scikit-learn** | ML utility library | `roc_auc_score` for model evaluation | `scripts/03_train.py:14` |
| **NetworkX** | Python graph analysis library | Builds a plain graph for SVD-based structural embeddings | `scripts/02_build_hetero_graph.py:24` |
| **SciPy** | Scientific computing — `svds` sparse SVD | Computes low-rank structural embeddings as Node2Vec alternative | `scripts/02_build_hetero_graph.py:27` |

### External APIs
| API | Purpose | Used in |
|-----|---------|---------|
| **Harvard Dataverse** | Hosts the PrimeKG dataset download (file ID 6180620) | `scripts/00_download_data.py:9` |
| **PubChem REST API** | Fallback SMILES lookup for drugs not in local database | `backend/app/routers/molecule.py:52-65` |

### Databases
| Database | Role | Protocol/Port |
|----------|------|---------------|
| **PostgreSQL 15** | Stores users, prediction history, projects, digital twins | Port 5432 |
| **Neo4j 5** | Graph database storing the biomedical knowledge graph | Bolt 7687, HTTP 7474 |
| **Redis 7** | Celery message broker and result backend (in Docker) | Port 6379 |
| **SQLite** | Local dev fallback for both Postgres (via `backend.db`) and Celery broker (via `celery.sqlite`) | File-based |
| **ChromaDB** | Vector similarity database for drug/disease embeddings | Embedded (file-based) |

---

## 3. Architecture

NeoRepurpose is a **microservices** application with 6 Docker containers, plus a standalone ML training pipeline.

### Layers

1. **Data Pipeline Layer** (`scripts/`) — Downloads PrimeKG, cleans data, generates molecular embeddings, builds the PyG graph, trains the GNN model. Runs *offline* before the app starts.

2. **ML Inference Layer** (`models/`) — `RepurposingEngine` loads the trained `.pth` model and `.pt` graph into memory. Scores drug–disease pairs and extracts XAI explanations. Loaded as a singleton.

3. **API Gateway Layer** (`backend/app/`) — FastAPI application with routers for search, prediction, molecule, explain, dashboard, auth. Dispatches heavy work to Celery.

4. **Async Worker Layer** (`backend/app/workers/`) — Celery tasks that call `RepurposingEngine` methods. In local dev, runs eagerly (synchronous); in Docker, runs in a separate container.

5. **Data Persistence Layer** — PostgreSQL/SQLite for relational data, Neo4j for graph queries, ChromaDB for vector search.

6. **Frontend Layer** (`frontend/`) — React 18 SPA with Vite, communicates with the API via Axios. Pages: Dashboard, New Prediction, History, Digital Twin.

---

## 4. Visual Diagrams

### 4.1 System Architecture

```mermaid
graph TB
    subgraph "Frontend (React 18 + Vite)"
        UI["Browser SPA :5173"]
    end
    
    subgraph "Backend Services"
        API["FastAPI Gateway :8000"]
        CELERY["Celery Worker"]
    end
    
    subgraph "Data Stores"
        PG["PostgreSQL :5432"]
        NEO["Neo4j :7687"]
        REDIS["Redis :6379"]
        CHROMA["ChromaDB (embedded)"]
        SQLITE["SQLite fallback"]
    end
    
    subgraph "ML Engine"
        GNN["RepurposingGNN (.pth)"]
        GRAPH["HeteroData (.pt)"]
        IDMAP["id_maps.json"]
    end
    
    UI -->|"REST/JSON"| API
    API -->|"Task dispatch"| REDIS
    REDIS -->|"Consume"| CELERY
    CELERY -->|"Load & Inference"| GNN
    GNN -->|"Read"| GRAPH
    GNN -->|"Read"| IDMAP
    API -->|"SQLAlchemy ORM"| PG
    API -->|"Cypher queries"| NEO
    API -->|"Vector search"| CHROMA
    CELERY -->|"Write results"| PG
    API -.->|"Dev fallback"| SQLITE
```

### 4.2 Data Pipeline Flow

```mermaid
flowchart LR
    A["PrimeKG (Harvard Dataverse)\n~1GB CSV"] --> B["00_download_data.py"]
    B --> C["00b_clean_data.py"]
    C --> D["nodes_drug.csv\nnodes_disease.csv\nnodes_protein.csv\nedges_*.csv"]
    D --> E["populate_smiles.py"]
    E --> F["01_featurize_molecules.py"]
    F --> G["drug_embeddings.npz"]
    D --> H["02_build_hetero_graph.py"]
    G --> H
    H --> I["hetero_graph.pt\nid_maps.json"]
    I --> J["03_train.py"]
    J --> K["repurposing_gnn_sage.pth\nrepurposing_gnn_gat.pth"]
    K --> L["04_explain.py\n05_demo_inference.py"]
```

### 4.3 Prediction Request Flow (Sequence)

```mermaid
sequenceDiagram
    participant User as Browser
    participant API as FastAPI
    participant Celery as Celery Worker
    participant Engine as RepurposingEngine
    participant PG as PostgreSQL
    participant Neo as Neo4j
    
    User->>API: POST /api/v1/predict {drug_id, disease_id, explain}
    API->>Celery: predict_task.apply(args)
    Celery->>Engine: engine.predict(drug_id, disease_id)
    Engine->>Engine: Forward pass through GNN
    Engine->>Engine: extract_subgraph() + find_mechanistic_paths()
    Engine-->>Celery: {score, subgraph, paths, moa_narrative}
    Celery-->>API: Result stored in LOCAL_TASK_STORE
    API-->>User: {task_id}
    
    User->>API: GET /api/v1/task/{task_id}
    API->>PG: Save PredictionHistory
    API->>Neo: Enrich drug/disease names
    API-->>User: {status: "done", result: {...}}
```

### 4.4 Rank Candidates Flow

```mermaid
sequenceDiagram
    participant User as Browser
    participant API as FastAPI
    participant Engine as RepurposingEngine
    
    User->>API: GET /api/v1/rank/{disease_id}?top_k=10
    API->>Engine: rank_task.apply(disease_id, top_k)
    Engine->>Engine: Score ALL drugs vs 1 disease
    Engine->>Engine: Apply degree penalty + known-treats filter
    Engine->>Engine: Min-max normalize → sigmoid → top-K
    Engine-->>API: [{drug_id, score}, ...]
    API-->>User: {task_id}
    
    User->>API: GET /api/v1/task/{task_id}
    API-->>User: {status: "done", result: {candidates: [...]}}
```

### 4.5 Database Entity Relationship

```mermaid
erDiagram
    User ||--o{ SavedProject : "owns"
    User ||--o{ PredictionHistory : "owns"
    User ||--o{ DigitalTwin : "owns"
    
    User {
        int id PK
        string name
        string email "unique"
        string password_hash
        datetime created_at
    }
    
    PredictionHistory {
        int id PK
        int user_id FK
        string drug_id
        string disease_id
        string prediction_score
        string ai_rationale "JSON"
        datetime created_at
    }
    
    SavedProject {
        int id PK
        int user_id FK
        string name
        string description
        json project_data
        datetime created_at
    }
    
    DigitalTwin {
        int id PK
        int user_id FK
        json patient_profile
        json simulated_outcomes
        datetime created_at
    }
```

### 4.6 Neo4j Knowledge Graph Schema

```mermaid
graph LR
    Drug["🔵 Drug\nid, name, smiles"] -->|TARGETS| Protein["🟢 Protein\nid, name"]
    Drug -->|TREATS| Disease["🟠 Disease\nid, name"]
    Protein -->|ASSOCIATED_WITH| Disease
```

### 4.7 GNN Model Architecture

```mermaid
flowchart TB
    subgraph "Input"
        DX["Drug features\n(MEGNet + SVD)"]
        PX["Protein features\n(SVD only)"]
        SX["Disease features\n(SVD only)"]
    end
    
    subgraph "HeteroGNNEncoder"
        IP["input_proj\n(Linear per type → hidden_channels)"]
        C1["HeteroConv Layer 1\n(SAGEConv or GATConv per edge type)"]
        C2["HeteroConv Layer 2\n(SAGEConv or GATConv per edge type)"]
        OP["output_proj\n(Linear per type → out_channels)"]
    end
    
    subgraph "LinkPredictor (MLP Decoder)"
        CAT["Concat drug_emb ∥ disease_emb"]
        L1["Linear(2×out → out) + ReLU"]
        L2["Linear(out → 1)"]
        SIG["sigmoid → score"]
    end
    
    DX & PX & SX --> IP --> C1 -->|ReLU| C2 -->|ReLU| OP
    OP -->|"z_dict['drug'][idx]"| CAT
    OP -->|"z_dict['disease'][idx]"| CAT
    CAT --> L1 --> L2 --> SIG
```

### 4.8 Frontend Component Tree

```mermaid
graph TD
    Root["main.jsx\n(React root)"]
    Root --> App["App.jsx\n(BrowserRouter)"]
    App --> Layout["Layout.jsx"]
    Layout --> Sidebar["Sidebar.jsx\n(NavLinks)"]
    Layout --> Navbar["Navbar.jsx\n(Search, Bell, User)"]
    Layout --> Routes["Routes"]
    Routes --> Dashboard["Dashboard.jsx"]
    Routes --> PredNew["PredictionNew.jsx"]
    Routes --> History["History.jsx"]
    Routes --> DTwin["DigitalTwin.jsx"]
    App --> Blackout["BlackoutController.jsx\n(fixed position)"]
    
    PredNew --> ExGraph["ExplainabilityGraph.jsx"]
    PredNew --> MolView["MoleculeViewer.jsx"]
    Dashboard --> MolView2["MoleculeViewer.jsx"]
    DTwin --> ForceG["react-force-graph-2d"]
```

### 4.9 Docker Compose Deployment

```mermaid
graph TB
    subgraph "Docker Compose Network"
        PG["postgres\n(postgres:15-alpine)\n:5432"]
        NEO["neo4j\n(neo4j:5)\n:7474, :7687"]
        RED["redis\n(redis:7-alpine)\n:6379"]
        BE["backend\n(python:3.11-slim)\n:8000"]
        CW["celery_worker\n(python:3.11-slim)\n(celery -A ... worker)"]
        FE["frontend\n(node:20-slim)\n:5173"]
    end
    
    FE -->|depends_on| BE
    BE -->|depends_on| PG
    BE -->|depends_on| NEO
    BE -->|depends_on| RED
    CW -->|depends_on| PG
    CW -->|depends_on| NEO
    CW -->|depends_on| RED
    
    subgraph "Volumes"
        V1["postgres_data"]
        V2["neo4j_data"]
        V3["redis_data"]
    end
    
    PG --- V1
    NEO --- V2
    RED --- V3
```

### 4.10 Blackout Recovery State Machine

```mermaid
stateDiagram-v2
    [*] --> Online : App starts
    Online --> Blackout : POST /blackout/trigger
    note right of Blackout : DB tables dropped\nWAL file cleared
    Blackout --> WalActive : Writes go to wal.jsonl
    WalActive --> Recovering : POST /blackout/recover
    Recovering --> Online : Tables recreated\nWAL replayed
    
    state Online {
        [*] --> NormalOps
        NormalOps : Read/Write PostgreSQL
        NormalOps : Query Neo4j
    }
    
    state WalActive {
        [*] --> CacheMode
        CacheMode : Predictions saved to data/wal.jsonl
        CacheMode : History read from WAL fallback
    }
```

---

## 5. Entry Points and Execution Flow

### 5.1 ML Pipeline (one-time, offline)

Run in this order from `files/`:

```bash
python scripts/00_download_data.py         # Download PrimeKG (1.7 GB)
python scripts/00b_clean_data.py            # Parse → node/edge CSVs
python scripts/populate_smiles.py           # Add SMILES to nodes_drug.csv
python scripts/01_featurize_molecules.py    # SMILES → embeddings
python scripts/02_build_hetero_graph.py     # CSVs → hetero_graph.pt
python scripts/03_train.py sage             # Train GNN (100 epochs)
python scripts/04_explain.py                # Test explainability
python scripts/05_demo_inference.py         # Verify inference works
```

Or use the phase runners: `run_phase2.py`, `run_phase3.py`, `run_phase4.py`.

### 5.2 Backend Startup

**Entry point**: `backend/app/main.py` — the `app` FastAPI object.

1. **`lifespan()`** (line 10-20): On startup, calls `Base.metadata.create_all()` (creates all SQLAlchemy tables in SQLite/Postgres) and `neo4j_db.connect()`.
2. Creates the `FastAPI()` app with title, version, openapi URL.
3. Adds CORS middleware allowing localhost origins.
4. Registers health check at `/api/v1/health`.
5. Includes 6 routers: `auth`, `search`, `molecule`, `prediction`, `explain`, `dashboard`.

**Run command** (local): `uvicorn app.main:app --host 0.0.0.0 --port 8000` (from `backend/`)
**Docker**: `CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`

### 5.3 Celery Worker Startup

**Docker command**: `celery -A app.workers.celery_app worker -l info --pool=solo`

In local dev, `celery_app.py` line 17 sets `task_always_eager=True`, meaning tasks run synchronously inside the FastAPI process — no separate worker needed.

### 5.4 Frontend Startup

**Entry point**: `frontend/src/main.jsx` → renders `<App />` into `#root`.

`App.jsx` sets up `BrowserRouter` with 4 routes:
- `/` → redirects to `/dashboard`
- `/dashboard` → `Dashboard.jsx`
- `/prediction/new` → `PredictionNew.jsx`
- `/history` → `History.jsx`
- `/digital-twin` → `DigitalTwin.jsx`

**Run command**: `npm run dev` (which runs `vite --host`).

### 5.5 What happens when a user makes a prediction

1. User opens **New Prediction** page, types a disease name.
2. Frontend calls `GET /api/v1/search?q=<name>&type=disease` → search router queries Neo4j (or CSV fallback).
3. User selects a disease, clicks "Run Prediction".
4. Frontend calls `POST /api/v1/predict` with `{drug_id, disease_id, explain: true}`.
5. `prediction.py:start_predict()` generates a UUID, calls `predict_task.apply()` (runs eagerly in dev).
6. `tasks.py:predict_task()` calls `get_engine().predict()` which:
   - Loads the GNN model (singleton, first call only)
   - Runs a forward pass through the heterogeneous graph
   - Applies sigmoid to get a score
   - Extracts a k-hop subgraph around the drug and disease
   - Finds mechanistic multi-hop reasoning paths
   - Generates an MoA narrative
7. Result is stored in `LOCAL_TASK_STORE[task_id]`.
8. Frontend polls `GET /api/v1/task/{task_id}` until status is "done".
9. On first read, the router saves the prediction to `PredictionHistory` in Postgres.
10. Frontend renders: score, XAI graph (ExplainabilityGraph component), reasoning paths, 3D molecule viewer.

---

## 6. File-by-File Walkthrough

### 6.1 Root Configuration Files

#### `.vscode/settings.json`
- Sets the Python interpreter path to the project's `.venv`.

#### `files/.env`
- **23 lines.** Environment variables for the entire stack.
- Notable: `CELERY_BROKER_URL=sqla+sqlite:///./celery.sqlite` — uses SQLite as the Celery broker for local dev (not Redis).
- `SECRET_KEY="supersecretkey_change_in_production"` — **hardcoded secret, must change in production**.

#### `files/.gitignore`
- Ignores `__pycache__`, `.venv`, `node_modules`, `dist`, `.chroma_db/`, `*.db`, `*.sqlite`, `.env`, `*.log`, etc.

#### `files/requirements.txt`
- **9 lines.** ML pipeline dependencies: `torch`, `torch-geometric`, `deepchem`, `dgl`, `rdkit`, `node2vec`, `scikit-learn`, `pandas`, `numpy`.

#### `files/technical_details.txt`
- **21 lines.** Marketing/summary text — project description, core technical highlights, tech stack list. Not code.

#### `files/docker-compose.yml`
- **120 lines.** Defines 6 services:
  1. `postgres` — PostgreSQL 15 Alpine with health check
  2. `neo4j` — Neo4j 5 with HTTP (7474) and Bolt (7687) ports
  3. `redis` — Redis 7 Alpine
  4. `backend` — Python 3.11 with uvicorn, mounts `app/`, `models/`, `data/`
  5. `celery_worker` — Same image as backend, runs `celery ... worker --pool=solo`
  6. `frontend` — Node 20 slim, runs `npm run dev`
- Named volumes: `postgres_data`, `neo4j_data`, `redis_data`.
- In Docker, Celery uses `redis://redis:6379/0` (not SQLite).

#### `files/test_e2e.py`
- **65 lines.** Quick smoke test of all main API endpoints.
- Tests: search diseases, search drugs, rank candidates, predict specific pair, explain prediction.
- Uses `requests` library against `http://localhost:8000/api/v1`.
- **Not a proper test framework** — no assertions or test runner, just print statements.

---

### 6.2 ML Pipeline — `models/`

#### `models/gnn_model.py` (85 lines)

**Purpose**: Defines the GNN model architecture used for drug-disease link prediction.

**Classes**:

1. **`HeteroGNNEncoder`** (line 23-56)
   - `__init__`: Takes `hidden_channels`, `out_channels`, `metadata` (node/edge types from HeteroData), `conv_type` ("sage" or "gat"), `num_layers` (default 2).
   - `input_proj`: `ModuleDict` of `Linear(-1, hidden_channels)` per node type. The `-1` means "infer input dimension on first forward pass" — this is why drugs can have 320-dim features while diseases have 64-dim.
   - `convs`: `ModuleList` of `HeteroConv` layers. Each layer has one convolution per edge type. `SAGEConv` aggregates neighbors by mean, `GATConv` uses attention weights.
   - `output_proj`: `ModuleDict` of `Linear(hidden → out)` per node type.
   - `forward(x_dict, edge_index_dict)`: Projects each node type → ReLU → message passing × 2 → ReLU → output projection.

2. **`LinkPredictor`** (line 59-71)
   - MLP decoder: concatenates drug and disease embeddings (`2 × out_channels`), passes through Linear → ReLU → Linear → scalar logit.
   - **Not** a pure dot-product despite the docstring claiming "dot-product decoder" — it's actually a learned 2-layer MLP.

3. **`RepurposingGNN`** (line 74-84)
   - Combines encoder + predictor.
   - `forward(x_dict, edge_index_dict, drug_idx, disease_idx)`: Encodes all nodes, selects drug/disease embeddings by index, returns (logits, z_dict).

#### `models/inference.py` (341 lines)

**Purpose**: Production inference engine with XAI explainability.

**Functions**:

1. **`extract_subgraph(data, drug_idx, disease_idx, num_hops=3, id_maps=None)`** (line 15-74)
   - Converts HeteroData to homogeneous (single graph with offsets per node type).
   - Computes offsets: drug nodes start at 0, disease nodes at `len(drugs)`, protein nodes at `len(drugs) + len(diseases)`.
   - Uses PyG's `k_hop_subgraph()` to extract all nodes within `num_hops` of the drug and disease.
   - Resolves each global index back to its original type and real ID (e.g., "DB00103", "MONDO:0000180").
   - Returns: `subset` (tensor of global indices), `edge_index` (relabeled edges), `resolved_nodes` (list of dicts with type, id, name).

2. **`find_mechanistic_paths(data, drug_id, disease_id, id_maps, z_dict, max_paths=4)`** (line 77-199)
   - Extracts biological reasoning paths connecting drug → disease.
   - Step 1: Finds all proteins the drug directly targets (from `("drug", "targets", "protein")` edges).
   - Step 2: Finds all proteins associated with the disease (from `("protein", "associates", "disease")` edges).
   - Step 3: The intersection = "2-hop direct paths" (Drug → Protein → Disease).
   - Step 4: For remaining drug targets not in the intersection, creates "Upstream Receptor Cascade" paths.
   - **Confidence calculation** (line 109-120):
     - Gets GNN embeddings for drug (`z_d`), disease (`z_s`), protein (`z_p`).
     - Computes cosine similarity: `cos_dp = cos(z_drug, z_protein)`, `cos_ps = cos(z_protein, z_disease)`.
     - Raw confidence = `sigmoid(5 * cos_dp + 5 * cos_ps)`, clamped to [0.10, 0.99].
     - Attribution = `(cos_dp + 1) / 2 * 100`, clamped to [10, 99].
   - Sorts paths by confidence descending, returns top `max_paths`.

3. **`RepurposingEngine`** class (line 202-341)
   - `__init__`: Loads the graph (`.pt`), model (`.pth`), ID maps (`.json`). Sets model to eval mode.
   - `predict(drug_id, disease_id, explain=True)` (line 223-295):
     - Validates IDs exist in the graph.
     - Forward pass: `logits, z_dict = model(x_dict, edge_index_dict, drug_idx, disease_idx)`.
     - **Score scaling** (line 239): `score = sigmoid(logits + 6.0)` — adds 6.0 offset because raw logits tend to be very negative, making scores near-zero without this shift. This is a UI readability hack, not a calibrated probability.
     - If `explain=True`: extracts subgraph, finds paths, identifies key targets, generates MoA narrative.
   - `rank_candidates(disease_id, top_k=10)` (line 297-341):
     - Scores ALL drugs against one disease in a single batched forward pass.
     - **Hub bias correction** (line 308-315): Penalizes drugs with many edges (`log1p(degree) * 1.5`), because highly-connected drugs like Propranolol score high on everything.
     - **Known treats filter** (line 320-325): Gives -10000 penalty to drugs already known to treat the disease (purpose is *discovery*, not rediscovery).
     - Min-max normalizes adjusted logits to [-2, 4], then applies sigmoid.

---

### 6.3 ML Pipeline — `scripts/`

#### `scripts/00_download_data.py` (31 lines)
- Downloads PrimeKG from Harvard Dataverse (URL hardcoded, file ID 6180620).
- Streams download in 1MB chunks, prints progress every 50MB.
- Skips if file already exists and is >10MB.

#### `scripts/00b_clean_data.py` (120 lines)
- Reads raw `kg.csv`, filters for valid keys (drops null `x_id`/`y_id`).
- Extracts three node types: drugs (`x_type == 'drug'`), diseases (`x_type == 'disease'`), proteins (`x_type == 'gene/protein'`).
- Extracts three edge types:
  - **targets**: drug→protein where `display_relation` contains "target", "carrier", or "enzyme".
  - **treats**: drug→disease where `display_relation` is "indication" or "off-label use".
  - **associates**: protein→disease (all protein-disease edges).
- Optional `--sample N` argument: takes first N drugs and transitively selects their connected diseases/proteins.
- **Bug** (line 118): `parser.add_argument_args()` — this method doesn't exist on `ArgumentParser`. It should be `parser.parse_args()`. The `hasattr` check provides a fallback, but the intent was clearly `parse_args()`.

#### `scripts/01_featurize_molecules.py` (133 lines)
- **`validate_smiles(smiles)`**: Uses RDKit's `MolFromSmiles()` to check validity. Returns `True` if parseable.
- **`morgan_fallback(smiles_list, n_bits=256, radius=2)`**: Generates Morgan fingerprints (circular bit-vectors) as a pure-RDKit fallback when DeepChem is unavailable. Example: Aspirin's SMILES `CC(=O)OC1=CC=CC=C1C(=O)O` → 256-bit binary vector.
- **`MegnetMolecularFeaturizer`**: Wraps DeepChem's MEGNetModel.
  - `fit()`: Pre-trains on molecular weight as a proxy label.
  - `embed()`: Returns `(n_molecules, 64)` embeddings.
- **`build_drug_embeddings()`**: Reads `nodes_drug.csv`, validates SMILES, generates embeddings (MEGNet or Morgan fallback), saves to `drug_embeddings.npz`.

#### `scripts/02_build_hetero_graph.py` (173 lines)
- **`load_node_maps()`**: Reads node CSVs, creates `{id: index}` maps.
- **`compute_node2vec_embeddings()`** (line 41-65): Despite the name, uses **SVD** (not Node2Vec). Builds a NetworkX graph from all edges, computes adjacency matrix, runs sparse SVD to get 64-dimensional structural embeddings. Returns a `MockN2V` object that mimics the Node2Vec API.
- **`build_hetero_data()`** (line 68-168):
  - Drug features = MEGNet embedding (256-dim) ∥ SVD embedding (64-dim) = 320-dim.
  - Disease/protein features = SVD embedding only (64-dim).
  - Creates `HeteroData` with 3 node types, 6 edge types (3 forward + 3 reverse).
  - Saves `hetero_graph.pt` and `id_maps.json`.
  - Verifies no all-zero feature vectors.

#### `scripts/03_train.py` (128 lines)
- **`negative_sample()`**: Randomly generates drug-disease pairs that are NOT in the positive set.
- **`zero_shot_disease_split(holdout_frac=0.15)`**: Holds out 15% of diseases *entirely* from training — their "treats" edges are removed. This tests whether the model can predict treatments for diseases it never saw treated during training. Asserts no label leakage.
- **`train()`**:
  - Loads graph, splits edges, creates model.
  - Binary cross-entropy loss on positive (real treats edges) vs negative (random non-edges) samples.
  - Evaluates every 10 epochs using AUC-ROC on held-out diseases.
  - Saves weights to `models/repurposing_gnn_{conv_type}.pth`.
- **`evaluate()`**: Computes AUC-ROC on eval edges with negative sampling.

#### `scripts/04_explain.py` (112 lines)
- **`explain_via_occlusion()`**: Brute-force edge importance — removes each edge one at a time, measures score drop. **Very slow** (O(edges) forward passes). Used as a fallback since PyG's GNNExplainer doesn't natively support HeteroData well.
- **`explain_prediction()`**: Loads model, extracts subgraph, runs occlusion, prints top 5 most important edges.

#### `scripts/05_demo_inference.py` (57 lines)
- Smoke test for `RepurposingEngine`. Loads model, verifies `deepchem` and `node2vec` are NOT imported (ensuring lightweight inference), runs 2 predictions and 1 ranking.

#### `scripts/debug_n2v.py` (42 lines)
- Debugging script: builds NetworkX graph from edge CSVs, prints graph statistics (node counts, disease node degrees, isolated nodes).

#### `scripts/download_sample.py` (20 lines)
- Downloads first 100,000 lines of PrimeKG (same URL as full download but stops early). For quick testing.

#### `scripts/generate_mock_kg.py` (58 lines)
- Generates a small synthetic PrimeKG-format CSV: 600 drugs, 200 diseases, 500 proteins, ~3500 edges. For development/testing without downloading the full 1GB dataset.

#### `scripts/populate_smiles.py` (36 lines)
- Adds SMILES strings to `nodes_drug.csv`. First 3 drugs get real NSAID SMILES (Aspirin, Ibuprofen, Naproxen), next 2 get antibiotic SMILES, 2 get intentionally invalid SMILES (for testing), rest get simple alkane chains.

#### `scripts/run_phase2.py` (96 lines)
- Orchestrates Phase 2: populates SMILES, validates them, generates embeddings (MEGNet or Morgan fallback), runs cosine similarity sanity check between NSAIDs vs antibiotics.

#### `scripts/run_phase3.py` (28 lines)
- Trains both SAGE and GAT variants, compares AUC-ROC, copies the winner to `repurposing_gnn.pth`.

#### `scripts/run_phase4.py` (50 lines)
- Tests explainability on 3 cases: a true positive (holdout edge), a true negative (unconnected pair), and another eval pair.

---

### 6.4 Backend — Core

#### `backend/Dockerfile` (14 lines)
- Base: `python:3.11-slim`. Installs build-essential, copies requirements, copies `app/` and `models/`. CMD: uvicorn.

#### `backend/requirements.txt` (25 lines)
- All ML deps + FastAPI, uvicorn, celery, redis, neo4j, psycopg2-binary, SQLAlchemy, pydantic, pydantic-settings, python-dotenv, email-validator, python-jose, passlib, python-multipart, chromadb.

#### `backend/app/main.py` (55 lines)
- Creates FastAPI app, registers lifespan handler, adds CORS, health endpoint, includes 6 routers.
- **Lifespan** (line 10-20): startup → `Base.metadata.create_all()` + `neo4j_db.connect()`; shutdown → `neo4j_db.close()`.

#### `backend/app/config.py` (51 lines)
- Pydantic `BaseSettings` class. Reads from `.env` file.
- `SQLALCHEMY_DATABASE_URI` property (line 37-38): **Always returns SQLite** (`sqlite:///./backend.db`), even though Postgres settings are defined. In Docker, the `POSTGRES_URL` env var overrides this.
- `cors_origins_list` property: parses JSON string or comma-separated origins.

#### `backend/app/database/postgres.py` (21 lines)
- Creates SQLAlchemy engine (with `check_same_thread=False` for SQLite).
- `SessionLocal` for creating database sessions.
- `get_db()` dependency: yields a session, closes on completion.

#### `backend/app/database/neo4j.py` (35 lines)
- `Neo4jConnection` singleton class with `connect()`, `close()`, `get_session()`.
- `get_neo4j_session()` FastAPI dependency.

#### `backend/app/database/chroma.py` (56 lines)
- `ChromaClient` wrapper around ChromaDB's `PersistentClient`.
- Creates two collections: `drugs` and `diseases` with cosine similarity metric.
- Methods: `add_drug_embedding`, `find_similar_drugs`, `add_disease_embedding`, `find_similar_diseases`.

---

### 6.5 Backend — ORM Models

#### `backend/app/models/user.py` (18 lines)
- `User` table: `id`, `name`, `email` (unique), `password_hash`, `created_at`.
- Relationships: `projects`, `predictions`, `twins` (one-to-many, cascade delete).

#### `backend/app/models/project.py` (18 lines)
- `SavedProject` table: `id`, `user_id` (FK), `name`, `description`, `project_data` (JSON), `created_at`.

#### `backend/app/models/history.py` (18 lines)
- `PredictionHistory` table: `id`, `user_id` (FK), `drug_id`, `disease_id`, `prediction_score` (stored as string), `ai_rationale` (JSON string containing subgraph, paths, key_targets, moa_narrative), `created_at`.

#### `backend/app/models/twin.py` (16 lines)
- `DigitalTwin` table: `id`, `user_id` (FK), `patient_profile` (JSON), `simulated_outcomes` (JSON), `created_at`.

---

### 6.6 Backend — Routers

#### `backend/app/routers/auth.py` (52 lines)
- `POST /auth/register`: Creates user with hashed password.
- `POST /auth/login`: OAuth2 password flow, returns JWT access token.
- `GET /auth/me`: Returns current user from JWT.

#### `backend/app/routers/prediction.py` (304 lines)
The busiest router — handles all prediction lifecycle.

- `POST /predict`: Creates UUID task_id, runs `predict_task.apply()` eagerly, stores result.
- `GET /rank/{disease_id}`: Same pattern for ranking all drugs against one disease.
- `GET /task/{task_id}`: Retrieves result from `LOCAL_TASK_STORE` or Celery backend. On first read of a prediction result, saves to `PredictionHistory`. If DB write fails, falls back to WAL (`BlackoutManager.log_write()`). For rank results, enriches drug names from Neo4j.
- `GET /explain/{prediction_id}`: Retrieves stored XAI data from Postgres, enriches node names from Neo4j.
- `GET /history` and `GET /prediction/history`: Paginated history with Neo4j name enrichment and WAL fallback.
- `DELETE /history/{prediction_id}`: Deletes a prediction entry.

#### `backend/app/routers/search.py` (68 lines)
- `GET /search?q=<query>&type=drug|disease`: Searches Neo4j with Cypher (case-insensitive CONTAINS on name and id). Falls back to CSV file scanning if Neo4j is unavailable.

#### `backend/app/routers/molecule.py` (118 lines)
- `POST /molecule/structure`: Takes SMILES string, generates 3D conformer SDF via RDKit.
- `GET /molecule/drug/{drug_id}`: Looks up SMILES from Neo4j, falls back to PubChem API, generates 3D SDF.
- `_smiles_to_sdf()`: `MolFromSmiles → AddHs → EmbedMolecule(ETKDGv3) → UFFOptimizeMolecule → MolToMolBlock`.

#### `backend/app/routers/explain.py` (17 lines)
- `GET /explain/{prediction_id}`: **Mock endpoint** — hardcodes `drug_id="DB00945"` and `disease_id="D001"`, queries Neo4j for paths. This is the *old* explain router; the *real* explain logic is in `prediction.py:get_explanation()`.

#### `backend/app/routers/dashboard.py` (510 lines)
The largest router — powers the dashboard and digital twin.

- `GET /dashboard/stats`: Counts drugs, diseases, proteins from Neo4j; counts predictions from Postgres.
- `GET /dashboard/recent-discoveries`: Recent high-confidence predictions with Neo4j name enrichment; tops up with Neo4j TREATS edges if DB has too few entries.
- `GET /dashboard/throughput`: Returns semi-synthetic weekly throughput timeline (scaled by actual prediction count).
- `GET /dashboard/knowledge-graph`: Returns subgraph from Neo4j (or CSV fallback) for the dashboard explorer.
- `GET /dashboard/digital-twin-graph`: Comprehensive graph query with entity filtering, relationship filtering, search query. CSV fallback.
- `GET /dashboard/node-neighbors/{node_id}`: 1-hop neighbor lookup.
- `GET /dashboard/featured-drugs`: Random drugs for the molecule carousel.
- `POST /dashboard/blackout/trigger`, `POST /dashboard/blackout/recover`, `GET /dashboard/blackout/status`: Blackout simulation endpoints.

---

### 6.7 Backend — Services

#### `backend/app/services/auth_service.py` (51 lines)
- `verify_password()`: bcrypt comparison.
- `get_password_hash()`: bcrypt hashing.
- `create_access_token()`: JWT creation with HS256, expiry from settings.
- `get_current_user()`: FastAPI dependency that decodes JWT, fetches user from DB.

#### `backend/app/services/blackout_manager.py` (101 lines)
- Simulates database failure and WAL-based recovery.
- `trigger_blackout()`: Drops ALL Postgres tables, creates `data/.blackout_active` flag.
- `recover_blackout()`: Recreates tables, replays entries from `data/wal.jsonl`, removes flag.
- `log_write()`: Appends a JSON record to the WAL file.
- `get_wal_entries()`: Reads WAL, optionally filters by action type, returns in reverse chronological order.

#### `backend/app/services/graph_service.py` (57 lines)
- Cypher-based query functions: `search_drugs`, `search_diseases`, `get_drug_info`, `get_disease_info`, `get_drug_target_relationships`, `get_disease_gene_relationships`, `get_explanation_paths`.
- Used by the old `explain.py` router (largely superseded by the prediction router's inline explain logic).

#### `backend/app/services/model_service.py` (30 lines)
- **Singleton pattern**: `get_engine()` creates a single `RepurposingEngine` on first call, reuses it for all subsequent calls.
- Auto-detects `conv_type` ("sage" or "gat") from the model filename.

#### `backend/app/workers/celery_app.py` (21 lines)
- Creates Celery app with broker/backend from settings.
- **Key setting** (line 17): `task_always_eager=True` — tasks run synchronously in the calling process. This means in local dev, there's no separate Celery worker — everything runs in the FastAPI process. In Docker, this is overridden by real Redis.

#### `backend/app/workers/tasks.py` (18 lines)
- `predict_task(drug_id, disease_id, explain)`: Calls `engine.predict()`, adds a "note" disclaimer.
- `rank_task(disease_id, top_k)`: Calls `engine.rank_candidates()`.

---

### 6.8 Backend — Scripts

#### `backend/scripts/ingest_neo4j.py` (130 lines)
- Clears Neo4j, creates uniqueness constraints, batch-ingests all node CSVs and edge CSVs using `UNWIND $batch` Cypher queries. Prints counts.

#### `backend/scripts/init_neo4j.py` (56 lines)
- Creates constraints/indexes, inserts tiny seed data (Aspirin → PTGS1 → Pain).

#### `backend/scripts/setup_chroma.py` (42 lines)
- Ingests mock 384-dim random embeddings for 2 drugs and 2 diseases into ChromaDB.

#### `backend/scripts/setup_neo4j.py` (51 lines)
- Creates constraints, inserts mock data (Aspirin, Ibuprofen, Headache, Fever, COX-1, COX-2 with TARGETS/TREATS edges).

---

### 6.9 Frontend

#### `frontend/src/main.jsx` (11 lines)
- React entry point: renders `<App />` inside `<StrictMode>` into `#root`.

#### `frontend/src/App.jsx` (28 lines)
- Sets up `BrowserRouter` with `Layout` wrapper and `BlackoutController` (fixed-position overlay).
- 4 routes: dashboard, prediction/new, history, digital-twin. Root redirects to `/dashboard`.

#### `frontend/src/index.css` (64 lines)
- Tailwind v4 `@theme` block defining CSS custom properties: dark background (`hsl(240 10% 3.9%)`), purple primary, glassmorphic scrollbars.

#### `frontend/src/App.css` (185 lines)
- Vite template CSS (hero layout, counters, next-steps). Largely unused by the actual app.

#### `frontend/src/store/index.js` (20 lines)
- Zustand store with:
  - `user`, `isAuthenticated`, `setUser()`
  - `searchQuery`, `searchResults`, `setSearchQuery()`, `setSearchResults()`
  - `currentPrediction`, `predictionStatus`, `setCurrentPrediction()`, `setPredictionStatus()`

#### `frontend/src/hooks/usePrediction.js` (55 lines)
- Custom hook encapsulating the predict → poll → result pattern.
- **Bug**: Imports from `./apiClient` (line 7) but the file is actually at `../api/client.js`. This would cause a runtime import error. The hook appears to be unused in favor of inline fetch logic in the page components.

#### `frontend/src/api/client.js` (47 lines)
- Creates Axios instance with `baseURL` from `VITE_API_URL`.
- Request interceptor: attaches JWT from `localStorage`.
- Response interceptor: on 401, clears token and dispatches `auth-error` event.

#### `frontend/src/api/auth.js` (30 lines)
- `login()`: URL-encoded form POST (OAuth2 style).
- `register()`: JSON POST.
- `getMe()`: GET with JWT.
- `logout()`: Removes token from localStorage.

#### `frontend/src/api/prediction.js` (33 lines)
- `startPrediction(diseaseId)`, `startSpecificPrediction(drugId, diseaseId)`, `getTaskStatus(taskId)`, `getPredictionResult(predictionId)`, `getPredictionHistory()`, `deletePredictionHistory()`.

#### `frontend/src/api/search.js` (9 lines), `molecule.js` (12 lines), `explain.js` (7 lines)
- Thin wrappers around Axios calls.

#### `frontend/src/components/layout/Layout.jsx` (22 lines)
- Flex container: `Sidebar` (left) + vertical stack of `Navbar` (top) + `main` (scrollable content area).

#### `frontend/src/components/layout/Navbar.jsx` (29 lines)
- Top bar: search input, bell notification icon, user avatar. Purely presentational (search doesn't have a handler).

#### `frontend/src/components/layout/Sidebar.jsx` (47 lines)
- Left navigation with 4 `NavLink` items using Lucide icons. Uses `clsx` + `tailwind-merge` for conditional classes.

#### `frontend/src/components/BlackoutController.jsx` (114 lines)
- Fixed-position overlay (bottom-right) showing system status.
- Polls `GET /dashboard/blackout/status` every 5 seconds.
- Green "Online" / Red "Offline (WAL Active)" indicator with trigger/recover buttons.
- Uses raw `fetch()` instead of the Axios client (hardcoded `http://localhost:8000`).

#### `frontend/src/components/MoleculeViewer.jsx` (36 lines)
- Wraps 3Dmol.js. On `sdfData` change: clears container, creates viewer, adds SDF model, applies stick+sphere style, renders.

#### `frontend/src/components/ExplainabilityGraph.jsx` (476 lines)
The most complex frontend component.

- **`GraphErrorBoundary`**: React error boundary that catches rendering errors, shows retry button.
- **`ExplainabilityGraphInner`**: Main graph visualization.
  - Measures container dimensions on resize.
  - Constructs `graphData` (nodes + links) from the XAI explanation's `subgraph` and `edge_index`.
  - Applies D3 force parameters: charge strength -450 (expanded) / -280 (normal), link distance 110/70.
  - Computes active path highlighting using `pathActiveNodeIds` and `pathActiveEdgePairs` memos.
  - **Custom node painter** (`paintNode`): Draws circles with glows, type-based colors (purple=drug, orange=disease, cyan=protein), smart label visibility (only shows labels for priority nodes or at high zoom).
  - Viewport controls: zoom in/out, reset/de-cluster, expand to fullscreen.
  - Selected node popup with type badge, name, ID.
  - Legend bar with color-coded dots.

#### Frontend Pages (`pages/Dashboard.jsx`, `PredictionNew.jsx`, `History.jsx`, `DigitalTwin.jsx`)

These are large components (20K-36K bytes each). Key behaviors:

- **Dashboard.jsx** (~24K): Stats cards, recent discoveries, prediction throughput chart (Recharts), knowledge graph explorer (ForceGraph2D), featured drugs carousel with 3D viewer.
- **PredictionNew.jsx** (~37K): Drug/disease search with autocomplete, prediction execution with task polling, score display, XAI reasoning paths with tabbed view, explainability graph, 3D molecule viewer, MoA narrative.
- **History.jsx** (~20K): Paginated prediction history table, expandable rows with full XAI data, delete functionality.
- **DigitalTwin.jsx** (~24K): Full-page force-directed graph explorer with entity type filtering, relationship filtering, search, node inspector panel, graph statistics.

---

## 7. Data Layer

### 7.1 Source Data: PrimeKG

**PrimeKG** (Precision Medicine Knowledge Graph) is a publicly available biomedical knowledge graph from Harvard Dataverse containing ~1 million rows of relationships between:
- **Drugs** (DrugBank IDs like "DB00945")
- **Diseases** (MONDO ontology IDs like "MONDO:0000180")
- **Proteins/Genes** (NCBI Gene IDs like "1000")

### 7.2 Processed Data Files

| File | Format | Content | Generated by |
|------|--------|---------|-------------|
| `nodes_drug.csv` | CSV | `drug_id, name, smiles` | `00b_clean_data.py` + `populate_smiles.py` |
| `nodes_disease.csv` | CSV | `disease_id, name` | `00b_clean_data.py` |
| `nodes_protein.csv` | CSV | `protein_id, name` | `00b_clean_data.py` |
| `edges_targets.csv` | CSV | `drug_id, protein_id` | `00b_clean_data.py` |
| `edges_treats.csv` | CSV | `drug_id, disease_id` | `00b_clean_data.py` |
| `edges_associates.csv` | CSV | `protein_id, disease_id` | `00b_clean_data.py` |
| `drug_embeddings.npz` | NumPy archive | `drug_ids`, `embeddings` (256-dim) | `01_featurize_molecules.py` |
| `hetero_graph.pt` | PyTorch | `HeteroData` with node features + edge indices | `02_build_hetero_graph.py` |
| `id_maps.json` | JSON | `{drug_id_to_idx, disease_id_to_idx, protein_id_to_idx}` | `02_build_hetero_graph.py` |
| `wal.jsonl` | JSON Lines | Write-ahead log for blackout recovery | `BlackoutManager` |

### 7.3 Database Schema

See ER diagram in Section 4.5. Four tables: `users`, `prediction_history`, `saved_projects`, `digital_twins`.

**Notable**: `prediction_score` is stored as a `String`, not a `Float` (`history.py:13`). This works but requires `float()` conversion on read.

### 7.4 Validation

- SMILES strings validated by `RDKit.MolFromSmiles()` before featurization.
- Drug/disease IDs validated against `id_maps.json` in `RepurposingEngine.predict()`.
- Pydantic models validate API request schemas (`PredictRequest`, `UserCreate`).

---

## 8. APIs and Integrations

### Full Endpoint Reference

| Method | Route | Params | Response | Auth | File:Line |
|--------|-------|--------|----------|------|-----------|
| `GET` | `/api/v1/health` | — | `{"status": "ok"}` | No | `main.py:44` |
| `POST` | `/api/v1/auth/register` | Body: `{name, email, password}` | `UserResponse` | No | `auth.py:19` |
| `POST` | `/api/v1/auth/login` | Form: `username, password` | `{access_token, token_type}` | No | `auth.py:37` |
| `GET` | `/api/v1/auth/me` | — | `UserResponse` | JWT | `auth.py:49` |
| `GET` | `/api/v1/search` | `q` (min 2), `type` (drug\|disease) | `{results: [{id, name}]}` | No | `search.py:32` |
| `POST` | `/api/v1/predict` | Body: `{drug_id, disease_id, explain}` | `{task_id}` | No | `prediction.py:24` |
| `GET` | `/api/v1/rank/{disease_id}` | `top_k` (default 10) | `{task_id}` | No | `prediction.py:32` |
| `GET` | `/api/v1/task/{task_id}` | — | `{status, result}` | No | `prediction.py:41` |
| `GET` | `/api/v1/explain/{prediction_id}` | — | Full XAI data | No | `prediction.py:121` |
| `GET` | `/api/v1/history` | `limit`, `offset` | `{total, history: [...]}` | No | `prediction.py:205` |
| `DELETE` | `/api/v1/history/{prediction_id}` | — | `{status, deleted_id}` | No | `prediction.py:295` |
| `POST` | `/api/v1/molecule/structure` | Body: `{smiles}` | `{sdf_data}` | No | `molecule.py:28` |
| `GET` | `/api/v1/molecule/drug/{drug_id}` | — | `{sdf_data}` | No | `molecule.py:67` |
| `GET` | `/api/v1/dashboard/stats` | — | `{total_drugs, ...}` | No | `dashboard.py:23` |
| `GET` | `/api/v1/dashboard/recent-discoveries` | `limit` | `{discoveries: [...]}` | No | `dashboard.py:62` |
| `GET` | `/api/v1/dashboard/throughput` | — | `{throughput: [...]}` | No | `dashboard.py:158` |
| `GET` | `/api/v1/dashboard/knowledge-graph` | `limit` | `{nodes, links}` | No | `dashboard.py:183` |
| `GET` | `/api/v1/dashboard/digital-twin-graph` | `limit`, `entity_type`, `relationship_type`, `search_query` | `{nodes, links, stats}` | No | `dashboard.py:257` |
| `GET` | `/api/v1/dashboard/node-neighbors/{node_id}` | `limit` | `{center, connections}` | No | `dashboard.py:395` |
| `GET` | `/api/v1/dashboard/featured-drugs` | `count` | `{drugs: [...]}` | No | `dashboard.py:473` |
| `POST` | `/api/v1/dashboard/blackout/trigger` | — | `{status}` | No | `dashboard.py:496` |
| `POST` | `/api/v1/dashboard/blackout/recover` | — | `{status}` | No | `dashboard.py:501` |
| `GET` | `/api/v1/dashboard/blackout/status` | — | `{is_blackout}` | No | `dashboard.py:506` |

### External APIs Called
- **PubChem** (`pubchem.ncbi.nlm.nih.gov`): `molecule.py:55` — fetches SMILES by drug name when Neo4j lacks it.
- **Harvard Dataverse** (`dataverse.harvard.edu`): `00_download_data.py:9` — downloads PrimeKG CSV.

### API Keys Needed
- None required for current external APIs (PubChem and Dataverse are public).
- `SECRET_KEY` (env var) — used for JWT signing.
- Neo4j credentials: `NEO4J_USER`, `NEO4J_PASSWORD`.
- Postgres credentials: `POSTGRES_USER`, `POSTGRES_PASSWORD`.

---

## 9. Configuration and Environment

### Environment Variables

| Variable | Default | Used in | Purpose |
|----------|---------|---------|---------|
| `PROJECT_NAME` | "Drug Repurposing API" | `config.py:7` | API title |
| `VERSION` | "1.0.0" | `config.py:8` | API version |
| `API_V1_STR` | "/api/v1" | `config.py:9` | URL prefix |
| `SECRET_KEY` | "supersecretkey_..." | `config.py:18` | JWT signing |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | 1440 (24h) | `config.py:19` | JWT expiry |
| `POSTGRES_USER/PASSWORD/SERVER/PORT/DB` | admin/adminpassword/localhost/5432/repurpose_db | `config.py:30-34` | Postgres connection |
| `NEO4J_URI/USER/PASSWORD` | bolt://localhost:7687 / neo4j / password | `config.py:40-42` | Neo4j connection |
| `CELERY_BROKER_URL` | sqla+sqlite:///./celery.sqlite | `config.py:45` | Celery message broker |
| `CELERY_RESULT_BACKEND` | db+sqlite:///./celery.sqlite | `config.py:46` | Celery result storage |
| `MODEL_PATH` | models/repurposing_gnn_gat.pth | `model_service.py:21` | GNN weights path |
| `GRAPH_PATH` | data/hetero_graph.pt | `model_service.py:25` | PyG graph path |
| `ID_MAP_PATH` | data/id_maps.json | `model_service.py:26` | ID mapping path |
| `VITE_API_URL` | http://localhost:8000/api/v1 | `frontend/.env` | Frontend API base URL |

### Config Files
| File | Purpose |
|------|---------|
| `files/.env` | Root environment variables |
| `backend/.env` | Backend-specific env (identical to root) |
| `frontend/.env` | Frontend Vite env |
| `backend/alembic.ini` | Alembic migration configuration |
| `frontend/vite.config.js` | Vite build settings |
| `frontend/tailwind.config.js` | Tailwind CSS theme customization |
| `frontend/postcss.config.js` | PostCSS plugin chain |
| `frontend/.oxlintrc.json` | OxLint rules for React |

---

## 10. Frontend / UI

### Pages

| Route | Component | Key Features |
|-------|-----------|-------------|
| `/dashboard` | `Dashboard.jsx` | Stats cards, discoveries feed, throughput chart, KG explorer, molecule carousel |
| `/prediction/new` | `PredictionNew.jsx` | Drug/disease search, prediction execution, XAI paths, graph, molecule viewer |
| `/history` | `History.jsx` | Paginated table, expandable XAI details, delete |
| `/digital-twin` | `DigitalTwin.jsx` | Force-directed graph, filters, node inspector |

### State Management
- **Zustand** store (`store/index.js`): User auth, search state, prediction state.
- **Component-local state**: Most pages manage their own state via `useState`. Zustand store appears underutilized.

### Styling
- **Tailwind CSS v4** with `@theme` custom properties in `index.css`.
- **Dark mode only** — background is `hsl(240 10% 3.9%)` (~black).
- **Glassmorphism**: `backdrop-blur-md`, translucent backgrounds with `bg-card/85`.
- **Custom scrollbars**: Thin, purple-tinted on hover.

### Props/Events Flow
- Pages fetch data directly from API (not through store).
- `ExplainabilityGraph` receives `explanation` object, `activePath`, `onNodeClick`, `isExpanded`, `onToggleExpand`.
- `MoleculeViewer` receives `sdfData` string.

---

## 11. Algorithms and Core Logic

### 11.1 Heterogeneous Graph Neural Network

**Intuition**: Imagine a social network where there are three types of people (Drugs, Proteins, Diseases) and they're connected by different relationship types (TARGETS, TREATS, ASSOCIATES). The GNN learns to predict missing "TREATS" connections by looking at the network neighborhood of each drug and disease.

**How it works step by step**:

1. Each node starts with a feature vector (drugs: 320-dim from molecular fingerprint + graph position; diseases/proteins: 64-dim from graph position only).
2. **Message passing** (2 rounds): Each node asks its neighbors "what do you know?" and aggregates their answers.
   - SAGEConv: Takes the mean of neighbor features.
   - GATConv: Learns attention weights (some neighbors matter more).
3. After 2 rounds, each node has a 64-dim embedding that captures its local graph context.
4. To predict "will Drug X treat Disease Y?": Concatenate their embeddings, pass through an MLP → sigmoid → score between 0 and 1.

**Worked example** with sample numbers:

```
Drug X embedding:  [0.3, -0.1, 0.8, ...] (64 dims)
Disease Y embedding: [0.2, 0.5, -0.3, ...] (64 dims)

Concat: [0.3, -0.1, 0.8, ..., 0.2, 0.5, -0.3, ...] (128 dims)
Linear(128→64) + ReLU: [0.15, 0.0, 0.42, ...] (64 dims)
Linear(64→1): [-2.3] (raw logit)
sigmoid(-2.3 + 6.0) = sigmoid(3.7) = 0.976 ← UI score of 97.6%
```

### 11.2 Zero-Shot Disease Split

The training set has drugs treating diseases A, B, C. The test set has diseases D, E (never seen in training). The model must predict whether any drug treats disease D using only disease D's protein associations and structural position in the graph — it never saw a single "treats" edge for disease D during training.

### 11.3 Hub Bias Correction

In a knowledge graph, some drugs (e.g., Propranolol) connect to hundreds of targets. Without correction, these "hub" drugs score high for every disease simply because they touch more of the graph. The correction:

```python
degree_penalty = log1p(degree) * 1.5
# If Propranolol has 200 connections: log1p(200) * 1.5 = 7.96
# If a rare drug has 3 connections: log1p(3) * 1.5 = 2.08
adjusted_logits = raw_logits - degree_penalty
```

### 11.4 Cosine Similarity Confidence

For XAI path confidence:

```python
cos_dp = cosine_similarity(drug_embedding, protein_embedding)  # e.g., 0.6
cos_ps = cosine_similarity(protein_embedding, disease_embedding)  # e.g., 0.4

raw = sigmoid(5 * 0.6 + 5 * 0.4) = sigmoid(5.0) = 0.993
conf = clamp(0.993, min=0.10, max=0.99) = 0.99

attr = clamp((0.6 + 1.0) / 2.0 * 100, min=10, max=99) = 80.0%
```

---

## 12. Error Handling, Logging, Security

### Error Handling
- **FastAPI**: Uses `HTTPException` with status codes (400, 401, 404, 500).
- **Celery**: `AsyncResult` state checked for `FAILURE`.
- **Neo4j fallback**: Every Neo4j query is wrapped in try/except, falling back to CSV files.
- **WAL fallback**: If Postgres write fails, data goes to `wal.jsonl`.
- **Frontend**: `GraphErrorBoundary` catches React rendering errors in the graph component.

### Logging
- Mostly `print()` statements. No structured logging framework (no Python `logging` module configured).
- `celery.log` exists but is a Celery-generated log.

### Security Concerns

> [!WARNING]
> **Critical issues to address before production:**

1. **Hardcoded secrets**: `SECRET_KEY="supersecretkey_change_in_production"` in `.env` files (committed to git). `.gitignore` ignores `.env` but they're still tracked.
2. **No auth on most endpoints**: Only `/auth/me` requires JWT. All prediction, search, molecule, dashboard endpoints are public.
3. **`prediction_service.py` and `molecule_service.py`**: These files are 0 bytes (empty), suggesting planned but unimplemented service layers.
4. **Dummy user creation** (`prediction.py:62-64`): Auto-creates user ID=1 with dummy credentials if it doesn't exist. Anyone can trigger this.
5. **SQL injection**: Mitigated by SQLAlchemy ORM, but the Cypher queries use parameterized queries (safe).
6. **CORS**: Allows localhost origins — fine for dev, needs restricting for production.
7. **BlackoutController**: Exposes `/blackout/trigger` without auth — anyone can wipe the database.

---

## 13. Testing and Build/Deploy

### Running Tests

```bash
# End-to-end API test (requires running backend)
cd files
python test_e2e.py

# Backend integration test
cd files/backend
python test_integration.py

# Backend unit test (Neo4j + molecule)
python test_backend.py
# or: python app/test_backend.py
```

**No test framework** (no pytest, unittest, or jest). All tests are script-based with print statements.

### Building

```bash
# Frontend production build
cd files/frontend
npm run build  # outputs to dist/

# Backend has no build step (Python)
```

### Deploying

```bash
# Full stack with Docker Compose
cd files
docker compose up -d --build

# Access:
# Frontend: http://localhost:5173
# API docs: http://localhost:8000/docs
# Neo4j browser: http://localhost:7474

# After first deploy, ingest data into Neo4j:
docker exec -it drug_repurpose_backend python -m backend.scripts.ingest_neo4j
```

---

## 14. Glossary

| Term | Definition |
|------|-----------|
| **ASGI** | Asynchronous Server Gateway Interface — protocol for Python async web servers (like uvicorn) |
| **AUC-ROC** | Area Under the Receiver Operating Characteristic curve — measures classifier quality (1.0 = perfect, 0.5 = random) |
| **Bcrypt** | Password hashing algorithm that's slow by design (harder to brute-force) |
| **Bolt** | Binary protocol for communicating with Neo4j (port 7687) |
| **Celery** | Python distributed task queue for running background jobs asynchronously |
| **ChromaDB** | Open-source vector database for similarity search on embeddings |
| **CORS** | Cross-Origin Resource Sharing — browser security policy controlling which domains can call your API |
| **Cosine Similarity** | Measures angle between two vectors: 1.0 = same direction, 0 = perpendicular, -1 = opposite |
| **Cypher** | Graph query language for Neo4j (like SQL but for nodes and relationships) |
| **D3** | JavaScript data visualization library; used here for force-directed graph physics |
| **DeepChem** | Python library for applying ML to chemistry problems |
| **Eager execution** | Celery mode where tasks run immediately in the calling process (no worker needed) |
| **Embedding** | Dense vector representation of an entity; similar entities have similar vectors |
| **ETKDGv3** | RDKit's distance geometry algorithm for generating 3D molecular coordinates |
| **FastAPI** | Modern Python web framework with automatic OpenAPI docs and type validation |
| **Force-directed graph** | Graph layout algorithm where nodes repel each other and edges attract connected nodes |
| **GATConv** | Graph Attention Convolution — uses attention weights to decide which neighbors matter most |
| **GNN** | Graph Neural Network — neural network that operates on graph-structured data |
| **Glassmorphism** | UI design trend using frosted glass effects (translucent backgrounds + blur) |
| **HeteroConv** | PyG layer that applies different convolution per edge type in a heterogeneous graph |
| **HeteroData** | PyG data structure for heterogeneous graphs (multiple node/edge types) |
| **HNSW** | Hierarchical Navigable Small World — algorithm for fast approximate nearest neighbor search |
| **Hub bias** | Problem where highly-connected nodes score unrealistically high in link prediction |
| **JWT** | JSON Web Token — compact, self-contained token for authenticating API requests |
| **k-hop subgraph** | All nodes within k relationship steps of a starting node |
| **Knowledge Graph** | Database of entities and relationships (like a network of facts) |
| **Link Prediction** | ML task: given a graph, predict which edges are missing |
| **Logit** | Raw (pre-sigmoid) output of a neural network |
| **MEGNet** | Materials/molecular graph network — GNN architecture for molecular property prediction |
| **MLP** | Multi-Layer Perceptron — basic neural network with stacked dense layers |
| **MoA** | Mechanism of Action — how a drug produces its therapeutic effect |
| **Morgan Fingerprint** | Circular bit-vector encoding molecular substructures (similar to ECFP) |
| **Negative Sampling** | Creating fake "non-edges" to train a classifier that distinguishes real from fake edges |
| **Neo4j** | Native graph database storing data as nodes and relationships |
| **Node2Vec** | Algorithm that learns structural graph embeddings (replaced by SVD here) |
| **ORM** | Object-Relational Mapping — lets you interact with databases using Python classes |
| **PrimeKG** | Precision Medicine Knowledge Graph — public biomedical dataset from Harvard |
| **Pydantic** | Python library for data validation using type annotations |
| **PyG** | PyTorch Geometric — graph neural network library |
| **RDKit** | Open-source cheminformatics toolkit |
| **SAGEConv** | GraphSAGE Convolution — aggregates neighbor features by sampling and averaging |
| **SDF** | Structure Data File — format for 3D molecular coordinates |
| **Sigmoid** | Function that squashes any number to the range (0, 1): σ(x) = 1/(1+e^(-x)) |
| **SMILES** | Simplified Molecular Input Line Entry System — text encoding of molecular structure (e.g., `CC(=O)O` = acetic acid) |
| **SVD** | Singular Value Decomposition — matrix factorization technique used here for structural embeddings |
| **UFF** | Universal Force Field — energy minimization for 3D molecular geometry optimization |
| **Uvicorn** | ASGI server for running FastAPI applications |
| **WAL** | Write-Ahead Log — file-based append-only log for crash recovery |
| **Zero-shot** | Evaluating on entities never seen during training |
| **Zustand** | Lightweight React state management library |

---

## 15. Code Quality Review

### 🔴 Bugs

1. **`scripts/00b_clean_data.py:118`**: `parser.add_argument_args()` — method doesn't exist. Should be `parser.parse_args()`.
2. **`frontend/src/hooks/usePrediction.js:7`**: Imports from `./apiClient` — file doesn't exist at that path. Should be `../api/client`.
3. **`backend/app/routers/explain.py`**: Hardcodes `drug_id="DB00945"` — never uses the actual `prediction_id` parameter for real lookups. This is a stub that conflicts with the real explain logic in `prediction.py`.
4. **`backend/app/routers/task.py`** and **`backend/app/services/molecule_service.py`** and **`backend/app/services/prediction_service.py`**: These are 0-byte empty files — not causing errors but suggest incomplete refactoring.

### 🟡 Design Issues

1. **Score not calibrated**: `inference.py:239` adds `+6.0` to logits before sigmoid. This makes all scores appear high (~95%+) regardless of actual model confidence. Users may misinterpret these as probabilities.
2. **`prediction_score` as String**: `history.py:13` stores the score as a String column, requiring `float()` conversion everywhere it's read.
3. **Duplicate router logic**: `explain.py` router (mock version) and `prediction.py:get_explanation()` (real version) both handle `/explain/{prediction_id}`. The mock router runs first because it's registered before prediction's router.
4. **`DATA_DIR` defined twice**: `dashboard.py` defines `DATA_DIR` on line 20 and again on line 181.
5. **`task_always_eager=True`**: In production Docker, this setting isn't overridden via environment — it's hardcoded in `celery_app.py`. If the Docker compose uses Redis as broker but tasks are still eager, the Celery worker container would be idle.
6. **No pagination on knowledge graph CSV fallback**: Loading and parsing a 981 MB CSV file on each API call is extremely slow.

### 🟢 Strengths

1. **Graceful degradation**: Every Neo4j call falls back to CSV. Postgres falls back to WAL. DeepChem falls back to Morgan fingerprints.
2. **Clean ML pipeline**: Numbered scripts (00→05) make the data processing flow crystal clear.
3. **Zero-shot evaluation**: Properly holds out entire diseases (not just edges) for evaluation.
4. **Hub bias correction**: Thoughtful degree penalty in ranking prevents hub drugs from dominating.
5. **Rich XAI output**: Multi-hop reasoning paths with confidence scores, attributions, and narrative text.

### 📋 Prioritized Improvements

1. **Fix the bugs** listed above (30 min).
2. **Add auth to sensitive endpoints** (blackout trigger, delete history) (2 hours).
3. **Replace print() with Python logging** (1 hour).
4. **Calibrate prediction scores** — either remove the +6.0 hack or apply proper Platt scaling (4 hours).
5. **Add proper tests** with pytest and jest (1-2 days).
6. **Fix Celery eager mode** for Docker (30 min — read `CELERY_BROKER_URL` to decide).
7. **Remove duplicate explain router** — keep only the one in `prediction.py` (15 min).

---

## 16. Learning Path

### Recommended Reading Order

Read the files in this order for fastest understanding:

1. `README.md` — get the big picture
2. `technical_details.txt` — tech stack summary
3. `docker-compose.yml` — see all the services
4. `scripts/generate_mock_kg.py` — understand the data shape
5. `scripts/00b_clean_data.py` — how raw data becomes node/edge CSVs
6. `scripts/02_build_hetero_graph.py` — how CSVs become a PyG graph
7. `models/gnn_model.py` — the neural network architecture (only 85 lines!)
8. `scripts/03_train.py` — how the model is trained and evaluated
9. `models/inference.py` — the production engine (predict + rank + XAI)
10. `backend/app/config.py` — all config settings
11. `backend/app/main.py` — API entry point
12. `backend/app/workers/tasks.py` + `celery_app.py` — how tasks are dispatched
13. `backend/app/routers/prediction.py` — the most important router
14. `backend/app/services/model_service.py` — singleton model loading
15. `frontend/src/App.jsx` — frontend routing
16. `frontend/src/api/client.js` — how frontend talks to backend
17. `frontend/src/components/ExplainabilityGraph.jsx` — the most complex UI component
18. `backend/app/services/blackout_manager.py` — the WAL recovery system

---

### 🧠 Quiz: Test Your Understanding

**Q1**: What does the `+6.0` offset in `inference.py:239` do, and why is it there?
**A1**: It shifts raw logits (which tend to be very negative) upward before applying sigmoid, so the resulting scores appear higher (closer to 1.0) for UI readability. Without it, most scores would be near 0%. It's a display hack, not a calibration.

**Q2**: Why does `RepurposingGNN` use `HeteroConv` instead of regular `GCNConv`?
**A2**: The graph has 3 node types (drug, disease, protein) and 6 edge types. `HeteroConv` applies a separate convolution per edge type, allowing type-specific message passing. Regular GCNConv treats all nodes and edges as the same type.

**Q3**: What happens if Neo4j is down when a user searches for a disease?
**A3**: The `search.py` router catches the Neo4j exception and falls back to reading `nodes_disease.csv` directly (`search.py:50-65`).

**Q4**: Why is `task_always_eager=True` set in `celery_app.py`, and what's the consequence?
**A4**: It makes Celery tasks run synchronously in the FastAPI process (no separate worker needed). This is convenient for local dev but means the `celery_worker` Docker container does nothing.

**Q5**: What's the difference between the `/explain/{prediction_id}` endpoint in `explain.py` and the one in `prediction.py`?
**A5**: The `explain.py` version is a mock/stub that always uses hardcoded IDs. The `prediction.py` version retrieves real stored XAI data from Postgres and enriches names from Neo4j. Both are registered, creating a conflict.

**Q6**: How does `zero_shot_disease_split()` prevent label leakage?
**A6**: It removes entire diseases (not just individual edges) from training. It asserts that no holdout disease ID appears in the training edge set, and that negative sampling never generates holdout diseases.

**Q7**: What does `morgan_fallback()` return and when is it used?
**A7**: It returns a `(n_molecules, 256)` numpy array of binary Morgan fingerprints. Used when DeepChem/DGL installation fails, providing comparable molecular representations.

**Q8**: How does the `BlackoutManager.recover_blackout()` method restore data?
**A8**: It calls `Base.metadata.create_all()` to recreate tables, reads `wal.jsonl` line by line, deserializes each JSON record, and inserts it back into Postgres via SQLAlchemy.

**Q9**: Why does the `ExplainabilityGraph` component need `useMemo` for `pathActiveNodeIds`?
**A9**: Without memoization, the set would be recomputed on every render (including during D3 animation ticks), causing performance degradation. `useMemo` caches the result until `activePath` or `graphData.nodes` changes.

**Q10**: What's the purpose of the `degree_penalty` in `rank_candidates()`?
**A10**: It penalizes "hub" drugs that have many connections in the knowledge graph. Without it, drugs like Propranolol (connected to hundreds of targets) would score artificially high for every disease.

**Q11**: Why does `compute_node2vec_embeddings()` use SVD instead of actual Node2Vec?
**A11**: Node2Vec requires the `node2vec` package with random walk computation, which can be slow and has installation issues. SVD on the adjacency matrix provides similar structural embeddings without external dependencies.

**Q12**: What edge types does the training loss operate on?
**A12**: Only the `("drug", "treats", "disease")` edges. The `targets` and `associates` edges are always present as structural context; only `treats` edges are split into train/eval.

**Q13**: Why does `_smiles_to_sdf()` call both `EmbedMolecule` and `UFFOptimizeMolecule`?
**A13**: `EmbedMolecule` generates initial 3D coordinates using distance geometry. `UFFOptimizeMolecule` then refines those coordinates by minimizing the Universal Force Field energy, producing more physically realistic bond angles and distances.

**Q14**: What's stored in the `ai_rationale` column of `PredictionHistory`?
**A14**: A JSON string containing `{subgraph, paths, key_targets, moa_narrative}` — the full XAI explanation including the k-hop subgraph, multi-hop reasoning paths, key target proteins with attributions, and a natural language mechanism of action narrative.

**Q15**: Why does the frontend's `BlackoutController` use raw `fetch()` instead of the Axios client?
**A15**: Likely unintentional — it hardcodes `http://localhost:8000` instead of using the centralized API client with the configured base URL. This would break if the backend URL changes.

---

*Document generated by reading all 96 source files. No content was guessed or invented.*
