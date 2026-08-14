# 🧬 NeoRepurpose — Explainable AI (XAI) Drug Repurposing Platform

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PyTorch](https://img.shields.io/badge/PyTorch_Geometric-HeteroGNN-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![Neo4j](https://img.shields.io/badge/Neo4j-Graph_Database-008CC1?style=for-the-badge&logo=neo4j&logoColor=white)](https://neo4j.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org)
[![Docker](https://img.shields.io/badge/Docker-Compose_Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docker.com)

**NeoRepurpose** is an end-to-end biomedical discovery platform combining **Heterogeneous Graph Neural Networks (HeteroGNN)**, **Explainable AI (XAI)**, and **Interactive 3D Cheminformatics** to predict and explain novel therapeutic drug repurposing candidates across complex human disease networks.

---

## 🌟 Key Features

### 🧠 1. Heterogeneous Graph Neural Network (HeteroGNN) Link Prediction
- Powered by **PyTorch Geometric (PyG)** trained on the **PrimeKG** biomedical knowledge graph.
- Embeds multi-modal biomedical entities (`Drugs`, `Diseases`, `Proteins/Genes`) and diverse relational edges (`TARGETS`, `ASSOCIATED_WITH`, `INTERACTS_WITH`, `TREATS`).
- High-throughput ranking of candidate drugs for any targeted disease phenotype.

### 🔍 2. Explainable AI (XAI) & Mechanistic Path Extraction
- **Multi-Hop Biological Reasoning Paths**: Automatically traces 2-hop and 3-hop pharmacological cascades ($\text{Drug} \xrightarrow{\text{TARGETS}} \text{Protein} \xrightarrow{\text{ASSOCIATED\_WITH}} \text{Disease}$).
- **Neural Embedding Alignment**: Dynamically computes path confidence and target protein attribution percentages directly from high-dimensional GNN embedding cosine similarities.
- **Automated Mechanism of Action (MoA) Narratives**: Generates natural language biomedical explanations describing receptor binding, signaling alteration, and disease alleviation.

### 🌐 3. Interactive Biological Subgraph Visualizer
- High-performance **Force-Directed 2D Graph** powered by D3 physics simulation.
- **De-clustering Physics Engine**: Custom repulsive charge forces and link separation distances eliminate node overcrowding.
- **Smart Label Rendering**: Prioritizes key drugs, target diseases, and active pathway cascades while suppressing background clutter.
- **Full-Screen Expandable Canvas**: Multi-tab pathway switcher and node inspector.

### 🧪 4. 3D Molecular Conformation Engine
- On-the-fly 3D molecular conformer generation powered by **RDKit**.
- Embedded **3Dmol.js** interactive viewer with dynamic rotation, zoom, and chemical bond rendering.
- Real-time rotating 3D molecule carousel on the Command Center dashboard.

### ⚡ 5. Enterprise-Grade Microservices Architecture
- **FastAPI Core**: Async RESTful API with automated OpenAPI documentation (`/docs`).
- **Celery + Redis**: Background distributed task worker queue for asynchronous GNN inference and batch ranking.
- **Neo4j Graph Database**: Stores and traverses the global biological interactome.
- **PostgreSQL**: Stores prediction history, user runs, and serialized XAI subgraphs.
- **Tailwind CSS v4 & Glassmorphic UI**: Ultra-sleek dark mode interface with custom scrollbars.

---

## 🏗️ System Architecture

```mermaid
graph TD
    UI["React 18 + Vite Frontend"] -->|"REST / JSON"| API["FastAPI Gateway (:8000)"]
    API -->|"Task Dispatch"| REDIS["Redis Task Broker (:6379)"]
    REDIS -->|"Executes Jobs"| WORKER["Celery Inference Worker"]
    WORKER -->|"Inference & XAI"| GNN["HeteroGNN PyG Model (.pth)"]
    WORKER -->|"Read/Write"| PG["PostgreSQL (:5432)"]
    API -->|"Query Graph"| NEO["Neo4j Graph DB (:7687)"]
    API -->|"Conformer Gen"| RDKIT["RDKit Cheminformatics Engine"]
```

---

## 📂 Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── database/       # Neo4j, PostgreSQL & ChromaDB connections
│   │   ├── models/         # SQLAlchemy ORM schemas
│   │   ├── routers/        # FastAPI endpoints (prediction, search, molecule, dashboard)
│   │   ├── services/       # GNN Model singleton loader & caching
│   │   └── workers/        # Celery asynchronous task definitions
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios API clients
│   │   ├── components/     # ExplainabilityGraph, MoleculeViewer, Sidebar, etc.
│   │   ├── pages/          # Dashboard, PredictionNew, History, DigitalTwin
│   │   └── index.css       # Tailwind CSS v4 design tokens & custom scrollbars
│   └── Dockerfile
├── models/
│   ├── gnn_model.py        # PyG HeteroGNNEncoder & LinkPredictor architecture
│   ├── inference.py        # Subgraph extraction, pathfinding & MoA engine
│   └── repurposing_gnn_gat.pth # Pre-trained model weights
├── data/
│   ├── hetero_graph.pt     # PyG HeteroData graph artifact
│   ├── id_maps.json        # Entity index-to-ID mappings
│   ├── nodes_drug.csv      # DrugBank entity metadata & SMILES
│   ├── nodes_disease.csv   # MONDO disease ontology metadata
│   └── nodes_protein.csv   # Target protein & gene markers
├── docker-compose.yml      # Orchestration for all 6 containers
└── README.md
```

---

## 🚀 Quick Start (Docker Compose)

### Prerequisites
- [Docker](https://www.docker.com/) & [Docker Compose](https://docs.docker.com/compose/) installed on your machine.

### 1. Clone & Run
```bash
# Clone the repository
git clone https://github.com/your-username/neo-repurpose.git
cd neo-repurpose

# Start all microservices in detached mode
docker compose up -d --build
```

### 2. Access the Application
- 🖥️ **Web Dashboard**: [http://localhost:5173](http://localhost:5173)
- 🔌 **FastAPI Swagger API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- 🗄️ **Neo4j Graph Browser**: [http://localhost:7474](http://localhost:7474) (User: `neo4j` / Password: `adminpassword`)

---

## 🧪 API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/rank/{disease_id}` | Start asynchronous GNN candidate ranking for a disease |
| `POST` | `/api/v1/predict` | Run specific drug-disease link prediction with full XAI |
| `GET` | `/api/v1/task/{task_id}` | Poll status of asynchronous Celery tasks |
| `GET` | `/api/v1/explain/{prediction_id}` | Retrieve resolved subgraph, multi-hop paths & MoA |
| `GET` | `/api/v1/molecule/drug/{drug_id}` | Generate on-the-fly 3D SDF molecular conformer |
| `GET` | `/api/v1/dashboard/stats` | Real-time counts of drugs, diseases, proteins, and predictions |
| `GET` | `/api/v1/history` | Paginated prediction history with database persistence |

---

## 📊 Evaluation & Verification

To verify inference, XAI pathfinding, and API services:
```bash
# Run end-to-end pipeline verification test
python test_e2e.py
```

---

## 📜 License
This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
