"""Five keepsakes from the shopping district and Yuzugaya, two shapes apiece."""


def yuzu_keepsakes():
    milk = mat('Bone china', 'fff7df', .08, .23, .4)
    jet = mat('Piano black', '100f1b', .22, .19)
    red = mat('Rouge', 'da093a', .14, .21, .52)
    pink = mat('Candyfloss', 'ff94bd', .11, .19, .52)
    cast = mat('Antique brass', 'd08c30', .65, .24)
    jade = mat('Leaf', '389960', .16, .24)
    lime = mat('New leaf', 'aad636', .1, .21)
    ice = mat('Frost', 'c0f5ff', .31, .18)
    inky = mat('Blue ink', '152548', .44, .22)
    blush = mat('Coral', 'ff6755', .16, .22)
    lilac = mat('Violet', '9850f2', .30, .18, .55)
    wine = mat('Claret', '80052e', .28, .24, .5)

    def facet(name, points, y, depth, material, bevel=.03):
        # Raised enamel, face normal towards -Y.
        area = sum(a*d-b*c for (a,b),(c,d) in zip(points,points[1:]+points[:1]))
        if area < 0:
            points = points[::-1]
        n = len(points)
        vertices = [(x, d, z) for d in (y,y+depth) for x,z in points]
        faces = [tuple(range(n)), tuple(reversed(range(n,2*n)))]
        faces += [(i,i+n,n+(i+1)%n,(i+1)%n) for i in range(n)]
        o = mesh(name, vertices, faces, material)
        edge = o.modifiers.new('Polished edge','BEVEL')
        edge.width = bevel
        edge.segments = 4
        o.modifiers.new('Keep faces flat','WEIGHTED_NORMAL')
        return o

    def slab(name, x, y, z, w, h, d, material, bevel=.05):
        facet(name, [(x-w/2,z-h/2),(x+w/2,z-h/2),(x+w/2,z+h/2),(x-w/2,z+h/2)],
              y, d, material, bevel)

    def disc(x,y,z,r,section,material):
        wire([(x+r*sin(i*tau/48),y,z+r*cos(i*tau/48)) for i in range(48)],section,material,True)

    def star(x,y,z,r,material,n=4):
        p=[]
        for i in range(2*n):
            a=i*pi/n
            q=r*(.43 if i%2 else 1)
            p.append((x+q*sin(a),z+q*cos(a)))
        facet('Star',p,y,.056,material,.011)

    def shank(material,trim,r=.46):
        body([(0,.65),(.035,.701),(.124,.721),(.19,.68),(.33,.539),
              (.59,r),(2.81,r),(3.14,r+.019),(3.36,r+.053),
              (3.415,r+.031),(3.44,.442)],material)
        tor(.088,.697,.035,trim)
        band(.233,.094,.659,trim)
        tor(2.717,r,.025,trim)

    # Rio. The witch's flared hat sits on the shoulder of her own blueberry bottle.
    start(11,'bond_rio_a','魔女の小瓶')
    plum = mat('Blueberry extract','241049',.27,.18,.61)
    berry = mat('Bilberry','4348c0',.19,.31)
    body([(0,.65),(.08,.735),(.21,.765),(.38,.895),(.61,.958),(.82,.967),
          (1.04,.904),(1.23,.762),(1.43,.531),(1.54,.48),
          (2.8,.45),(3.14,.481),(3.37,.519),(3.43,.486),(3.44,.439)],plum)
    tor(.12,.73,.047,GOLD)
    tor(.27,.82,.022,lilac)
    lathe('Felt hat',[(1.53,.46),(1.535,1.15),(1.57,1.206),(1.64,1.205),
                       (1.69,1.16),(1.717,.85),(1.83,.786),(2.26,.607),
                       (2.65,.466),(2.72,.414),(1.57,.415)],inky)
    tor(1.60,1.19,.038,GOLD)
    band(1.88,.257,.811,wine)
    tor(1.765,.807,.022,ROSE)
    tor(1.99,.799,.022,ROSE)
    star(0,-.859,1.922,.24,GOLD,5)
    tor(2.69,.451,.029,GOLD)
    for i in range(14):
        ball(xyz(i*tau/14,.362,.885),.043,GOLD)
    for x,z in [(-.29,.94),(.255,.974),(0,.603)]:
        ball((x,-.899,z),(.289,.245,.282),berry)
        star(x,-1.15,z+.035,.109,inky,6)
        ball((x-.086,-1.13,z+.12),.032,ice)
    for s in [-1,1]:
        leaf = ball((s*.284,-.819,1.281),(.278,.081,.126),jade)
        leaf.rotation_euler.y=-s*.44
        wire([(s*.071,-.89,1.178),(s*.28,-.906,1.288),(s*.484,-.87,1.373)],.012,lime)

    # Private, after hours. A pair of thick-rimmed reading glasses above an open collar.
    start(12,'bond_rio_b','深夜の眼鏡')
    opal = mat('Steel blue lenses','356691',.62,.14,.50)
    body([(0,.65),(.042,.702),(.18,.75),(.34,.706),(1.06,.653),
          (1.231,.67),(1.379,.666),(1.61,.682),(2.392,.626),
          (2.622,.51),(3.09,.464),(3.37,.492),(3.42,.472),(3.44,.43)],inky)
    tor(.147,.727,.055,SILVER)
    tor(2.643,.51,.035,SILVER)
    for s in [-1,1]:
        facet('Lapel',[(s*x,z) for x,z in [(.047,.42),(.333,1.513),(.814,1.428),
                (.984,.95),(.73,.971),(.812,.767),(.319,.421)]],-.765,.377,milk,.038)
        wire([(s*.324,-.785,1.42),(s*.719,-.785,.934),(s*.817,-.785,.771)],.014,SILVER)
        x=s*.511
        slab('Horn rim',x,-.786,2.037,.976,.861,.312,jet,.15)
        slab('Lens',x,-.795,2.047,.781,.644,.166,opal,.08)
        wire([(s*.973,-.624,2.204),(s*1.02,.063,2.111),(s*.595,.262,1.931)],.061,jet)
        ball((s*.889,-.792,2.294),.047,SILVER)
        for j in range(2):
            a=x-.252+j*.112
            wire([(a,-.799,1.995),(a+.169,-.799,2.252)],.012 if j else .03,ice)
        ball((s*.742,-.791,1.335),.049,GOLD)
    wire([(-.18,-.711,2.128),(0,-.733,2.197),(.18,-.711,2.128)],.081,jet)
    for i in range(2):
        ball((0,-.698+i*.022,.53+i*.29),.059,SILVER)

    # Kanzaki: two equal cups bound with a single ceremonial cord.
    start(13,'bond_kumicho_a','兄弟の盃')
    vermilion = mat('Vermilion lacquer','b9180d',.20,.22,.6)
    shank(jet,GOLD,.467)
    for z,m in [(.256,jet),(1.258,vermilion)]:
        lathe('Sakazuki',[(z,.435),(z,.665),(z+.078,.703),(z+.16,.627),(z+.195,.545),
               (z+.265,.56),(z+.331,.672),(z+.433,.823),(z+.558,.991),
               (z+.72,1.115),(z+.851,1.203),(z+.901,1.19),(z+.89,1.123),
               (z+.73,.992),(z+.66,.795),(z+.54,.63),(z+.53,.428)],m)
        tor(z+.878,1.179,.044,GOLD)
        tor(z+.073,.681,.028,cast)
        tor(z+.536,.963,.021,GOLD)
        for k in range(20):
            ball(xyz(k*tau/20,z+.714,1.115),.047,GOLD if k%2 else cast)
    for strand in range(4):
        for s in [-1,1]:
            def knot(t):
                return (s*(.35+(.346-.027*strand)*cos(t)),-.858+.081*sin(t),
                        1.301+(.195-.024*strand)*sin(t)+.125*cos(t))
            wire([knot(i*tau/42) for i in range(42)],.02,GOLD if strand%2 else milk,True)
    ball((0,-.904,1.199),.129,red,10)
    tor(2.355,.47,.055,cast)
    tor(2.447,.471,.02,GOLD)

    # His after-hours flavor. The front shows a cut face between two rows of bracts.
    start(14,'bond_kumicho_b','竜の実')
    fuchsia = mat('Pitaya skin','eb165f',.11,.23,.55)
    shank(jade,GOLD)
    lathe('Dragonfruit',[(.28,.476),(.375,.632),(.55,.773),(1.003,.93),(1.4,.95),
           (1.774,.885),(2.1,.771),(2.361,.501),(2.42,.431),(.28,.432)],fuchsia)
    for i in range(3):
        for j in range(9):
            a=(j+i*.5)*tau/9
            if cos(a)>.516:
                continue
            p=ball(xyz(a,.784+i*.6,.869 if i!=1 else .973),(.265,.142,.52),jade if i%2 else lime)
            for v in p.data.vertices:
                v.co.x*=1-.72*v.co.z
                v.co.y*=1-.68*v.co.z
            p.rotation_euler=(.47,.124,a)
    ball((0,-.723,1.338),(.881,.36,1.022),fuchsia)
    ball((0,-.821,1.337),(.766,.318,.895),milk)
    for i in range(39):
        a=i*2.39996
        r=.869*sqrt(i/39)
        seed=ball((.764*sin(a)*r,-.828-.32*sqrt(1-r*r),1.337+.895*cos(a)*r),
                  (.029,.03,.053),jet)
        seed.rotation_euler.y=a
    for s in [-1,1]:
        ball((s*.293,-.513,2.39),(.143,.18,.373),lime).rotation_euler.y=s*.68
    tor(2.631,.471,.043,fuchsia)

    # Kuraudo's wine red, black concert wings, and silver cross.
    start(15,'bond_kuraudo_a','月下の十字')
    shank(wine,SILVER)
    band(.446,.197,.589,jet)
    tor(.347,.554,.04,SILVER)
    for s in [-1,1]:
        wing=[(.411,.828),(.761,1.048),(.64,1.087),(.95,1.365),(.755,1.313),
              (1.084,1.787),(.911,1.692),(1.136,2.213),(1.165,2.761),
              (.805,2.362),(.415,2.228)]
        facet('Wing',[(s*x,z) for x,z in wing],-.344,.281,jet,.048)
        for k in range(4):
            outline=[(.308,1.07+k*.294),(.636,1.097+k*.30),
                     (.765+.109*k,1.137+k*.475),(.612,1.407+k*.316),(.339,1.42+k*.284)]
            facet('Flight feather',[(s*x,z) for x,z in outline],-.394,.172,inky,.025)
            wire([(s*x,-.410,z) for x,z in outline[0:3]],.014,SILVER)
    arm=[(0,.345),(.165,.627),(.092,.696),(.104,1.594),(.43,1.629),
         (.543,1.539),(.797,1.761),(.543,1.998),(.43,1.912),(.113,1.935),
         (.108,2.281),(.194,2.414),(0,2.679)]
    cross=arm+[(-x,z) for x,z in arm[-2:0:-1]]
    facet('Flared cross',cross,-.579,.204,SILVER,.034)
    facet('Wine inlay',[(x*.824,1.75+(z-1.75)*.893) for x,z in cross],
          -.601,.084,wine,.017)
    for z in [.901,1.059,1.219,1.38,2.121]:
        ball((0,-.622,z),.044,SILVER)
    disc(0,-.629,1.766,.257,.034,ROSE)
    ball((0,-.622,1.766),(.248,.221,.245),red,8)
    for x,z in [(0,2.404),(.534,1.76),(-.534,1.76),(0,.666)]:
        ball((x,-.623,z),.061,milk)
    tor(2.633,.465,.061,jet)

    # The shop playlist: record grooves, a vermilion label and padded headphones.
    start(16,'bond_kuraudo_b','曲間の余韻')
    shank(wine,SILVER)
    band(.423,.196,.638,jet)
    for i in range(3):
        tor(.341+.103*i,.625,.019,SILVER)
    wire([(1.041*cos(i*pi/36),-.508*sin(i*pi/36)**2,1.584+1.053*sin(i*pi/36)) for i in range(37)],.132,jet)
    wire([(1.028*cos(i*pi/36),-.094-.508*sin(i*pi/36)**2,1.58+1.005*sin(i*pi/36)) for i in range(37)],.044,red)
    for s in [-1,1]:
        ball((s*.925,-.006,1.512),(.199,.355,.5),jet)
        ball((s*1.093,-.016,1.512),(.129,.31,.436),wine)
        wire([(s*1.001,-.179,1.871),(s*1.116,-.251,1.49),(s*1.043,-.237,1.288)],.032,SILVER)
    ball((0,-.551,1.514),(.867,.192,.866),jet)
    for i in range(10):
        r=.39+.049*i
        disc(0,-.552-.191*sqrt(1-(r/.867)**2),1.514,r,.012,inky if i<9 else SILVER)
    ball((0,-.709,1.514),(.383,.093,.383),red)
    disc(0,-.782,1.514,.286,.012,ROSE)
    ball((0,-.79,1.514),.081,SILVER)
    star(.427,-.716,1.924,.126,ROSE)
    # Korochan, the crowned puppet: smiling white jaw and a row of blunt fangs.
    start(17,'bond_samechan_a','コロちゃん')
    ocean=mat('Shark blue','2487c2',.145,.214,.55)
    surf=mat('Aqua enamel','01bbc9',.183,.201,.44)
    shank(ocean,GOLD)
    lathe('Shark hood',[(.254,.481),(.31,.656),(.55,.807),(.915,.926),
            (1.486,.945),(1.76,.892),(2.019,.724),(2.159,.459),
            (2.149,.421),(.254,.417)],ocean)
    ball((0,-.727,1.007),(.778,.336,.705),milk)
    for s in [-1,1]:
        fin=ball((s*.934,.03,.987),(.216,.281,.447),ocean)
        fin.rotation_euler.y=-s*.632
        for v in fin.data.vertices:
            v.co.x*=1+.338*v.co.z
            v.co.y*=1+.419*v.co.z
        ball((s*.51,-.751,1.657),(.135,.094,.152),jet)
        ball((s*.486,-.84,1.692),(.043,.035,.047),milk)
        ball((s*.598,-.764,1.438),(.106,.075,.044),pink)
        ball((s*.168,-.941,1.612),(.032,.026,.035),inky)
    smile=[(.581,1.391),(.408,.991),(.216,.85),(0,.827),(-.216,.85),
           (-.408,.991),(-.581,1.391),(0,1.265)]
    facet('Laughing jaw',smile,-1.064,.235,wine,.037)
    ball((0,-1.048,.946),(.236,.05,.084),blush)
    for x in [-.373,-.190,0,.190,.373]:
        z=1.291+.218*abs(x)
        facet('Tooth',[(x-.104,z),(x+.104,z),(x,z-.178)],-1.088,.071,milk,.012)
    band(2.103,.193,.701,GOLD)
    tor(2.021,.673,.048,cast)
    for i in range(6):
        a=i*tau/6
        p=ball(xyz(a,2.294,.59),(.27,.112,.315),GOLD)
        p.rotation_euler=(.341,0,a)
        for v in p.data.vertices:
            v.co.x*=1-.887*v.co.z
        ball(xyz(a,2.594,.69),.071,GOLD)
        ball(xyz(a,2.239,.687),(.074,.075,.088),red,8)

    # Movie night, a wave breaking around a dorsal fin and the open clapperboard.
    start(18,'bond_samechan_b','海辺の上映会')
    shank(ice,SILVER,.457)
    facet('Dorsal fin',[(-1.117,1.258),(-.923,1.724),(-.536,2.258),(.134,2.734),
                        (.551,2.839),(.47,2.588),(.456,2.125),(.734,1.568),(.947,1.271)],
          -.49,.122,ocean,.034)
    for x,h in [(-.591,.237),(-.391,.371),(-.191,.522)]:
        wire([(x,-.503,1.62),(x+.087,-.503,1.62+.64*h),(x+.197,-.503,1.62+h)],.025,inky)
    # Hinged film slate, separate raised stripes rather than a texture.
    slab('Slate',0,-.731,1.107,1.778,.96,.348,jet,.069)
    for j in range(2):
        def line(x,z):
            a=j*.221
            return (-.871+x*cos(a)-z*sin(a),1.469+.269*j+x*sin(a)+z*cos(a))
        facet('Clapper',[line(0,0),line(1.744,0),line(1.744,.232),line(0,.232)],
              -.764,.313,jet,.025)
        for i in range(4):
            x=i*.407+.087
            facet('Stripe',[line(x,.008),line(x+.223,.008),line(x+.368,.221),line(x+.145,.221)],
                  -.776,.056,milk,.008)
    ball((-.768,-.76,1.789),.086,cast)
    slab('Chalk',0,-.748,1.269,1.49,.022,.06,milk,.007)
    for x in [-.611,-.46,-.3,.44,.58]:
        slab('Tally',x,-.748,1.073,.028,.179,.047,milk,.006)
    star(0,-.807,1.072,.151,GOLD,5)
    for j in range(3):
        wire([xyz(a,.474+j*.137+.133*cos(4*a+.4*j),.778+.104*j)
              for a in [i*tau/96 for i in range(96)]],.117,[ocean,surf,ice][j],True)
    for s in [-1,1]:
        for j in range(4):
            ball((s*(.772+.237*sin(j*.839)),-.423-.031*j,.686+.133*j),
                  .194-.031*j,ice if j%2 else surf)
        ball((s*.961,-.424,1.194),.089,ice)
    tor(2.743,.463,.056,ocean)

    # White and red gummy bears, ears offset as they lean against each other.
    start(19,'bond_ageha_a','くまグミペア')
    sugar = mat('Sugar pearl','fff7eb',.097,.183,.653)
    syrup = mat('Cherry gummy','ec0540',.053,.152,.64)
    cocoa = mat('Cacao','442126',.036,.187)
    shank(pink,ROSE)
    band(.437,.216,.757,red)
    for i in range(19):
        ball(xyz(i*tau/19,.412,.783),.123,sugar if i%2 else ROSE)
    for s,m in [(-1,sugar),(1,syrup)]:
        def sweet(x,y,z,scale,color=None):
            t=.149*s
            p=(s*.483+x*cos(t)+(z-1.536)*sin(t),y,z-x*sin(t)+(.186 if s<0 else -.083))
            o=ball(p,scale,color or m)
            o.rotation_euler.y=t
        sweet(0,-.591,1.087,(.454,.27,.583))
        for q in [-1,1]:
            sweet(q*.341,-.526,1.277,(.212,.163,.243))
            sweet(q*.318,-.482,2.136,(.187,.139,.198))
            sweet(q*.318,-.584,2.136,(.103,.038,.112),pink)
            sweet(q*.233,-.625,.779,(.218,.244,.227))
        sweet(0,-.568,1.809,(.511,.337,.479))
        for q in [-1,1]:
            sweet(q*.18,-.868,1.901,(.064,.047,.086),cocoa)
            sweet(q*.18-.015,-.915,1.929,.014,milk)
            sweet(q*.285,-.812,1.748,(.088,.038,.046),pink)
        sweet(0,-.898,1.699,(.176,.063,.125),pink if s<0 else sugar)
        sweet(0,-.964,1.739,(.051,.036,.039),cocoa)
        sweet(0,-.835,1.138,.108,GOLD)
    tor(2.361,.47,.064,ROSE)
    tor(2.52,.468,.04,milk)

    # Reader model's compact camera, pavé rim and heart-shaped shutter release.
    start(20,'bond_ageha_b','デコカメラ')
    magenta = mat('Fuchsia glaze','fa1589',.264,.191,.554)
    lens = mat('Lens coating','27479e',.62,.111,.686)
    shank(magenta,SILVER)
    tor(.383,.527,.053,pink)
    tor(.488,.483,.045,SILVER)
    for s in [-1,1]:
        slab('Camera side',s*.736,-.564,1.472,.659,1.413,.981,pink,.155)
    band(.814,.154,.542,pink)
    band(2.088,.237,.544,pink)
    slab('Camera rear',0,.365,1.472,1.912,1.4,.147,pink,.073)
    slab('Compact camera',0,-.586,1.472,2.132,1.413,.21,pink,.103)
    slab('Chrome face',0,-.61,1.455,2.061,1.245,.193,ROSE,.104)
    slab('Camera grip',0,-.681,1.469,1.98,1.117,.253,magenta,.095)
    slab('Flash',-.539,-.711,1.77,.564,.282,.161,SILVER,.053)
    slab('Diffuser',-.539,-.729,1.77,.479,.193,.071,milk,.015)
    for j in range(5):
        slab('Reflector',-.717+.088*j,-.747,1.768,.021,.149,.036,ROSE,.007)
    for x in [-.74,-.555]:
        ball((x,-.709,1.108),.055,sugar)
    for r,y,c in [(.561,-.678,SILVER),(.448,-.746,jet),(.371,-.80,ROSE),(.317,-.864,jet)]:
        disc(.241,y,1.464,r,.069,c)
    ball((.241,-.846,1.464),(.298,.118,.298),lens)
    star(.139,-.977,1.555,.119,sugar)
    for j in range(22):
        a=j*tau/22
        ball((.241+.55*sin(a),-.755,1.464+.55*cos(a)),.076,sugar if j%2 else pink,8)
    for j in range(2):
        ball((-.743+.191*j,-.219,2.38),(.159,.166,.161),magenta)
    facet('Heart',[(-.901,2.38),(-.394,2.38),(-.65,2.099)],-.337,.244,magenta,.046)
    ball((.668,-.164,2.181),(.242,.208,.09),SILVER)
    for j in range(15):
        ball(xyz(j*tau/15,2.525,.484),.083,sugar if j%2 else ROSE)


yuzu_keepsakes()
