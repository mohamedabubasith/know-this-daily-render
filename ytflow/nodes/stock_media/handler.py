import html
import io
import re

import requests
from PIL import Image

from ytflow_sdk import BaseNode, NodeError, RetryableError

UA = {"User-Agent": "ytflow/1.0 (personal video workflow tool)"}
OK_LICENCES = re.compile(r"^(public domain|pd|cc0|cc[ -]by( |-)?(\d\.\d)?|cc[ -]by-sa( |-)?(\d\.\d)?)", re.I)


def strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def wikimedia(q, n):
    r = requests.get("https://commons.wikimedia.org/w/api.php", headers=UA, timeout=30, params={
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{q} filetype:bitmap", "gsrlimit": n * 4, "prop": "imageinfo",
        "iiprop": "url|extmetadata|size", "iiurlwidth": 1600})
    if r.status_code >= 500 or r.status_code == 429:
        raise RetryableError(f"Wikimedia answered {r.status_code}")
    out = []
    for page in sorted((r.json().get("query", {}).get("pages", {}) or {}).values(), key=lambda p: p.get("index", 0)):
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        lic = strip_tags(meta.get("LicenseShortName", {}).get("value", ""))
        if not OK_LICENCES.match(lic) or info.get("width", 0) < 900:
            continue
        artist = strip_tags(meta.get("Artist", {}).get("value", "")) or "Unknown"
        out.append({"url": info.get("thumburl") or info["url"], "source": "Wikimedia Commons",
                    "page": info.get("descriptionurl", ""), "credit": f"{artist} ({lic})", "license": lic})
        if len(out) >= n:
            break
    return out


def nasa(q, n):
    r = requests.get("https://images-api.nasa.gov/search", headers=UA, timeout=30,
                     params={"q": q, "media_type": "image"})
    if r.status_code >= 500 or r.status_code == 429:
        raise RetryableError(f"NASA answered {r.status_code}")
    out = []
    for item in r.json().get("collection", {}).get("items", [])[: n * 3]:
        data = (item.get("data") or [{}])[0]
        credit = data.get("photographer") or data.get("secondary_creator") or data.get("center") or "NASA"
        if re.search(r"spacex|getty|ap photo|reuters", credit, re.I):
            continue  # not NASA's own picture, licence unclear
        nid = data.get("nasa_id")
        assets = requests.get(f"https://images-api.nasa.gov/asset/{nid}", headers=UA, timeout=30).json()
        hrefs = [a["href"] for a in assets.get("collection", {}).get("items", [])]
        pick = next((h for h in hrefs if "~large" in h), None) or next((h for h in hrefs if "~orig" in h), None)
        if pick:
            out.append({"url": pick.replace("http://", "https://"), "source": "NASA", "page": f"https://images.nasa.gov/details/{nid}",
                        "credit": f"NASA/{credit} (public domain)", "license": "Public domain"})
        if len(out) >= n:
            break
    return out


def pexels(q, n, key):
    r = requests.get("https://api.pexels.com/v1/search", headers={"Authorization": key}, timeout=30,
                     params={"query": q, "per_page": n, "orientation": "portrait"})
    if r.status_code in (429,) or r.status_code >= 500:
        raise RetryableError(f"Pexels answered {r.status_code}")
    return [{"url": p["src"]["large2x"], "source": "Pexels", "page": p["url"],
             "credit": f"{p['photographer']} on Pexels (Pexels licence)", "license": "Pexels"} for p in r.json().get("photos", [])]


class StockMediaNode(BaseNode):
    def run(self, inputs, config):
        queries = [q.strip() for q in (config.get("queries") or "").splitlines() if q.strip()]
        if not queries and inputs.get("topic"):
            queries = [str(inputs["topic"]).strip()[:80]]
        if not queries:
            raise NodeError("Give search terms in the settings, or connect a topic")
        per, cap, src = int(config["perQuery"]), int(config["maxTotal"]), config["sources"]
        pex_key = self.ctx.get_key("PEXELS_API_KEY") if src in ("all", "pexels") else None
        if src == "pexels" and not pex_key:
            raise NodeError("Save PEXELS_API_KEY on the Keys page first")
        found, seen = [], set()
        for q in queries:
            hits = []
            if src in ("all", "nasa"):
                hits += nasa(q, per)
            if src in ("all", "wikimedia"):
                hits += wikimedia(q, per)
            if pex_key:
                hits += pexels(q, per, pex_key)
            for h in hits[: per if src != "all" else per * 2]:
                if h["url"] not in seen:
                    seen.add(h["url"])
                    found.append(h)
            self.log(f"'{q}': {len(hits)} usable photos")
        images = []
        for i, h in enumerate(found[:cap]):
            try:
                r = requests.get(h["url"], headers=UA, timeout=60)
                r.raise_for_status()
                im = Image.open(io.BytesIO(r.content)).convert("RGB")
                im.thumbnail((2200, 2200))
                path = self.ctx.path(f"photo{i:02d}.jpg")
                im.save(path, "JPEG", quality=90)
                images.append(self.ctx.upload(path, "image/jpeg", extra={k: h[k] for k in ("source", "page", "credit", "license")}))
            except Exception as e:  # one bad photo shouldn't stop the rest
                self.log(f"skipped {h['url'][:80]}: {e}")
        if not images:
            raise RetryableError("No usable photos were found")
        credits = "Photos: " + "; ".join(sorted({im["credit"] for im in images}))
        return {"images": images, "credits": credits}
