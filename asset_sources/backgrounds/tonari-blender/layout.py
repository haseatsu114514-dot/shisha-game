"""Measured interior pieces. Positions on a 360 x 470 grid, depth is positive away."""
from math import sin,cos,pi
import props
from room import solid


def box(g,key,x,y,w,h,d,depth=.19,label='Panel'):
    front=[(x,y,d),(x+w,y,d),(x+w,y+h,d),(x,y+h,d)]
    solid(g,key,label,front,[(a,b,z+depth) for a,b,z in front])


def quad(g,key,xy,d,thick=.12,label="Cut"):
    front=[(x,y,d if type(d)!=list else d[i]) for i,(x,y) in
           enumerate(zip(xy[::2],xy[1::2]))]
    solid(g,key,label,front,[(x,y,z+thick) for x,y,z in front])


def roundtop(g,key,x,y,w,h,d,t):
    edge = [(x+w/2+w/2*cos(i*pi/24), y+h/2+h/2*sin(i*pi/24),
             d*(1-h/430*sin(i*pi/24))) for i in range(48)]
    solid(g,key,'Turning',edge,[(a,b+t,c) for a,b,c in edge])


def cushion(g,key,x,y,w,h,d):
    # Two bulged panels joined at a rounded seam.
    pts,faces = [],[]
    for i in range(11):
        v=i/10
        for j in range(15):
            u=j/14
            sx=u+.056*(1-2*u)*(2*v-1)**8
            sy=v+.09*(1-2*v)*(2*u-1)**10
            q=(sin(pi*u)*sin(pi*v))**.35
            pts.append((x+w*sx,y+h*sy,d-.18*q))
            if i and j:
                a=len(pts)-1
                faces.append((a-16,a-15,a,a-1))
    edge=[*range(14),*range(14,164,15),*range(164,150,-1),*range(150,0,-15)]
    n=len(pts)
    pts.extend((a,b,c+.20) for a,b,c in list(pts))
    faces += [tuple(v+n for v in reversed(f)) for f in faces]
    faces += [(i,j,j+n,i+n) for i,j in zip(edge,edge[1:]+edge[:1])]
    g.mesh(key,"Padded seam",pts,faces)


def furnish(g,key,kind,x,y,w,h,d,*args):
    if kind in props.TYPES:
        props.build(g,kind,key,x,y,w,h,d)
    elif kind=="hose":
        for j in range(2):
            path=[(x+w*(.45+.09*j+.39*cos(i*pi/16)),y+h*(.36+.015*j+.32*sin(i*pi/16)),d-.04*j) for i in range(33)]
            g.tube(key,"Loop",path,w*.072)
        for dx in (.08,.87):
            g.tube(key,"Tip",[(x+dx*w,y+.38*h,d),(x+dx*w,y+h,d)],w*.052)
    elif kind=="gauge":
        roundtop(g,key,x,y,w,h,d,.3)
        path=[(x+w*(.5+.475*cos(i*pi/24)),y+h*(.5+.475*sin(i*pi/24)),d-.14) for i in range(49)]
        g.tube(key,"Rim",path,w*.035)
        g.tube(key,"Needle",[(x+.5*w,y+.5*h,d-.16),(x+.78*w,y+.33*h,d-.16)],.7)
    elif kind=="meter":
        box(g,key,x,y,w,h,d,.16,"Case")
        g.tube(key,"Gauge",[(x+w*.5,y+.07*h,d-.04),(x+w*.5,y+.92*h,d-.04)],w*.125)
    elif kind=="portal":
        for a in (x,x+w-4):box(g,key,a,y,4,h,d,.22,"Jamb")
        box(g,key,x,y,w,5,d,.24,"Head")
    elif kind=='box':
        box(g,key,x,y,w,h,d,*args)
    elif kind=='pillow':
        cushion(g,key,x,y,w,h,d)
    elif kind in ('frame','window','screen','shelf','door','bookshelf','bottles','jars'):
        t = min(w,h)*.046
        box(g,key,x,y,w,h,d+.08,.04,"Backing")
        for a in (0,w-t):
            box(g,key,x+a,y,t,h,d,.2,"Stile")
        cols,rows = (args+(1,1))[:2] if args else (1,1)
        for i in range(rows+1):
            box(g,key,x,y+i*(h-t)/rows,w,t,d,.2,"Rail")
        if kind=='door':
            g.tube(key,'Handle',[(x+w*.17,y+h*.64,d-.05),(x+w*.17,y+h*.72,d-.09)],w*.023)
        if kind in ('bookshelf','bottles','jars'):
            cw=(w-2*t)/cols
            ch=(h-t)/rows-t
            for r in range(rows):
                for c in range(cols):
                    a=x+t+cw*c
                    b=y+(r+1)*(h-t)/rows
                    f=ch*(.65+((r*3+c*5)%11)*.029)
                    if kind=='bookshelf':
                        box(g,key,a,b-f,cw*.9,f,d+.01,.065,"Spine")
                    else:
                        p=[(0,.18),(.27,.18),(.37,.41),(.95,.42),(1,.35)]
                        if kind=='jars': p=[(0,.43),(.12,.43),(.18,.36),(.26,.45),(.96,.45),(1,.4)]
                        g.lathe(key,'Vessel',a+cw/2,d-.01,[(b-f+u*f,s*cw) for u,s in p])
        else:
            for i in range(1,cols):
                box(g,key,x+(w-t)*i/cols,y,t,h,d,.1,"Divider")
    elif kind in ('sofa','bench'):
        n=args[0] if args else 2
        box(g,key,x+w*.025,y+h*.65,w*.95,h*.275,d,.22,"Base")
        for u in (.08,.89):
            box(g,key,x+w*u,y+h*.9,w*.034,h*.1,d+.02,.06,"Foot")
        for i in range(n):
            cushion(g,key,x+i*w/n,y,w/n,h*.56,d+.35)
            cushion(g,key,x+i*w/n,y+.51*h,w/n,h*.23,d-.03)
        for a in (0,.927):
            box(g,key,x+w*a,y+h*.43,w*.073,h*.44,d-.09,.48,"Arm")
    elif kind in ('table','desk'):
        box(g,key,x,y+.05*h,w,.11*h,d,.22,"Apron")
        for a in (.055,.893):
            for z in (0,.44):
                box(g,key,x+a*w+(1-2*a)*z*12,y+h*.11,w*.052,h*(.89-.18*z),d+.05+z,.13,"Leg")
        quad(g,key,[x,y+h*.09,x+w*.074,y,x+w*.92,y,x+w,y+h*.09],
             [d,d+.6,d+.6,d],.06,'Top')
    elif kind in ('round','disc'):
        ht=h*.21 if kind=='round' else h*.86
        roundtop(g,key,x,y,w,ht,d,.08*h)
        if kind=='round':
            g.lathe(key,'Post',x+w/2,d+.02,[(y+u*h,r*w) for u,r in
                    [(.14,.09),(.3,.042),(.87,.04),(.94,.2),(.96,.21)]])
    elif kind in ('bear','bouquet'):
        if kind=='bear':
            balls=[(.50,.62,.26,.25),(.50,.31,.32,.27),(.22,.16,.12,.12),(.78,.16,.12,.12),(.14,.61,.13,.18),(.86,.61,.13,.18),(.21,.85,.22,.15),(.79,.85,.22,.15),(.49,.365,.16,.105)]
        else:
            g.lathe(key,'Vase',x+w*.5,d,[(y+h*.42,w*.24),(y+h*.94,w*.20),(y+h,w*.18)])
            balls=[(.5+.34*cos(i*2*pi/7),.275+.14*sin(i*2*pi/7),.147,.136) for i in range(7)]+[(.5,.225,.17,.145)]
        for j,(cx,cy,rx,ry) in enumerate(balls):
            g.lathe(key,'Round',x+w*cx,d-j*.025,[(y+h*(cy-ry*cos(i*pi/9)),rx*w*max(.018,sin(i*pi/9))) for i in range(10)])
    elif kind=='fan':
        for i in range(5):
            a=i*2*pi/5
            g.tube(key,'Blade',[(x+w/2,y+h/2,d),(x+w*(.5+.46*cos(a)),y+h*(.5+.46*sin(a)),d+.03)],h*.059)
        roundtop(g,key,x+w*.42,y+h*.4,w*.16,h*.2,d-.1,h*.1)
    else:
        raise KeyError(kind)


def assemble(g,parts):
    for i,(kind,*args) in enumerate(parts):
        key = f"{kind} {i+1:02d}"
        if kind=='room':
            # Upper and lower edges at the far wall. Side-wall corners may
            # lie outside the crop. Leave a small overlap at the joins.
            top,bottom,left,right=args
            quad(g,"Ceiling",[-8,-8,368,-8,368,top+2,-8,top+2],[9.6,9.6,11,11])
            box(g,"Plaster",-8,top-1,376,bottom-top+5,11,.23)
            quad(g,"Floor",[-8,bottom-1,368,bottom-1,368,482,-8,482],[11,11,5.5,5.5])
            for x,edge in [(left,-10),(right,370)]:
                if 0<x<360:
                    quad(g,'Side '+str(edge),[edge,top*.38,x,top,x,bottom,edge,bottom+(470-bottom)*.7],
                         [9.32,10.94,10.94,9.32])
        elif kind=='quad':
            quad(g,key,*args)
        elif kind=='pipe':
            pts,radius=args
            g.tube(key,'Profile',pts,radius)
        elif kind=='line':
            x,y,u,v,d,r=args
            g.tube(key,'Rod',[(x,y,d),(u,v,d)],r)
        elif kind=='row':
            part,n,x,y,w,h,d,step_x,step_y,scale,step_d=args
            for j in range(n):
                sc=scale**j
                furnish(g,f"{part} {i+1:02d}.{j+1:02d}",part,x,y,w*sc,h*sc,d)
                x+=step_x*sc
                y+=step_y*sc
                d+=step_d
        else:
            furnish(g,key,kind,*args)
