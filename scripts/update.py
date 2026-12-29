"""Release-only updater. Python 3.9+ standard library. Run from outside this folder."""
import argparse
import hashlib
import io
import json
import os
import re
import stat
import sys
import tempfile
import uuid
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse

NAME = "yt-cursor-skin"
REPO = "yuntu2026/" + NAME
ROOT = Path(__file__).absolute().parent.parent
LIMIT = 96 * 1024 * 1024


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def version(tag):
    need(re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag), "版本号异常")
    return tuple(map(int, tag[1:].split(".")))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(path):
    b = path.read_bytes()
    return sha(b if b'\0' in b else b.replace(b'\r\n', b'\n'))


def fetch(url, limit):
    req = Request(url, headers={"User-Agent": NAME + "-release-check"})
    with urlopen(req, timeout=10) as r:
        final = urlparse(r.geturl())
        need(final.scheme == "https" and (final.hostname in {"api.github.com","github.com"}
             or (final.hostname or "").endswith(".githubusercontent.com")), "下载来源异常")
        data = r.read(limit+1)
    need(len(data) <= limit, "附件超限")
    return data


def manifest(root):
    data = json.loads((root/"version.json").read_text(encoding="utf-8"))
    need(data["repo"] == REPO and data["asset"] == NAME+".zip", "安装来源不符")
    version(data["tag"])
    return data


def linked(p):
    return p.is_symlink() or getattr(p.lstat(),"st_file_attributes",0) & 1024


def clean(root, data):
    seen = {}
    for p in root.rglob("*"):
        need(not linked(p), "存在链接，保留本地")
        if p.is_dir():
            continue
        k = p.relative_to(root).as_posix()
        if k == "version.json":
            continue
        need(p.is_file() and k in data["files"], "有额外文件 "+k)
        seen[k] = digest(p)
        need(seen[k] == data["files"][k], "有本地修改 "+k)
    need(seen == data["files"] and {"scripts/update.py","SKILL.md","LICENSE.txt"} <= set(seen),
         "本地文件不完整")


def unpack(payload, stage, tag):
    with zipfile.ZipFile(io.BytesIO(payload)) as z:
        need(len(z.infolist()) <= 3000 and sum(i.file_size for i in z.infolist()) <= LIMIT*3, "解压超限")
        for entry in z.infolist():
            parts = entry.filename.split('/')
            need(parts[0] == NAME and len(parts)>1 and all(
                p not in ("",".","..",".git") and not p.endswith((".", " "))
                and not re.search(r'[\\:\x00-\x1f]',p)
                and not re.fullmatch(r"(?i)(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?",p)
                for p in parts[1:]) and not stat.S_ISLNK(entry.external_attr >> 16), "压缩包路径异常")
            path = stage.joinpath(*parts[1:])
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open("xb") as f:
                f.write(z.read(entry))
    new = manifest(stage)
    need(new["tag"] == tag, "下载版本不符")
    clean(stage, new)
    need("name: "+NAME in (stage/"SKILL.md").read_text("utf8").splitlines()[:5], "入口不符")


def update(root=ROOT, check=False):
    need(root.name == NAME and not linked(root), "安装目录名称或类型不符")
    if any((root/x).exists() for x in (".git",".yt-installed",".no-update")) or os.getenv("YT_NO_UPDATE"):
        return "已跳过，源码、固定版本或已关闭更新"
    local = manifest(root)
    info = json.loads(fetch("https://api.github.com/repos/"+REPO+"/releases/latest", 2**20))
    tag = info["tag_name"]
    need(not info["draft"] and not info["prerelease"], "非正式版本")
    if version(tag) <= version(local["tag"]):
        return "无需更新 "+local["tag"]
    if check:
        return "可更新至 "+tag
    clean(root,local)
    asset = local["asset"]
    assets = {a["name"]:a for a in info["assets"]}
    base = "https://github.com/"+REPO+"/releases/download/"+tag+"/"
    def download(name, maximum):
        entry = assets[name]
        need(entry["browser_download_url"] == base+name, "附件来源不符")
        b = fetch(base+name, maximum)
        if entry.get("digest"):
            need(entry["digest"]=="sha256:"+sha(b), "GitHub 摘要不符")
        return b
    sums = download("SHA256SUMS.txt", 65536).decode("utf-8-sig").splitlines()
    hashes = [s.split()[0].lower() for s in sums if len(s.split())==2 and s.split()[1]==asset]
    payload = download(asset,LIMIT)
    need(hashes==[sha(payload)], "SHA-256 不符")
    with tempfile.TemporaryDirectory(dir=root.parent,prefix=".yt-stage-") as temp:
        stage = Path(temp)/"new"
        unpack(payload,stage,tag)
        folder = root.parent.parent/".yt-backups"/NAME
        folder.mkdir(parents=True,exist_ok=True)
        backup = folder/(local["tag"]+"-"+uuid.uuid4().hex)
        need(manifest(root)==local, "安装版本已变化")
        clean(root,local)
        root.rename(backup)
        try:
            stage.rename(root)
        except BaseException:
            backup.rename(root)
            raise
    return "已更新 "+tag+"，重新读取 SKILL.md。备份 "+str(backup)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true")
    args = parser.parse_args()
    try:
        print(update(check=args.check))
    except Exception as err:
        print("未更新，请沿用本地版并核对网络、权限或文件。",str(err)[:180])
        sys.exit(1)
