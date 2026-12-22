"""A single smooth silicone sleeve, plain across both collections.
The interior matches the handle's taper with a rounded entry bevel.
"""
silicone = mat("Matte black silicone", "191a20", 0, .64, 0)
silicone.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .22
profile = [
    (-3.200,.775),(-3.200,.846),(-3.197,.862),(-3.188,.877),(-3.168,.886),
    (-3.140,.889),(-3.090,.889),(-.37,.873),(-.24,.867),(-.161,.851),
    (-.092,.819),(-.045,.77),(-.014,.712),(0,.671),(0,.387),(0,.34),
    (-.38,.34),(-.40,.36),(-.40,.701),(-.408,.726),(-.432,.74),
    (-.55,.741),(-3.140,.746),(-3.176,.751),(-3.192,.76)
]
for i,(col,slug,jp) in models.items():
    lathe('Socket', profile, silicone)
