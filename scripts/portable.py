"""Python 3 standard library. Embed local artwork in an offline, browser-side exporter."""
import base64
import json
import sys
from pathlib import Path

def pack(root):
    job = json.loads((root / "job.json").read_text(encoding="utf-8-sig"))
    page = (Path(__file__).resolve().parents[1] / "assets" / "studio.html").read_text(encoding="utf-8-sig")
    count = len(json.loads((Path(__file__).resolve().parents[1] / "assets" / "styles.json").read_text(encoding="utf-8-sig"))["names"])
    marker = 'application/json">null</script>'
    if page.count(marker) != 1:
        raise ValueError("请完整解压技能包")
    for style in dict.fromkeys(job["styles"]):
        if type(style) is not int or style not in range(1, count + 1):
            raise ValueError(f"画风编号需要 1 到 {count}")
        src = root / "input" / f"{style:02}"
        images = {}
        for key in ["master","F","A","B"]+[f"{t}{n}" for t in "FAB" for n in range(6)]:
            parent = src / "fix" if len(key) == 2 else src
            found = [f for f in parent.glob("*") if f.stem.lower()==key.lower() and f.suffix.lower() in (".png",".jpg",".jpeg",".webp")]
            if not found and len(key)==2:
                continue
            if len(found)!=1:
                raise ValueError(f"{key} 图稿缺失或重复")
            f=found[0]
            if f.is_symlink() or root.resolve() not in f.resolve().parents or f.stat().st_size>30*1024*1024:
                raise ValueError(f"请检查 {key} 文件及大小")
            images[key]=base64.b64encode(f.read_bytes()).decode("ascii")
        params={k:job[k] for k in ("character","skin","promo","hotspots","motif","accent","ink","gold","reviewedDiagonals") if k in job}
        params["style"]=style
        data=json.dumps(dict(job=params,images=images,download=True),ensure_ascii=True).replace("<",r"\u003c")
        out=root/f"光标导出-{style:02}.html"
        i=1
        while out.exists():
            i+=1
            out=root/f"光标导出-{style:02}-{i}.html"
        with out.open("x",encoding="utf8") as handle:
            handle.write(page.replace(marker,'application/json">'+data+'</script>'))
        print("READY HTML",out)

if __name__=="__main__":
    pack(Path(sys.argv[1]))
