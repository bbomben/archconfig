import math
FT=0.3048
# prices CAD pre-tax
P = dict(
 pile=(100,175,250), pt2x8x10=23.20, pt2x8x12=23.20*1.2,
 s2x8x10=12.71, s2x8x12=15.98, s2x8x14=18.64,
 s2x6x8=7.18, s2x6x10=11.08, s2x6x12=11.38,
 tg34=62.59, ply12=37.63, r28=108.33, r28sf=29.9, r22=85.0, r22sf=39.8,
 dw58=27.69, poly=70.0, s1x3x8=1.52, s1x4x8=2.50,
 zip10x10=2400.0, door=479.0, window=367.0,
 seam=(3.20,4.50), ribbed=74.99/36,
)
def est(Wft, Dft):
    W, D = Wft, Dft
    A = W*D
    q = {}
    # foundation
    rows = 3 if Dft >= 10 else 2
    cols = 3 if Wft > 10.8 else 2
    q['piles'] = rows*cols
    beam_board = 'pt2x8x12' if Wft>10 else 'pt2x8x10'
    q['beams'] = (rows*2, beam_board)
    # floor joists @16 across W, span D (+2 rims of length W)
    nj = math.ceil(W*12/16)+1
    jboard = 's2x8x10'  # D<=10
    rimboard = 's2x8x12' if Wft>10 else 's2x8x10'
    q['joists'] = (nj, jboard, 2, rimboard)
    q['subfloor'] = math.ceil(A/32*1.05)
    q['under'] = math.ceil(A/32*1.05)
    q['r28_floor'] = math.ceil(A*0.88/P['r28sf'])
    # walls: front 10.0 ft, rear 7.71 ft, sides avg
    hf, hb = 10.0, 7.71
    havg = (hf+hb)/2
    P_ = 2*(W+D)
    studs_front = math.ceil(W*12/16)+1+4 + 4  # + door/window kings/jacks
    studs_rear = math.ceil(W*12/16)+1+2
    studs_side = 2*(math.ceil(D*12/16)+1+1)
    q['studs10'] = studs_front + studs_side//2
    q['studs8'] = studs_rear + studs_side - studs_side//2
    q['plates12'] = math.ceil(3*P_/12*1.08)
    q['headers'] = 3  # 2x8x10 for door + clerestory headers
    wall_gross = W*hf + W*hb + 2*D*havg
    openings = 3*7 + 2*(3*1.25)
    skirt = P_*0.71
    q['wall_gross']=wall_gross; q['openings']=openings
    clad_area = (wall_gross - openings + skirt)*1.10
    q['clad_area']=clad_area
    # interior
    Ti = 10/12
    Wi, Di = W-2*Ti, D-2*Ti
    int_walls = 2*(Wi+Di)*havg - openings
    ceil = Wi*Di*1.03
    q['drywall'] = math.ceil((int_walls+ceil)/32*1.12)
    q['r22'] = math.ceil((wall_gross-openings)*0.85/P['r22sf'])
    q['r28_roof'] = math.ceil(ceil*0.9/P['r28sf'])
    q['poly'] = 1
    # rainscreen strapping, horizontal rows @16"
    lf = (hf*12/16)*W + (hb*12/16)*W + 2*(havg*12/16)*D
    q['strap1x3'] = math.ceil(lf*1.1/8)
    # roof: skillion, overhangs 0.12 m sides, 0.55 front, 0.15 back
    rw = W + 2*0.12/FT
    run = D + (0.55+0.15)/FT
    rise_per_ft = (0.70/FT)/D  # 0.70 m rise over depth
    L = run*math.sqrt(1+rise_per_ft**2)
    q['roof_area'] = rw*L
    q["rafters"] = (math.ceil(rw*12/16)+1, 's2x8x14' if L>12 else 's2x8x12')
    q['rimrafter'] = (2, 's2x8x12' if rw<=12 else 's2x8x14')
    q['strap1x4'] = math.ceil((math.floor(L/2)+1)*rw*1.1/8)
    # ZIP scaled from 10x10 by sheathing area (walls + roof)
    sheath = wall_gross + q['roof_area']
    ref_sheath = (10*10+10*7.71+2*10*8.855) + (10+2*0.12/FT)*((10+0.7/FT)*math.sqrt(1+((0.70/FT)/10)**2))
    q['zip'] = P['zip10x10']*sheath/ref_sheath
    return q

def price(q, Wft):
    lines=[]
    def add(cat, item, qty, unit, lo, hi=None, note=''):
        hi = lo if hi is None else hi
        lines.append((cat,item,qty,unit,lo,hi,note))
    add('Foundation','Helical piles, supply only (2 7/8″ shaft, with cap)', q['piles'], 'ea', q['piles']*P['pile'][0], q['piles']*P['pile'][2])
    n,b = q['beams']; add('Foundation', f'PT 2×8 beams, doubled ({b[2:].replace("x","×",1)})', n, 'pcs', n*P[b])
    nj,jb,nr,rb = q['joists']
    add('Floor','2×8 floor joists and rims', nj+nr, 'pcs', nj*P[jb]+nr*P[rb])
    add('Floor','3/4″ T&G plywood subfloor', q['subfloor'], 'sheets', q['subfloor']*P['tg34'])
    add('Floor','1/2″ plywood underside', q['under'], 'sheets', q['under']*P['ply12'])
    add('Floor','R28 stone wool batts (floor)', q['r28_floor'], 'bags', q['r28_floor']*P['r28'])
    add('Walls','2×6 studs, plates and headers', q['studs10']+q['studs8']+q['plates12']+q['headers'], 'pcs',
        q['studs10']*P['s2x6x10']+q['studs8']*P['s2x6x8']+q['plates12']*P['s2x6x12']+q['headers']*P['s2x8x10'])
    add('Walls','ZIP R-sheathing, roof sheathing and tape (your figure)', 1, 'lot', q['zip'])
    add('Walls','R22 stone wool batts (walls)', q['r22'], 'bags', q['r22']*P['r22'])
    add('Walls','1×3 strapping for the 1″ rainscreen', q['strap1x3'], 'pcs', q['strap1x3']*P['s1x3x8'])
    add('Interior','5/8″ Type X drywall (walls and ceiling)', q['drywall'], 'sheets', q['drywall']*P['dw58'])
    add('Interior','6 mil poly vapour barrier', 1, 'roll', P['poly'])
    add('Interior','Drywall mud, tape, screws, primer and paint', 1, 'lot', 160, 240)
    n,b = q['rafters']; n2,b2 = q['rimrafter']
    add('Roof','2×8 rafters and rim boards', n+n2, 'pcs', n*P[b]+n2*P[b2])
    add('Roof','R28 stone wool batts (roof)', q['r28_roof'], 'bags', q['r28_roof']*P['r28'])
    add('Roof','1×4 strapping (vent space)', q['strap1x4'], 'pcs', q['strap1x4']*P['s1x4x8'])
    ra=q['roof_area']
    add('Roof','Standing seam steel panels', round(ra), 'sq ft', ra*P['seam'][0], ra*P['seam'][1])
    add('Roof','Roof trims, clips, closures, butyl', 1, 'lot', 250, 400)
    add('Openings','34″ steel prehung exterior door', 1, 'ea', P['door'])
    add('Openings','Fixed vinyl windows (clerestory)', 2, 'ea', 2*P['window'])
    add('Cladding','Cladding material (see range table)', round(q['clad_area']), 'sq ft', q['clad_area']*2.10, q['clad_area']*3.50)
    add('Cladding','Corner, base and head trims, cladding fasteners', 1, 'lot', 150, 350)
    add('General','Fasteners, structural screws, ties, pile brackets bolts', 1, 'lot', 300, 450)
    add('General','Adhesive, sealant, low-expansion foam', 1, 'lot', 80, 140)
    return lines

for (w,d,name) in [(10,8,'8 × 10'),(10,10,'10 × 10'),(12,10,'10 × 12')]:
    q=est(w,d); L=price(q,w)
    lo=sum(l[4] for l in L); hi=sum(l[5] for l in L)
    print(f'=== {name}  wall gross {q["wall_gross"]:.0f} sf, clad {q["clad_area"]:.0f} sf, roof {q["roof_area"]:.0f} sf')
    if w==10 and d==10:
        for l in L: print(f'{l[0]:10s} | {l[1]:62s} | {l[2]:>4} {l[3]:6s} | {l[4]:8.0f} | {l[5]:8.0f}')
    cont_lo, cont_hi = lo*0.10, hi*0.10
    print(f'subtotal {lo:.0f} - {hi:.0f}; +10% contingency {lo+cont_lo:.0f} - {hi+cont_hi:.0f}; with HST {(lo+cont_lo)*1.13:.0f} - {(hi+cont_hi)*1.13:.0f}')
    print('cats', {c: (round(sum(l[4] for l in L if l[0]==c)), round(sum(l[5] for l in L if l[0]==c))) for c in dict.fromkeys(l[0] for l in L)})
    print('qty', {k:v for k,v in q.items() if k not in ('wall_gross','openings','clad_area','roof_area','zip')}, 'zip', round(q['zip']))
