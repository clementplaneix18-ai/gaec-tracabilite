import { useState, useEffect } from "react";

// ─── Persistance ──────────────────────────────────────────────────────────────
const K_FAB = "gaec_fab_v4";
const K_VTE = "gaec_ventes_v4";
const K_CLI = "gaec_clients_v4";
const K_EMP = "gaec_empresurage_v1";
const ld = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const sv = (k, d) => { try { localStorage.setItem(k, JSON.stringify(d)); } catch {} };

// ─── Catalogue fromages ───────────────────────────────────────────────────────
const LACTIQUES = [
  { id:"crottin_blanc",  label:"Crottin blanc" },
  { id:"crottin_cendre", label:"Crottin cendré" },
  { id:"buche_blanche",  label:"Bûche blanche" },
  { id:"buche_cendree",  label:"Bûche cendrée" },
  { id:"brique",         label:"Brique" },
  { id:"palet",          label:"Palet" },
];
const TOMMES    = [{ id:"tomme", label:"Tomme de chèvre" }, { id:"tommette", label:"Tommette de chèvre" }];
const RACLETTES = [{ id:"raclette", label:"Raclette" }];
const ALL_FROMAGES = [...LACTIQUES, ...TOMMES, ...RACLETTES];

const AROMATISES = [
  { id:"arome_mexicain",   label:"Saveur Mexicain",           consomme:"crottin_blanc" },
  { id:"arome_ail_herbes", label:"Saveur Ail & Fines herbes", consomme:"crottin_blanc" },
  { id:"arome_bruschetta", label:"Saveur Bruschetta",         consomme:"crottin_blanc" },
  { id:"arome_jardin",     label:"Saveur du Jardin",          consomme:"crottin_blanc" },
  { id:"arome_oriental",   label:"Saveur Oriental",           consomme:"crottin_blanc" },
  { id:"arome_italien",    label:"Saveur Italien",            consomme:"crottin_blanc" },
];
const CONFITS = [
  { id:"confit_cerise",    label:"Cœur Cerise",    consomme:"crottin_blanc" },
  { id:"confit_abricot",   label:"Cœur Abricot",   consomme:"crottin_blanc" },
  { id:"confit_fraise",    label:"Cœur Fraise",    consomme:"crottin_blanc" },
  { id:"confit_mirabelle", label:"Cœur Mirabelle", consomme:"crottin_blanc" },
  { id:"confit_myrtille",  label:"Cœur Myrtille",  consomme:"crottin_blanc" },
  { id:"confit_figue",     label:"Cœur Figue",     consomme:"crottin_blanc" },
];
const ALL_VENTE = [...LACTIQUES, ...TOMMES, ...RACLETTES, ...AROMATISES, ...CONFITS];
const lblProd   = (id) => ALL_VENTE.find(p => p.id === id)?.label || id;

// ─── Palette claire naturelle ─────────────────────────────────────────────────
const C = {
  bg:"#f4efe6", card:"#ffffff", cardAlt:"#faf7f2",
  border:"#ddd0bc", borderSoft:"#ede5d8",
  gold:"#9a6f1a", goldBg:"#fdf3de",
  blue:"#1e5f9e", blueBg:"#e8f1fb",
  purple:"#6b3590", purpleBg:"#f3ecfa",
  green:"#2a7a50", greenBg:"#e8f5ee",
  orange:"#b85c00", orangeBg:"#fff0e0",
  red:"#b83228", redBg:"#fdecea",
  muted:"#8a7d6a", mutedBg:"#f0ebe2",
  text:"#2c2010", textLight:"#6a5c48",
  shadow:"0 1px 4px rgba(100,80,40,0.10)",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────
const todayISO = () => new Date().toISOString().slice(0,10);
const nowHHMM  = () => { const n=new Date(); return `${String(n.getHours()).padStart(2,"0")}:${String(n.getMinutes()).padStart(2,"0")}`; };
const fmtDate  = (iso) => { try { const [y,m,d]=iso.split("-"); return `${d}/${m}/${y}`; } catch { return iso; } };
const uid      = () => Math.random().toString(36).slice(2,10);
const pad2     = (n) => String(n).padStart(2,"0");
const addDays  = (iso, n) => { const d=new Date(iso); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };

const getISOWeek = (iso) => {
  const d=new Date(iso), jan4=new Date(d.getFullYear(),0,4);
  const sow=new Date(jan4); sow.setDate(jan4.getDate()-((jan4.getDay()+6)%7));
  return Math.floor((d-sow)/(7*86400000))+1;
};
const getWeekBounds = (iso) => {
  const d=new Date(iso), day=d.getDay();
  const mon=new Date(d); mon.setDate(d.getDate()+(day===0?-6:1-day));
  const sun=new Date(mon); sun.setDate(mon.getDate()+6);
  return {mon,sun};
};
const genLot = (iso, prefix) => {
  const wk=getISOWeek(iso), {mon,sun}=getWeekBounds(iso);
  const mid=new Date(mon); mid.setDate(mon.getDate()+4);
  return `${prefix}S${pad2(wk)}-${pad2(mon.getDate())}${pad2(sun.getDate())}${pad2(mid.getMonth()+1)}`;
};
const initFormes = () => Object.fromEntries(ALL_FROMAGES.map(f=>[f.id,""]));
const sumFormes  = (o) => Object.values(o).reduce((s,v)=>s+(parseInt(v)||0),0);

// ─── Stock ────────────────────────────────────────────────────────────────────
const calcStock = (fabs, ventes) => {
  const s={};
  ALL_FROMAGES.forEach(f=>{s[f.id]=0;});
  [...AROMATISES,...CONFITS].forEach(p=>{s[p.id]=0;});
  fabs.forEach(f=>Object.entries(f.formes||{}).forEach(([id,q])=>{if(s[id]!==undefined)s[id]+=q;}));
  ventes.forEach(v=>(v.lignes||[]).forEach(({produit_id,quantite})=>{
    const p=ALL_VENTE.find(x=>x.id===produit_id);
    if(s[produit_id]!==undefined) s[produit_id]-=quantite;
    if(p?.consomme&&s[p.consomme]!==undefined) s[p.consomme]-=quantite;
  }));
  return s;
};

// ─── FIFO lots ────────────────────────────────────────────────────────────────
const fifoLots = (produit_id, quantite, fabs, ventesEx) => {
  const prod=ALL_VENTE.find(p=>p.id===produit_id);
  const matId=prod?.consomme||produit_id;
  const pfx=TOMMES.some(f=>f.id===matId)?"T":RACLETTES.some(f=>f.id===matId)?"R":"L";
  const sorted=[...fabs].filter(f=>(f.formes?.[matId]||0)>0).sort((a,b)=>a.date.localeCompare(b.date));
  const deja={};
  ventesEx.forEach(v=>(v.lignes||[]).forEach(l=>{
    const lp=ALL_VENTE.find(p=>p.id===l.produit_id);
    const lm=lp?.consomme||l.produit_id;
    if(lm!==matId) return;
    (l.lots||[]).forEach(({lot,quantite:q})=>{deja[lot]=(deja[lot]||0)+q;});
  }));
  let rest=quantite; const res=[];
  for(const f of sorted){
    if(rest<=0) break;
    const ln=f.lots?.[pfx]||genLot(f.date,pfx);
    const dispo=(f.formes?.[matId]||0)-(deja[ln]||0);
    if(dispo<=0) continue;
    const pris=Math.min(dispo,rest); res.push({lot:ln,quantite:pris}); rest-=pris;
  }
  if(rest>0) res.push({lot:"INCONNU",quantite:rest});
  return res;
};

// ─── UI primitives ────────────────────────────────────────────────────────────
const Col  = ({children,style})=><div style={{display:"flex",flexDirection:"column",gap:10,...style}}>{children}</div>;
const Row  = ({children,style})=><div style={{display:"flex",alignItems:"center",gap:8,...style}}>{children}</div>;
const Card = ({children,bc,bg})=><div style={{background:bg||C.card,border:`1.5px solid ${bc||C.border}`,borderRadius:12,padding:14,boxShadow:C.shadow}}>{children}</div>;
const SLbl = ({children,color})=><div style={{color:color||C.gold,fontSize:11,fontWeight:700,letterSpacing:"1.2px",textTransform:"uppercase",marginBottom:8}}>{children}</div>;
const Badge = ({label,color,bg})=><span style={{display:"inline-block",background:bg||C.goldBg,border:`1px solid ${color||C.gold}`,borderRadius:6,padding:"2px 8px",color:color||C.gold,fontFamily:"monospace",fontSize:13,fontWeight:700}}>{label}</span>;
const StockPill = ({qty,seuil=5})=>{
  const color=qty<=0?C.red:qty<=seuil?C.gold:C.green;
  const bg=qty<=0?C.redBg:qty<=seuil?C.goldBg:C.greenBg;
  return <span style={{background:bg,border:`1px solid ${color}`,borderRadius:6,padding:"2px 10px",color,fontSize:13,fontWeight:700,minWidth:36,textAlign:"center"}}>{qty}</span>;
};
const iStyle = (fc) => ({
  base:{background:C.cardAlt,border:`1.5px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:15,outline:"none",fontFamily:"inherit"},
  onFocus:(e)=>{e.target.style.borderColor=fc||C.gold;e.target.style.boxShadow=`0 0 0 3px ${fc||C.gold}22`;},
  onBlur:(e)=>{e.target.style.borderColor=C.border;e.target.style.boxShadow="none";},
});

function NumRow({label,value,onChange}){
  const s=iStyle(C.gold);
  return(
    <Row style={{justifyContent:"space-between"}}>
      <span style={{flex:1,color:parseInt(value)>0?C.text:C.muted,fontSize:14}}>{label}</span>
      <input type="number" min={0} value={value} onChange={e=>onChange(e.target.value)} placeholder="0"
        style={{...s.base,width:68,padding:"7px 8px",textAlign:"center"}}
        onFocus={s.onFocus} onBlur={s.onBlur}/>
      <span style={{color:C.muted,fontSize:12,width:20}}>pc</span>
    </Row>
  );
}
function LotField({label,color,value,onChange}){
  const s=iStyle(color);
  return(
    <Row>
      <span style={{color,fontSize:12,fontWeight:700,width:64,flexShrink:0}}>{label}</span>
      <input value={value} onChange={e=>onChange(e.target.value)}
        style={{...s.base,flex:1,padding:"7px 10px",border:`1.5px solid ${color}88`,fontFamily:"monospace",fontWeight:700,fontSize:13}}
        onFocus={s.onFocus} onBlur={e=>{e.target.style.borderColor=`${color}88`;e.target.style.boxShadow="none";}}/>
    </Row>
  );
}

// ─── Bloc Emprésurage ─────────────────────────────────────────────────────────
function BlocEmprésurage({empresurages, date, onAjouter, onMoule}){
  const s=iStyle(C.blue);
  const [vol,   setVol]   = useState("");
  const [heure, setHeure] = useState(nowHHMM);
  const [flash, setFlash] = useState(false);

  const enAttente = (empresurages||[]).filter(e=>!e.moule_le);

  const statut = (emp) => {
    const today=todayISO(), j1=addDays(emp.date_emp,1), j2=addDays(emp.date_emp,2);
    if(today < j1) return {label:"Pas encore prêt",  color:C.muted,  bg:C.mutedBg};
    if(today <=j2) return {label:"Prêt à mouler ✓",  color:C.green,  bg:C.greenBg};
    return              {label:"En retard !",         color:C.red,    bg:C.redBg};
  };

  const ajouter = () => {
    if(!vol||parseFloat(vol)<=0) return;
    onAjouter({id:uid(), date_emp:date, heure_emp:heure, volume:parseFloat(vol), moule_le:null, created_at:new Date().toISOString()});
    setFlash(true);
    setTimeout(()=>{setFlash(false);setVol("");setHeure(nowHHMM());},1800);
  };

  return(
    <Col>
      {/* Saisie */}
      <Card bg={C.blueBg} bc={C.blue}>
        <SLbl color={C.blue}>🧪 Emprésurage du jour</SLbl>
        <Col style={{gap:10}}>
          <Row style={{gap:12,alignItems:"flex-end"}}>
            <div style={{flex:1}}>
              <div style={{color:C.muted,fontSize:12,marginBottom:4}}>Volume empresuré</div>
              <Row>
                <input type="number" min={0} value={vol} onChange={e=>setVol(e.target.value)} placeholder="ex. 80"
                  style={{...s.base,flex:1,padding:"9px 12px"}}
                  onFocus={s.onFocus} onBlur={s.onBlur}/>
                <span style={{color:C.muted,fontSize:14}}>L</span>
              </Row>
            </div>
            <div style={{width:105}}>
              <div style={{color:C.muted,fontSize:12,marginBottom:4}}>Heure</div>
              <input type="time" value={heure} onChange={e=>setHeure(e.target.value)}
                style={{...s.base,width:"100%",padding:"9px 8px",fontSize:14}}
                onFocus={s.onFocus} onBlur={s.onBlur}/>
            </div>
          </Row>
          {/* Fenêtre de moulage calculée */}
          <div style={{background:C.card,borderRadius:8,padding:"8px 12px",border:`1px solid ${C.blue}44`}}>
            <span style={{color:C.blue,fontSize:12,fontWeight:600}}>Fenêtre de moulage : </span>
            <span style={{color:C.text,fontSize:13}}>{fmtDate(addDays(date,1))} → {fmtDate(addDays(date,2))}</span>
          </div>
          <button onClick={ajouter}
            style={{padding:"10px",background:flash?C.green:`linear-gradient(135deg,${C.blue},#154a7a)`,border:"none",borderRadius:9,color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer",transition:"all .3s",boxShadow:`0 2px 8px ${C.blue}44`}}>
            {flash?"✓ Emprésurage enregistré !":"Enregistrer l'emprésurage"}
          </button>
        </Col>
      </Card>

      {/* Caillés en attente */}
      {enAttente.length>0&&(
        <Card bc={C.border}>
          <SLbl>🫙 Caillés en attente de moulage</SLbl>
          <Col style={{gap:10}}>
            {[...enAttente].sort((a,b)=>a.date_emp.localeCompare(b.date_emp)).map(emp=>{
              const st=statut(emp);
              return(
                <div key={emp.id} style={{background:st.bg,border:`1.5px solid ${st.color}`,borderRadius:10,padding:"12px 14px"}}>
                  <Row style={{justifyContent:"space-between",marginBottom:6}}>
                    <div>
                      <div style={{color:C.text,fontWeight:700,fontSize:14}}>Empresuré le {fmtDate(emp.date_emp)}</div>
                      <div style={{color:C.textLight,fontSize:13}}>à {emp.heure_emp} · {emp.volume} L</div>
                    </div>
                    <span style={{background:st.color,color:"#fff",borderRadius:6,padding:"3px 9px",fontSize:11,fontWeight:700,textAlign:"center",flexShrink:0}}>
                      {st.label}
                    </span>
                  </Row>
                  <div style={{color:C.muted,fontSize:11,marginBottom:10}}>
                    Fenêtre : {fmtDate(addDays(emp.date_emp,1))} → {fmtDate(addDays(emp.date_emp,2))}
                  </div>
                  <button onClick={()=>onMoule(emp.id)}
                    style={{width:"100%",padding:"9px",background:C.green,border:"none",borderRadius:8,color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer",boxShadow:`0 2px 6px ${C.green}44`}}>
                    ✓ Marquer comme moulé aujourd'hui
                  </button>
                </div>
              );
            })}
          </Col>
        </Card>
      )}
    </Col>
  );
}

// ─── Fabrication ─────────────────────────────────────────────────────────────
function Fabrication({fabrications, onSave, empresurages, onAjouterEmp, onMouleEmp}){
  const today=todayISO();
  const [date,   setDateVal] = useState(today);
  const [lait,   setLait]    = useState("");
  const [formes, setFormes]  = useState(initFormes());
  const [obs,    setObs]     = useState("");
  const [flash,  setFlash]   = useState(false);
  const [lotL,   setLotL]    = useState(()=>genLot(today,"L"));
  const [lotT,   setLotT]    = useState(()=>genLot(today,"T"));
  const [lotR,   setLotR]    = useState(()=>genLot(today,"R"));
  const s=iStyle(C.gold);

  const hDate=(d)=>{setDateVal(d);setLotL(genLot(d,"L"));setLotT(genLot(d,"T"));setLotR(genLot(d,"R"));};
  const setForme=(id,v)=>setFormes(f=>({...f,[id]:v}));
  const totalL=parseFloat(lait)||0, totalF=sumFormes(formes);
  const somL=LACTIQUES.reduce((s,f)=>s+(parseInt(formes[f.id])||0),0);
  const somT=TOMMES.reduce((s,f)=>s+(parseInt(formes[f.id])||0),0);
  const somR=RACLETTES.reduce((s,f)=>s+(parseInt(formes[f.id])||0),0);

  const save=()=>{
    onSave({id:uid(),date,lait:totalL,lots:{L:lotL,T:lotT,R:lotR},
      formes:Object.fromEntries(Object.entries(formes).map(([k,v])=>[k,parseInt(v)||0])),
      observations:obs,saved_at:new Date().toISOString()});
    setFlash(true);
    setTimeout(()=>{setFlash(false);setLait("");setFormes(initFormes());setObs("");const d=todayISO();setDateVal(d);setLotL(genLot(d,"L"));setLotT(genLot(d,"T"));setLotR(genLot(d,"R"));},2000);
  };

  const CatBlock=({title,items,color,bg,total})=>(
    <Card bc={color} bg={bg}>
      <SLbl color={color}>🧀 {title}</SLbl>
      <Col style={{gap:8}}>{items.map(f=><NumRow key={f.id} label={f.label} value={formes[f.id]} onChange={v=>setForme(f.id,v)}/>)}</Col>
      {total>0&&<div style={{marginTop:10,textAlign:"right",color,fontSize:13,fontWeight:700}}>Sous-total : {total} pcs</div>}
    </Card>
  );

  return(
    <Col>
      {/* Date */}
      <Card>
        <SLbl>📅 Date</SLbl>
        <input type="date" value={date} onChange={e=>hDate(e.target.value)}
          style={{...s.base,width:"100%",boxSizing:"border-box",padding:"10px 12px",fontSize:16}}
          onFocus={s.onFocus} onBlur={s.onBlur}/>
      </Card>

      {/* === BLOC EMPRÉSURAGE === */}
      <BlocEmprésurage
        empresurages={empresurages}
        date={date}
        onAjouter={onAjouterEmp}
        onMoule={onMouleEmp}
      />

      {/* N° de lots */}
      <Card bg={C.mutedBg} bc={C.border}>
        <Row style={{justifyContent:"space-between",marginBottom:10}}>
          <SLbl style={{marginBottom:0}}>🏷 N° de lots</SLbl>
          <span style={{color:C.muted,fontSize:11}}>générés auto · modifiables</span>
        </Row>
        <Col style={{gap:10}}>
          <LotField label="Lactique" color={C.gold}   value={lotL} onChange={setLotL}/>
          <LotField label="Tomme"    color={C.blue}   value={lotT} onChange={setLotT}/>
          <LotField label="Raclette" color={C.purple} value={lotR} onChange={setLotR}/>
        </Col>
        <div style={{marginTop:8,color:C.muted,fontSize:11}}>
          Semaine {getISOWeek(date)} · {fmtDate(getWeekBounds(date).mon.toISOString().slice(0,10))} → {fmtDate(getWeekBounds(date).sun.toISOString().slice(0,10))}
        </div>
      </Card>

      {/* Lait */}
      <Card>
        <SLbl>🥛 Lait transformé (total du jour)</SLbl>
        <Row>
          <input type="number" min={0} value={lait} onChange={e=>setLait(e.target.value)} placeholder="ex. 120"
            style={{...s.base,flex:1,padding:"10px 12px",fontSize:16}}
            onFocus={s.onFocus} onBlur={s.onBlur}/>
          <span style={{color:C.muted,fontSize:15}}>L</span>
        </Row>
      </Card>

      <CatBlock title="Pâte lactique"           items={LACTIQUES}  color={C.gold}   bg={C.goldBg}   total={somL}/>
      <CatBlock title="Pâte pressée — Tomme"    items={TOMMES}     color={C.blue}   bg={C.blueBg}   total={somT}/>
      <CatBlock title="Pâte pressée — Raclette" items={RACLETTES}  color={C.purple} bg={C.purpleBg} total={somR}/>

      {(totalL>0||totalF>0)&&(
        <div style={{background:C.greenBg,border:`1px solid ${C.green}`,borderRadius:10,padding:"12px 16px",display:"flex",justifyContent:"space-around"}}>
          {[[totalL>0,"Lait",`${totalL} L`],[totalF>0,"Formes",totalF],[totalL>0&&totalF>0,"L/forme",(totalL/totalF).toFixed(2)]].filter(([ok])=>ok).map(([,l,v])=>(
            <div key={l} style={{textAlign:"center"}}>
              <div style={{color:C.green,fontWeight:800,fontSize:20}}>{v}</div>
              <div style={{color:C.muted,fontSize:11}}>{l}</div>
            </div>
          ))}
        </div>
      )}

      <Card>
        <SLbl>📝 Observations</SLbl>
        <textarea value={obs} onChange={e=>setObs(e.target.value)} placeholder="Qualité caillé, température ambiante…" rows={3}
          style={{width:"100%",boxSizing:"border-box",padding:"10px 12px",background:C.cardAlt,border:`1.5px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:14,resize:"vertical",outline:"none",fontFamily:"inherit"}}/>
      </Card>

      <button onClick={save}
        style={{padding:"14px",background:flash?C.green:`linear-gradient(135deg,${C.gold},#7a5510)`,border:"none",borderRadius:10,color:"#fff",fontSize:16,fontWeight:700,cursor:"pointer",boxShadow:`0 2px 12px ${C.gold}44`,transition:"all .3s"}}>
        {flash?"✓ Journée enregistrée !":"Enregistrer la journée"}
      </button>
    </Col>
  );
}

// ─── Stock ────────────────────────────────────────────────────────────────────
function Stock({fabrications,ventes}){
  const stock=calcStock(fabrications,ventes);
  const sections=[
    {title:"Pâte lactique",           items:LACTIQUES,  color:C.gold,   bg:C.goldBg},
    {title:"Pâte pressée — Tomme",    items:TOMMES,     color:C.blue,   bg:C.blueBg},
    {title:"Pâte pressée — Raclette", items:RACLETTES,  color:C.purple, bg:C.purpleBg},
    {title:"Crottins aromatisés",      items:AROMATISES, color:C.gold,   bg:C.goldBg,  note:"(débit sur crottins blancs)"},
    {title:"Cœurs confits",            items:CONFITS,    color:C.red,    bg:C.redBg,   note:"(débit sur crottins blancs)"},
  ];
  return(
    <Col>
      <div style={{background:C.greenBg,border:`1px solid ${C.green}`,borderRadius:12,padding:"12px 16px"}}>
        <SLbl color={C.green}>📦 État du stock en temps réel</SLbl>
        <div style={{color:C.green,fontSize:12}}>Stock = fabrications − ventes. Aromatisés et confits débitent les crottins blancs.</div>
      </div>
      {sections.map(({title,items,color,bg,note})=>(
        <Card key={title} bc={color} bg={bg}>
          <SLbl color={color}>{title}{note&&<span style={{color:C.muted,fontWeight:400,fontSize:10,marginLeft:6,textTransform:"none"}}>{note}</span>}</SLbl>
          <Col style={{gap:8}}>
            {items.map(f=>{const qty=stock[f.id]||0;return(
              <Row key={f.id} style={{justifyContent:"space-between"}}>
                <span style={{color:qty>0?C.text:C.muted,fontSize:14}}>{f.label}</span>
                <StockPill qty={qty}/>
              </Row>
            );})}
          </Col>
        </Card>
      ))}
    </Col>
  );
}

// ─── Ventes ───────────────────────────────────────────────────────────────────
function Ventes({clients,ventes,fabrications,stock,onAddClient,onSaveVente}){
  const [mode,setMode]=useState("liste");
  const [clientId,setClientId]=useState(null);
  const [newNom,setNewNom]=useState("");
  const [newType,setNewType]=useState("pro");
  const [lignes,setLignes]=useState([]);
  const [dateVente,setDateVente]=useState(todayISO());
  const [flash,setFlash]=useState(false);
  const [ouvert,setOuvert]=useState(null);
  const s=iStyle(C.gold);

  const ALL_VENDABLES=[
    {groupe:"Pâte lactique",           items:LACTIQUES,  color:C.gold,   bg:C.goldBg},
    {groupe:"Pâte pressée — Tomme",    items:TOMMES,     color:C.blue,   bg:C.blueBg},
    {groupe:"Pâte pressée — Raclette", items:RACLETTES,  color:C.purple, bg:C.purpleBg},
    {groupe:"Crottins aromatisés",      items:AROMATISES, color:C.gold,   bg:C.goldBg},
    {groupe:"Cœurs confits",            items:CONFITS,    color:C.red,    bg:C.redBg},
  ];

  const setQty=(id,val)=>{const q=parseInt(val)||0;setLignes(prev=>{const idx=prev.findIndex(l=>l.produit_id===id);if(q===0)return prev.filter(l=>l.produit_id!==id);if(idx>=0){const n=[...prev];n[idx]={...n[idx],quantite:q};return n;}return[...prev,{produit_id:id,quantite:q}];});};
  const getQty=(id)=>lignes.find(l=>l.produit_id===id)?.quantite||"";
  const cliVentes=(cid)=>ventes.filter(v=>v.client_id===cid).sort((a,b)=>b.date.localeCompare(a.date));

  const saveVente=()=>{
    if(!clientId||lignes.length===0)return;
    const ll=lignes.map(l=>({...l,lots:fifoLots(l.produit_id,l.quantite,fabrications,ventes)}));
    onSaveVente({id:uid(),client_id:clientId,date:dateVente,lignes:ll,saved_at:new Date().toISOString()});
    setFlash(true);
    setTimeout(()=>{setFlash(false);setLignes([]);setMode("liste");},2000);
  };

  if(mode==="saisie_vente"){
    const client=clients.find(c=>c.id===clientId);
    return(
      <Col>
        <button onClick={()=>setMode("liste")} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",textAlign:"left",fontSize:13}}>← Retour</button>
        <Card><SLbl>🧾 Vente — {client?.nom}</SLbl>
          <input type="date" value={dateVente} onChange={e=>setDateVente(e.target.value)}
            style={{...s.base,width:"100%",boxSizing:"border-box",padding:"9px 12px"}} onFocus={s.onFocus} onBlur={s.onBlur}/>
        </Card>
        {ALL_VENDABLES.map(({groupe,items,color,bg})=>(
          <Card key={groupe} bc={color} bg={bg}>
            <SLbl color={color}>{groupe}</SLbl>
            <Col style={{gap:8}}>{items.map(f=>{
              const dispo=stock[f.id]||0,consomme=f.consomme?(stock[f.consomme]||0):null,eff=consomme!==null?consomme:dispo;
              return(<Row key={f.id} style={{justifyContent:"space-between"}}>
                <div style={{flex:1}}>
                  <div style={{color:C.text,fontSize:14}}>{f.label}</div>
                  <div style={{color:eff<=0?C.red:eff<=5?C.gold:C.muted,fontSize:11}}>dispo : {eff} pc{eff>1?"s":""}</div>
                </div>
                <input type="number" min={0} max={eff} value={getQty(f.id)} onChange={e=>setQty(f.id,e.target.value)} placeholder="0"
                  style={{...s.base,width:64,padding:"7px 8px",textAlign:"center"}} onFocus={s.onFocus} onBlur={s.onBlur}/>
                <span style={{color:C.muted,fontSize:12,width:20}}>pc</span>
              </Row>);
            })}</Col>
          </Card>
        ))}
        {lignes.length>0&&(
          <Card bg={C.greenBg} bc={C.green}>
            <SLbl color={C.green}>Récapitulatif</SLbl>
            {lignes.map(l=>{const prev=fifoLots(l.produit_id,l.quantite,fabrications,ventes);return(
              <div key={l.produit_id} style={{marginBottom:10}}>
                <Row style={{justifyContent:"space-between",marginBottom:3}}>
                  <span style={{color:C.text,fontSize:14}}>{lblProd(l.produit_id)}</span>
                  <span style={{color:C.green,fontWeight:700}}>{l.quantite} pc</span>
                </Row>
                <div style={{display:"flex",flexWrap:"wrap",gap:4,paddingLeft:4}}>
                  {prev.map(({lot,quantite:q})=>(
                    <span key={lot} style={{background:C.card,border:`1px solid ${C.green}`,borderRadius:5,padding:"2px 7px",fontSize:11,color:C.green,fontFamily:"monospace"}}>{lot} × {q}</span>
                  ))}
                </div>
              </div>
            );})}
            <div style={{marginTop:6,borderTop:`1px solid ${C.border}`,paddingTop:8,display:"flex",justifyContent:"space-between"}}>
              <span style={{color:C.muted,fontSize:13}}>Total pièces</span>
              <span style={{color:C.green,fontWeight:700}}>{lignes.reduce((s,l)=>s+l.quantite,0)}</span>
            </div>
          </Card>
        )}
        <button onClick={saveVente} disabled={lignes.length===0}
          style={{padding:"14px",background:flash?C.green:lignes.length===0?C.mutedBg:`linear-gradient(135deg,${C.green},#1d5c38)`,border:`1px solid ${lignes.length===0?C.border:C.green}`,borderRadius:10,color:lignes.length===0?C.muted:"#fff",fontSize:16,fontWeight:700,cursor:lignes.length===0?"not-allowed":"pointer",transition:"all .3s"}}>
          {flash?"✓ Vente enregistrée !":"Valider la vente"}
        </button>
      </Col>
    );
  }

  if(mode==="new_client"){
    return(
      <Col>
        <button onClick={()=>setMode("liste")} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",textAlign:"left",fontSize:13}}>← Retour</button>
        <Card><SLbl>👤 Nouveau client</SLbl>
          <Col style={{gap:10}}>
            <div>
              <div style={{color:C.muted,fontSize:12,marginBottom:4}}>Nom</div>
              <input value={newNom} onChange={e=>setNewNom(e.target.value)} placeholder="Nom du client ou établissement"
                style={{...s.base,width:"100%",boxSizing:"border-box",padding:"10px 12px"}} onFocus={s.onFocus} onBlur={s.onBlur}/>
            </div>
            <div>
              <div style={{color:C.muted,fontSize:12,marginBottom:6}}>Type</div>
              <Row style={{gap:10}}>
                {[["pro","Professionnel",C.blue],["particulier","Particulier",C.green]].map(([v,l,col])=>(
                  <button key={v} onClick={()=>setNewType(v)}
                    style={{flex:1,padding:"9px",background:newType===v?col+"22":C.cardAlt,border:`1.5px solid ${newType===v?col:C.border}`,borderRadius:8,color:newType===v?col:C.muted,fontSize:14,cursor:"pointer"}}>
                    {l}
                  </button>
                ))}
              </Row>
            </div>
            <button onClick={()=>{if(!newNom.trim())return;onAddClient({id:uid(),nom:newNom.trim(),type:newType,created_at:new Date().toISOString()});setNewNom("");setNewType("pro");setMode("liste");}}
              style={{padding:"12px",background:`linear-gradient(135deg,${C.gold},#7a5510)`,border:"none",borderRadius:10,color:"#fff",fontSize:15,fontWeight:700,cursor:"pointer"}}>
              Créer le client
            </button>
          </Col>
        </Card>
      </Col>
    );
  }

  return(
    <Col>
      <button onClick={()=>setMode("new_client")}
        style={{padding:"11px",background:`linear-gradient(135deg,${C.gold},#7a5510)`,border:"none",borderRadius:10,color:"#fff",fontSize:15,fontWeight:700,cursor:"pointer"}}>
        + Nouveau client
      </button>
      {clients.length===0&&<div style={{textAlign:"center",padding:"50px 0",color:C.muted}}><div style={{fontSize:40}}>👥</div><div style={{marginTop:10}}>Aucun client encore</div></div>}
      {clients.map(c=>{
        const cv=cliVentes(c.id),isOpen=ouvert===c.id,tot=cv.reduce((s,v)=>s+v.lignes.reduce((ss,l)=>ss+l.quantite,0),0);
        return(
          <div key={c.id} style={{background:C.card,border:`1.5px solid ${isOpen?C.gold:C.border}`,borderRadius:10,overflow:"hidden",boxShadow:C.shadow}}>
            <div onClick={()=>setOuvert(isOpen?null:c.id)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",cursor:"pointer"}}>
              <div>
                <Row style={{gap:8,marginBottom:2}}>
                  <span style={{color:C.text,fontWeight:700,fontSize:15}}>{c.nom}</span>
                  <span style={{background:c.type==="pro"?C.blueBg:C.greenBg,border:`1px solid ${c.type==="pro"?C.blue:C.green}`,borderRadius:5,padding:"1px 7px",color:c.type==="pro"?C.blue:C.green,fontSize:11}}>{c.type==="pro"?"Pro":"Particulier"}</span>
                </Row>
                <div style={{color:C.muted,fontSize:12}}>{cv.length} vente{cv.length>1?"s":""} · {tot} pcs total</div>
              </div>
              <Row style={{gap:8}}>
                <button onClick={e=>{e.stopPropagation();setClientId(c.id);setMode("saisie_vente");}}
                  style={{padding:"7px 12px",background:C.greenBg,border:`1px solid ${C.green}`,borderRadius:8,color:C.green,fontSize:13,cursor:"pointer",fontWeight:700}}>
                  + Vente
                </button>
                <span style={{color:C.gold}}>{isOpen?"▲":"▼"}</span>
              </Row>
            </div>
            {isOpen&&(
              <div style={{borderTop:`1px solid ${C.borderSoft}`,padding:"10px 14px",background:C.cardAlt}}>
                {cv.length===0?<div style={{color:C.muted,fontSize:13}}>Aucune vente</div>
                :cv.map(v=>(
                  <div key={v.id} style={{borderBottom:`1px solid ${C.borderSoft}`,paddingBottom:10,marginBottom:10}}>
                    <div style={{color:C.gold,fontSize:12,fontWeight:700,marginBottom:6}}>{fmtDate(v.date)}</div>
                    {v.lignes.map(l=>(
                      <div key={l.produit_id} style={{marginBottom:8}}>
                        <Row style={{justifyContent:"space-between",marginBottom:3}}>
                          <span style={{color:C.muted,fontSize:13}}>{lblProd(l.produit_id)}</span>
                          <span style={{color:C.text,fontSize:13,fontWeight:600}}>{l.quantite} pc</span>
                        </Row>
                        {(l.lots||[]).length>0&&(
                          <div style={{display:"flex",flexWrap:"wrap",gap:4,paddingLeft:4}}>
                            {l.lots.map(({lot,quantite:q})=>(
                              <span key={lot} style={{background:C.blueBg,border:`1px solid ${C.blue}`,borderRadius:5,padding:"2px 7px",fontSize:11,color:C.blue,fontFamily:"monospace"}}>{lot} × {q}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </Col>
  );
}

// ─── Historique ───────────────────────────────────────────────────────────────
function Historique({fabrications,onDelete,onUpdateLots,empresurages}){
  const [open,setOpen]=useState(null);
  const [editId,setEditId]=useState(null);
  const [editLots,setEditLots]=useState({L:"",T:"",R:""});
  const sorted=[...fabrications].sort((a,b)=>b.date.localeCompare(a.date));

  if(!sorted.length) return(
    <div style={{textAlign:"center",padding:"60px 0",color:C.muted}}>
      <div style={{fontSize:44}}>🧀</div><div style={{marginTop:10}}>Aucune journée enregistrée</div>
    </div>
  );

  const startEdit=(fab)=>{setEditId(fab.id);setEditLots({L:fab.lots?.L||"",T:fab.lots?.T||"",R:fab.lots?.R||""});};

  return(
    <Col>
      {sorted.map(e=>{
        const isOpen=open===e.id,isEditing=editId===e.id;
        const tF=sumFormes(e.formes);
        const lignes=ALL_FROMAGES.filter(f=>e.formes[f.id]>0);
        const empLies=(empresurages||[]).filter(em=>em.moule_le===e.date);

        return(
          <div key={e.id} style={{background:C.card,border:`1.5px solid ${isOpen?C.gold:C.border}`,borderRadius:10,overflow:"hidden",boxShadow:C.shadow}}>
            <div onClick={()=>{setOpen(isOpen?null:e.id);if(isEditing)setEditId(null);}}
              style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",cursor:"pointer"}}>
              <div>
                <div style={{color:C.text,fontWeight:700}}>{fmtDate(e.date)}</div>
                <div style={{color:C.muted,fontSize:12,marginTop:2}}>{e.lait} L · {tF} formes</div>
                <Row style={{gap:6,marginTop:4,flexWrap:"wrap"}}>
                  {e.lots?.L&&<Badge label={e.lots.L} color={C.gold} bg={C.goldBg}/>}
                  {e.lots?.T&&TOMMES.some(f=>e.formes[f.id]>0)&&<Badge label={e.lots.T} color={C.blue} bg={C.blueBg}/>}
                  {e.lots?.R&&e.formes.raclette>0&&<Badge label={e.lots.R} color={C.purple} bg={C.purpleBg}/>}
                </Row>
              </div>
              <span style={{color:C.gold,fontSize:18}}>{isOpen?"▲":"▼"}</span>
            </div>
            {isOpen&&(
              <div style={{borderTop:`1px solid ${C.borderSoft}`,padding:"12px 14px",background:C.cardAlt}}>
                <Col>
                  <Row style={{justifyContent:"space-between"}}>
                    <span style={{color:C.muted,fontSize:14}}>Lait</span>
                    <span style={{color:C.text,fontWeight:600}}>{e.lait} L</span>
                  </Row>
                  {lignes.map(f=>(
                    <Row key={f.id} style={{justifyContent:"space-between"}}>
                      <span style={{color:C.muted,fontSize:14}}>{f.label}</span>
                      <span style={{color:C.text,fontSize:14}}>{e.formes[f.id]} pcs</span>
                    </Row>
                  ))}

                  {/* Emprésurage lié */}
                  {empLies.length>0&&(
                    <div style={{background:C.blueBg,border:`1px solid ${C.blue}`,borderRadius:8,padding:"10px 12px"}}>
                      <div style={{color:C.blue,fontSize:11,fontWeight:700,letterSpacing:"1px",textTransform:"uppercase",marginBottom:6}}>🧪 Caillé utilisé</div>
                      {empLies.map(em=>(
                        <Row key={em.id} style={{justifyContent:"space-between",marginBottom:4}}>
                          <span style={{color:C.textLight,fontSize:13}}>Empresuré le {fmtDate(em.date_emp)} à {em.heure_emp}</span>
                          <span style={{color:C.blue,fontWeight:700,fontSize:13}}>{em.volume} L</span>
                        </Row>
                      ))}
                    </div>
                  )}

                  {/* N° de lots */}
                  <div style={{background:C.card,border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}}>
                    <Row style={{justifyContent:"space-between",marginBottom:12}}>
                      <span style={{color:C.muted,fontSize:11,fontWeight:700,letterSpacing:"1px",textTransform:"uppercase"}}>N° de lots</span>
                      {!isEditing
                        ?<button onClick={()=>startEdit(e)} style={{padding:"5px 14px",background:C.goldBg,border:`1.5px solid ${C.gold}`,borderRadius:7,color:C.gold,fontSize:13,fontWeight:700,cursor:"pointer"}}>✏️ Modifier</button>
                        :<button onClick={()=>setEditId(null)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:6,color:C.muted,fontSize:12,padding:"4px 10px",cursor:"pointer"}}>Annuler</button>
                      }
                    </Row>
                    <Col style={{gap:10}}>
                      {[["L","Lactique",C.gold,C.goldBg],["T","Tomme",C.blue,C.blueBg],["R","Raclette",C.purple,C.purpleBg]].map(([key,lbl,col,bg])=>(
                        <Row key={key}>
                          <span style={{color:col,fontSize:12,fontWeight:700,width:64,flexShrink:0}}>{lbl}</span>
                          {isEditing
                            ?<input value={editLots[key]} onChange={ev=>setEditLots(p=>({...p,[key]:ev.target.value}))}
                                style={{flex:1,padding:"7px 10px",background:bg,border:`1.5px solid ${col}`,borderRadius:7,color:C.text,fontSize:13,fontFamily:"monospace",fontWeight:700,outline:"none"}}/>
                            :<Badge label={e.lots?.[key]||"—"} color={col} bg={bg}/>
                          }
                        </Row>
                      ))}
                    </Col>
                    {isEditing&&(
                      <button onClick={()=>{onUpdateLots(e.id,editLots);setEditId(null);}}
                        style={{marginTop:14,width:"100%",padding:"10px",background:`linear-gradient(135deg,${C.gold},#7a5510)`,border:"none",borderRadius:8,color:"#fff",fontSize:14,fontWeight:700,cursor:"pointer"}}>
                        💾 Enregistrer les modifications
                      </button>
                    )}
                  </div>

                  {e.observations&&(
                    <div style={{background:C.mutedBg,borderRadius:8,padding:"8px 12px",color:C.textLight,fontSize:13,fontStyle:"italic"}}>{e.observations}</div>
                  )}
                  <button onClick={()=>{if(confirm("Supprimer cette journée ?"))onDelete(e.id);}}
                    style={{background:"none",border:`1px solid ${C.red}`,borderRadius:8,color:C.red,padding:"8px",cursor:"pointer",fontSize:13}}>
                    Supprimer
                  </button>
                </Col>
              </div>
            )}
          </div>
        );
      })}
    </Col>
  );
}

// ─── Données — sauvegarde, restauration, export pour statistiques ────────────
function Donnees({ fabrications, ventes, clients, empresurages, onImport }) {
  const [msg, setMsg] = useState(null);

  const telecharger = (filename, content, type="application/json") => {
    const blob = new Blob([content], { type });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── Sauvegarde complète (JSON) ──
  const exporterSauvegarde = () => {
    const data = { fabrications, ventes, clients, empresurages, exported_at:new Date().toISOString() };
    telecharger(`sauvegarde_tracabilite_${todayISO()}.json`, JSON.stringify(data, null, 2));
    setMsg({ type:"ok", text:"Sauvegarde téléchargée." });
  };

  const importerSauvegarde = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data.fabrications || !data.ventes || !data.clients) throw new Error("Format invalide");
        onImport(data);
        setMsg({ type:"ok", text:"Données restaurées avec succès." });
      } catch {
        setMsg({ type:"err", text:"Fichier invalide. Vérifie que c'est bien une sauvegarde de cette application." });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // ── Export CSV — Fabrications (pour Excel) ──
  const csvEscape = (v) => `"${String(v).replace(/"/g,'""')}"`;
  const exporterFabricationsCSV = () => {
    const header = ["Date","Lait (L)","Lot Lactique","Lot Tomme","Lot Raclette", ...ALL_FROMAGES.map(f=>f.label)];
    const rows = [...fabrications].sort((a,b)=>a.date.localeCompare(b.date)).map(f => [
      fmtDate(f.date), f.lait, f.lots?.L||"", f.lots?.T||"", f.lots?.R||"",
      ...ALL_FROMAGES.map(fr => f.formes?.[fr.id]||0),
    ]);
    const csv = [header, ...rows].map(r => r.map(csvEscape).join(";")).join("\n");
    telecharger(`fabrications_${todayISO()}.csv`, "\uFEFF"+csv, "text/csv;charset=utf-8");
    setMsg({ type:"ok", text:"Export fabrications téléchargé (ouvrable dans Excel)." });
  };

  // ── Export CSV — Ventes détaillées par client/produit/lot ──
  const exporterVentesCSV = () => {
    const header = ["Date","Client","Type client","Produit","Quantité","Lots utilisés"];
    const rows = [];
    [...ventes].sort((a,b)=>a.date.localeCompare(b.date)).forEach(v => {
      const client = clients.find(c => c.id === v.client_id);
      (v.lignes||[]).forEach(l => {
        const lotsTxt = (l.lots||[]).map(lo => `${lo.lot}×${lo.quantite}`).join(" / ");
        rows.push([fmtDate(v.date), client?.nom||"?", client?.type||"?", lblProd(l.produit_id), l.quantite, lotsTxt]);
      });
    });
    const csv = [header, ...rows].map(r => r.map(csvEscape).join(";")).join("\n");
    telecharger(`ventes_${todayISO()}.csv`, "\uFEFF"+csv, "text/csv;charset=utf-8");
    setMsg({ type:"ok", text:"Export ventes téléchargé (ouvrable dans Excel)." });
  };

  // ── Stats rapides à l'écran ──
  const totalLait   = fabrications.reduce((s,f)=>s+(f.lait||0),0);
  const totalFormes = fabrications.reduce((s,f)=>s+sumFormes(f.formes),0);
  const totalVentesPcs = ventes.reduce((s,v)=>s+(v.lignes||[]).reduce((ss,l)=>ss+l.quantite,0),0);
  const caParClient = clients.map(c => ({
    nom: c.nom,
    pcs: ventes.filter(v=>v.client_id===c.id).reduce((s,v)=>s+(v.lignes||[]).reduce((ss,l)=>ss+l.quantite,0),0),
  })).filter(c=>c.pcs>0).sort((a,b)=>b.pcs-a.pcs);

  return (
    <Col>
      {msg && (
        <div style={{ background:msg.type==="ok"?C.greenBg:C.redBg, border:`1px solid ${msg.type==="ok"?C.green:C.red}`, borderRadius:8, padding:"10px 14px", color:msg.type==="ok"?C.green:C.red, fontSize:13 }}>
          {msg.text}
        </div>
      )}

      {/* Aperçu stats */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
        {[["Journées",fabrications.length],["Lait total",`${totalLait} L`],["Formes produites",totalFormes],["Pièces vendues",totalVentesPcs]].map(([l,v])=>(
          <div key={l} style={{ background:C.card, border:`1.5px solid ${C.border}`, borderRadius:12, padding:"14px 16px", textAlign:"center", boxShadow:C.shadow }}>
            <div style={{ color:C.gold, fontSize:20, fontWeight:800 }}>{v}</div>
            <div style={{ color:C.muted, fontSize:11, marginTop:4 }}>{l}</div>
          </div>
        ))}
      </div>

      {caParClient.length>0 && (
        <Card>
          <SLbl>🏆 Top clients (pièces vendues)</SLbl>
          <Col style={{ gap:8 }}>
            {caParClient.slice(0,8).map(c => (
              <Row key={c.nom} style={{ justifyContent:"space-between" }}>
                <span style={{ color:C.text, fontSize:14 }}>{c.nom}</span>
                <span style={{ color:C.gold, fontWeight:700, fontSize:14 }}>{c.pcs} pcs</span>
              </Row>
            ))}
          </Col>
        </Card>
      )}

      {/* Export pour Excel / statistiques */}
      <Card bc={C.blue} bg={C.blueBg}>
        <SLbl color={C.blue}>📊 Export pour statistiques (Excel)</SLbl>
        <Col style={{ gap:8 }}>
          <button onClick={exporterFabricationsCSV}
            style={{ padding:"11px", background:C.card, border:`1.5px solid ${C.blue}`, borderRadius:9, color:C.blue, fontSize:14, fontWeight:700, cursor:"pointer" }}>
            ⬇️ Export Fabrications (.csv)
          </button>
          <button onClick={exporterVentesCSV}
            style={{ padding:"11px", background:C.card, border:`1.5px solid ${C.blue}`, borderRadius:9, color:C.blue, fontSize:14, fontWeight:700, cursor:"pointer" }}>
            ⬇️ Export Ventes détaillées (.csv)
          </button>
        </Col>
        <div style={{ marginTop:8, color:C.textLight, fontSize:11 }}>
          Ces fichiers s'ouvrent directement dans Excel ou Google Sheets pour tes propres analyses.
        </div>
      </Card>

      {/* Sauvegarde / restauration */}
      <Card bc={C.gold} bg={C.goldBg}>
        <SLbl>💾 Sauvegarde complète des données</SLbl>
        <div style={{ color:C.textLight, fontSize:12, marginBottom:10 }}>
          Toutes tes données sont stockées uniquement sur cet appareil. Télécharge une sauvegarde régulièrement, surtout avant de vider le cache ou changer de téléphone.
        </div>
        <Col style={{ gap:8 }}>
          <button onClick={exporterSauvegarde}
            style={{ padding:"12px", background:`linear-gradient(135deg,${C.gold},#7a5510)`, border:"none", borderRadius:9, color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer" }}>
            💾 Télécharger une sauvegarde
          </button>
          <label style={{ padding:"12px", background:C.card, border:`1.5px solid ${C.gold}`, borderRadius:9, color:C.gold, fontSize:14, fontWeight:700, cursor:"pointer", textAlign:"center", display:"block" }}>
            📂 Restaurer une sauvegarde
            <input type="file" accept=".json" onChange={importerSauvegarde} style={{ display:"none" }} />
          </label>
        </Col>
      </Card>
    </Col>
  );
}


export default function App(){
  const [fabrications, setFabrications] = useState(()=>ld(K_FAB));
  const [ventes,       setVentes]       = useState(()=>ld(K_VTE));
  const [clients,      setClients]      = useState(()=>ld(K_CLI));
  const [empresurages, setEmpresurages] = useState(()=>ld(K_EMP));
  const [view,         setView]         = useState("fab");

  useEffect(()=>{sv(K_FAB,fabrications);},[fabrications]);
  useEffect(()=>{sv(K_VTE,ventes);},[ventes]);
  useEffect(()=>{sv(K_CLI,clients);},[clients]);
  useEffect(()=>{sv(K_EMP,empresurages);},[empresurages]);

  const stock=calcStock(fabrications,ventes);
  const handleUpdateLots=(fabId,lots)=>setFabrications(p=>p.map(e=>e.id===fabId?{...e,lots:{...e.lots,...lots}}:e));
  const handleAjouterEmp=(emp)=>setEmpresurages(p=>[...p,emp]);
  const handleMouleEmp=(id)=>setEmpresurages(p=>p.map(e=>e.id===id?{...e,moule_le:todayISO()}:e));

  const TABS=[
    {id:"fab",    label:"Fabrication", icon:"🧀"},
    {id:"stock",  label:"Stock",       icon:"📦"},
    {id:"ventes", label:"Ventes",      icon:"🧾"},
    {id:"histo",  label:"Historique",  icon:"📋"},
    {id:"data",   label:"Données",     icon:"💾"},
  ];

  const handleImport = (data) => {
    setFabrications(data.fabrications || []);
    setVentes(data.ventes || []);
    setClients(data.clients || []);
    setEmpresurages(data.empresurages || []);
  };

  return(
    <div style={{minHeight:"100vh",background:C.bg,color:C.text,fontFamily:"'Segoe UI',system-ui,sans-serif",maxWidth:500,margin:"0 auto"}}>
      <div style={{background:C.card,borderBottom:`1.5px solid ${C.border}`,padding:"14px 16px 0",position:"sticky",top:0,zIndex:10,boxShadow:"0 2px 8px rgba(100,80,40,0.08)"}}>
        <div style={{marginBottom:10}}>
          <div style={{fontSize:9,letterSpacing:"2.5px",color:C.gold,textTransform:"uppercase"}}>GAEC De L'Or Blanc</div>
          <div style={{fontSize:17,fontWeight:800,color:C.text}}>Traçabilité Fromages De Chèvre</div>
        </div>
        <div style={{display:"flex"}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setView(t.id)}
              style={{flex:1,padding:"8px 2px",background:"none",border:"none",borderBottom:`2.5px solid ${view===t.id?C.gold:"transparent"}`,color:view===t.id?C.gold:C.muted,fontSize:12,fontWeight:view===t.id?700:400,cursor:"pointer",transition:"color .2s"}}>
              <div>{t.icon}</div><div>{t.label}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{padding:"16px 14px 50px"}}>
        {view==="fab"   &&<Fabrication fabrications={fabrications} onSave={e=>setFabrications(p=>[...p,e])} empresurages={empresurages} onAjouterEmp={handleAjouterEmp} onMouleEmp={handleMouleEmp}/>}
        {view==="stock" &&<Stock fabrications={fabrications} ventes={ventes}/>}
        {view==="ventes"&&<Ventes clients={clients} ventes={ventes} fabrications={fabrications} stock={stock} onAddClient={c=>setClients(p=>[...p,c])} onSaveVente={v=>setVentes(p=>[...p,v])}/>}
        {view==="histo" &&<Historique fabrications={fabrications} onDelete={id=>setFabrications(p=>p.filter(e=>e.id!==id))} onUpdateLots={handleUpdateLots} empresurages={empresurages}/>}
        {view==="data"  &&<Donnees fabrications={fabrications} ventes={ventes} clients={clients} empresurages={empresurages} onImport={handleImport}/>}
      </div>
    </div>
  );
}
