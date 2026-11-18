"""
Singleton wrapper around RepurposingEngine so the .pth/.pt files are loaded
once per process, not once per request or per task. Both the FastAPI app
(for /search-adjacent sync work) and Celery workers (for /predict) import
this same module-level instance.
"""

import os
import sys

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "..", ".."))

from models.inference import RepurposingEngine  # from the repurposing_engine package

_engine: RepurposingEngine | None = None


def get_engine() -> RepurposingEngine:
    global _engine
    if _engine is None:
        model_path = os.environ.get("MODEL_PATH", os.path.join(os.path.dirname(__file__), "..", "..", "..", "models", "repurposing_gnn_gat.pth"))
        conv_type = "sage" if "sage" in model_path.lower() else "gat"
        _engine = RepurposingEngine(
            model_path=model_path,
            graph_path=os.environ.get("GRAPH_PATH", os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "hetero_graph.pt")),
            id_map_path=os.environ.get("ID_MAP_PATH", os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "id_maps.json")),
            conv_type=conv_type
        )
    return _engine
