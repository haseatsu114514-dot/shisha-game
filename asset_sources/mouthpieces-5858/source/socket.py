"""A single smooth silicone sleeve, plain on all twenty designs.
The interior matches the handle's taper with a rounded entry bevel.
"""
silicone = mat("Matte black silicone", "191a20", 0, .64, 0)
silicone.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .22
profile = [
    (-2.56,.775),(-2.56,.846),(-2.557,.862),(-2.548,.877),(-2.528,.886),
    (-2.50,.889),(-2.45,.889),(-.37,.873),(-.24,.867),(-.161,.851),
    (-.092,.819),(-.045,.77),(-.014,.712),(0,.671),(0,.387),(0,.34),
    (-.38,.34),(-.40,.36),(-.40,.701),(-.408,.726),(-.432,.74),
    (-.55,.741),(-2.50,.746),(-2.536,.751),(-2.552,.76)
]
for i,(col,slug,jp) in models.items():
    lathe('Socket', profile, silicone)
