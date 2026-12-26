"""Export the campus A2UI catalog from the Pydantic component models."""

import json
from pathlib import Path

from campusbridge_agent.ui import catalog

if __name__ == "__main__":
    project = Path(__file__).resolve().parents[1]
    data = json.dumps(catalog.client_catalog(), ensure_ascii=False, indent=2) + "\n"
    (project / "src/campusbridge_agent/ui/campus_catalog.json").write_text(data, encoding="utf-8")
    # Both service images are built from separate Docker contexts.
    web = project.parent / "frontend/src/views/assistant"
    if web.is_dir():
        (web / "campus_catalog.json").write_text(data, encoding="utf-8")
