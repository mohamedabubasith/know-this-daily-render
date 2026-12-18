"""Find and download free, licensed real photos for a news Short (Wikimedia Commons + NASA image library).
Usage: python media/fetch.py media/<job>/request.json  -> media/<job>/found/ (pictures + index.json)
request.json: {"commons": ["search words", ...], "nasa": ["search words", ...], "per_query": 12, "get": ["File:..."]}
Only free licences are kept: public domain, CC0, CC BY, CC BY-SA. Each picture's licence and author go in index.json."""
import json, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

UA = {"User-Agent": "news-short-media-fetch/1.1 (https://github.com/mohamedabubasith/know-this-daily-render; GitHub Actions)"}
OK = re.compile(r"^(public domain|pd|cc0|cc[- ]by(-sa)?[- ][0-9.]+)", re.I)


def get(url, tries=6):
    """Polite fetch: a pause before each call, and a longer wait (Retry-After) when the site says too many requests."""
    err = None
    for i in range(tries):
        time.sleep(1.2)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            err = e
            if e.code in (429, 503):
                wait = int(e.headers.get("Retry-After") or 0) or 10 * (i + 1)
                print("busy, waiting", min(wait, 90), url[:80])
                time.sleep(min(wait, 90))
        except Exception as e:  # noqa: BLE001
            err = e
    raise err


def commons_info(titles):
    q = {"action": "query", "format": "json", "prop": "imageinfo", "titles": "|".join(titles),
         "iiprop": "url|size|mime|extmetadata", "iiurlwidth": "1800"}
    d = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q)))
    out = []
    for p in d.get("query", {}).get("pages", {}).values():
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        lic = md.get("LicenseShortName", {}).get("value", "")
        out.append({"title": p.get("title"), "page": ii.get("descriptionurl"), "thumb": ii.get("thumburl"),
                    "w": ii.get("width"), "h": ii.get("height"), "mime": ii.get("mime"), "license": lic,
                    "artist": re.sub(r"<[^>]+>", "", md.get("Artist", {}).get("value", ""))[:200],
                    "date": re.sub(r"<[^>]+>", "", md.get("DateTimeOriginal", {}).get("value", ""))[:60],
                    "desc": re.sub(r"<[^>]+>", "", md.get("ImageDescription", {}).get("value", ""))[:300]})
    return out


def commons_search(words, n):
    q = {"action": "query", "format": "json", "list": "search", "srsearch": words + " filetype:bitmap",
         "srnamespace": "6", "srlimit": str(n)}
    d = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q)))
    return [h["title"] for h in d.get("query", {}).get("search", [])]


def nasa_search(words, n):
    q = {"q": words, "media_type": "image"}
    d = json.loads(get("https://images-api.nasa.gov/search?" + urllib.parse.urlencode(q)))
    out = []
    for it in d["collection"]["items"][:n]:
        m = it["data"][0]
        out.append({"nasa_id": m["nasa_id"], "title": m.get("title", ""), "date": m.get("date_created", "")[:10],
                    "desc": m.get("description", "")[:300], "center": m.get("center", ""),
                    "artist": m.get("photographer") or m.get("secondary_creator") or "NASA",
                    "license": "Public domain (NASA)", "page": f"https://images.nasa.gov/details/{m['nasa_id']}",
                    "href": it.get("href")})
    return out


def nasa_file(item):
    files = json.loads(get(item["href"]))
    pick = [f for f in files if re.search(r"~(medium|large)\.jpg$", f)] or [f for f in files if f.endswith(".jpg")]
    pick.sort(key=lambda f: ("~large" not in f, "~medium" not in f))
    return pick[0].replace("http://", "https://") if pick else None


def main():
    req_path = Path(sys.argv[1])
    req = json.loads(req_path.read_text())
    out = req_path.parent / "found"
    out.mkdir(parents=True, exist_ok=True)
    idx, seen, n = [], set(), int(req.get("per_query", 12))
    titles = list(req.get("get", []))
    for words in req.get("commons", []):
        try:
            titles += commons_search(words, n)
        except Exception as e:  # noqa: BLE001
            print("search failed", words, e)
    titles = [t for t in dict.fromkeys(titles)]
    infos = []
    for i in range(0, len(titles), 40):
        try:
            infos += commons_info(titles[i:i + 40])
        except Exception as e:  # noqa: BLE001
            print("info failed", e)
    if True:
        for info in infos:
            if not info.get("thumb") or info["title"] in seen:
                continue
            seen.add(info["title"])
            if not OK.match(info["license"].strip()) or "NC" in info["license"] or "ND" in info["license"]:
                print("skip licence", info["license"], info["title"])
                continue
            k = len(idx)
            name = f"c{k:03d}.jpg"
            try:
                (out / name).write_bytes(get(info["thumb"]))
            except Exception as e:  # noqa: BLE001
                print("dl fail", info["title"], e)
                continue
            info["file"] = name
            idx.append(info)
    for words in req.get("nasa", []):
        try:
            for it in nasa_search(words, n):
                if it["nasa_id"] in seen:
                    continue
                seen.add(it["nasa_id"])
                url = nasa_file(it)
                if not url:
                    continue
                name = f"n{len(idx):03d}.jpg"
                (out / name).write_bytes(get(url))
                it["file"], it["url"] = name, url
                idx.append(it)
        except Exception as e:  # noqa: BLE001
            print("nasa failed", words, e)
    (out / "index.json").write_text(json.dumps(idx, indent=1, ensure_ascii=False))
    print(len(idx), "pictures")


if __name__ == "__main__":
    main()
