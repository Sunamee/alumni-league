import json,csv,collections,re
T=json.load(open('d1.json'))
def slug(t):return re.sub(r'[^a-z0-9]+','-',t.lower()).strip('-')
def norm(n):
    n=n.replace('&','and')
    n=re.sub(r'\s*\(.*?\)\s*',' ',n)
    n=re.sub(r'^(The )?University of (the )?','',n,flags=re.I)
    n=re.sub(r'\b(University|College)\b$','',n.strip(),flags=re.I)
    n=re.sub(r',.*$','',n)
    n=n.replace('St.','State').replace(' St ',' State ');n=re.sub(r' St$',' State',n.strip());n=re.sub(r' U$','',n)
    return slug(n)
forms=collections.defaultdict(set);exact=collections.defaultdict(set)
for i,t in enumerate(T):
    for f in [t['team'],t['ncaa'] or '']:
        f=f.replace('St.','State');f=re.sub(r' St$',' State',f)
        f=f.replace('N Arizona','Northern Arizona').replace('Northern Ariz.','Northern Arizona')
        if f: exact[slug(f)].add(i)
    w=t['link'].split('-')
    for k in range(1,len(w)): forms['-'.join(w[:k])].add(i)
    forms[t['link']].add(i)
r=list(csv.DictReader(open('/home/claude/import/ready.csv')))
c=collections.Counter((x['college'],x['college_level']) for x in r if x['college'])
names=collections.Counter()
lv={}
for (n,l),k in c.items(): names[n]+=k; lv.setdefault(n,collections.Counter())[l]+=k
ALIAS={'brigham-young':'byu','texas-arlington':'ut-arlington','cal-state-bakersfield':'csu-bakersfield','st-mary-s':'saint-mary-s','louisiana-lafayette':'louisiana','louisiana-monroe':'ul-monroe','florida-intl':'fiu','dixie-state':'utah-tech','texas-a-and-m':'texas-a-m','southern-california':'usc','nevada-las-vegas':'unlv','california-los-angeles':'ucla','texas-el-paso':'utep','miami-florida':'miami','north-carolina-state':'nc-state','mississippi':'ole-miss','pittsburgh':'pitt','connecticut':'uconn','central-florida':'ucf','massachusetts':'umass','southern-methodist':'smu','texas-christian':'tcu','louisiana-state':'lsu','virginia-commonwealth':'vcu'}
out={};un=[]
for n,k in names.most_common():
    s=norm(n); s=ALIAS.get(s,s); cand=exact.get(s) or forms.get(s,set())
    if len(cand)==1: out[n]=T[list(cand)[0]]
    else: un.append((n,k,lv[n].most_common(1)[0][0],len(cand)))
json.dump({n:t['id'] for n,t in out.items()},open('college_match.json','w'),indent=0)
print(len(out),'matched of',len(names))
for n,t in list(out.items()): 
    if slug(n).split('-')[0] not in t['link']: print('CHECK',n,'->',t['team'])
print('UNMATCHED top:');print(un[:90])
