"""Blender 4.5. Rebuild the three ink-city sets with blender.cmd -P tools/modeling/v49_city.py.

All coordinates in metres in the GLTFLoader frame. Y up, camera towards -Z.
No image maps, modifiers or external dependencies beyond the shared mesh helpers.
"""
from math import sin, cos, tau
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mesh as M

M.RAW = M.ROOT / "assets"
M.palette.update({
    "ink": ("151C2C", 0, .90),
    "slate": ("445771", 0, .82),
    "chalk": ("B1C2C6", 0, .84),
    "signal": ("F54730", 0, .65, 1.05),
})


def block(k, x, y, z, w, h, d):
    u, v = w / 2, h / 2
    M.panel(k, [(x-u,y-v), (x+u,y-v), (x+u,y+v), (x-u,y+v)], z, d)


def lathe(k, x, z, sections, n=12):
    M.loft(k, [[(x + r*cos(tau*i/n), y, z + r*sin(tau*i/n))
                for i in range(n)] for y, r in sections])


def column(k, x, z, y0, y1, radius, n=12):
    lathe(k, x, z, [(y0,radius), (y1,radius)], n)


def brace(a, b, radius=.036, k="ink"):
    M.duct(k, [a,b], radius, 4)


def ladder(x, z, y0, y1, w=.49):
    for s in (-1,1):
        block("ink", x+s*w*.5, (y0+y1)*.5, z, .055, y1-y0, .055)
    n = round((y1-y0)/.29)
    for i in range(1,n):
        block("ink", x, y0+i*(y1-y0)/n, z, w, .037, .042)


def pole():
    # Two sets of wire anchors at z=0. A slight taper keeps the top legible.
    M.begin()
    lathe("slate", 0, 0, [(0,.185), (10.31,.099)])
    column("ink", 0, 0, 10.28,10.4,.11)
    column("ink", 0, 0, .03,1.32,.205)
    for y in (.21,.39,1.21):
        column("chalk", 0, 0, y,y+.065,.211)
    # Fuse cabinet with a vermilion warning strip and a curved conduit.
    block("ink", 0,2.54,.224,.38,.72,.24)
    M.plate("slate", (0,2.54,.35), .335,.62,.035,.024)
    block("signal", 0,2.66,.372,.23,.055,.014)
    M.duct("ink", [(0,2.2,.27),(0,1.88,.27),(.07,1.79,.21),
                   (.17,1.73,.13),(.202,1.62,0),(.203,.035,0)], .033, 6)
    for i in range(13):
        s, y = (1 if i%2 else -1), 3.16+i*.285
        block("ink", .204*s,y,0,.19,.034,.05)
        block("ink", .29*s,y+.02,0,.036,.07,.055)
    for y, span, anchors in [(10,1.38,(-1.2,0,1.2)), (8.6,1.08,(-.88,.88))]:
        # The middle insulator sits clear of the tapered shaft on a short fork.
        block("ink", 0,y-.395,0,2*span,.119,.143)
        block("slate", 0,y-.403,.076,2*span,.051,.018)
        column("ink", 0,0, y-.55,y-.29,.153)
        for s in (-1,1):
            brace((0,y-1.05,0), (s*span*.71,y-.425,0), .049)
        for x in anchors:
            z = .18 if x==0 else 0
            if x==0:
                block("ink", 0,y-.395,.136,.132,.111,.25)
                block("ink", 0,y, .118,.055,.045,.16)
            column("ink", x,z, y-.51,y+.043,.043,8)
            lathe("chalk", x,z, [(y-.326,.054), (y-.29,.097), (y-.249,.051),
                                 (y-.193,.088), (y-.148,.05), (y-.095,.085),
                                 (y-.061,.045)], 8)
            column("ink", x,z, y-.04,y+.026,.072,8)
    # Distribution transformer. Three porcelain terminals at separate depths.
    for y in (6.68,7.08,7.46,8.96):
        column("ink",0,0,y,y+.096,.148)
    block("ink",.29,6.7,0,.93,.12,.3)
    brace((0,6.22,0),(.56,6.67,0),.058)
    column("slate",.53,0,6.73,7.53,.32,16)
    for y in (6.78,7.3,7.5):
        column("ink",.53,0,y,y+.069,.356,16)
    for x in (.35,.47,.59,.71):
        block("ink", x,7.05,.315,.049,.43,.122)
    for x,z in ((.40,-.12),(.63,.05),(.42,.17)):
        column("chalk",x,z,7.56,7.751,.048,8)
        column("ink",x,z,7.65,7.69,.062,8)
    M.hose("ink", (.63,7.75,.05),(1.52,7.15,.24),(1.19,8.22,.17),(.88,8.6,0),.027,8)
    M.hose("ink", (.40,7.75,-.12),(.5,7.05,-.73),(-1.35,6.9,-.15),(-.88,8.6,0),.023,9)
    M.hose("ink", (.42,7.75,.17),(.55,7.27,.92),(-.7,7.39,.3),(-.47,7.15,0),.022,7)
    block("ink",-.32,7.12,0,.53,.08,.08)
    block("ink",-.45,6.89,0,.21,.41,.21)
    block("signal",-.45,6.97,.108,.16,.06,.012)
    for x in (-1.2,1.2):
        M.hose("ink", (x,10,0),(x*1.53,8.55,-.2),(x*.4,8.28,-.2),
               (x*.733333,8.6,0), .02, 8)
    M.finish("v49", "pole")


def aerial(x,y,z):
    column("ink",x,z,y,y+1.86,.032,6)
    # Raked Yagi spine and staggered cross-elements.
    brace((x-.89,y+1.48,z-.32),(x+.66,y+1.68,z+.235),.028)
    for i in range(7):
        xx, yy, zz = x-.82+i*.233, y+1.489+i*.03, z-.29+i*.083
        width = .52-i*.041
        brace((xx-width*.35,yy,zz+width),(xx+width*.35,yy,zz-width),.018)
    brace((x-.26,y+1.2,z-.09),(x+.29,y+1.2,z+.10),.029)
    column("signal",x,z,y+1.82,y+1.96,.062,8)


def beacon():
    M.begin()
    # Elevated water tank on square tube trestles, footings flush at y=0.
    for x in (-.68,.68):
        for z in (-.68,.68):
            block("slate", x,.09,z,.34,.18,.34)
            block("ink", x,1.074,z,.134,1.86,.134)
            brace((x,.25,z),(-x,1.92,z),.062)
            brace((x,.25,z),(x,1.92,-z),.062)
        block("ink", x,1.94,0,.18,.144,1.91)
    for z in (-.68,.68):
        block("ink",0,2.052,z,2.11,.128,.16)
    lathe("slate", 0,0, [(2.08,.93),(2.2,1.10),(3.99,1.10),(4.07,1.04)],24)
    lathe("ink", 0,0, [(4.018,1.157),(4.11,1.157),(4.35,.38)],24)
    for y in (2.17,2.89,3.93):
        column("ink",0,0,y,y+.078,1.136,24)
    column("chalk",0,0,3.77,3.819,1.113,24)
    for i in range(12):
        x, z = 1.085*cos(tau*i/12), 1.085*sin(tau*i/12)
        column("ink", x,z,2.235,4.03,.031,5)
    block("ink",0,3.38,1.107,.48,.38,.072)
    for i in (-1,0,1):
        block("signal",i*.105,3.38,1.15,.055,.207,.022)
    column("slate",0,0,4.31,4.458,.35,16)
    column("ink",0,0,4.446,4.50,.408,16)
    ladder(-.5,1.19,.08,4.48)
    for x in (-.745,-.255):
        block("slate",x,.06,1.19,.166,.12,.178)
    for y in (2.24,3.967):
        for x in (-.745,-.255):
            block("ink",x,y,.987,.047,.066,.472)
    M.duct("ink", [(0,2.21,0),(0,1.663,0),(.19,1.511,0),(1.12,1.511,0),
                   (1.314,1.36,0),(1.314,.02,0)], .095, 10)
    column("slate",1.314,0,.27,.39,.13)
    aerial(0,4.485,0)
    M.finish("v49", "beacon")


def roof():
    M.begin()
    block("slate",0,-6,0,9.76,12,6.955)
    # Deep horizontal reveals, broken bands of glass and projecting mullions.
    for i in range(4):
        y = -1.575-i*2.975
        block("ink",0,y+1.37,0,10,.192,7.2)
        for s in (-1,1):
            block("ink",0,y,s*3.48,9.14,1.82,.075)
            block("ink",s*4.884,y,0,.075,1.82,6.34)
            for u in range(-3,4):
                block("slate", u*1.23,y,s*3.53,.135,2.01,.11)
            for u in range(-2,3):
                block("slate",s*4.93,y,u*1.18,.118,2.01,.135)
            block("slate",0,y+.54,s*3.539,9.36,.069,.062)
            block("slate",s*4.93,y+.54,0,.06,.069,6.57)
            block("ink",0,y-.94,s*3.53,9.5,.112,.126)
        for u in range(-3,3):
            if (i,u) in ((0,-3),(0,-2),(2,2),(3,0)):
                block("signal", (u+.5)*1.23,y+.743,3.523,1.08,.303,.021)
        if i==1:
            block("signal",4.93,y-.18,-.59,.029,1.308,1.03)
    for s in (-1,1):
        block("ink",s*4.932,.084,0,.136,.216,7.2)
        block("ink",0,.084,s*3.532,9.828,.216,.136)
        for z in (-3.46,3.46):
            block("ink",s*4.786,-6,z,.132,12,.231)
        for i in range(6):
            block("ink",s*4.826,.579,i*1.34-3.35,.052,1.126,.052)
        for y in (.69,1.12):
            block("ink",s*4.826,y,0,.054,.058,6.75)
    for i in range(9):
        block("ink",i*1.2-4.8,.58,-3.35,.052,1.122,.052)
    for y in (.69,1.12):
        block("ink",0,y,-3.35,9.688,.058,.054)
    # Service core, ventilation slots, double-skin entrance and canopy.
    block("slate",-2.408,1.325,-1.58,3.59,2.65,2.86)
    block("ink",-2.408,2.659,-1.58,3.88,.193,3.151)
    block("ink",-3.071,1.067,-.13,1.234,2.134,.12)
    block("slate",-3.071,1.039,-.057,1.06,1.99,.04)
    block("ink",-3.071,1.53,-.03,.625,.59,.02)
    block("chalk",-2.717,.997,.005,.135,.045,.049)
    block("ink",-3.071,2.258,.14,1.58,.09,.72)
    block("signal",-3.071,2.158,-.05,.397,.081,.092)
    for i in range(5):
        block("ink",-1.495,1.26+i*.133,-.121,1.058,.078,.145)
    # Ladder around the side, rising above the roof edge as two handrails.
    for z in (-2.051,-1.541):
        block("ink",-.293,1.74,z,.052,3.443,.052)
        for y in (.22,2.376):
            block("ink",-.463,y,z,.361,.043,.048)
    for i in range(9):
        block("ink",-.293,.27+i*.303,-1.796,.036,.042,.51)
    # Pair of short exhaust stacks above the access room.
    for x,h in ((-3.5,3.62),(-2.819,3.882)):
        column("ink",x,-2.381,2.698,h,.203)
        column("slate",x,-2.381,h-.132,h-.084,.219)
        column("ink",x,-2.381,h+.05,h+.168,.263)
        column("ink",x,-2.381,h-.015,h+.105,.109)
    ladder(4.201,3.764,-11.91,.84,.632)
    for i in range(5):
        for x in (3.885,4.517):
            block("ink",x,-i*2.96,3.569,.066,.06,.433)
    # Fans near the left parapet. Rear right quadrant stays free for the tank.
    for x in (-3.809,-2.569):
        block("ink", x,.083,1.39,1.19,.166,.747)
        block("slate", x,.484,1.39,1.162,.712,.66)
        block("ink", x,.856,1.39,1.188,.067,.72)
        M.duct("ink",[(x-.151,.492,1.706),(x-.151,.492,1.758)],.298,12)
        for i in range(-2,3):
            block("slate",x-.151,.492+i*.091,1.765,.534,.024,.023)
        block("ink",x+.32,.492,1.721,.197,.41,.035)
    M.duct("ink",[(-2.013,.33,1.39),(-1.814,.33,1.39),(-1.659,.18,1.392),
                  (-1.45,.127,1.392),(-.69,.127,1.392),(-.506,.127,1.229),
                  (-.506,.127,-2.74)],.071,6)
    M.finish("v49", "roof")


if __name__ == "__main__":
    pole()
    beacon()
    roof()
