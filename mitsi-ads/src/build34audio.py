# Ad 34 ("anonymous business owners"): python3 build34audio.py
# lion l*, dog d*, ginger g*, mouse r*, biz b*, Mitsi m*; chorus pieces are each character's own voice.
import json, subprocess, re, os
SP = os.environ.get('MITSI_SP', '/tmp/mitsi-studio')
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../audio/ad34'))
dur = lambda f: float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
# speed-ups so the short stays tight; the staggered "oops" lines are a little faster
TEMPO = {'l1': 1.08, 'd1': 1.12, 'g1': 1.12, 'r1': 1.08, 'sd': 1.2, 'sg': 1.2, 'sb': 1.2, 'sr': 1.2}
for k, v in TEMPO.items():
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', k + '.wav', '-af', f'atempo={v}', k + '_t.wav'], check=True)
FILE = lambda k: (k.rstrip('2') if k[:2] in ('cd', 'cg', 'cb', 'cr') else k) + ('_t' if k in TEMPO else '')
WHO = {'l1': 'l', 'l2': 'l', 'l3': 'l', 'l4': 'l', 'd1': 'd', 'd2': 'd', 'cd': 'd', 'cd2': 'd', 'sd': 'd', 'zd': 'd',
       'g1': 'g', 'cg': 'g', 'cg2': 'g', 'sg': 'g', 'zg': 'g', 'r1': 'r', 'r2': 'r', 'cr': 'r', 'cr2': 'r', 'sr': 'r',
       'cb': 'b', 'cb2': 'b', 'sb': 'b', 'zb': 'b', 'm1': 'm', 'm2': 'm', 'm3': 'm', 'm4': 'm', 'va': 'v'}
seq = [('l1', 1.4), ('g', .12, [('cd', 0), ('cg', .07), ('cb', .03), ('cr', .12)]), ('l2', .2),
       ('g', .2, [('sd', 0), ('sg', .85), ('sb', 1.6), ('sr', 2.5)]), ('d1', .3), ('g1', .25), ('r1', .25),
       ('g', .2, [('zd', 0), ('zg', .08), ('zb', .04)]), ('m1', .75), ('l4', .2), ('m2', .15), ('d2', .1), ('m3', .12),
       ('r2', .12), ('m4', .35), ('l3', .5), ('g', .12, [('cd2', 0), ('cg2', .07), ('cb2', .03), ('cr2', .12)])]
d_of = lambda k: dur(FILE(k) + '.wav')
t = 0; tl = []
for it in seq:
    if it[0] == 'g':
        st = t + it[1]; end = st
        for k, off in it[2]:
            d = d_of(k); tl.append([k, round(st + off, 3), round(d, 3)]); end = max(end, st + off + d)
        t = end
    else:
        st = t + it[1]; d = d_of(it[0]); tl.append([it[0], round(st, 3), round(d, 3)]); t = st + d
endcard = round(t + .5, 3)
va_st = round(endcard + .25, 3); va_d = d_of('va'); tl.append(['va', va_st, round(va_d, 3)])
end = round(max(va_st + va_d + 1.3, endcard + 5.6), 2)
T = {k: (s, d) for k, s, d in tl}
fx = [['ring', round(T['r1'][0] + 1.6, 3), 1.5], ['whoosh', round(T['m1'][0] - .5, 3), 1.0], ['whoosh2', round(endcard - .15, 3), 1.0],
      ['blip', round(T['m2'][0] + .1, 3), .2], ['blip2', round(T['m2'][0] + .65, 3), .2], ['blip3', round(T['m2'][0] + 1.6, 3), .2], ['blip4', round(T['m2'][0] + 2.4, 3), .2]]
json.dump({'tl': tl, 'fx': fx, 'end': end, 'endcard': endcard}, open(SP + '/ads/ad34tl.json', 'w'))
VOL = {'ring': 0.1, 'whoosh': 0.3, 'whoosh2': 0.3, 'blip': 0.25, 'blip2': 0.25, 'blip3': 0.25, 'blip4': 0.25}
SRC = {'whoosh2': 'whoosh', 'blip2': 'blip', 'blip3': 'blip', 'blip4': 'blip'}
for f in ('ring', 'whoosh', 'blip'):
    if not os.path.exists(f + '.wav'): subprocess.run(['cp', '../ad31/' + f + '.wav', f + '.wav'])
def mix(keys, o, ar=44100, mono=False):
    ins = []; fl = []; n = 0
    for k, st, du in tl + fx:
        c = WHO.get(k, 'x')
        if keys and c not in keys: continue
        ins += ['-i', (FILE(k) if k in WHO else SRC.get(k, k)) + '.wav']; ms = int(st * 1000)
        pre = f'volume={VOL[k]},' if k in VOL else ''
        fl.append(f'[{n}:a]{pre}aresample={ar},adelay={ms}|{ms}[a{n}]'); n += 1
    fl.append(''.join(f'[a{i}]' for i in range(n)) + f'amix=inputs={n}:normalize=0:duration=longest' + (',pan=mono|c0=c0' if mono else '') + '[o]')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + ins + ['-filter_complex', ';'.join(fl), '-map', '[o]', '-ar', str(ar), o], check=True)
mix(None, '../anonymous-owners-mix.wav')
os.makedirs(SP + '/cat', exist_ok=True); o = {}
for c in 'ldgrbm':
    w = SP + '/cat/%s34.wav' % c; mix(c, w, 24000, True)
    rf = SP + '/cat/rms%s34.txt' % c
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', w, '-af', f'asetnsamples=1000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file={rf}', '-f', 'null', '-'])
    v = [float(x) if x != '-inf' else -100 for x in re.findall(r'RMS_level=(\S+)', open(rf).read())]
    o[c] = [round(max(0, min(1, (x + 42) / 24)), 2) for x in v]
json.dump(o, open(SP + '/ads/mouth34.json', 'w'))
for k, s, d in tl: print(k, s, round(s + d, 2))
print('endcard', endcard, 'end', end)
