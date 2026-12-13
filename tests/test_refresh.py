import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts"))
from dataset import description
from refresh import FILE, validate, series_from_table, latest_published_month

class ArchiveTests(unittest.TestCase):
    def test_saved_data_and_distribution(self):
        releases = json.loads(FILE.read_text())["releases"]
        validate(releases)
        self.assertEqual(len(description(releases)["distribution"]), 2)
        self.assertEqual(releases[0]["published"], "2015-03-03")
        self.assertEqual(releases[0]["month"], "2014-12")
        self.assertEqual(len([r for r in releases if r.get("method")=="derived"]), 128)
        self.assertEqual(releases[0]["series"]["all"][-1],0.3)
        broken = json.loads(json.dumps(releases[0]))
        broken["levels"]["goods"][-1] *= 2
        with self.assertRaisesRegex(ValueError, "levels"):
            validate([broken])
        with self.assertRaises(ValueError):
            validate(releases[:1]+releases[2:])

    def test_calendar_selects_latest_published_month(self):
        published = dict(title="Gross domestic product by industry", date="2026-11-30", reference="September 2026",
                         url="https://www150.statcan.gc.ca/n1/daily-quotidien/261130/dq261130b-eng.htm")
        future = dict(published, date="2026-12-23", url="")
        provincial = dict(published, date="2026-12-01", title="Gross domestic product by industry: Provinces and territories")
        self.assertEqual(latest_published_month([future, published, provincial]), published["url"])
        with self.assertRaises(ValueError):
            latest_published_month([dict(published, date="2026-11-29")])

    def test_source_table_alignment(self):
        def row(values):
            return "<tr>"+"".join(f"<td>{v}</td>" for v in values)+"</tr>"
        html=row(["March 2026","April 2026","May 2026","June 2026","July 2026","August 2026"])
        html+=row(["month-to-month % change"])
        for group in ["All industries","Goods-producing industries","Services-producing industries"]:
            html+=row([group,"−0.1","0.0","-0.0","2.2","0.1","0.3","1,500"])
        self.assertEqual(series_from_table(html, "2026-08")["goods"][-1], 0.3)
        with self.assertRaises(ValueError):
            series_from_table(html, "2026-07")
