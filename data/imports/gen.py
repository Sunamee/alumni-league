import json,re,uuid
people=json.load(open('people.json'))
POS={"QB":"Quarterback","RB":"Running back","WR":"Wide receiver","TE":"Tight end","OL":"Offensive line","DL":"Defensive line","DE":"Defensive end","LB":"Linebacker","DB":"Defensive back","K":"Kicker","P":"Punter","LS":"Long snapper","C":"Center","S":"Safety","KR":"Kick returner","PR":"Punt returner","AP":"All purpose","FS":"Free safety","Edge":"Edge rusher","OLB":"Outside linebacker","KOR":"Kickoff returner","RS":"Return specialist","TD":"Tight end"}
def fullpos(p):
    p=re.sub(r"[/\s]*(Sr|Jr|So|Fr)$","",(p or "").strip()).strip()
    return "/".join(POS.get(x.strip(),x.strip()) for x in re.split(r"\s*/\s*",p) if x.strip()) if p else ""
CODE={"First-team offense":"SO","First-team defense":"SD","First-team offense (award nominee)":"NO","First-team defense (award nominee)":"ND",
 "All-Arizona offense":"AO","All-Arizona defense":"AD","All-Arizona selection":"AS","Honorable mention":"H",
 "Offensive Player of the Year":"PO","Defensive Player of the Year":"PD"}
urls=[];ui={}
def U(u):
    if u not in ui: ui[u]=len(urls);urls.append(u)
    return ui[u]
# new schools
newschools={}
for p in people:
    s=p['school']
    if 'new' in s and s['new'] not in newschools: newschools[s['new']]={"id":str(uuid.uuid4()),"name":s['new'],"city":s['city'],"slug":re.sub(r"[^a-z0-9]+","-",s['new'].lower()).strip("-")}
recs=[]
for p in people:
    s=p['school'];sid=newschools[s['new']]['id'] if 'new' in s else s['id']
    aw=[];acc=[];seen=set();srcs=[]
    for r in p['rows']:
        sel=r['Award or Team Selection'];y=int(r['Season']);srcs.append(U(r['Source URL']))
        if sel.endswith("finalist"):
            acc.append(f"{y} Arizona Republic {sel.replace(' finalist','')} finalist");continue
        c=CODE[sel];pos=fullpos(r['Position'])
        k=(y,c,pos)
        if k in seen: continue
        seen.add(k);aw.append([y,c,pos,U(r['Source URL'])])
    # an "All-Arizona selection" adds nothing when the same year already has a first-team entry
    fy={a[0] for a in aw if a[1] in("SO","SD","NO","ND","AO","AD")}
    aw=[a for a in aw if not(a[1]=="AS" and a[0] in fy)]
    pos=fullpos(next((r['Position'] for r in p['rows'] if r['Position']),""))
    eid=p['existing']
    recs.append([eid or str(uuid.uuid4()),p['name'],sid,p['grad'],p['height'],p['weight'],pos or None,sorted(set(srcs)),"; ".join(dict.fromkeys(acc)) or None,1 if eid else 0,aw])
json.dump({"urls":urls,"schools":list(newschools.values()),"recs":recs},open('payload.json','w'))
print("urls",len(urls),"new schools",len(newschools),"people",len(recs),"awards",sum(len(r[10]) for r in recs),"existing",sum(r[9] for r in recs))
for i in range(0,len(recs),160):
    ch=json.dumps(recs[i:i+160],ensure_ascii=False,separators=(",",":"))
    open(f'chunk{i//160}.json','w').write(ch);print("chunk",i//160,len(ch))
open('urls.json','w').write(json.dumps(urls,separators=(",",":")))
open('schools.json','w').write(json.dumps(list(newschools.values()),ensure_ascii=False,separators=(",",":")))
print(len(open('urls.json').read()),len(open('schools.json').read()))
