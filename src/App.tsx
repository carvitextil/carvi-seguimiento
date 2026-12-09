import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { Search, Package, CalendarDays, Factory, Plus, ArrowLeft, Check, Clock3, Scissors, Truck, ClipboardCheck, ChevronRight, Sparkles, MapPin, Phone, Instagram, Clock, MessageCircle, Eye, EyeOff, LogOut, User, Lock, Users, Pencil, Trash2, Share2, Copy, X } from "lucide-react";
const carviLogoUrl = "logo.png";






type Status = "En producción" | "En terminación" | "Lista para retirar" | "Entregado";
type Order = {
  code: string; client: string; product: string; quantity: number; width?: string; estimated: string; status: Status;
  deliveredAt?: string | null;
  labelName?: string; entryDate?: string; quality?: string; finishing?: string;
  timeline: { label: string; date: string | null }[];
  notes: string[];
};
type Account = { name: string; password: string };
type ClientProfile = { name: string; phone: string; note: string };
type Session = { name: string; role: "client" | "factory" };
type ClientEntry = { name: string; phone: string; note: string; password: string; hasProfile: boolean; hasAccount: boolean };

const EXAMPLES: Order[] = [
  { code:"ejemplo-1042", client:"Demo", product:"Etiquetas bordadas", quantity:12000, width:"25 mm", estimated:"2026-06-12", status:"En producción", timeline:[{label:"Recepción",date:"2026-05-28"},{label:"En producción",date:"2026-06-02"},{label:"En terminación",date:null},{label:"Listo para retirar",date:null}], notes:["En proceso de bordado","Lote 1 en control de calidad"] },
  { code:"ejemplo-1038", client:"Cliente Ejemplo", product:"Cintas estampadas", quantity:5400, width:"33 mm", estimated:"2026-06-05", status:"En terminación", timeline:[{label:"Recepción",date:"2026-05-22"},{label:"En producción",date:"2026-05-27"},{label:"En terminación",date:"2026-06-03"},{label:"Listo para retirar",date:null}], notes:["En control de calidad","Revisión final de color"] },
  { code:"ejemplo-1035", client:"Demo", product:"Etiquetas tejidas", quantity:8200, width:"20 mm", estimated:"2026-06-03", status:"Lista para retirar", timeline:[{label:"Recepción",date:"2026-05-19"},{label:"En producción",date:"2026-05-24"},{label:"En terminación",date:"2026-05-30"},{label:"Listo para retirar",date:"2026-06-02"}], notes:["Producción finalizada","Listo para retirar en fábrica"] },
  { code:"ejemplo-1045", client:"Cliente Ejemplo", product:"Cintas de algodón", quantity:3100, width:"16 mm", estimated:"2026-06-18", status:"En producción", timeline:[{label:"Recepción",date:"2026-06-01"},{label:"En producción",date:"2026-06-03"},{label:"En terminación",date:null},{label:"Listo para retirar",date:null}], notes:["En proceso de bordado"] },
  { code:"ejemplo-1031", client:"Demo", product:"Etiquetas estampadas", quantity:2600, width:"14 mm", estimated:"2026-06-02", status:"Entregado", timeline:[{label:"Recepción",date:"2026-05-12"},{label:"En producción",date:"2026-05-17"},{label:"En terminación",date:"2026-05-24"},{label:"Listo para retirar",date:"2026-05-28"}], notes:["Entregado al cliente"] },
  { code:"ejemplo-1048", client:"Cliente Ejemplo", product:"Etiquetas bordadas", quantity:9800, width:"40 mm", estimated:"2026-06-20", status:"En producción", timeline:[{label:"Recepción",date:"2026-06-03"},{label:"En producción",date:"2026-06-04"},{label:"En terminación",date:null},{label:"Listo para retirar",date:null}], notes:["Recepción de hilo confirmada","En proceso de bordado"] },
  { code:"ejemplo-1040", client:"Demo", product:"Cintas satinadas", quantity:4300, width:"50 mm", estimated:"2026-06-07", status:"En terminación", timeline:[{label:"Recepción",date:"2026-05-25"},{label:"En producción",date:"2026-05-29"},{label:"En terminación",date:"2026-06-04"},{label:"Listo para retirar",date:null}], notes:["En control de calidad"] },
  { code:"ejemplo-1036", client:"Cliente Ejemplo", product:"Etiquetas termoadhesivas", quantity:15000, width:"66 mm", estimated:"2026-06-06", status:"Lista para retirar", timeline:[{label:"Recepción",date:"2026-05-20"},{label:"En producción",date:"2026-05-25"},{label:"En terminación",date:"2026-05-31"},{label:"Listo para retirar",date:"2026-06-03"}], notes:["Embalaje terminado","Listo para retirar en fábrica"] },
];
const FILTERS: ("Todos" | Status)[] = ["Todos","En producción","En terminación","Lista para retirar","Entregado"];
const QUALITY_OPTIONS = ["Alta definición","Tafeta","Mitad alta mitad tafeta"];
const WIDTH_OPTIONS = ["12 mm","14 mm","16 mm","20 mm","25 mm","33 mm","40 mm","50 mm","66 mm","100 mm"];
const FINISHING_OPTIONS = ["Rollos","Corte recto","Cortado y doblado al medio","Cortado y doblado los extremos","Corte mitria","Corte irregular"];
function labelFor(o: Order){ return (o.labelName || "").trim() || o.product; }
function qualityFor(o: Order){ return (o.quality || "").trim() || "Alta definición"; }
function finishingFor(o: Order){ return (o.finishing || "").trim() || "Rollos"; }
function widthFor(o: Order){ return (o.width || "").trim() || ""; }
function deliveredDateFor(o: Order){ return o.deliveredAt || o.timeline?.[3]?.date || null; }
function daysBetween(a: string, b: string){
  const [ay,am,ad]=a.split("-").map(Number); const [by,bm,bd]=b.split("-").map(Number);
  return Math.floor((Date.UTC(by,bm-1,bd)-Date.UTC(ay,am-1,ad))/86400000);
}
function daysLeftDelivered(o: Order){
  const d = deliveredDateFor(o); if(!d) return null;
  return 5 - daysBetween(d, todayISO());
}
function isExpiredDelivered(o: Order){
  if(o.status!=="Entregado") return false;
  const left = daysLeftDelivered(o);
  return left !== null && left <= 0;
}
function deliveredLabel(o: Order){
  const d = deliveredDateFor(o); if(!d) return "Entregado";
  const left = daysLeftDelivered(o);
  if(left === null) return `Entregado el ${fmtDate(d)}`;
  return `Entregado el ${fmtDate(d)} - Se elimina en ${left} día${left!==1?"s":""}`;
}
function entryFor(o: Order){ return o.entryDate || o.timeline?.[0]?.date || o.estimated; }
const STATUSES: Status[] = ["En producción","En terminación","Lista para retirar","Entregado"];
const WHATSAPP_URL = "https://wa.me/5491141657810";
const WHATSAPP_SHARE_NO_NUMBER = "https://wa.me/?text=";
function appLink(){
  if (typeof window === "undefined" || !window.location?.href || window.location.href === "about:blank") return "";
  const href = window.location.href;
  const lower = href.toLowerCase();
  if (lower.startsWith("file:") || lower.includes("draft") || lower.includes("file_fallback")) return "";
  return href;
}
function isLinkUnpublished(){
  if (typeof window === "undefined" || !window.location?.href) return true;
  return appLink() === "";
}
function normalizeWhatsAppNumber(phone: string){
  let digits = (phone || "").replace(/\D/g, "");
  while (digits.startsWith("00")) digits = digits.slice(2);
  while (digits.startsWith("0")) digits = digits.slice(1);
  if (!digits) return "";
  if (digits.startsWith("549")) return digits;
  if (digits.startsWith("54")) return `549${digits.slice(2)}`;
  if (digits.startsWith("9") && digits.length >= 11) return `54${digits}`;
  if (digits.startsWith("15") && digits.length >= 10) return `549${digits.slice(2)}`;
  return `549${digits}`;
}
const WHATSAPP_NUMBER = "11 4165-7810";
const FACTORY_PASSWORD = "carvi2026";


async function callApi(action: string, args: any): Promise<any> {
  const key = "carvi_" + (args?.collection || "pedidos");
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } };
  const writeLocal = (arr: any[]) => { try { localStorage.setItem(key, JSON.stringify(arr)); } catch {} };
  const toRecords = (arr: any[]) => ({ records: arr.map((v: any, i: number) => ({ id: v.__id || String(i), value: v })) });
  // Si Supabase esta configurado, usarlo como fuente de verdad
  if (isSupabaseConfigured && supabase) {
    try {
      const collection = args?.collection || "pedidos";
      if (action === "records.list") {
        const { data, error } = await supabase.from("carvi_records").select("*").eq("collection", collection).order("created_at", { ascending: true });
        if (error) throw error;
        return { records: (data || []).map((r: any) => ({ id: r.id, value: r.value })) };
      }
      if (action === "records.create") {
        const id = args.idempotency_key || (Date.now() + "-" + Math.random().toString(36).slice(2));
        const { error } = await supabase.from("carvi_records").upsert({ id, collection, value: args.value }, { onConflict: "id" });
        if (error) throw error;
        return { ok: true };
      }
      if (action === "records.replace") {
        const { error } = await supabase.from("carvi_records").upsert({ id: args.id, collection, value: args.value }, { onConflict: "id" });
        if (error) throw error;
        return { ok: true };
      }
      if (action === "records.delete") {
        const { error } = await supabase.from("carvi_records").delete().eq("id", args.id);
        if (error) throw error;
        return { ok: true };
      }
      return {};
    } catch (e) {
      // Fallback silencioso a localStorage si Supabase falla (sin internet, sin llave, tabla sin permiso)
      console.warn("Supabase fallo, usando datos locales", e);
    }
  }
  // Fallback local
  if (action === "records.list") return toRecords(readLocal());
  if (action === "records.create") {
    const arr = readLocal(); const v = { ...args.value, __id: args.idempotency_key || (Date.now() + "-" + Math.random()) };
    arr.push(v); writeLocal(arr); return { ok: true };
  }
  if (action === "records.replace") {
    const arr = readLocal(); let found = false;
    const next = arr.map((v: any) => { if (v.__id === args.id) { found = true; return { ...args.value, __id: args.id }; } return v; });
    if (!found) next.push({ ...args.value, __id: args.id });
    writeLocal(next); return { ok: true };
  }
  if (action === "records.delete") {
    const arr = readLocal().filter((v: any) => v.__id !== args.id);
    writeLocal(arr); return { ok: true };
  }
  return {};
}
function fmtDate(d:string){ if(!d) return "—"; const [y,m,day]=d.split("-").map(Number); return new Intl.DateTimeFormat("es-AR",{day:"numeric",month:"long",year:"numeric"}).format(new Date(y,m-1,day)); }
function shortDate(d:string){ if(!d) return "—"; const [y,m,day]=d.split("-").map(Number); return new Intl.DateTimeFormat("es-AR",{day:"numeric",month:"short"}).format(new Date(y,m-1,day)); }
function fmtMeters(q:number){ return `${q.toLocaleString("es-AR")} m`; }
function statusStyle(s:Status){
  if(s==="En producción") return {chip:"bg-cyan-50 text-cyan-800 border-cyan-200", bar:"#00B4D8", dot:"#00B4D8"};
  if(s==="En terminación") return {chip:"bg-violet-50 text-[#2B1A5E] border-violet-200", bar:"#2B1A5E", dot:"#2B1A5E"};
  if(s==="Lista para retirar") return {chip:"bg-emerald-50 text-emerald-700 border-emerald-200", bar:"#059669", dot:"#059669"};
  return {chip:"bg-zinc-100 text-zinc-600 border-zinc-200", bar:"#94A3B8", dot:"#94A3B8"};
}
function progress(s:Status){ return s==="En producción"?52 : s==="En terminación"?78 : 100; }
function todayISO(){ return new Date().toISOString().slice(0,10); }
function addBusinessDays(iso:string, days:number){
  if(!iso) return "";
  const [y,m,d]=iso.split("-").map(Number);
  if(!y||!m||!d) return "";
  const date=new Date(y,m-1,d);
  let remaining=days;
  while(remaining>0){
    date.setDate(date.getDate()+1);
    const dow=date.getDay();
    if(dow!==0 && dow!==6) remaining-=1;
  }
  const yy=date.getFullYear(); const mm=String(date.getMonth()+1).padStart(2,"0"); const dd=String(date.getDate()).padStart(2,"0");
  return `${yy}-${mm}-${dd}`;
}
function norm(s:string){ return s.trim().toLowerCase(); }
function isoToDMY(iso:string){
  if(!iso) return "";
  const [y,m,d]=iso.split("-");
  if(!y||!m||!d) return "";
  return `${d}/${m}/${y}`;
}
function dmyToISO(text:string){
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(!m) return null;
  const d=Number(m[1]); const mo=Number(m[2]); const y=Number(m[3]);
  const dt=new Date(y,mo-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d) return null;
  return `${y}-${String(mo).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

function whatsappUrlFor(order: Order){
  const message = order.status === "Lista para retirar"
    ? `Hola, mi pedido ${labelFor(order)} ya está listo para retirar. ¿Cuándo puedo pasar por Ortiz de Rosas 1659, Morón? ¡Gracias!`
    : `Hola, consulto por mi pedido ${labelFor(order)} - ${order.client} - Estado: ${order.status}`;
  return `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`;
}

function shareMessageFor(c: { name: string; password: string }) {
  const link = appLink();
  const linkLine = link ? link : "Link todavía no publicado";
  return `Hola ${c.name}, ya podés seguir tu producción en la app.\nIngresá con:\nNombre del cliente: ${c.name}\nContraseña: ${c.password}\nLink: ${linkLine}`;
}

function whatsappShareUrlFor(c: { name: string; password: string; phone: string }) {
  const digits = normalizeWhatsAppNumber(c.phone);
  const text = encodeURIComponent(shareMessageFor(c));
  return digits ? `https://wa.me/${digits}?text=${text}` : `${WHATSAPP_SHARE_NO_NUMBER}${text}`;
}

function CarviLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src={carviLogoUrl}
      alt="CARVI TEXTIL S R L"
      className={className}
      style={{ display: "block", objectFit: "contain", backgroundColor: "transparent", filter: "none" }}
    />
  );
}

function ChoiceGroup({ label, options, value, onChange, required = false }: { label: string; options: string[]; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <fieldset className="block min-w-0">
      <legend className="text-sm font-bold">{label}{required ? " *" : ""}</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 grid gap-2">
        {options.map((opt) => {
          const selected = value === opt;
          return (
            <button key={opt} type="button" role="radio" aria-checked={selected} onClick={() => onChange(opt)} className={`min-h-[48px] w-full rounded-xl border-2 px-3 py-3 text-left text-[15px] font-bold flex items-center justify-between gap-2 ${selected ? "bg-[#2B1A5E] text-white border-[#2B1A5E]" : "bg-white text-[var(--ink)] border-[var(--line)]"}`}>
              <span className="min-w-0 [overflow-wrap:anywhere]">{opt}</span>
              <span className={`shrink-0 grid h-6 w-6 place-items-center rounded-full border-2 ${selected ? "bg-white text-[#2B1A5E] border-white" : "border-slate-300 text-transparent"}`} aria-hidden="true"><Check size={16} strokeWidth={3} /></span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function WidthGroup({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="block min-w-0">
      <legend className="text-sm font-bold">{label} *</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-5 gap-1.5 sm:gap-2">
        {options.map((opt) => {
          const selected = value === opt;
          return (
            <button key={opt} type="button" role="radio" aria-checked={selected} onClick={() => onChange(opt)} className={`min-h-[52px] w-full rounded-xl border-2 px-1 py-2 text-center text-[12px] leading-tight font-bold flex flex-col items-center justify-center gap-0.5 [overflow-wrap:anywhere] ${selected ? "bg-[#2B1A5E] text-white border-[#2B1A5E]" : "bg-white text-[var(--ink)] border-[var(--line)]"}`}>
              <span aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded-full ${selected ? "text-white" : "text-transparent"}`}><Check size={13} strokeWidth={3} /></span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(isoToDMY(value));
  const prevDigits = useRef(isoToDMY(value).replace(/\D/g, ""));
  useEffect(() => {
    const expected = isoToDMY(value);
    if (value && expected !== text) { setText(expected); prevDigits.current = expected.replace(/\D/g, ""); }
    if (!value && text) { setText(""); prevDigits.current = ""; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className="block min-w-0">
      <span className="text-sm font-bold">{label} *</span>
      <input
        type="text" inputMode="numeric" value={text} placeholder="DD/MM/AAAA" maxLength={10}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
          const deleting = digits.length < prevDigits.current.length;
          prevDigits.current = digits;
          let formatted = digits;
          if (digits.length > 4) formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
          else if (digits.length > 2) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
          else if (digits.length === 2 && !deleting) formatted = `${digits}/`;
          if (digits.length === 4 && !deleting) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}/`;
          setText(formatted);
          if (digits.length === 0) onChange("");
          else if (digits.length === 8) {
            const iso = dmyToISO(formatted);
            if (iso) onChange(iso);
          }
        }}
        className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3 text-[16px]"
        aria-label={`${label} en formato DD/MM/AAAA`}
      />
    </label>
  );
}

function ContactList({ dark = false }: { dark?: boolean }) {
  const label = dark ? "text-white/65" : "text-[var(--muted)]";
  const value = dark ? "text-white" : "text-[var(--ink)]";
  return (
    <ul className="space-y-2.5 text-sm">
      <li className="flex items-start gap-2.5"><MapPin size={17} className="mt-0.5 shrink-0 text-[#00B4D8]" /><span><span className={`block text-xs font-bold uppercase tracking-wide ${label}`}>Dirección</span><span className={value}>Ortiz de Rosas 1659, Morón</span></span></li>
      <li className="flex items-start gap-2.5"><Clock size={17} className="mt-0.5 shrink-0 text-[#00B4D8]" /><span><span className={`block text-xs font-bold uppercase tracking-wide ${label}`}>Horario</span><span className={value}>Lunes a viernes de 8 a 18 hs</span></span></li>
      <li className="flex items-start gap-2.5"><Phone size={17} className="mt-0.5 shrink-0 text-[#00B4D8]" /><span><span className={`block text-xs font-bold uppercase tracking-wide ${label}`}>WhatsApp</span><a href={WHATSAPP_URL} target="_blank" rel="noopener" className={`${value} font-semibold underline decoration-[#00B4D8] underline-offset-2`}>11 4165-7810</a></span></li>
      <li className="flex items-start gap-2.5"><Instagram size={17} className="mt-0.5 shrink-0 text-[#00B4D8]" /><span><span className={`block text-xs font-bold uppercase tracking-wide ${label}`}>Instagram</span><span className={value}>@carvitextil</span></span></li>
    </ul>
  );
}

export default function App(){
  const [session,setSession]=useState<Session|null>(null);
  const [authName,setAuthName]=useState("");
  const [authPass,setAuthPass]=useState("");
  const [showAuthPass,setShowAuthPass]=useState(false);
  const [authError,setAuthError]=useState<string|null>(null);
  const [authMessage,setAuthMessage]=useState<string|null>(null);
  const [showFactoryLogin,setShowFactoryLogin]=useState(false);
  const [factoryPass,setFactoryPass]=useState("");
  const [showFactoryPass,setShowFactoryPass]=useState(false);
  const [factoryError,setFactoryError]=useState<string|null>(null);

  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState<(typeof FILTERS)[number]>("Todos");
  const [clientFilter,setClientFilter]=useState<string>("Todos");
  const [selected,setSelected]=useState<string|null>(null);
  const [showForm,setShowForm]=useState(false);
  const [showWelcome,setShowWelcome]=useState(true);
  const [savedRecords,setSavedRecords]=useState<{id:string;value:Order}[]>([]);
  const [savedAccounts,setSavedAccounts]=useState<{id:string;value:Account}[]>([]);
  const [savedClients,setSavedClients]=useState<{id:string;value:ClientProfile}[]>([]);
  const [loadError,setLoadError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<string|null>(null);
  const [showDelivered,setShowDelivered]=useState(false);
  const [form,setForm]=useState({client:"",labelName:"",entryDate:todayISO(),quality:"",quantity:"",width:"",finishing:"",estimated:addBusinessDays(todayISO(),30),status:"En producción" as Status,note:""});
  const [note,setNote]=useState("");
  const [formError,setFormError]=useState<string|null>(null);

  const [factoryView,setFactoryView]=useState<"clientes"|"pedidos">("clientes");
  const [selectedClient,setSelectedClient]=useState<string|null>(null);
  const [showClientForm,setShowClientForm]=useState(false);
  const [editingClient,setEditingClient]=useState<string|null>(null);
  const [clientForm,setClientForm]=useState({name:"",phone:"",note:"",password:""});
  const [clientFormError,setClientFormError]=useState<string|null>(null);
  const [showClientPass,setShowClientPass]=useState(false);
  const [clientToDelete,setClientToDelete]=useState<string|null>(null);
  const [shareAccess,setShareAccess]=useState<{name:string;password:string;phone:string}|null>(null);
  const [copied,setCopied]=useState(false);
  const shareMessageRef = useRef<HTMLTextAreaElement>(null);
  const [hiddenClients,setHiddenClients]=useState<string[]>([]);
  const [orderToDelete,setOrderToDelete]=useState<string|null>(null);
  const [deletedOrderCodes,setDeletedOrderCodes]=useState<string[]>([]);
  const [editingOrder,setEditingOrder]=useState<string|null>(null);
  const [editForm,setEditForm]=useState({labelName:"",entryDate:todayISO(),quality:"Alta definición",quantity:"",width:"",finishing:"Rollos",estimated:"",status:"En producción" as Status,notes:""});

  const factory = session?.role === "factory";

  async function reloadRecords(){
    const data = await callApi("records.list", {collection:"pedidos"});
    const recs = (data?.records ?? []) as {id:string;value:Order}[];
    setSavedRecords(recs.filter(r=>r?.value && typeof r.value.code==="string"));
  }
  async function reloadAccounts(){
    const data = await callApi("records.list", {collection:"cuentas"});
    const recs = (data?.records ?? []) as {id:string;value:Account}[];
    setSavedAccounts(recs.filter(r=>r?.value && typeof r.value.name==="string" && typeof r.value.password==="string"));
  }
  async function reloadClients(){
    const data = await callApi("records.list", {collection:"clientes"});
    const recs = (data?.records ?? []) as {id:string;value:ClientProfile}[];
    setSavedClients(recs.filter(r=>r?.value && typeof r.value.name==="string"));
  }
  async function createRow(row: Order){
    const key = `pedido-${row.code}-${todayISO()}`;
    await callApi("records.create", {collection:"pedidos", value: row, idempotency_key: key});
  }
  useEffect(()=>{ 
    reloadRecords().catch(()=>{ setLoadError(null); });
    reloadAccounts().catch(()=>{});
    reloadClients().catch(()=>{});
  },[]);
  useEffect(()=>{
    if(showForm){
      const el = document.getElementById("nuevo-pedido");
      if(el) el.scrollIntoView({ behavior:"smooth", block:"start" });
    }
  },[showForm, selectedClient, factoryView]);

  const allAccounts = useMemo(()=>{
    const map = new Map<string, Account>();
    savedAccounts.forEach(r=>map.set(norm(r.value.name), { name: r.value.name, password: r.value.password }));
    return [...map.values()];
  },[savedAccounts]);

  const clients = useMemo<ClientEntry[]>(()=>{
    const map = new Map<string, ClientEntry>();
    savedClients.forEach(r=>{
      const key = norm(r.value.name);
      if(hiddenClients.includes(key)) return;
      const prev = map.get(key);
      map.set(key, { name: r.value.name, phone: r.value.phone || "", note: r.value.note || "", password: prev?.password || "", hasProfile:true, hasAccount: prev?.hasAccount || false });
    });
    savedAccounts.forEach(r=>{
      const key = norm(r.value.name);
      if(hiddenClients.includes(key)) return;
      const prev = map.get(key);
      map.set(key, { name: prev?.name || r.value.name, phone: prev?.phone || "", note: prev?.note || "", password: r.value.password, hasProfile: prev?.hasProfile || false, hasAccount:true });
    });
    return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,"es"));
  },[savedClients, savedAccounts, hiddenClients]);

  const orders = useMemo(()=>{
    const byCode = new Map<string, Order>();
    EXAMPLES.forEach(o=>byCode.set(o.code,o));
    savedRecords.forEach(r=>byCode.set(r.value.code, r.value));
    return [...byCode.values()].filter(o=>!deletedOrderCodes.includes(o.code) && !isExpiredDelivered(o)).sort((a,b)=>b.code.localeCompare(a.code));
  },[savedRecords, deletedOrderCodes]);

  const visibleOrders = useMemo(()=>{
    if(!session) return [];
    if(session.role==="factory") return orders;
    return orders.filter(o=>norm(o.client)===norm(session.name));
  },[orders, session]);

  const clientNames = useMemo(()=>{
    const set = new Set<string>();
    clients.forEach(c=>set.add(c.name));
    orders.forEach(o=>set.add(o.client));
    return [...set].sort((a,b)=>a.localeCompare(b,"es"));
  },[clients, orders]);

  const filtered = useMemo(()=>{
    const q=query.trim().toLowerCase();
    return visibleOrders.filter(o=>{
      const okFilter = factory && showDelivered ? true : filter==="Todos" || o.status===filter;
      const okDelivered = !factory ? true : showDelivered ? o.status==="Entregado" : o.status!=="Entregado";
      const okClient = !factory || clientFilter==="Todos" || norm(o.client)===norm(clientFilter);
      const okQuery = !q || o.client.toLowerCase().includes(q) || o.product.toLowerCase().includes(q) || labelFor(o).toLowerCase().includes(q);
      return okFilter && okQuery && okClient && okDelivered;
    });
  },[visibleOrders,query,filter,clientFilter,factory,showDelivered]);

  const active = visibleOrders.find(o=>o.code===selected) ?? null;
  const counts = useMemo(()=>({ all:visibleOrders.length, prod:visibleOrders.filter(o=>o.status==="En producción").length, term:visibleOrders.filter(o=>o.status==="En terminación").length, listo:visibleOrders.filter(o=>o.status==="Listo para retirar").length }),[visibleOrders]);

  const selectedClientEntry = selectedClient ? clients.find(c=>norm(c.name)===norm(selectedClient)) ?? null : null;
  const selectedClientOrders = useMemo(()=> visibleOrders.filter(o=>selectedClient && norm(o.client)===norm(selectedClient) && (!factory ? true : showDelivered ? o.status==="Entregado" : o.status!=="Entregado")),[visibleOrders, selectedClient, factory, showDelivered]);
  const selectedClientStats = useMemo(()=>{
    const activeList = selectedClientOrders.filter(o=>o.status!=="Entregado");
    return { active: activeList.length, total: selectedClientOrders.length, meters: selectedClientOrders.reduce((s,o)=>s+o.quantity,0) };
  },[selectedClientOrders]);

  function clientStats(name:string){
    const list = orders.filter(o=>norm(o.client)===norm(name));
    return { active: list.filter(o=>o.status!=="Entregado").length, total: list.length, meters: list.reduce((s,o)=>s+o.quantity,0) };
  }

  function handleLogout(){
    setSession(null); setSelected(null); setQuery(""); setFilter("Todos"); setClientFilter("Todos"); setShowForm(false); setShowDelivered(false); setResult(null);
    setAuthName(""); setAuthPass(""); setAuthError(null); setAuthMessage(null); setShowFactoryLogin(false); setFactoryPass(""); setFactoryError(null);
    setFactoryView("clientes"); setSelectedClient(null); setShowClientForm(false); setEditingClient(null); setClientToDelete(null); setOrderToDelete(null); setEditingOrder(null);
  }

  async function handleLogin(e: React.FormEvent){
    e.preventDefault(); setAuthError(null); setAuthMessage(null);
    const name = authName.trim();
    if(!name || !authPass){ setAuthError("Nombre o contraseña incorrectos. Pedile a la fábrica que te reenvíe tu acceso con Compartir acceso."); return; }
    // No confiar en la lista en memoria: releer las cuentas guardadas justo al ingresar,
    // así una cuenta creada en Modo Fábrica funciona aunque la página se haya recargado.
    let freshAccounts: Account[] = allAccounts;
    try{
      const data = await callApi("records.list", {collection:"cuentas"});
      const recs = (data?.records ?? []) as {id:string;value:Account}[];
      const valid = recs.filter(r=>r?.value && typeof r.value.name==="string" && typeof r.value.password==="string");
      setSavedAccounts(valid);
      const map = new Map<string, Account>();
      valid.forEach(r=>map.set(norm(r.value.name), { name: r.value.name, password: r.value.password }));
      freshAccounts = [...map.values()];
    }catch(_err){ /* si no se puede releer, usar la lista ya cargada */ }
    const found = freshAccounts.find(a=>norm(a.name)===norm(name) && a.password===authPass);
    if(!found){ setAuthError("Nombre o contraseña incorrectos. Pedile a la fábrica que te reenvíe tu acceso con Compartir acceso."); return; }
    setSession({ name: found.name, role: "client" });
    setAuthPass(""); setQuery(""); setFilter("Todos"); setSelected(null);
  }

  function handleFactoryLogin(e: React.FormEvent){
    e.preventDefault(); setFactoryError(null);
    if(factoryPass !== FACTORY_PASSWORD){ setFactoryError("Contraseña de fábrica incorrecta."); return; }
    setSession({ name: "Fábrica", role: "factory" });
    setFactoryPass(""); setShowFactoryLogin(false); setQuery(""); setFilter("Todos"); setSelected(null);
    setFactoryView("clientes"); setSelectedClient(null);
  }

  async function persistOrder(updated: Order){
    setBusy(true); setResult(null);
    try{
      const existing = savedRecords.find(r=>r.value.code===updated.code);
      if(existing) await callApi("records.replace", {collection:"pedidos", id: existing.id, value: updated});
      else await createRow(updated);
      await reloadRecords();
      setResult("Cambios guardados.");
    }catch(e){ setResult(`No se pudo guardar: ${e instanceof Error?e.message:String(e)}`); }
    setBusy(false);
  }
  async function changeStatusForOrder(order: Order, next: Status){
    const deliveredAt = next==="Entregado" ? (order.deliveredAt || todayISO()) : null;
    const timeline = order.timeline.map((t,i)=>{
      const stepStatus: Status[] = ["En producción","En terminación","Lista para retirar"];
      const idx = stepStatus.indexOf(next);
      if(i===0) return t;
      if(next==="Entregado") return {...t, date: t.date ?? todayISO()};
      if(i-1 <= idx && !t.date) return {...t, date: todayISO()};
      return t;
    });
    await persistOrder({...order, status: next, timeline, deliveredAt});
  }
  async function changeStatus(next: Status){
    if(!active) return;
    await changeStatusForOrder(active, next);
  }
  async function addNote(){
    if(!active || !note.trim()) return;
    await persistOrder({...active, notes:[...active.notes, note.trim()]});
    setNote("");
  }

  async function submitOrder(e: React.FormEvent){
    e.preventDefault(); setFormError(null); setResult(null);
    const labelName = form.labelName.trim();
    const resolvedQuality = form.quality;
    const resolvedFinishing = form.finishing;
    if(!form.client.trim()){ setFormError("Completá el nombre del cliente."); return; }
    if(!labelName){ setFormError("Completá el nombre de la etiqueta."); return; }
    if(!form.entryDate){ setFormError("Completá la fecha de ingreso."); return; }
    if(!resolvedQuality){ setFormError("Elegí una opción para la calidad."); return; }
    if(!form.quantity){ setFormError("Completá la cantidad de metros."); return; }
    if(!form.width){ setFormError("Elegí un ancho."); return; }
    if(!resolvedFinishing){ setFormError("Elegí una opción para el tipo de terminación."); return; }
    if(!form.estimated){ setFormError("Completá la fecha estimada de entrega."); return; }
    const qty = Number(form.quantity); if(!Number.isFinite(qty) || qty<=0){ setFormError("Los metros deben ser mayores a 0."); return; }
    const code = `pedido-${Date.now()}-${Math.floor(Math.random()*100000)}`;
    const clientName = form.client.trim() || (factory && factoryView==="clientes" && selectedClient ? selectedClient : "");
    const fromClientView = factory && factoryView==="clientes" && !!selectedClient;
    const entryDate = form.entryDate;
    const reached = form.status==="En producción" ? 1 : form.status==="En terminación" ? 2 : 3;
    const row: Order = { code, client:clientName, product:labelName, labelName, entryDate, quality:resolvedQuality, finishing:resolvedFinishing, quantity:qty, width:form.width, estimated:form.estimated, status:form.status, deliveredAt: form.status==="Entregado" ? todayISO() : null, timeline:[{label:"Recepción",date:entryDate},{label:"En producción",date:reached>=1?entryDate:null},{label:"En terminación",date:reached>=2?entryDate:null},{label:"Lista para retirar",date:reached>=3?entryDate:null}], notes: form.note.trim() ? [form.note.trim()] : ["Pedido recibido en fábrica"] };
    const clientExistsBefore = clients.some(c=>norm(c.name)===norm(clientName));
    setBusy(true); let saved=0; let error:string|null=null;
    try{ await createRow(row); saved=1; }catch(err){ error=err instanceof Error?err.message:String(err); }
    let reloadError:string|null=null;
    try{ await reloadRecords(); }catch(err){ reloadError=err instanceof Error?err.message:String(err); }
    if(!error && !clientExistsBefore){
      try{
        const profile: ClientProfile = { name: clientName, phone:"", note:"" };
        await callApi("records.create", {collection:"clientes", value: profile, idempotency_key:`cliente-${norm(clientName)}-${Date.now()}-${Math.floor(Math.random()*100000)}`});
        await reloadClients().catch(()=>{});
      }catch(_e){ /* el pedido ya quedó guardado; la ficha se puede crear desde Clientes */ }
      setHiddenClients(prev=>prev.filter(n=>n!==norm(clientName)));
    }
    setResult(error ? `No se pudo guardar. Guardados: ${saved} de 1. ${error}` : reloadError ? `Pedido creado, pero no se pudo actualizar la lista: ${reloadError}` : `Pedido creado para ${clientName} — ${labelName}.`);
    setBusy(false);
    if(!error){
      setForm({client:"",labelName:"",entryDate:todayISO(),quality:"",quantity:"",width:"",finishing:"",estimated:addBusinessDays(todayISO(),30),status:"En producción" as Status,note:""});
      setShowForm(false);
      if(fromClientView){
        setSelected(null);
      } else {
        setSelected(code); setFilter("Todos"); setQuery("");
      }
    }
  }

  function openClientFormForCreate(){
    setEditingClient(null); setClientForm({name:"",phone:"",note:"",password:""}); setClientFormError(null); setShowClientForm(true); setClientToDelete(null); setShowClientPass(false);
  }
  function openClientFormForEdit(c: ClientEntry){
    setEditingClient(c.name); setClientForm({name:c.name, phone:c.phone, note:c.note, password:c.password}); setClientFormError(null); setShowClientForm(true); setClientToDelete(null); setShowClientPass(false);
  }
  function openNewOrderForClient(name:string){
    setFactoryView("clientes");
    setSelectedClient(name);
    setSelected(null); setEditingOrder(null); setOrderToDelete(null);
    setForm({client:name, labelName:"", entryDate:todayISO(), quality:"", quantity:"", width:"", finishing:"", estimated:addBusinessDays(todayISO(),30), status:"En producción" as Status, note:""});
    setFormError(null); setResult(null); setShowForm(true);
  }

  async function handleSaveClient(e: React.FormEvent){
    e.preventDefault(); setClientFormError(null); setResult(null);
    const name = clientForm.name.trim();
    if(!name){ setClientFormError("Completá el nombre del cliente."); return; }
    const isEdit = !!editingClient;
    if(isEdit){
      if(!clientForm.password){ setClientFormError("Completá la contraseña del cliente."); return; }
      if(clientForm.password.length < 4){ setClientFormError("La contraseña debe tener al menos 4 caracteres."); return; }
      setBusy(true);
      try{
        const profile: ClientProfile = { name, phone: clientForm.phone.trim(), note: clientForm.note.trim() };
        const existingProfile = savedClients.find(r=>norm(r.value.name)===norm(name));
        if(existingProfile) await callApi("records.replace", {collection:"clientes", id: existingProfile.id, value: profile});
        else await callApi("records.create", {collection:"clientes", value: profile, idempotency_key:`cliente-${norm(name)}-${Date.now()}-${Math.floor(Math.random()*100000)}`});
        if(clientForm.password){
          const account: Account = { name, password: clientForm.password };
          const existingAccount = savedAccounts.find(r=>norm(r.value.name)===norm(name));
          if(existingAccount) await callApi("records.replace", {collection:"cuentas", id: existingAccount.id, value: account});
          else await callApi("records.create", {collection:"cuentas", value: account, idempotency_key:`cuenta-${norm(name)}-${Date.now()}-${Math.floor(Math.random()*100000)}`});
        }
        setHiddenClients(prev=>prev.filter(n=>n!==norm(name)));
        await reloadClients().catch(()=>{});
        await reloadAccounts().catch(()=>{});
        setResult(`Cliente ${name} actualizado.`);
        setShowClientForm(false); setEditingClient(null);
        setClientForm({name:"",phone:"",note:"",password:""});
      }catch(err){ setClientFormError(`No se pudo guardar el cliente: ${err instanceof Error?err.message:String(err)}`); }
      setBusy(false);
      return;
    }
    if(!clientForm.password){ setClientFormError("Elegí una contraseña para que el cliente pueda loguearse con su nombre."); return; }
    if(clientForm.password.length < 4){ setClientFormError("La contraseña debe tener al menos 4 caracteres."); return; }
    if(clients.some(c=>norm(c.name)===norm(name))){ setClientFormError("Ya existe un cliente con ese nombre."); return; }
    setBusy(true);
    const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random()*100000)}`;
    const rows: {collection:string; value:unknown; key:string}[] = [
      { collection:"clientes", value:{ name, phone: clientForm.phone.trim(), note: clientForm.note.trim() } as ClientProfile, key:`cliente-${norm(name)}-${uniqueSuffix}` },
      { collection:"cuentas", value:{ name, password: clientForm.password } as Account, key:`cuenta-${norm(name)}-${uniqueSuffix}` },
    ];
    let saved = 0; let error: string | null = null;
    try{
      for(const row of rows){
        await callApi("records.create", {collection: row.collection, value: row.value, idempotency_key: row.key});
        saved += 1;
      }
    }catch(err){ error = err instanceof Error ? err.message : String(err); }
    let reloadError: string | null = null;
    try{ await reloadClients(); await reloadAccounts(); }catch(err){ reloadError = err instanceof Error ? err.message : String(err); }
    setResult(error ? `No se pudo completar. Guardados: ${saved} de ${rows.length}. ${error}` : reloadError ? `Cliente creado, pero no se pudo actualizar la lista: ${reloadError}` : `Cliente ${name} creado. Ya puede loguearse con su nombre y su contraseña.`);
    setBusy(false);
    if(!error){
      setHiddenClients(prev=>prev.filter(n=>n!==norm(name)));
      setShareAccess({name, password: clientForm.password, phone: clientForm.phone.trim()});
      setCopied(false);
      setShowClientForm(false); setEditingClient(null);
      setClientForm({name:"",phone:"",note:"",password:""});
    }
  }

  async function confirmDeleteClient(){
    if(!clientToDelete) return;
    const name = clientToDelete;
    setBusy(true); setResult(null);
    try{
      const profile = savedClients.find(r=>norm(r.value.name)===norm(name));
      const account = savedAccounts.find(r=>norm(r.value.name)===norm(name));
      if(profile) await callApi("records.delete", {collection:"clientes", id: profile.id});
      if(account) await callApi("records.delete", {collection:"cuentas", id: account.id});
      if(!profile && !account) setHiddenClients(prev=>prev.includes(norm(name)) ? prev : [...prev, norm(name)]);
      await reloadClients().catch(()=>{});
      await reloadAccounts().catch(()=>{});
      if(selectedClient && norm(selectedClient)===norm(name)) setSelectedClient(null);
      if(clientFilter!=="Todos" && norm(clientFilter)===norm(name)) setClientFilter("Todos");
      setResult(`Cliente ${name} eliminado. Sus pedidos siguen visibles en Todos los pedidos.`);
    }catch(err){ setResult(`No se pudo eliminar el cliente: ${err instanceof Error?err.message:String(err)}`); }
    setClientToDelete(null); setBusy(false);
  }

  async function confirmDeleteOrder(){
    if(!orderToDelete) return;
    const code = orderToDelete;
    setBusy(true); setResult(null);
    try{
      const existing = savedRecords.find(r=>r.value.code===code);
      if(existing) await callApi("records.delete", {collection:"pedidos", id: existing.id});
      else setDeletedOrderCodes(prev=>prev.includes(code) ? prev : [...prev, code]);
      await reloadRecords().catch(()=>{});
      if(selected===code) setSelected(null);
      if(editingOrder===code) setEditingOrder(null);
      setResult(`Pedido eliminado.`);
    }catch(err){ setResult(`No se pudo eliminar el pedido: ${err instanceof Error?err.message:String(err)}`); }
    setOrderToDelete(null); setBusy(false);
  }

  function startEditOrder(o: Order){
    setEditingOrder(o.code);
    const q = qualityFor(o); const f = finishingFor(o);
    setEditForm({labelName:labelFor(o), entryDate:entryFor(o), quality:QUALITY_OPTIONS.includes(q)?q:"Alta definición", quantity:String(o.quantity), width:WIDTH_OPTIONS.includes(widthFor(o))?widthFor(o):"", finishing:FINISHING_OPTIONS.includes(f)?f:"Rollos", estimated:o.estimated, status:o.status, notes:o.notes.join("\n")});
    setOrderToDelete(null);
  }
  async function saveEditOrder(e: React.FormEvent){
    e.preventDefault();
    if(!editingOrder) return;
    const order = orders.find(o=>o.code===editingOrder);
    if(!order) return;
    const qty = Number(editForm.quantity);
    const labelName = editForm.labelName.trim();
    const resolvedQuality = editForm.quality;
    const resolvedFinishing = editForm.finishing;
    if(!labelName || !editForm.entryDate || !resolvedQuality || !resolvedFinishing || !editForm.width || !editForm.estimated || !Number.isFinite(qty) || qty<=0){ setResult("Revisá nombre de la etiqueta, fecha de ingreso, calidad, metros, ancho, terminación y fecha estimada."); return; }
    const notes = editForm.notes.split("\n").map(s=>s.trim()).filter(Boolean);
    await persistOrder({...order, labelName, entryDate:editForm.entryDate, quality:resolvedQuality, finishing:resolvedFinishing, product:labelName, quantity:qty, width:editForm.width, estimated:editForm.estimated, status:editForm.status, deliveredAt: editForm.status==="Entregado" ? (order.deliveredAt || todayISO()) : null, timeline: order.timeline.map((t,i)=> i===0 ? {...t, date:editForm.entryDate} : t), notes});
    setEditingOrder(null);
  }

  function renderOrderForm(){
    const preselected = factoryView==="clientes" && !!selectedClient;
    return (
      <section id="nuevo-pedido" aria-label="Nuevo pedido" className="relative mb-5 rounded-3xl bg-white border-2 border-[#00B4D8] shadow-md p-4 sm:p-5">
        <h3 className="font-display text-xl mb-1">{preselected ? `Nuevo pedido para ${selectedClient}` : "Nuevo pedido"}</h3>
        {preselected && <p className="text-sm text-[var(--muted)] mb-2">Pedido para: <strong className="text-[var(--ink)]">{selectedClient}</strong></p>}
        <p className="text-sm text-[var(--muted)] mb-4">{preselected ? "El cliente ya está definido." : "Elegí un cliente existente o escribí uno nuevo."} Completá todos los campos obligatorios y se guarda en el listado. Tocá una opción en cada grupo, sin desplegar nada.</p>
        <form onSubmit={submitOrder} className="grid sm:grid-cols-2 gap-4">
          {!preselected && <label className="block"><span className="text-sm font-bold">Nombre del cliente *</span><input list="clientes-existentes" value={form.client} onChange={e=>setForm({...form,client:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Elegí un cliente existente o escribí uno nuevo"/><datalist id="clientes-existentes">{clientNames.map(n=><option key={n} value={n}/>)}</datalist></label>}
          <label className="block"><span className="text-sm font-bold">Nombre de la etiqueta *</span><input value={form.labelName} onChange={e=>setForm({...form,labelName:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Ej: Etiqueta bordada logo Nike, Etiqueta satinada talle M"/></label>
          <DateField label="Fecha de ingreso" value={form.entryDate} onChange={(v)=>setForm({...form,entryDate:v,estimated:addBusinessDays(v,30)})} />
          <div className="sm:col-span-2"><ChoiceGroup label="Calidad" options={QUALITY_OPTIONS} value={form.quality} onChange={(v)=>setForm({...form,quality:v})} required /></div>
          <label className="block sm:col-span-2"><span className="text-sm font-bold">Cantidad de metros *</span><span className="relative mt-1 block"><input type="number" min="1" inputMode="numeric" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})} className="w-full rounded-xl border border-[var(--line)] px-3 py-3 pr-10" placeholder="Ej: 1500"/><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--muted)]">m</span></span></label>
          <div className="sm:col-span-2"><WidthGroup label="Ancho" options={WIDTH_OPTIONS} value={form.width} onChange={(v)=>setForm({...form,width:v})} /></div>
          <div className="sm:col-span-2"><ChoiceGroup label="Tipo de terminación" options={FINISHING_OPTIONS} value={form.finishing} onChange={(v)=>setForm({...form,finishing:v})} required /></div>
          <DateField label="Fecha estimada de entrega" value={form.estimated} onChange={(v)=>setForm({...form,estimated:v})} />
          <div className="sm:col-span-2"><ChoiceGroup label="Estado inicial" options={[...STATUSES]} value={form.status} onChange={(v)=>setForm({...form,status:v as Status})} required /></div>
          <label className="block sm:col-span-2"><span className="text-sm font-bold">Notas (opcional)</span><textarea value={form.note} onChange={e=>setForm({...form,note:e.target.value})} rows={2} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Ej: Prioridad alta, revisar color"/></label>
          {formError && <p className="sm:col-span-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{formError}</p>}
          <div className="sm:col-span-2 flex flex-wrap gap-2"><button type="submit" disabled={busy} className="flex-1 min-w-[180px] rounded-full bg-[var(--navy)] text-white py-3.5 font-bold">{busy?"Guardando…":"Guardar pedido"}</button><button type="button" onClick={()=>setShowForm(false)} className="rounded-full border border-[var(--line)] px-5 py-3.5 font-bold">Cancelar</button></div>
        </form>
      </section>
    );
  }

  return (
    <div data-safe-area-inset-root style={{boxSizing:"border-box", paddingTop:"var(--safe-area-inset-top)", height:"auto", overflowY:"visible"}} className="relative min-h-[100dvh] bg-[var(--paper)] text-[var(--ink)] overflow-x-clip">
      {!session ? (
        <main className="mx-auto max-w-md px-4 sm:px-6 py-8 sm:py-12 pb-16">
          <section aria-label="Acceso de clientes" className="rounded-3xl bg-white border border-[var(--line)] shadow-sm overflow-hidden">
            <div className="p-5 sm:p-7">
              <div className="rounded-2xl px-4 py-5 flex flex-col items-center justify-center" style={{ backgroundColor: "transparent" }}>
                <div className="flex w-full justify-center">
                  <CarviLogo className="w-full max-w-[320px] min-w-[180px] sm:min-w-[260px]" />
                </div>
                <p className="[overflow-wrap:anywhere]" style={{ color: "#000000", backgroundColor: "transparent", fontSize: "16px", fontWeight: 500, textAlign: "center", lineHeight: 1.5, margin: "12px 0 0", opacity: 1, display: "block", visibility: "visible" }}>Cada detalle cuenta. Creamos etiquetas que visten tu producto.</p>
              </div>
              <h1 className="font-display text-[clamp(1.55rem,6vw,2rem)] leading-tight text-center mt-5">Ingresá para ver tus pedidos</h1>

                <form onSubmit={handleLogin} className="mt-5 space-y-3">
                  <label className="block"><span className="text-sm font-bold">Nombre del cliente</span><div className="relative mt-1"><User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={authName} onChange={e=>setAuthName(e.target.value)} placeholder="Ej: Juan Pérez" autoComplete="username" className="w-full rounded-xl border border-[var(--line)] pl-10 pr-3 py-3"/></div></label>
                  <label className="block"><span className="text-sm font-bold">Contraseña</span><div className="relative mt-1"><Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type={showAuthPass?"text":"password"} value={authPass} onChange={e=>setAuthPass(e.target.value)} placeholder="Tu contraseña" autoComplete="current-password" className="w-full rounded-xl border border-[var(--line)] pl-10 pr-11 py-3"/><button type="button" onClick={()=>setShowAuthPass(v=>!v)} aria-label={showAuthPass?"Ocultar contraseña":"Mostrar contraseña"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-500 hover:bg-slate-100">{showAuthPass?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
                  {authError && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">{authError}</p>}
                  {authMessage && <p role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-sm text-emerald-800">{authMessage}</p>}
                  <button disabled={busy} className="w-full rounded-full bg-[var(--navy)] text-white py-3.5 font-bold">Ingresar</button>
                </form>

              <div className="mt-4 border-t border-[var(--line)] pt-4">
                {!showFactoryLogin ? (
                  <button onClick={()=>{setShowFactoryLogin(true); setFactoryError(null);}} className="w-full rounded-full border border-[var(--line)] bg-white px-4 py-3 text-sm font-bold text-[var(--navy)] flex items-center justify-center gap-2"><Factory size={18}/> Modo fábrica</button>
                ) : (
                  <form onSubmit={handleFactoryLogin} className="space-y-3">
                    <p className="text-sm font-bold">Acceso de fábrica</p>
                    <label className="block"><span className="text-sm font-bold">Contraseña de fábrica</span><div className="relative mt-1"><Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input type={showFactoryPass?"text":"password"} value={factoryPass} onChange={e=>setFactoryPass(e.target.value)} placeholder="Contraseña de fábrica" autoComplete="current-password" className="w-full rounded-xl border border-[var(--line)] pl-10 pr-11 py-3"/><button type="button" onClick={()=>setShowFactoryPass(v=>!v)} aria-label={showFactoryPass?"Ocultar contraseña de fábrica":"Mostrar contraseña de fábrica"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-500 hover:bg-slate-100">{showFactoryPass?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
                    {factoryError && <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">{factoryError}</p>}
                    <div className="flex gap-2"><button className="flex-1 rounded-full bg-[#00B4D8] text-[#06121F] py-3 font-extrabold">Entrar como fábrica</button><button type="button" onClick={()=>{setShowFactoryLogin(false); setFactoryPass(""); setFactoryError(null);}} className="rounded-full border border-[var(--line)] px-4 py-3 font-bold">Cerrar</button></div>

                  </form>
                )}
              </div>
            </div>
            <div className="h-1.5 bg-gradient-to-r from-[#2B1A5E] via-[#00B4D8] to-[#2B1A5E]" />
          </section>
          <div className="mt-4 rounded-3xl bg-white border border-[var(--line)] p-4"><h2 className="font-display text-lg mb-3">Contacto</h2><ContactList /></div>
        </main>
      ) : (
      <>
      <header className="relative z-30 bg-white text-[var(--ink)] shadow-sm border-b border-[var(--line)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-col items-center justify-center gap-3">
          <CarviLogo className="w-full max-w-[320px] py-1" />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full bg-[#F6F7FB] border border-[var(--line)] px-3 py-2.5 text-sm font-bold flex items-center gap-2 max-w-full"><User size={17} className="shrink-0 text-[var(--navy)]"/><span className="min-w-0 [overflow-wrap:anywhere]">Hola, {session.name}</span></span>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener" className="shrink-0 rounded-full bg-[#25D366] text-[#06121F] px-3 py-2.5 sm:px-4 text-sm font-extrabold flex items-center gap-2 shadow hover:bg-[#2be573] focus:outline-none focus:ring-2 focus:ring-[#00B4D8] focus:ring-offset-2 focus:ring-offset-white"><MessageCircle size={18} aria-hidden="true" /><span>WhatsApp {WHATSAPP_NUMBER}</span></a>
            <button onClick={handleLogout} className="shrink-0 rounded-full px-3 py-2.5 sm:px-4 text-sm font-bold flex items-center gap-2 border bg-slate-100 text-[var(--navy)] border-[var(--line)]"><LogOut size={18}/>Salir</button>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-4">
          <h1 className="font-display text-[clamp(1.65rem,5vw,2.5rem)] leading-[1.05] mt-1">¿En qué estado está tu producción?</h1>
          <p className="text-[var(--muted)] text-sm mt-2 mb-3">{factory ? "Modo fábrica" : "Consultá por pedido o producto."}</p>
          <form onSubmit={(e)=>e.preventDefault()} className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={20}/>
            <input value={query} onChange={(e)=>{setQuery(e.target.value); setSelected(null);}} placeholder="Buscar por nombre de la etiqueta" className="w-full rounded-2xl bg-[#F6F7FB] text-slate-900 placeholder:text-slate-400 pl-12 pr-4 py-4 text-[16px] border border-[var(--line)] shadow-sm" aria-label="Buscar por nombre de la etiqueta"/>
          </form>

        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-5 pb-16">
        {loadError && <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">No se pudo conectar con el guardado. Podés seguir consultando los pedidos de ejemplo. <span className="[overflow-wrap:anywhere]">{loadError}</span></div>}
        {result && <div role="status" className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 [overflow-wrap:anywhere]">{result}</div>}

        {!active && !factory && showWelcome && (
          <section aria-label="Bienvenida" className="mb-6 rounded-3xl bg-white border border-[var(--line)] shadow-sm overflow-hidden">
            <div className="grid gap-5 p-5 sm:p-7 md:grid-cols-[1.2fr_1fr] md:items-center">
              <div>
                <div className="flex flex-col items-start">
                  <CarviLogo className="w-[300px] h-auto max-w-full" />
                  <p className="mt-2 text-sm font-bold text-[#1E1EB0]">Etiquetas bordadas y estampadas</p>
                </div>
                <p className="mt-4 text-[1.05rem] leading-relaxed font-medium">Cada detalle cuenta. Creamos etiquetas que visten tu producto.</p>
                <p className="mt-2 text-sm text-[var(--muted)]">Seguí tu pedido en vivo, desde la recepción hasta que está listo para retirar.</p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={()=>setShowWelcome(false)} className="rounded-full bg-[var(--navy)] text-white px-5 py-3 text-sm font-bold">Consultar pedidos</button>
                  <a href={WHATSAPP_URL} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] text-[#06121F] px-5 py-3 text-sm font-extrabold flex items-center gap-2"><MessageCircle size={17} aria-hidden="true" /> WhatsApp {WHATSAPP_NUMBER}</a>
                </div>
              </div>
              <div className="rounded-2xl bg-[#F6F7FB] border border-[var(--line)] p-4">
                <h3 className="font-display text-lg mb-3">Contacto</h3>
                <ContactList />
              </div>
            </div>
            <div className="h-1.5 bg-gradient-to-r from-[#2B1A5E] via-[#00B4D8] to-[#2B1A5E]" />
          </section>
        )}

        {!active && factory && (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-white border border-[var(--line)] p-1 shadow-sm" role="tablist" aria-label="Vista de fábrica">
            <button role="tab" aria-selected={factoryView==="clientes"} onClick={()=>{setFactoryView("clientes"); setSelected(null); setSelectedClient(null); setShowForm(false); setEditingOrder(null);}} className={`rounded-full px-3 py-3 text-sm font-bold flex items-center justify-center gap-2 ${factoryView==="clientes"?"bg-[var(--navy)] text-white":"text-slate-600"}`}><Users size={17}/> Clientes</button>
            <button role="tab" aria-selected={factoryView==="pedidos"} onClick={()=>{setFactoryView("pedidos"); setSelected(null); setSelectedClient(null); setShowForm(false); setEditingOrder(null);}} className={`rounded-full px-3 py-3 text-sm font-bold flex items-center justify-center gap-2 ${factoryView==="pedidos"?"bg-[var(--navy)] text-white":"text-slate-600"}`}><Package size={17}/> Todos los pedidos</button>
          </div>
        )}

        {!active && factory && factoryView==="clientes" && !selectedClient && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-2xl">Clientes</h2>
                <p className="text-sm text-[var(--muted)] mt-1">{clients.length} cliente{clients.length!==1?"s":""} · Separá cada producción por cliente.</p>
              </div>
              <button onClick={openClientFormForCreate} className="rounded-full bg-[#00B4D8] text-[#06121F] px-5 py-3.5 text-sm font-extrabold flex items-center gap-2 shadow"><Plus size={18}/>+ Crear nuevo cliente</button>
            </div>

            {showClientForm && (
              <section className="mb-5 rounded-3xl bg-white border border-[var(--line)] shadow-sm p-4 sm:p-5">
                <h3 className="font-display text-xl mb-1">{editingClient ? `Editar ${editingClient}` : "Nuevo cliente"}</h3>
                <p className="text-sm text-[var(--muted)] mb-4">{editingClient ? "Actualizá teléfono, nota o contraseña. El nombre no se cambia." : "Completá los datos del cliente."}</p>
                <form onSubmit={handleSaveClient} className="grid sm:grid-cols-2 gap-3">
                  <label className="block"><span className="text-sm font-bold">Nombre del cliente *</span><input value={clientForm.name} disabled={!!editingClient} onChange={e=>setClientForm({...clientForm,name:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3 disabled:bg-slate-100" placeholder="Ej: Juan Pérez"/></label>
                  <label className="block"><span className="text-sm font-bold">Teléfono / WhatsApp (opcional)</span><input value={clientForm.phone} onChange={e=>setClientForm({...clientForm,phone:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Ej: 11 4165-7810"/></label>
                  <label className="block sm:col-span-2"><span className="text-sm font-bold">Nota (opcional)</span><textarea value={clientForm.note} onChange={e=>setClientForm({...clientForm,note:e.target.value})} rows={2} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Ej: Retira en fábrica, facturación mensual"/></label>
                  <label className="block sm:col-span-2"><span className="text-sm font-bold">Contraseña *</span><div className="relative mt-1"><input type={showClientPass?"text":"password"} value={clientForm.password} onChange={e=>setClientForm({...clientForm,password:e.target.value})} autoComplete="new-password" className="w-full rounded-xl border border-[var(--line)] px-3 py-3 pr-11" placeholder="Mínimo 4 caracteres"/><button type="button" onClick={()=>setShowClientPass(v=>!v)} aria-label={showClientPass?"Ocultar contraseña del cliente":"Mostrar contraseña del cliente"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-500 hover:bg-slate-100">{showClientPass?<EyeOff size={19}/>:<Eye size={19}/>}</button></div><span className="mt-1 block text-xs text-[var(--muted)]">Esta es la contraseña que el cliente va a usar para ingresar.</span></label>
                  {clientFormError && <p className="sm:col-span-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{clientFormError}</p>}
                  <div className="sm:col-span-2 flex gap-2"><button disabled={busy} className="flex-1 rounded-full bg-[var(--navy)] text-white py-3.5 font-bold">{busy?"Guardando…":editingClient?"Guardar cambios":"Crear cliente"}</button><button type="button" onClick={()=>{setShowClientForm(false); setEditingClient(null);}} className="rounded-full border border-[var(--line)] px-5 py-3.5 font-bold">Cancelar</button></div>
                </form>
              </section>
            )}

            {clientToDelete && (
              <div role="alert" className="mb-5 rounded-3xl bg-red-50 border border-red-200 p-4 sm:p-5">
                <p className="font-bold">¿Eliminar a {clientToDelete}?</p>
                <p className="text-sm text-red-800 mt-1">Se elimina la ficha del cliente. Sus pedidos siguen visibles en Todos los pedidos.</p>
                <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={confirmDeleteClient} className="rounded-full bg-red-600 text-white px-5 py-3 text-sm font-bold">Sí, eliminar cliente</button><button onClick={()=>setClientToDelete(null)} className="rounded-full border border-red-200 bg-white px-5 py-3 text-sm font-bold">Cancelar</button></div>
              </div>
            )}

            {showForm && renderOrderForm()}

            <div className="grid gap-4 md:grid-cols-2">
              {clients.map(c=>{
                const s = clientStats(c.name);
                return (
                  <article key={c.name} className="rounded-3xl bg-white border border-[var(--line)] shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0"><h3 className="font-display text-[1.35rem] leading-tight [overflow-wrap:anywhere]">{c.name}</h3>{c.phone && <p className="text-sm text-[var(--muted)] mt-1 flex items-center gap-1.5"><Phone size={15} className="shrink-0"/>{c.phone}</p>}{c.note && <p className="text-sm text-[var(--muted)] mt-1 [overflow-wrap:anywhere]">{c.note}</p>}</div>
                        <span className="shrink-0 rounded-full bg-[#F6F7FB] border border-[var(--line)] px-3 py-1.5 text-xs font-extrabold">{s.total} pedido{s.total!==1?"s":""}</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5"><strong className="block text-base">{s.active}</strong><span className="text-xs text-[var(--muted)]">pedidos activos</span></div>
                        <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5"><strong className="block text-base">{fmtMeters(s.meters)}</strong><span className="text-xs text-[var(--muted)]">metros totales</span></div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button onClick={()=>{setSelectedClient(c.name); setShowForm(false); setEditingOrder(null); setOrderToDelete(null);}} className="flex-1 min-w-[130px] rounded-full bg-[var(--navy)] text-white px-4 py-3 text-sm font-bold flex items-center justify-center gap-1.5">Ver pedidos <ChevronRight size={16}/></button>
                        <button onClick={()=>openNewOrderForClient(c.name)} className="rounded-full bg-[#00B4D8] text-[#06121F] px-4 py-3 text-sm font-extrabold flex items-center gap-1.5"><Plus size={16}/>+ Nuevo pedido</button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button onClick={()=>openClientFormForEdit(c)} className="flex-1 rounded-full border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--navy)] flex items-center justify-center gap-1.5"><Pencil size={15}/> Editar</button>
                        <button onClick={()=>setClientToDelete(c.name)} className="flex-1 rounded-full border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-700 flex items-center justify-center gap-1.5"><Trash2 size={15}/> Eliminar</button>
                        <button onClick={()=>{setShareAccess({name:c.name, password:c.password, phone:c.phone}); setCopied(false);}} className="w-full rounded-full bg-[#00B4D8] text-[#06121F] px-4 py-3 text-sm font-extrabold flex items-center justify-center gap-1.5"><Share2 size={16}/> Compartir acceso</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {clients.length===0 && <p className="mt-8 text-center text-[var(--muted)]">Sin clientes todavía. Creá el primero con + Crear nuevo cliente.</p>}
          </>
        )}

        {!active && factory && factoryView==="clientes" && selectedClient && (
          <>
            <button onClick={()=>{setSelectedClient(null); setShowForm(false); setEditingOrder(null); setOrderToDelete(null);}} className="mb-4 inline-flex items-center gap-2 font-bold text-[var(--navy)]"><ArrowLeft size={18}/> Volver a clientes</button>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-[clamp(1.6rem,5vw,2.2rem)] leading-tight [overflow-wrap:anywhere]">{selectedClient}</h2>
                {selectedClientEntry?.phone && <p className="text-sm text-[var(--muted)] mt-1 flex items-center gap-1.5"><Phone size={15}/>{selectedClientEntry.phone}</p>}
                {selectedClientEntry?.note && <p className="text-sm text-[var(--muted)] mt-1 [overflow-wrap:anywhere]">{selectedClientEntry.note}</p>}
                <p className="text-sm text-[var(--muted)] mt-1">{selectedClientStats.total} pedido{selectedClientStats.total!==1?"s":""} · {selectedClientStats.active} activos · {fmtMeters(selectedClientStats.meters)} en total</p>
              </div>
              <button onClick={()=>openNewOrderForClient(selectedClient)} className="rounded-full bg-[#00B4D8] text-[#06121F] px-5 py-3.5 text-sm font-extrabold flex items-center gap-2 shadow"><Plus size={18}/>+ Nuevo pedido para {selectedClient}</button>
            </div>

            {showForm && renderOrderForm()}

            {editingOrder && (()=>{ const o = orders.find(x=>x.code===editingOrder); if(!o) return null; return (
              <section className="mb-5 rounded-3xl bg-white border border-[var(--line)] shadow-sm p-4 sm:p-5">
                <h3 className="font-display text-xl mb-1">Editar pedido</h3>
                <form onSubmit={saveEditOrder} className="grid sm:grid-cols-2 gap-4 mt-3">
                  <label className="block sm:col-span-2"><span className="text-sm font-bold">Nombre de la etiqueta *</span><input value={editForm.labelName} onChange={e=>setEditForm({...editForm,labelName:e.target.value})} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3" placeholder="Ej: Etiqueta bordada logo Nike, Etiqueta satinada talle M"/></label>
                  <DateField label="Fecha de ingreso" value={editForm.entryDate} onChange={(v)=>setEditForm({...editForm,entryDate:v,estimated:addBusinessDays(v,30)})} />
                  <div className="sm:col-span-2"><ChoiceGroup label="Calidad" options={QUALITY_OPTIONS} value={editForm.quality} onChange={(v)=>setEditForm({...editForm,quality:v})} required /></div>
                  <label className="block sm:col-span-2"><span className="text-sm font-bold">Cantidad de metros *</span><span className="relative mt-1 block"><input type="number" min="1" inputMode="numeric" value={editForm.quantity} onChange={e=>setEditForm({...editForm,quantity:e.target.value})} className="w-full rounded-xl border border-[var(--line)] px-3 py-3 pr-10" placeholder="Ej: 1500"/><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--muted)]">m</span></span></label>
                  <div className="sm:col-span-2"><WidthGroup label="Ancho" options={WIDTH_OPTIONS} value={editForm.width} onChange={(v)=>setEditForm({...editForm,width:v})} /></div>
                  <div className="sm:col-span-2"><ChoiceGroup label="Tipo de terminación" options={FINISHING_OPTIONS} value={editForm.finishing} onChange={(v)=>setEditForm({...editForm,finishing:v})} required /></div>
                  <DateField label="Fecha estimada de entrega" value={editForm.estimated} onChange={(v)=>setEditForm({...editForm,estimated:v})} />
                  <div className="sm:col-span-2"><ChoiceGroup label="Estado" options={[...STATUSES]} value={editForm.status} onChange={(v)=>setEditForm({...editForm,status:v as Status})} required /></div>
                  <label className="block sm:col-span-2"><span className="text-sm font-bold">Notas (una por línea)</span><textarea value={editForm.notes} onChange={e=>setEditForm({...editForm,notes:e.target.value})} rows={3} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3"/></label>
                  <div className="sm:col-span-2 flex gap-2"><button disabled={busy} className="flex-1 rounded-full bg-[var(--navy)] text-white py-3.5 font-bold">{busy?"Guardando…":"Guardar cambios"}</button><button type="button" onClick={()=>setEditingOrder(null)} className="rounded-full border border-[var(--line)] px-5 py-3.5 font-bold">Cancelar</button></div>
                </form>
              </section>
            ); })()}

            {orderToDelete && (
              <div role="alert" className="mb-5 rounded-3xl bg-red-50 border border-red-200 p-4 sm:p-5">
                <p className="font-bold">¿Eliminar este pedido?</p>
                <p className="text-sm text-red-800 mt-1">Esta acción no se puede deshacer.</p>
                <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} onClick={confirmDeleteOrder} className="rounded-full bg-red-600 text-white px-5 py-3 text-sm font-bold">Sí, eliminar pedido</button><button onClick={()=>setOrderToDelete(null)} className="rounded-full border border-red-200 bg-white px-5 py-3 text-sm font-bold">Cancelar</button></div>
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <button onClick={()=>setShowDelivered(v=>!v)} aria-pressed={showDelivered} className={`rounded-full px-4 py-2.5 text-sm font-bold border ${showDelivered?"bg-[var(--navy)] text-white border-[var(--navy)]":"bg-white text-slate-700 border-[var(--line)]"}`}>Ver entregados</button>
              {showDelivered && <span className="text-xs text-[var(--muted)]">Solo entregados en los últimos 5 días. Se eliminan a los 5 días.</span>}
            </div>
            {STATUSES.filter(s=>showDelivered ? s==="Entregado" : s!=="Entregado").map(status=>{
              const list = selectedClientOrders.filter(o=>o.status===status);
              const st = statusStyle(status);
              return (
                <section key={status} className="mb-5">
                  <h3 className="font-display text-xl mb-3 flex flex-wrap items-center gap-2">{status} <span className={`rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${st.chip}`}>{list.length}</span></h3>
                  {list.length===0 ? <p className="text-sm text-[var(--muted)] rounded-2xl bg-white border border-[var(--line)] px-4 py-3">Sin pedidos en este estado.</p> : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {list.map(o=>{
                        const st2 = statusStyle(o.status);
                        return (
                          <article key={o.code} className="rounded-3xl bg-white border border-[var(--line)] shadow-sm overflow-hidden">
                            <div className="p-4 sm:p-5">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0"><h4 className="font-display text-[1.35rem] leading-tight mt-0.5 [overflow-wrap:anywhere]">{labelFor(o)}</h4><p className="text-sm text-[var(--muted)] mt-1 [overflow-wrap:anywhere]">{qualityFor(o)} · {finishingFor(o)} · {fmtMeters(o.quantity)} · Ancho: {widthFor(o) || "—"}</p><p className="text-xs text-[var(--muted)] mt-1">Entrega aproximada: {fmtDate(o.estimated)}</p></div>
                                <span className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-extrabold ${st2.chip}`}>{o.status}</span>
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                                <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5 flex items-center gap-2"><Package size={17} className="text-[var(--navy)] shrink-0"/><span><strong className="block text-base">{fmtMeters(o.quantity)}</strong><span className="text-xs text-[var(--muted)]">metros</span></span></div>
                                <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5 flex items-center gap-2"><CalendarDays size={17} className="text-[var(--navy)] shrink-0"/><span><strong className="block text-[15px]">{shortDate(o.estimated)}</strong><span className="text-xs text-[var(--muted)]">entrega estimada</span></span></div>
                              </div>
                              <div className="mt-3"><p className="text-xs font-bold text-[var(--muted)]">Cambiar estado</p><div role="radiogroup" aria-label={`Cambiar estado de ${labelFor(o)}`} className="mt-1.5 grid grid-cols-2 gap-1.5">{STATUSES.map(s=><button key={s} type="button" onClick={()=>changeStatusForOrder(o, s)} className={`min-h-[48px] rounded-xl border-2 px-2 py-2 text-xs font-bold ${o.status===s?"bg-[#2B1A5E] text-white border-[#2B1A5E]":"bg-white border-[var(--line)]"}`}>{s}</button>)}</div></div>
                              {o.status==="Entregado" && <p className="mt-3 rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm font-bold text-amber-900">{deliveredLabel(o)}</p>}
              <a href={whatsappUrlFor(o)} target="_blank" rel="noopener" className="mt-3 flex items-center justify-center gap-2 w-full rounded-2xl bg-[#25D366] text-[#06121F] px-4 py-3 text-sm font-extrabold"><MessageCircle size={18} aria-hidden="true" /> Consultar por WhatsApp</a>
                              <div className="mt-2 flex flex-wrap gap-2">
                                <button onClick={()=>{setSelected(o.code);}} className="flex-1 rounded-full border border-[var(--line)] px-3 py-2.5 text-sm font-bold text-[var(--navy)]">Ver ficha</button>
                                <button onClick={()=>startEditOrder(o)} className="flex-1 rounded-full border border-[var(--line)] px-3 py-2.5 text-sm font-bold text-[var(--navy)] flex items-center justify-center gap-1.5"><Pencil size={15}/> Editar</button>
                                <button onClick={()=>setOrderToDelete(o.code)} className="rounded-full border border-red-200 px-3 py-2.5 text-sm font-bold text-red-700 flex items-center gap-1.5"><Trash2 size={15}/> Eliminar</button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}

        {!active && ((!factory) || (factory && factoryView==="pedidos")) && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-2xl">{factory ? "Todos los pedidos" : "Tus pedidos"}</h2>
                <p className="text-sm text-[var(--muted)] mt-1">{filtered.length} pedido{filtered.length!==1?"s":""} · {counts.prod} en producción · {counts.term} en terminación · {counts.listo} listos</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!factory && !showWelcome && <button onClick={()=>setShowWelcome(true)} className="rounded-full border border-[var(--line)] bg-white px-4 py-3 text-sm font-bold text-[var(--navy)]">Ver bienvenida</button>}
                {factory && <button onClick={()=>setShowForm(v=>!v)} className="rounded-full bg-[#00B4D8] text-[#06121F] px-4 py-3 text-sm font-extrabold flex items-center gap-2 shadow"><Plus size={18}/>{showForm?"Cerrar formulario":"Nuevo pedido"}</button>}
              </div>
            </div>

            {factory && showForm && renderOrderForm()}

            {factory && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <button onClick={()=>setShowDelivered(v=>!v)} aria-pressed={showDelivered} className={`rounded-full px-4 py-2.5 text-sm font-bold border ${showDelivered?"bg-[var(--navy)] text-white border-[var(--navy)]":"bg-white text-slate-700 border-[var(--line)]"}`}>Ver entregados</button>
                {showDelivered && <span className="text-xs text-[var(--muted)]">Solo entregados en los últimos 5 días. Se eliminan a los 5 días.</span>}
              </div>
            )}
            {factory && (
              <div className="mb-3"><p className="text-sm font-bold">Filtrar por cliente</p><div role="radiogroup" aria-label="Filtrar por cliente" className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={()=>setClientFilter("Todos")} aria-checked={clientFilter==="Todos"} role="radio" className={`min-h-[48px] rounded-full border-2 px-4 py-2.5 text-sm font-bold ${clientFilter==="Todos"?"bg-[#2B1A5E] text-white border-[#2B1A5E]":"bg-white border-[var(--line)]"}`}>Todos los clientes</button>{clientNames.map(n=><button key={n} type="button" onClick={()=>setClientFilter(n)} aria-checked={clientFilter===n} role="radio" className={`min-h-[48px] rounded-full border-2 px-4 py-2.5 text-sm font-bold [overflow-wrap:anywhere] ${clientFilter===n?"bg-[#2B1A5E] text-white border-[#2B1A5E]":"bg-white border-[var(--line)]"}`}>{n}</button>)}</div></div>
            )}

            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 [touch-action:pan-x_pan-y]" role="tablist" aria-label="Filtrar por estado">
              {(factory ? FILTERS.filter(f=>f!=="Entregado") : FILTERS).map(f=><button key={f} role="tab" aria-selected={filter===f} onClick={()=>setFilter(f)} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold border ${filter===f?"bg-[var(--navy)] text-white border-[var(--navy)]":"bg-white text-slate-700 border-[var(--line)]"}`}>{f}</button>)}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {filtered.map(o=>{
                const st=statusStyle(o.status);
                const ready = o.status === "Lista para retirar";
                return (
                  <article key={o.code} className="rounded-3xl bg-white border border-[var(--line)] shadow-sm overflow-hidden">
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0"><h3 className="font-display text-[1.1rem] leading-tight mt-0.5 [overflow-wrap:anywhere]">{o.client}</h3><p className="font-display text-[1.35rem] leading-tight mt-1 [overflow-wrap:anywhere]">{labelFor(o)}</p><p className="text-sm text-[var(--muted)] mt-1 [overflow-wrap:anywhere]">{qualityFor(o)} · {finishingFor(o)} · {fmtMeters(o.quantity)} · Ancho: {widthFor(o) || "—"}</p><p className="text-xs text-[var(--muted)] mt-1">Entrega aproximada: {fmtDate(o.estimated)}</p></div>
                        <span className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-extrabold ${st.chip}`}>{o.status}</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5 flex items-center gap-2"><Package size={17} className="text-[var(--navy)] shrink-0"/><span><strong className="block text-base">{fmtMeters(o.quantity)}</strong><span className="text-xs text-[var(--muted)]">metros</span></span></div>
                        <div className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5 flex items-center gap-2"><CalendarDays size={17} className="text-[var(--navy)] shrink-0"/><span><strong className="block text-[15px]">{shortDate(o.estimated)}</strong><span className="text-xs text-[var(--muted)]">entrega estimada</span></span></div>
                      </div>
                      <div className="mt-4"><div className="flex justify-between text-xs font-bold mb-1.5"><span>Avance</span><span>{progress(o.status)}%</span></div><div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full transition-all" style={{width:`${progress(o.status)}%`, background:st.bar}}/></div></div>
                      {o.status==="Entregado" && <p className="mt-4 rounded-2xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm font-bold text-amber-900">{deliveredLabel(o)}</p>}
                      <a href={whatsappUrlFor(o)} target="_blank" rel="noopener" className="mt-4 flex items-center justify-center gap-2 w-full rounded-2xl bg-[#25D366] text-[#06121F] px-4 py-3 text-sm font-extrabold hover:bg-[#2be573] focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2"><MessageCircle size={18} aria-hidden="true" />{ready ? "¡Está lista! Confirmar retiro por WhatsApp" : "Consultar por WhatsApp"}</a>
                    </div>
                    <button onClick={()=>{setSelected(o.code); setSelectedClient(null);}} className="w-full border-t border-[var(--line)] px-5 py-3.5 flex items-center justify-between font-bold text-[var(--navy)] hover:bg-slate-50">Ver ficha y línea de tiempo <ChevronRight size={18}/></button>
                  </article>
                );
              })}
            </div>
            {filtered.length===0 && <p className="mt-8 text-center text-[var(--muted)]">Sin pedidos con ese filtro o búsqueda.</p>}
          </>
        )}

        {active && (
          <section aria-label={`Detalle del pedido de ${active.client} — ${labelFor(active)}`}>
            <button onClick={()=>setSelected(null)} className="mb-4 inline-flex items-center gap-2 font-bold text-[var(--navy)]"><ArrowLeft size={18}/> Volver al listado</button>
            <div className="rounded-3xl bg-[var(--navy)] text-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-[clamp(1.7rem,6vw,2.4rem)] leading-tight [overflow-wrap:anywhere]">{active.client}</h2><p className="font-display text-[clamp(1.25rem,4vw,1.6rem)] leading-tight mt-2 [overflow-wrap:anywhere]">{labelFor(active)}</p><p className="text-white/80 mt-2 [overflow-wrap:anywhere]">Calidad: {qualityFor(active)} · Terminación: {finishingFor(active)} · Metros: {fmtMeters(active.quantity)} · Ancho: {widthFor(active) || "—"}</p><p className="text-white/80 mt-1">Fecha de entrega aproximada: {fmtDate(active.estimated)}</p>{factory && <p className="text-white/60 mt-1 text-sm">Fecha de ingreso (fábrica): {fmtDate(entryFor(active))}</p>}{active.status==="Entregado" && <p className="text-white mt-1 font-bold">{deliveredLabel(active)}</p>}</div><span className={`rounded-full px-3 py-1.5 text-xs font-extrabold bg-white text-[var(--navy)]`}>{active.status}</span></div>
              <div className="mt-5"><div className="flex justify-between text-xs font-bold mb-2"><span>Avance de producción</span><span>{progress(active.status)}%</span></div><div className="h-3 rounded-full bg-white/20 overflow-hidden"><div className="h-full bg-[#00B4D8]" style={{width:`${progress(active.status)}%`}}/></div></div>
              <p className="mt-4 flex items-center gap-2 text-sm"><CalendarDays size={17}/> Entrega estimada: <strong>{fmtDate(active.estimated)}</strong></p>
              <a href={whatsappUrlFor(active)} target="_blank" rel="noopener" className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full bg-[#25D366] text-[#06121F] px-5 py-3 text-sm font-extrabold hover:bg-[#2be573] focus:outline-none focus:ring-2 focus:ring-white"><MessageCircle size={18} aria-hidden="true" />{active.status === "Lista para retirar" ? "¡Está lista! Confirmar retiro por WhatsApp" : "Consultar por WhatsApp"}</a>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
              <div className="rounded-3xl bg-white border border-[var(--line)] p-5">
                <h3 className="font-display text-xl mb-4">Línea de tiempo</h3>
                <ol className="space-y-0">
                  {active.timeline.map((step,i)=>{
                    const currentIndex = active.status==="En producción"?1 : active.status==="En terminación"?2 : active.status==="Lista para retirar"?3 : 4;
                    const done = step.date !== null;
                    const current = i===currentIndex || (active.status==="Entregado" && i===3);
                    const icons=[ClipboardCheck,Scissors,Clock3,Truck];
                    const Icon=icons[i] ?? ClipboardCheck;
                    return <li key={step.label} className="relative flex gap-3 pb-5 last:pb-0">
                      {i<3 && <span className={`absolute left-[19px] top-10 bottom-0 w-0.5 ${done?"bg-emerald-400":"bg-slate-200"}`}/>}
                      <span className={`relative z-10 shrink-0 w-10 h-10 rounded-full grid place-items-center border-2 ${current?"bg-[#00B4D8] border-[#00B4D8] text-[#06121F]":done?"bg-emerald-600 border-emerald-600 text-white":"bg-white border-slate-200 text-slate-400"}`}>{done && !current ? <Check size={18}/> : <Icon size={18}/>}</span>
                      <div className="min-w-0 pt-1"><p className="font-bold [overflow-wrap:anywhere]">{step.label==="Listo para retirar" ? "Lista para retirar" : step.label} {current && <span className="ml-1 rounded-full bg-cyan-100 text-cyan-900 px-2 py-0.5 text-[11px]">Paso actual</span>}</p><p className="text-sm text-[var(--muted)]">{step.date ? fmtDate(step.date) : "Pendiente"}</p></div>
                    </li>;
                  })}
                </ol>
                {active.status==="Entregado" && <p className="mt-4 rounded-2xl bg-zinc-100 px-3 py-2.5 text-sm font-bold">Pedido entregado. ¡Gracias por confiar en la fábrica!</p>}
              </div>

              <div className="space-y-4">
                <div className="rounded-3xl bg-white border border-[var(--line)] p-5">
                  <h3 className="font-display text-xl mb-3 flex items-center gap-2"><Sparkles size={19} className="text-[#00B4D8]"/> Notas de fábrica</h3>
                  <ul className="space-y-2">{active.notes.map((n,i)=><li key={i} className="rounded-2xl bg-[#F6F7FB] px-3 py-2.5 text-sm [overflow-wrap:anywhere]">{n}</li>)}</ul>
                  {factory && <form onSubmit={(e)=>{e.preventDefault(); addNote();}} className="mt-3 flex gap-2"><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Ej: En control de calidad" className="flex-1 min-w-0 rounded-xl border border-[var(--line)] px-3 py-3" aria-label="Nueva nota de fábrica"/><button disabled={busy || !note.trim()} className="rounded-xl bg-[var(--navy)] text-white px-4 font-bold">Agregar</button></form>}
                </div>
                <div className="rounded-3xl bg-white border border-[var(--line)] p-5">
                  <h3 className="font-display text-xl mb-1">Contacto</h3>
                  <p className="text-sm text-[var(--muted)] mb-3">Cada detalle cuenta. Creamos etiquetas que visten tu producto.</p>
                  <ContactList />
                </div>
                {factory && (
                  <div className="rounded-3xl bg-white border border-[var(--line)] p-5">
                    <h3 className="font-display text-xl mb-1">Cambiar estado</h3><p className="text-sm text-[var(--muted)] mb-3">Solo visible en Modo fábrica.</p>
                    <div className="grid gap-2">{STATUSES.map(s=><button key={s} disabled={busy || active.status===s} onClick={()=>changeStatus(s)} className={`min-h-[48px] rounded-2xl border-2 px-4 py-3 text-left font-bold flex items-center justify-between ${active.status===s?"bg-[var(--navy)] text-white border-[var(--navy)]":"bg-white border-[var(--line)]"}`}>{s} {active.status===s && <Check size={18}/>}</button>)}</div>
                  </div>
                )}
                {!factory && <p className="rounded-3xl bg-cyan-50 border border-cyan-200 px-4 py-3 text-sm">¿Sos de la fábrica? Activá <strong>Modo fábrica</strong> para cambiar el estado o agregar notas.</p>}
              </div>
            </div>
          </section>
        )}
      </main>
      <footer className="relative z-10 bg-white text-[var(--ink)] border-t border-[var(--line)] overflow-hidden">
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 py-7">
          <div className="flex flex-col gap-6 md:flex-row md:justify-between">
            <div className="max-w-sm">
              <CarviLogo className="w-[280px] h-auto max-w-full" />
              <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">Cada detalle cuenta. Creamos etiquetas que visten tu producto.</p>
              <p className="mt-2 text-xs text-[var(--muted)]">Consultá tu pedido por el nombre de la etiqueta o el cliente.</p>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#25D366] text-[#06121F] px-4 py-2.5 text-sm font-extrabold"><MessageCircle size={17} aria-hidden="true" /> WhatsApp {WHATSAPP_NUMBER}</a>
            </div>
            <div className="md:min-w-[280px]">
              <h2 className="font-display text-lg mb-3">Contacto</h2>
              <ContactList />
            </div>
          </div>
        </div>
      </footer>
      {shareAccess && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-4" role="dialog" aria-modal="true" aria-labelledby="compartir-acceso-titulo">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-md rounded-3xl bg-white shadow-xl p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 id="compartir-acceso-titulo" className="font-display text-2xl leading-tight">Acceso listo para enviar</h2>
                <button onClick={()=>setShareAccess(null)} aria-label="Cerrar cartel de acceso" className="shrink-0 rounded-full bg-slate-100 p-2 text-slate-600"><X size={18}/></button>
              </div>
              <div role="alert" className="mt-3 rounded-2xl bg-amber-50 border-2 border-amber-400 px-4 py-3 text-sm font-bold text-amber-950">IMPORTANTE: antes de mandar esto, publicá la app con Publish / Update link en el botón Share de la página. Si no está publicada, al cliente le va a dar error No pudo abrir esta aplicación.</div>
              {isLinkUnpublished() && <p role="alert" className="mt-3 rounded-2xl bg-red-50 border border-red-300 px-4 py-3 text-sm font-bold text-red-800">Link todavía no publicado — publicá la app con Publish / Update link antes de enviar este acceso.</p>}
              <p className="mt-2 text-sm text-[var(--muted)]">Este es el mensaje para <strong className="text-[var(--ink)] [overflow-wrap:anywhere]">{shareAccess.name}</strong>. Podés copiarlo o enviarlo por WhatsApp.</p>
              <div className="mt-4">
                <span className="text-sm font-bold">Mensaje</span>
                <div className="mt-1 rounded-xl border border-[var(--line)] bg-[#F6F7FB] px-3 py-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
                  <p>Hola <span className="[overflow-wrap:anywhere]">{shareAccess.name}</span>, ya podés seguir tu producción en la app.</p>
                  <p className="mt-2">Ingresá con:</p>
                  <p>Nombre del cliente: <span className="[overflow-wrap:anywhere]">{shareAccess.name}</span></p>
                  <p>Contraseña: <span className="[overflow-wrap:anywhere]">{shareAccess.password}</span></p>
                  <p>Link: {appLink() ? <a href={appLink()} target="_blank" rel="noopener" className="font-bold text-[var(--navy)] underline [overflow-wrap:anywhere]">{appLink()}</a> : <strong>Link todavía no publicado</strong>}</p>
                </div>
                <label className="mt-2 block"><span className="sr-only">Mensaje de acceso listo para copiar</span><textarea ref={shareMessageRef} readOnly rows={6} value={shareMessageFor(shareAccess)} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]" aria-label="Mensaje de acceso listo para copiar" /></label>
              </div>
              {copied && <p role="status" className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm font-bold text-emerald-800">¡Copiado!</p>}
              <div className="mt-4 grid gap-2">
                <button onClick={()=>{ const el = shareMessageRef.current; if(el){ el.focus(); el.select(); if(document.execCommand("copy")) setCopied(true); } }} className="w-full min-h-[52px] rounded-full bg-[var(--navy)] text-white px-5 py-3.5 font-bold flex items-center justify-center gap-2"><Copy size={18}/>{copied ? "¡Copiado!" : "Copiar mensaje"}</button>
                <a href={whatsappShareUrlFor(shareAccess)} target="_blank" rel="noopener" className="w-full min-h-[52px] rounded-full bg-[#25D366] text-[#06121F] px-5 py-3.5 font-extrabold flex items-center justify-center gap-2"><MessageCircle size={18} aria-hidden="true" /> Enviar por WhatsApp</a>
                <button onClick={()=>setShareAccess(null)} className="w-full rounded-full border border-[var(--line)] px-5 py-3.5 font-bold">Cerrar</button>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
