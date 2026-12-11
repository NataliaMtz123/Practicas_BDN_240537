"""Back up only Unit 3 databases to private native-format artifacts."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


def mongo_backup_config(container: str) -> bytes:
    """Prepare mongodump config via stdin; never put credentials in argv or logs."""
    uri = os.environ.get("U3_MONGO_BACKUP_URI")
    if uri:
        parts = urlsplit(uri)
        if parts.scheme not in {"mongodb", "mongodb+srv"} or not parts.netloc:
            raise RuntimeError("U3_MONGO_BACKUP_URI must be a MongoDB URI.")
        options = parse_qsl(parts.query, keep_blank_values=True)
        if parts.path.strip("/") and not any(key.lower() == "authsource" for key, _ in options):
            options.append(("authSource", parts.path.strip("/")))
        uri = urlunsplit((parts.scheme, parts.netloc, "/", urlencode(options), ""))
        return ("uri: " + json.dumps(uri) + "\n").encode()

    expression = (
        'var u=encodeURIComponent(process.env.MONGO_INITDB_ROOT_USERNAME),'
        'p=encodeURIComponent(process.env.MONGO_INITDB_ROOT_PASSWORD);'
        'if(!u||!p)quit(3);'
        'print("uri: "+JSON.stringify("mongodb://"+u+":"+p+'
        '"@mongodb:27017/?authSource=admin"));'
    )
    try:
        result = subprocess.run(
            ["docker", "exec", container, "mongosh", "--nodb", "--quiet", "--eval", expression],
            check=True,
            capture_output=True,
            text=True,
            timeout=30,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as exc:
        raise RuntimeError("Could not prepare private MongoDB backup authentication.") from exc
    config = result.stdout.strip()
    if not config.startswith("uri: ") or "mongodb://" not in config:
        raise RuntimeError("MongoDB returned an invalid backup configuration.")
    return (config + "\n").encode()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path, default=Path.home() / "backups", nargs="?")
    args = parser.parse_args()
    database = os.environ.get("MONGO_DB", "db_test_u3")
    if database in {"admin", "config", "local", "db_test"}:
        parser.error("MONGO_DB must target the dedicated Unit 3 database")

    os.umask(0o077)
    args.directory.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="ecommerce-u3-", dir=args.directory))
    pg_path = folder / "ecommerce_u3.dump"
    mongo_path = folder / "ecommerce_u3.archive.gz"
    postgres_container = os.environ.get("U3_POSTGRES_CONTAINER", "ecommerce-u3-u3-postgres-1")
    mongo_container = os.environ.get("U3_MONGO_CONTAINER", "natalia-nosql-mongodb-1")

    try:
        with pg_path.open("wb") as output:
            subprocess.run(
                ["docker", "exec", postgres_container, "sh", "-ec",
                 'pg_dump -Fc --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
                stdout=output,
                check=True,
            )
        with pg_path.open("rb") as dump, (folder / "catalogo-postgresql.txt").open("wb") as catalog:
            subprocess.run(
                ["docker", "exec", "-i", postgres_container, "pg_restore", "--list"],
                stdin=dump,
                stdout=catalog,
                check=True,
            )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as exc:
        (folder / "INCOMPLETE.txt").write_text(
            "Incomplete Unit 3 backup. Do not restore or treat as verified.\n",
            encoding="ascii",
        )
        raise RuntimeError(f"PostgreSQL backup failed; incomplete artifacts retained at {folder}") from exc

    network = os.environ.get("NOSQL_NETWORK", "natalia-nosql_nosql_net")
    config = mongo_backup_config(mongo_container)
    try:
        with mongo_path.open("wb") as output:
            subprocess.run(
                ["docker", "run", "--rm", "-i", "--network", network, "mongo:7.0", "sh", "-ec",
                 'umask 077; cat > /tmp/mongodump.yml; '
                 'exec mongodump --config /tmp/mongodump.yml --db "$1" --archive --gzip',
                 "mongodump", database],
                input=config,
                stdout=output,
                stderr=subprocess.DEVNULL,
                check=True,
            )
        if mongo_path.stat().st_size < 100:
            raise RuntimeError("MongoDB backup is unexpectedly small")
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError, RuntimeError) as exc:
        (folder / "INCOMPLETE.txt").write_text(
            "Incomplete Unit 3 backup. Do not restore or treat as verified.\n",
            encoding="ascii",
        )
        raise RuntimeError(f"MongoDB backup failed; incomplete artifacts retained at {folder}") from exc

    catalog_path = folder / "catalogo-postgresql.txt"
    with (folder / "SHA256SUMS.txt").open("w", encoding="ascii", newline="\n") as checksums:
        for artifact in (pg_path, mongo_path, catalog_path):
            with artifact.open("rb") as source:
                digest = hashlib.file_digest(source, "sha256").hexdigest()
            checksums.write(f"{digest}  {artifact.name}\n")
    print(folder)


if __name__ == "__main__":
    main()
