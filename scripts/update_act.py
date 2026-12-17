#!/usr/bin/env python3
"""Generate or search the Petscare source index using the Python standard library."""

import argparse
import os
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "ACT.md"
CODE_EXTENSIONS = {".ts", ".tsx", ".js", ".jsx", ".mjs"}
SOURCE_EXTENSIONS = CODE_EXTENSIONS | {".css"}
ROUTE_EXTENSIONS = {"page": {".ts", ".tsx", ".js", ".jsx"}, "route": {".ts", ".js"}}
PROJECT_FILES = (
    "AGENTS.md",
    "README.md",
    "eslint.config.mjs",
    "next.config.ts",
    "package.json",
    "scripts/update_act.py",
    "tasks/_template.md",
    "tsconfig.json",
)
DECLARATION = re.compile(
    r"^(?P<export>export\s+)?(?P<default>default\s+)?(?:declare\s+)?"
    r"(?:abstract\s+|async\s+)?"
    r"(?P<kind>function|class|interface|type|enum|const|let|var)\s+"
    r"(?P<name>[A-Za-z_$][\w$]*)"
)
SERVER_MODULE = re.compile(r"""^(['"])use server\1\s*;?$""")
CREATE_TABLE = re.compile(
    r"^\s*CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(\w+)\s*\(", re.IGNORECASE
)


def project_files():
    files = [Path(name) for name in PROJECT_FILES if (ROOT / name).is_file()]
    for source_dir in ("app", "tests"):
        for directory, dirs, names in os.walk(ROOT / source_dir):
            dirs[:] = [
                name
                for name in dirs
                if not name.startswith(".")
                and name not in {"node_modules", "coverage", "build", "dist", "out"}
            ]
            for name in names:
                path = Path(directory, name)
                if (
                    not name.startswith(".")
                    and path.suffix in SOURCE_EXTENSIONS
                    and not path.is_symlink()
                ):
                    files.append(path.relative_to(ROOT))
    return sorted(files, key=lambda path: path.parts)


def file_tree(files):
    previous = ()
    for path in files:
        for depth, folder in enumerate(path.parts[:-1]):
            if previous[: depth + 1] != path.parts[: depth + 1]:
                yield f"{'  ' * depth}- `{folder}/`"
        yield f"{'  ' * (len(path.parts) - 1)}- `{path.as_posix()}:1`"
        previous = path.parts[:-1]


def route_for(path):
    if path.parts[0] != "app" or path.suffix not in ROUTE_EXTENSIONS.get(path.stem, ()):
        return None
    folders = path.parts[1:-1]
    if any(folder.startswith(("_", "(.)", "(..)", "(...)")) for folder in folders):
        return None
    return "/" + "/".join(
        folder for folder in folders if not folder.startswith(("@", "("))
    )


def symbols_in(lines):
    server_module = any(SERVER_MODULE.fullmatch(line) for line in lines)
    for number, line in enumerate(lines, start=1):
        declaration = DECLARATION.match(line)
        if declaration:
            name = declaration["name"]
            kind = declaration["kind"]
            if server_module and declaration["export"] and kind == "function":
                kind = "server action"
            if declaration["default"]:
                kind = f"default {kind}"
            yield number, name, kind
        elif line.startswith("export default "):
            yield number, "default", "default export"


def render_index():
    files = project_files()
    routes = []
    symbols = []
    tables = []
    for path in files:
        if path.suffix not in CODE_EXTENSIONS:
            continue
        lines = (ROOT / path).read_text(encoding="utf-8").splitlines()
        location = path.as_posix()
        definitions = list(symbols_in(lines))
        route = route_for(path)
        if route is not None:
            entry_line = next(
                (number for number, _, kind in definitions if kind.startswith("default ")),
                1,
            )
            routes.append((route, path.stem, f"{location}:{entry_line}"))
        for number, name, kind in definitions:
            symbols.append(f"- `{name}` ({kind}) — `{location}:{number}`")
        if location == "app/db.ts":
            for number, line in enumerate(lines, start=1):
                match = CREATE_TABLE.match(line)
                if match:
                    tables.append(f"- `{match[1]}` — `{location}:{number}`")

    return "\n".join(
        [
            "# ACT — индекс Petscare",
            "",
            "Обновление командой `python3 scripts/update_act.py`.",
            "Поиск по индексу командой `python3 scripts/update_act.py --find 'savePlan'`.",
            "",
            "## Маршруты",
            "",
            *(
                f"- `{route}` ({kind}) — `{location}`"
                for route, kind, location in sorted(routes)
            ),
            "",
            "## Дерево файлов",
            "",
            *file_tree(files),
            "",
            "## Объявления верхнего уровня",
            "",
            "Индексируются именованные объявления на отдельной строке и `export default`.",
            "",
            *symbols,
            "",
            "## Таблицы SQLite",
            "",
            *tables,
            "",
        ]
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--find", metavar="QUERY", help="search ACT.md without rescanning sources")
    mode.add_argument("--check", action="store_true", help="fail if ACT.md needs regeneration")
    args = parser.parse_args()

    if args.find is not None:
        query = args.find.strip().casefold()
        if not query:
            parser.error("--find requires a non-empty query")
        if not INDEX.is_file():
            print("ACT.md is missing. Run python3 scripts/update_act.py.", file=sys.stderr)
            return 1
        matches = [
            line
            for line in INDEX.read_text(encoding="utf-8").splitlines()
            if line.lstrip().startswith("- ") and query in line.casefold()
        ]
        if matches:
            print("\n".join(matches))
            return 0
        return 1

    index = render_index().encode("utf-8")
    if args.check:
        if not INDEX.is_file() or INDEX.read_bytes() != index:
            print("ACT.md is stale. Run python3 scripts/update_act.py.", file=sys.stderr)
            return 1
    elif not INDEX.is_file() or INDEX.read_bytes() != index:
        INDEX.write_bytes(index)
    return 0


if __name__ == "__main__":
    sys.exit(main())
