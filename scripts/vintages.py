"""Rebuild the historical prefix from StatCan's real-time national GDP table."""
from datetime import datetime
import json
import time
from urllib.request import Request, urlopen
from refresh import FILE, REAL_TIME, shift, validate
from dataset import write_csv

TABLE = 36100491
SECTORS = {1: "all", 2: "goods", 3: "services"}


def request(method, rows):
    call = Request("https://www150.statcan.gc.ca/t1/wds/rest/" + method, data=json.dumps(rows).encode(),
                   headers={"Content-Type":"application/json", "User-Agent":"CoolCode-ReleaseReceipt (+https://coolcode.ca/releasereceipt/)"})
    with urlopen(call, timeout=65) as response:
        return json.load(response)


def levels_to_rates(values):
    if len(values) != 7 or any(type(n) not in (float, int) or not 0 < n < 1e8 for n in values):
        raise ValueError("Expected seven consecutive GDP levels")
    return [round((b/a - 1)*100, 1) or 0 for a,b in zip(values, values[1:])]


def history(meta, batches):
    dims = meta[0]["object"]["dimension"]
    if dims[4]["dimensionNameEn"] != "Release" or any(
            member['classificationCode'] != f"T00{member['memberId']}"
            for member in dims[3]['member'] if member['memberId'] in SECTORS):
        raise ValueError("Table structure changed")
    dates = {m["memberId"]:datetime.strptime(m["memberNameEn"],"%B %d, %Y").date().isoformat()
             for m in dims[4]["member"]}
    releases = {}
    for batch in batches:
        for row in batch:
            item = row["object"]
            coord = list(map(int, item["coordinate"].split(".")))
            if row["status"] != "SUCCESS" or item["productId"] != TABLE or coord[:3] != [1,1,1]:
                raise ValueError("Unexpected series")
            date = dates[coord[4]]
            sector = SECTORS[coord[3]]
            points = [p for p in item["vectorDataPoint"] if p["value"] is not None][-7:]
            month = points[-1]["refPer"][:7]
            record = releases.setdefault(date, {"published":date, "month":month, "table":REAL_TIME,
                "article":REAL_TIME, "method":"derived", "levels":{}, "vectors":{}, "series":{}})
            if record["month"] != month or sector in record["series"]:
                raise ValueError("Duplicate or mismatched industry group")
            for offset,p in enumerate(points,-6):
                if (p["refPer"] != shift(month,offset)+"-01" or p["frequencyCode"] != 6 or
                        p["scalarFactorCode"] != 6 or p["statusCode"] != 0 or p["symbolCode"] != 0):
                    raise ValueError("Missing GDP level or different units")
            values = [p["value"] for p in points]
            record["levels"][sector] = values
            record["vectors"][sector] = item["vectorId"]
            record["series"][sector] = levels_to_rates(values)
    result = [releases[day] for day in sorted(releases)]
    validate(result)
    return result


def combine(saved, bulk):
    daily = [r for r in saved["releases"] if r["table"] != REAL_TIME]
    printed = {r["published"]:r for r in daily}
    overlap = [r for r in bulk if r["published"] in printed]
    if not overlap or any(r["series"] != printed[r["published"]]["series"] for r in overlap):
        raise ValueError("Check Daily overlap before rebuilding")
    older = [r for r in bulk if r["published"] < daily[0]["published"]]
    result = older + daily
    validate(result)
    if result[0]["published"] > saved["releases"][0]["published"]:
        raise ValueError("Coverage regressed")
    print(len(older), "historical releases;",len(overlap),"overlapping Daily releases verified")
    return dict(saved, releases=result)


def save(data):
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    tmp.replace(FILE)
    write_csv(FILE.parent,data["releases"])


if __name__ == "__main__":
    metadata = request("getCubeMetadata", [{"productId":TABLE}])
    releases = metadata[0]["object"]["dimension"][4]["member"]
    count = ((datetime.now().year - 2014)*12 + datetime.now().month)
    batches = []
    for i in range(0,len(releases),12):
        queries = [{"productId":TABLE,"coordinate":f"1.1.1.{s}.{m['memberId']}.0.0.0.0.0","latestN":count}
                   for s in SECTORS for m in releases[i:i+12]]
        time.sleep(1)
        batches.append(request("getDataFromCubePidCoordAndLatestNPeriods",queries))
    save(combine(json.loads(FILE.read_text()),history(metadata,batches)))
