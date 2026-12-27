from concurrent.futures import ProcessPoolExecutor
import shape, json, sys

if __name__ == "__main__":
    data = [
        d
        for d in json.load(open("list.json"))
        if not sys.argv[1:] or d["id"] in sys.argv[1:]
    ]
    with ProcessPoolExecutor(max_workers=3) as pool:
        list(pool.map(shape.make, data))
