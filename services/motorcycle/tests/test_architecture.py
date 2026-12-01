"""
Regla de dependencias (CLAUDE.md, reglas 2 y 12): api → application → domain, e infrastructure
implementa los puertos. El dominio no importa nada externo y la aplicación no conoce ni FastAPI ni
SQLAlchemy.
"""

import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "motorcycle"
STANDARD = {"__future__", "dataclasses", "datetime", "decimal", "enum", "os", "re", "time", "uuid", "typing", "math", "collections"}


def _imports(path: Path) -> list[tuple[str, int]]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    found: list[tuple[str, int]] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found += [(alias.name, 0) for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            found.append((node.module or "", node.level))
    return found


def test_the_domain_depends_on_nothing_outside_the_domain() -> None:
    for path in (ROOT / "domain").glob("*.py"):
        for module, level in _imports(path):
            if level > 0:
                assert level == 1, f"{path.name} imports outside the domain: {module}"
            else:
                assert module.split(".")[0] in STANDARD, f"{path.name} imports {module}"


def test_the_application_layer_knows_neither_the_framework_nor_the_database() -> None:
    for path in (ROOT / "application").glob("*.py"):
        for module, level in _imports(path):
            if level == 0:
                assert module.split(".")[0] in STANDARD, f"{path.name} imports {module}"
            else:
                assert not module.startswith(("infrastructure", "api")), f"{path.name} imports {module}"
