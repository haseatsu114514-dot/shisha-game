"""Render a single scene between the two gameplay captures. Run with the approved data tree."""
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from series import HERE, ROOT, OUT, digest, make
from review import compare


class Game:
    def __init__(self):
        self.node = subprocess.Popen(["node",str(HERE/"shoot.cjs")],stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE,text=True)

    def shot(self,spec,path,trial=False):
        msg = [spec["id"],spec["url"],str(path)]
        expected = spec["sha256"]
        if trial:
            candidate = OUT/spec["id"]/"portrait.webp"
            msg.append(str(candidate))
            expected = digest(candidate)
        else:
            msg.append(None)
        msg.append(spec.get("camera",{}))
        print(json.dumps(msg),file=self.node.stdin,flush=True)
        result = json.loads(self.node.stdout.readline())
        if not result["ok"] or result["sha256"]!=expected:
            raise RuntimeError(result)
        return result

    def close(self):
        self.node.stdin.close()
        self.node.wait()


def inspect(game,spec,work,reuse=False):
    shots = work/spec["id"]
    folder = OUT/spec["id"]
    if not reuse:
        game.shot(spec,shots/"old")
    old = json.loads((shots/"old"/"meta.json").read_text())
    for v in old["views"]:
        assert v["sha256"] == spec["sha256"]
        x,w,h = spec["frame"]
        left,top,right,bottom = v["crop"]
        assert x<=left and right<=x+w and top>=-1 and bottom<=h+1
    record = make(spec)
    game.shot(spec,shots/"new",True)
    compare(spec,record,ROOT,folder,shots)


if __name__=="__main__":
    with TemporaryDirectory() as work:
        game = Game()
        try:
            for key in sys.argv[1:]:
                spec = json.loads((OUT/key/"scene.json").read_text())
                inspect(game,spec,Path(work))
        finally:
            game.close()
