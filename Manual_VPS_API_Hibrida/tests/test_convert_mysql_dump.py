import hashlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "migracion"))
import convert_mysql_dump as converter


class ConvertDumpTests(unittest.TestCase):
    def test_insert_lexer_and_explicit_column_order(self):
        sql = r"""
          -- INSERT INTO fake VALUES (0);
          # INSERT INTO fake VALUES (0);
          DELIMITER ;;
          CREATE TRIGGER demo BEFORE INSERT ON test FOR EACH ROW
          BEGIN INSERT INTO fake VALUES (0); END;;
          DELIMITER ;
          SELECT 'INSERT INTO fake VALUES (0);';
          insert /* encabezado */ into `tbd_order_items`
             (`quantity`, `subtotal`, `ID`, `product_name`) values
             (2, DEFAULT, 1, 'Café; O\'Brien'), (3, DEFAULT, 2, 'a''b');
          INSERT INTO tbd_order_items VALUES (3, 5, DEFAULT, NULL /* nota */);
        """
        columns = {"tbd_order_items": [
            ("ID", "int"), ("quantity", "int"), ("subtotal", "decimal"), ("product_name", "varchar")
        ]}
        with patch.object(converter, "ORDER", ["tbd_order_items"]):
            batches = converter.read_batches(sql, columns)
            output, counts = converter.write_data(batches, columns)
        self.assertEqual(counts, {"tbd_order_items": 3})
        self.assertIn("(quantity, id, product_name)", output)
        self.assertIn("(2, 1, 'Café; O''Brien')", output)
        self.assertIn("(3, 2, 'a''b')", output)
        self.assertIn("(3, 5, NULL)", output)
        self.assertNotIn("subtotal", output)

    def test_invalid_inserts_are_rejected(self):
        schema = {"tb_user_addresses": [("ID", "int"), ("is_default", "tinyint(1)")]}
        cases = [
            ("INSERT INTO tb_user_addresses (id, id) VALUES (1, 0);", "duplicadas"),
            ("INSERT INTO tb_user_addresses (unknown) VALUES (1);", "desconocidas"),
            ("INSERT INTO missing VALUES (1);", "no reconocida"),
            ("/* INSERT INTO tb_user_addresses VALUES (1, 0); */", "sin INSERT"),
            ("INSERT INTO tb_user_addresses VALUES (1, 0),;", "Se esperaba"),
            ("INSERT INTO tb_user_addresses VALUES (1);", "se esperaban 2"),
            ("INSERT INTO tb_user_addresses VALUES (1, 2);", "Unsupported boolean"),
        ]
        with patch.object(converter, "ORDER", ["tb_user_addresses"]):
            for sql, error in cases:
                with self.subTest(error=error), self.assertRaisesRegex(ValueError, error):
                    converter.write_data(converter.read_batches(sql, schema), schema)
            output, _ = converter.write_data(
                converter.read_batches(
                    "INSERT INTO tb_user_addresses VALUES (1, 0), (0, b'1');", schema
                ), schema
            )
        self.assertIn("(1, false)", output)
        self.assertIn("(0, true)", output)

    def test_original_rows_and_recovered_order_items(self):
        raw = converter.SOURCE.read_bytes()
        self.assertEqual(
            hashlib.sha256(raw).hexdigest(),
            "6698d3c19346d3e117e17aae81978afbdf2da2c1d1da786ff5a1dd9132ceb73d",
        )
        source = raw.decode("utf-8")
        batches = converter.read_batches(source, converter.read_source_columns(source))
        counts = {table: sum(map(len, groups.values())) for table, groups in batches.items()}
        manifest = json.loads((ROOT / "Backups/Base_Final_PostgreSQL.manifest.json").read_text())
        self.assertEqual(counts, manifest["tables"])
        self.assertEqual(sum(counts.values()), 231447)

        items = {}
        for columns, rows in batches["tbd_order_items"].items():
            names, values = converter.convert_rows("tbd_order_items", columns, rows)
            self.assertNotIn("subtotal", names)
            items.update((int(row["id"]), row) for row in values)
        self.assertEqual(len(items), 22)
        for item_id, expected in {
            9: ("3", "3664", "6", "5", "352.32"),
            17: ("4", "3689", "6", "1", "197.82"),
            22: ("6", "3622", "35", "5", "121.82"),
        }.items():
            keys = ("buyer_order_id", "product_id", "provider_id", "quantity", "unit_price")
            self.assertEqual(tuple(items[item_id][key] for key in keys), expected)


if __name__ == "__main__":
    unittest.main()
