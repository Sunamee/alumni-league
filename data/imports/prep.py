import json,csv,re,collections
j=json.load(open('db.json'));S=j['schools'];A=j['athletes']
rows=list(csv.DictReader(open('src.csv',encoding='utf-8-sig')))
def norm(s):
    s=s.lower().replace("&","and");s=re.sub(r"[.'’]","",s);s=re.sub(r"[^a-z0-9]+"," ",s).strip()
    s=re.sub(r"\b(high school|hs|college preparatory|preparatory|prep|academy|school)\b","",s);return re.sub(r"\s+"," ",s).strip()
CITIES=["phoenix","chandler","gilbert","mesa","peoria","tucson","scottsdale","glendale","goodyear","queen creek","tempe","buckeye","surprise","sahuarita","yuma","winkelman","kingman","eloy","vail","waddell","avondale","cave creek","laveen","sierra vista","eagar"]
byname={s['name']:s for s in S}
idx=collections.defaultdict(list)
for s in S: idx[norm(s['name'])].append(s)
ALIAS={  # published -> existing school name
 "Notre Dame":"Notre Dame Prep","Scottsdale Notre Dame":"Notre Dame Prep","Notre Dame Prep":"Notre Dame Prep","Scottsdale Notre Dame Prep":"Notre Dame Prep",
 "Arizona College Preparatory":"Arizona College Prep",
 "Benjamin Franklin":"Ben Franklin High School","Benjamin Franklin Queen Creek":"Ben Franklin High School","Benjamin Franklin-Queen Creek":"Ben Franklin High School","Queen Creek Benjamin Franklin":"Ben Franklin High School",
 "Buckeye Union High School":"Buckeye High School","Kellis":"Raymond S. Kellis High School",
 "Mesa Mountain View":"Mountain View High School (Mesa)","Mountain View":"Mountain View High School (Mesa)",
 "Eloy Santa Cruz":"Santa Cruz Valley Union High School","Eloy Santa Cruz Valley":"Santa Cruz Valley Union High School",
 "Phoenix Trevor Browne":"Trevor G. Browne High School","Trevor Browne":"Trevor G. Browne High School",
 "Pusch Ridge":"Pusch Ridge Christian Academy","Tucson Pusch Ridge":"Pusch Ridge Christian Academy",
 "Salpointe":"Salpointe Catholic High School","":"Red Mountain High School",
}
NEW={  # published -> (new school name, city)
 "ALA Gilbert North":("American Leadership Academy Gilbert North","Gilbert"),"American Leadership Academy - Gilbert North":("American Leadership Academy Gilbert North","Gilbert"),"American Leadership Gilbert North":("American Leadership Academy Gilbert North","Gilbert"),
 "ALA Queen Creek":("American Leadership Academy Queen Creek","Queen Creek"),"American Leadership Queen Creek":("American Leadership Academy Queen Creek","Queen Creek"),"American Leadership Academy - QC":("American Leadership Academy Queen Creek","Queen Creek"),
 "ALA Ironwood":("American Leadership Academy Ironwood","San Tan Valley"),"ALA West Foothills":("American Leadership Academy West Foothills","Goodyear"),
 "Avondale St. John Paul II":("St. John Paul II Catholic High School","Avondale"),
 "Buckeye Youngker":("Youngker High School","Buckeye"),"Youngker":("Youngker High School","Buckeye"),
 "Copper Canyon":("Copper Canyon High School","Glendale"),"Glendale Copper Canyon":("Copper Canyon High School","Glendale"),
 "Eastmark":("Eastmark High School","Mesa"),"Mesa Eastmark":("Eastmark High School","Mesa"),
 "Gilbert San Tan Charter":("San Tan Charter School","Gilbert"),"San Tan Charter":("San Tan Charter School","Gilbert"),
 "Heritage Academy Laveen":("Heritage Academy Laveen","Laveen"),
 "Mica Mountain":("Mica Mountain High School","Tucson"),"Tucson Mica Mountain":("Mica Mountain High School","Tucson"),
 "Mogollon":("Mogollon High School","Heber"),"Monument Valley":("Monument Valley High School","Kayenta"),
 "Phoenix Sierra Linda":("Sierra Linda High School","Phoenix"),"Sierra Linda":("Sierra Linda High School","Phoenix"),
 "Pima":("Pima High School","Pima"),"Poston Butte":("Poston Butte High School","San Tan Valley"),
 "River Valley":("River Valley High School","Mohave Valley"),"Sahuarita Walden Grove":("Walden Grove High School","Sahuarita"),
 "Snowflake":("Snowflake High School","Snowflake"),"St. David":("St. David High School","St. David"),
 "Tanque Verde":("Tanque Verde High School","Tucson"),"Thatcher":("Thatcher High School","Thatcher"),
 "Tolleson":("Tolleson Union High School","Tolleson"),
 "Tonapah Valley":("Tonopah Valley High School","Tonopah"),"Tonopah Valley":("Tonopah Valley High School","Tonopah"),"Tonophah Valley":("Tonopah Valley High School","Tonopah"),
 "Trivium Prep":("Trivium Preparatory Academy","Goodyear"),"Tucson Empire":("Empire High School","Vail"),
 "Vista Grande":("Vista Grande High School","Casa Grande"),"Wickenburg":("Wickenburg High School","Wickenburg"),
 "Willcox":("Willcox High School","Willcox"),"Williams":("Williams High School","Williams"),
 "Chandler Prep":("Chandler Preparatory Academy","Chandler"),
}
def school_of(pub):
    if pub in NEW: return {"new":NEW[pub][0],"city":NEW[pub][1]}
    if pub in ALIAS: s=byname[ALIAS[pub]];return {"id":s['id'],"name":s['name'],"city":s['city']}
    n=norm(pub)
    for cand in [n]+[n[len(c)+1:] for c in CITIES if n.startswith(c+" ")]:
        if cand in idx and len(idx[cand])==1: s=idx[cand][0];return {"id":s['id'],"name":s['name'],"city":s['city']}
    raise SystemExit("unmapped school: "+repr(pub))
SUFFIX=r"\b(jr|sr|ii|iii|iv)\b"
def pkey(name):
    n=re.sub(r'"[^"]*"',' ',name).lower();n=re.sub(r"[.'’]","",n);n=re.sub(r"[^a-z]+"," ",n);n=re.sub(SUFFIX," ",n);return re.sub(r"\s+"," ",n).strip()
MERGE={"kamden segall":"kam segall","nikko boncore montoya":"nikko boncore"}
POS={"QB":"Quarterback","RB":"Running back","WR":"Wide receiver","TE":"Tight end","OL":"Offensive line","DL":"Defensive line","DE":"Defensive end","LB":"Linebacker","DB":"Defensive back","K":"Kicker","P":"Punter","LS":"Long snapper","C":"Center","S":"Safety","KR":"Kick returner","PR":"Punt returner","AP":"All purpose","FS":"Free safety","Edge":"Edge rusher"}
def height(h):
    m=re.match(r"(\d+) ft (\d+) in",h or "");return int(m[1])*12+int(m[2]) if m else None
people={}
for r in rows:
    sel=r['Award or Team Selection']
    if sel=="Coach of the Year": continue
    k=pkey(r['Athlete or Coach']);k=MERGE.get(k,k);gy=r['Expected Graduation Year']
    p=people.setdefault(k,{"names":collections.Counter(),"rows":[]})
    p["names"][r['Athlete or Coach']]+=1;p["rows"].append(r)
print("unique athletes:",len(people))
# existing DB matching (football, by name key)
dbk=collections.defaultdict(list)
for a in A: dbk[MERGE.get(pkey(a['name']),pkey(a['name']))].append(a)
out=[];cur_students=0;matched=0
for k,p in people.items():
    rs=sorted(p["rows"],key=lambda r:int(r['Season']),reverse=True)
    latest=rs[0]
    sch=school_of(latest['High School (as published)'])
    gys=[int(r['Expected Graduation Year']) for r in rs if r['Expected Graduation Year']]
    gy=max(set(gys),key=gys.count) if gys else None
    # estimate grad year when missing from class at season
    if gy is None:
        for r in rs:
            m=re.search(r"\b(Sr|Jr|So|Fr)\b",r['Position'])
    hs=[height(r['Height']) for r in rs if height(r['Height'])];ws=[int(r['Weight (lb)']) for r in rs if r['Weight (lb)']]
    pos_raw=next((r['Position'] for r in rs if r['Position']),"")
    pos=re.sub(r"\s*(Sr|Jr|So|Fr)$","",pos_raw).replace("/ "," / ").strip()
    pos="/".join(POS.get(x.strip(),x.strip()) for x in pos.split("/")) if pos else ""
    name=p["names"].most_common(1)[0][0].replace('"',"\u201c",1).replace('"',"\u201d",1)
    # prefer the cleanest variant: no nickname quotes
    plain=[n for n in p["names"] if '"' not in n]
    if plain: name=max(plain,key=lambda n:(p["names"][n],len(n)))
    ex=[a for a in dbk.get(k,[]) if (not gy or not a['grad'] or abs(a['grad']-gy)<=1)]
    exs=[a for a in ex if sch.get('id') and a['school_id']==sch['id']] or ex
    if exs: matched+=1
    if gy and gy>=2027: cur_students+=1
    out.append({"key":k,"name":name,"school":sch,"grad":gy,"height":hs[0] if hs else None,"weight":ws[0] if ws else None,"position":pos,"existing":exs[0]['id'] if len(exs)==1 else None,"existing_many":[a['id'] for a in exs] if len(exs)>1 else [],"rows":rs})
json.dump(out,open('people.json','w'))
print("already in database:",matched,"| new:",len(out)-matched)
print("current students (class 2027+):",cur_students,"| no grad year:",sum(1 for o in out if not o['grad']))
print("ambiguous existing matches:",[(o['name'],len(o['existing_many'])) for o in out if o['existing_many']])
print("matched examples:",[o['name'] for o in out if o['existing']][:25])
print("new schools:",sorted(set(v[0] for v in NEW.values())))
