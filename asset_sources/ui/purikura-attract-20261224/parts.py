"""ロゴと見本シールで共通に使う絵の部品（もこもこの輪郭・クマ・ハート・星・リボン）。"""
import math
def n(v):
    s = f"{v:.1f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s
HEART = "M50 90 C20 67 5 50 5 31 C5 16 16 7 29 7 C39 7 46 12 50 20 C54 12 61 7 71 7 C84 7 95 16 95 31 C95 50 80 67 50 90 Z"
SPARK = "M50 2 C53 36 64 47 98 50 C64 53 53 64 50 98 C47 64 36 53 2 50 C36 47 47 36 50 2 Z"

def fluffy(cx, cy, rx, ry, bumps, puff=1.25, start=0.0):
    """小さな丸い毛束が並ぶ、もこもこの輪郭"""
    pts = [(cx + rx * math.cos(start + 2 * math.pi * i / bumps), cy + ry * math.sin(start + 2 * math.pi * i / bumps)) for i in range(bumps)]
    d = f"M{n(pts[0][0])} {n(pts[0][1])}"
    for i in range(bumps):
        x, y = pts[(i + 1) % bumps]; px, py = pts[i]
        r = math.hypot(x - px, y - py) / 2 * puff
        d += f"A{n(r)} {n(r)} 0 0 1 {n(x)} {n(y)}"
    return d + "Z"

FUR = {"white": ("#fff1df", "#ffd9c2", "#ffb0cf"), "pink": ("#ff9fce", "#f978b4", "#ffd3e6")}
LINE = "#7a1147"

def bow(cx, cy, k, fill="#ff3fa4", dark="#c3126f", rot=0):
    return (f'<g transform="translate({n(cx)} {n(cy)}) rotate({rot}) scale({k})" stroke="{LINE}" stroke-width="3.4" stroke-linejoin="round">'
      f'<path d="M-6 6 L-20 34 L-7 29 L0 38 L4 8Z M6 6 L20 34 L7 29 L0 38 L-4 8Z" fill="{dark}"/>'
      f'<path d="M0 0 C-14 -26 -44 -30 -46 -14 C-48 -4 -48 8 -46 16 C-42 30 -14 22 0 0Z" fill="{fill}"/><path d="M0 0 C14 -26 44 -30 46 -14 C48 -4 48 8 46 16 C42 30 14 22 0 0Z" fill="{fill}"/>'
      f'<path d="M-12 -3 Q-26 -9 -36 -7 M-12 4 Q-24 10 -34 9 M12 -3 Q26 -9 36 -7 M12 4 Q24 10 34 9" fill="none" stroke="{dark}" stroke-width="3"/>'
      f'<rect x="-10" y="-11" width="20" height="22" rx="8" fill="{fill}"/><path d="M-5 -5q4-4 8-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>')

def bear(cx, cy, k=1, fur="white", eyes="open", rot=0, bowside=None, bowfill="#ff3fa4", paws=None, crown=False, glasses=False, body=True):
    """顔の中心が (0,0)、顔の半径がおよそ 58。paws: cheek（ほっぺに手）/ up（両手を上げる）/ heart（ハートを持つ）"""
    base, shade, inner = FUR[fur]
    s = [f'<g transform="translate({n(cx)} {n(cy)}) rotate({rot}) scale({k})" stroke="{LINE}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">']
    if body:
        s.append(f'<path d="{fluffy(0, 104, 50, 56, 30, 1.08)}" fill="{base}"/><path d="{fluffy(0, 112, 30, 36, 20, 1.08)}" fill="{inner}" stroke="none" opacity=".75"/>')
    for sx in (-1, 1):
        s.append(f'<path d="{fluffy(sx*44, -44, 21, 21, 16, 1.08)}" fill="{base}"/><circle cx="{sx*44}" cy="-43" r="11.5" fill="{inner}" stroke="none"/>')
    s.append(f'<path d="{fluffy(0, 0, 61, 54, 44, 1.08)}" fill="{base}"/>')
    s.append(f'<path d="M-52 22 Q0 74 52 22 Q34 50 0 52 Q-34 50 -52 22Z" fill="{shade}" stroke="none" opacity=".8"/>')
    s.append(f'<g stroke="none"><ellipse cx="-40" cy="16" rx="11" ry="7.5" fill="#ff7db4" opacity=".85"/><ellipse cx="40" cy="16" rx="11" ry="7.5" fill="#ff7db4" opacity=".85"/></g>')
    s.append(f'<ellipse cx="0" cy="17" rx="21" ry="16" fill="#fff" stroke="none"/>')
    s.append(f'<path d="M-8 9 Q0 4 8 9 Q7 17 0 18 Q-7 17 -8 9Z" fill="{LINE}" stroke="none"/><path d="M0 18 V22 M-9 21 Q-5 28 0 22 Q5 28 9 21" fill="none" stroke-width="3.4"/>')
    eye = lambda x: f'<ellipse cx="{x}" cy="-4" rx="8" ry="10.5" fill="#3b0c28" stroke="none"/><circle cx="{x-2.6}" cy="-8.4" r="3.6" fill="#fff" stroke="none"/><circle cx="{x+3}" cy="0" r="1.8" fill="#fff" stroke="none"/>'
    shut = lambda x: f'<path d="M{x-10} -1 Q{x} -14 {x+10} -1" fill="none" stroke="#3b0c28" stroke-width="5"/>'
    s.append({"open": eye(-25) + eye(25), "wink": eye(-25) + shut(25), "happy": shut(-25) + shut(25)}[eyes])
    if glasses:
        s.append('<g stroke-width="4"><path d="M-46 -14 H-6 Q-4 14 -25 14 Q-46 14 -46 -14Z M6 -14 H46 Q46 14 25 14 Q4 14 6 -14Z" fill="#3a1046"/><path d="M-6 -9 Q0 -13 6 -9" fill="none"/><path d="M-38 -8 L-28 4 M14 -8 L24 4" stroke="#ff9fe0" stroke-width="5"/></g>')
    if crown:
        s.append('<path d="M-30 -50 L-34 -82 L-16 -68 L0 -92 L16 -68 L34 -82 L30 -50 Q0 -60 -30 -50Z" fill="#ffd257"/><g fill="#ff4aa8" stroke-width="2.4"><circle cx="0" cy="-66" r="5.4"/><circle cx="-19" cy="-60" r="3.8"/><circle cx="19" cy="-60" r="3.8"/></g>')
    if bowside:
        s.append(bow(bowside * 40, -50, .72, bowfill, rot=bowside * 16))
    paw = lambda x, y, r=17: f'<path d="{fluffy(x, y, r, r*.94, 14, 1.08)}" fill="{base}"/>'
    if paws == "cheek": s.append(paw(-46, 44) + paw(46, 44))
    if paws == "up": s.append(paw(-66, 10, 18) + paw(66, 10, 18))
    if paws == "peace":
        s.append(paw(48, 40, 16) + f'<path d="M44 28 L36 2 Q40 -6 46 1 L52 24 M54 25 L62 2 Q70 -4 71 6 L62 32" fill="{base}"/>')
    if paws == "heart":
        s.append(f'<g transform="translate(0 86) scale(.86) translate(-50 -48)"><path d="{HEART}" fill="url(#aurora)" stroke="url(#gold)" stroke-width="15" paint-order="stroke"/><path d="{HEART}" fill="none" stroke="{LINE}" stroke-width="2.4" opacity=".5"/><path d="M19 30q1-12 13-13" fill="none" stroke="#fff" stroke-width="7"/><path d="M56 74 L78 48" fill="none" stroke="#fff" stroke-width="4" opacity=".8"/></g>' + paw(-42, 84, 17) + paw(42, 84, 17))
    s.append("</g>")
    return "".join(s)

DEFS = (
  '<linearGradient id="gold" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".28" stop-color="#ffd257"/><stop offset=".5" stop-color="#fff3b4"/><stop offset=".72" stop-color="#f5a623"/><stop offset="1" stop-color="#ffdf7e"/></linearGradient>'
  '<linearGradient id="goldBand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffc13d"/><stop offset=".2" stop-color="#fff0a6"/><stop offset=".42" stop-color="#ffd04f"/><stop offset=".62" stop-color="#fff6c8"/><stop offset=".82" stop-color="#ffcb45"/><stop offset="1" stop-color="#ffb32e"/></linearGradient>'
  '<linearGradient id="aurora" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0fb"/><stop offset=".22" stop-color="#ffb4e4"/><stop offset=".45" stop-color="#c9b4ff"/><stop offset=".66" stop-color="#a9e8ff"/><stop offset=".84" stop-color="#fff2b8"/><stop offset="1" stop-color="#ff9ed6"/></linearGradient>'
  '<pattern id="leo" width="62" height="54" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><g fill="#ffa3d8" stroke="#b90a66" stroke-width="5" stroke-linecap="round"><path d="M10 13q3-9 12-7t9 9q-3 8-12 6T10 13z" stroke-dasharray="17 5"/><path d="M42 36q1-9 9-9t8 9q-2 9-9 8t-8-8z" stroke-dasharray="15 5"/><path d="M14 43q4-7 11-4t5 9q-5 5-11 3t-5-8z" stroke-dasharray="13 4"/></g><g fill="#b90a66"><circle cx="45" cy="11" r="4"/><circle cx="3" cy="30" r="3.4"/><circle cx="36" cy="25" r="2.8"/></g></pattern>')
