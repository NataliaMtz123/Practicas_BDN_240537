"""Respalda exclusivamente las bases de la Unidad 3, en formato nativo."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path, default=Path.home() / "backups", nargs="?")
    args = parser.parse_args()
    uri = os.environ.get("U3_MONGO_BACKUP_URI")
    if not uri:
        parser.error("Defina U3_MONGO_BACKUP_URI mediante el entorno privado del operador")
    database = os.environ.get("MONGO_DB", "db_test_u3")
    if database in {"admin", "config", "local", "db_test"}:
        parser.error("MONGO_DB debe apuntar a la base dedicada de Unidad 3")

    os.umask(0o077)
    args.directory.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="ecommerce-u3-", dir=args.directory))
    pg_path = folder / "ecommerce_u3.dump"
    mongo_path = folder / "ecommerce_u3.archive.gz"
    with pg_path.open("wb") as output:
        subprocess.run(
            ["docker", "exec", "ecommerce-u3-u3-postgres-1", "sh", "-ec",
             'pg_dump -Fc --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
            stdout=output, check=True,
        )
    with pg_path.open("rb") as dump, (folder / "catalogo-postgresql.txt").open("wb") as catalog:
        subprocess.run(
            ["docker", "exec", "-i", "ecommerce-u3-u3-postgres-1", "pg_restore", "--list"],
            stdin=dump, stdout=catalog, check=True,
        )
    network = os.environ.get("NOSQL_NETWORK", "natalia-nosql_nosql_net")
    parts = urlsplit(uri)
    if parts.scheme not in {"mongodb", "mongodb+srv"} or not parts.netloc:
        parser.error("U3_MONGO_BACKUP_URI debe ser una URI MongoDB")
    options = parse_qsl(parts.query, keep_blank_values=True)
    if parts.path.strip("/") and not any(key.lower() == "authsource" for key, _ in options):
        options.append(("authSource", parts.path.strip("/")))
    # La base del dump se elige con --db. La ruta de la URI aporta la base de autenticación.
    uri = urlunsplit((parts.scheme, parts.netloc, "/", urlencode(options), ""))
    config = ("uri: " + json.dumps(uri) + "\n").encode()
    with mongo_path.open("wb") as output:
        subprocess.run(
            ["docker", "run", "--rm", "-i", "--network", network, "mongo:7.0", "sh", "-ec",
             'umask 077; cat > /tmp/mongodump.yml; '
             'exec mongodump --config /tmp/mongodump.yml --db "$1" --archive --gzip',
             "mongodump", database],
            input=config, stdout=output, stderr=subprocess.DEVNULL, check=True,
        )
    with (folder / "SHA256SUMS.txt").open("w", encoding="ascii", newline="\n") as checksums:
        for artifact in (pg_path, mongo_path, folder / "catalogo-postgresql.txt"):
            with artifact.open("rb") as source:
                digest = hashlib.file_digest(source, "sha256").hexdigest()
            checksums.write(f"{digest}  {artifact.name}\n")
    print(folder)


if __name__ == "__main__":
    main()
