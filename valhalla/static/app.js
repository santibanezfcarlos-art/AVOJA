let adminAgendaView='week';
let adminCalScrollPosition=null;
/* Read-only weekly administration calendar. Data comes exclusively from /api/admin. */
let adminCalWeek = '';
let adminCalBox = 'all';
let adminCalProfessional = 'all';
let adminCalStatus = 'confirmed';

function adminCalDate(iso) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Santiago', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(iso));
}
function adminCalUTC(dateKey) {
  return new Date(dateKey + 'T12:00:00Z');
}
function adminCalShift(dateKey, days) {
  const value = adminCalUTC(dateKey);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0,10);
}
function adminCalMonday(dateKey) {
  const d = adminCalUTC(dateKey);
  return adminCalShift(dateKey, -((d.getUTCDay()+6)%7));
}
function adminCalClock(iso) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  return Number(parts.find(part=>part.type==='hour')?.value||0)*60 + Number(parts.find(part=>part.type==='minute')?.value||0);
}
function adminCalReadable(dateKey, opts) {
  return new Intl.DateTimeFormat('es-CL',Object.assign({timeZone:'UTC'},opts)).format(adminCalUTC(dateKey));
}

function adminCalBookingCard(b) {
  const box=Math.min(3,Math.max(1,Number(b.box)||1));
  const name=escapeHTML(b.name||'Profesional');
  const full=escapeHTML((b.name||'Profesional')+' · '+rooms[box-1]+' · '+sessionRange(b.start));
  return '<button type="button" class="admin-cal-event box-'+box+(b.status==='cancelled'?' is-cancelled':'')+
    '" data-admin-cal-open="'+Number(b.id)+'" title="'+full+'" aria-label="'+full+'">'+
    '<strong>'+name+'</strong><small>'+escapeHTML(rooms[box-1])+' · '+escapeHTML(hourText(b.start))+'</small></button>';
}
function adminWeeklyCalendar() {
  const today=state.today||adminCalDate(new Date().toISOString());
  if(!adminCalWeek)adminCalWeek=adminCalMonday(today);
  const monday=adminCalMonday(adminCalWeek), days=Array.from({length:7},(_,i)=>adminCalShift(monday,i));
  const hours=Array.from({length:15},(_,i)=>i+8);
  const scoped=adminData.bookings.filter(b=>
    (adminCalStatus==='all'||b.status===adminCalStatus)&&
    (adminCalBox==='all'||String(b.box)===adminCalBox)&&
    (adminCalProfessional==='all'||String(b.user_id)===adminCalProfessional)&&
    days.includes(adminCalDate(b.start)));
  const bookings=scoped.filter(b=>adminCalClock(b.start)>=480&&adminCalClock(b.start)<1380);
  const outside=scoped.length-bookings.length;
  const professionals=[...new Map(adminData.bookings.map(b=>[String(b.user_id),{id:String(b.user_id),name:b.name||'Profesional'}])).values()]
    .sort((a,b)=>a.name.localeCompare(b.name,'es'));
  const filtered=adminCalBox!=='all',label=adminCalReadable(monday,{day:'numeric',month:'short'})+' – '+adminCalReadable(days[6],{day:'numeric',month:'short',year:'numeric'});
  const totalHours=(bookings.reduce((n,b)=>n+(Number(b.duration_minutes)||55),0)/60).toLocaleString('es-CL',{maximumFractionDigits:1});
  const boxOptions=rooms.map((r,i)=>'<option value="'+(i+1)+'"'+(adminCalBox===String(i+1)?' selected':'')+'>'+escapeHTML(r)+'</option>').join('');
  const proOptions=professionals.map(p=>'<option value="'+escapeHTML(p.id)+'"'+(adminCalProfessional===p.id?' selected':'')+'>'+escapeHTML(p.name)+'</option>').join('');
  const statusOptions=[['confirmed','Confirmadas'],['cancelled','Canceladas'],['all','Todas']].map(([v,t])=>'<option value="'+v+'"'+(adminCalStatus===v?' selected':'')+'>'+t+'</option>').join('');
  const axis=hours.map(h=>'<div class="admin-cal-hour-label">'+String(h).padStart(2,'0')+':00</div>').join('')+'<span class="admin-cal-end-label">23:00</span>';
  const columns=days.map(day=>{
    const dayBookings=bookings.filter(b=>adminCalDate(b.start)===day);
    const slots=hours.map(hour=>{
      const hourBookings=dayBookings.filter(b=>Math.floor(adminCalClock(b.start)/60)===hour);
      const lanes=(filtered?[Number(adminCalBox)]:[1,2,3]).map(box=>
        '<div class="admin-cal-box-lane box-'+box+'">'+hourBookings.filter(b=>Number(b.box)===box).map(adminCalBookingCard).join('')+'</div>').join('');
      return '<div class="admin-cal-hour-slot'+(filtered?' single-box':'')+'" data-day="'+day+'" data-hour="'+hour+'">'+lanes+'</div>';
    }).join('');
    return '<div class="admin-cal-day-col"><div class="admin-cal-day-header'+(day===today?' is-today':'')+'"><strong>'+
      escapeHTML(adminCalReadable(day,{weekday:'short',day:'numeric',month:'short'}))+'</strong><small>'+dayBookings.length+' reservas</small></div>'+
      '<div class="admin-cal-day-body">'+slots+'</div></div>';
  }).join('');
  return '<div class="admin-cal-wrap"><div class="admin-cal-heading"><div><h2>Calendario semanal</h2><p class="section-intro">Lunes a domingo, con una fila fija por hora desde las 08:00 hasta las 23:00.</p></div>'+
    '<div class="admin-cal-navigation"><button type="button" class="btn ghost small" data-admin-cal-today>Hoy</button>'+
    '<button type="button" class="btn ghost small" data-admin-cal-shift="-7" aria-label="Semana anterior">‹</button>'+
    '<strong aria-live="polite">'+escapeHTML(label)+'</strong>'+
    '<button type="button" class="btn ghost small" data-admin-cal-shift="7" aria-label="Semana siguiente">›</button></div></div>'+
    '<div class="admin-cal-filters"><label>Box<select id="admin-cal-box"><option value="all">Todos los box</option>'+boxOptions+'</select></label>'+
    '<label>Profesional<select id="admin-cal-professional"><option value="all">Todos los profesionales</option>'+proOptions+'</select></label>'+
    '<label>Estado<select id="admin-cal-status">'+statusOptions+'</select></label>'+
    '<span class="admin-cal-summary">'+bookings.length+' reservas · '+totalHours+' horas</span></div>'+
    '<div class="admin-cal-legend">'+rooms.map((r,i)=>'<span class="admin-cal-legend-box box-'+(i+1)+'">'+escapeHTML(r)+'</span>').join('')+'</div>'+
    '<p class="admin-cal-hint">Cada fila representa una hora. Los espacios vacíos indican que el box no tiene una reserva confirmada en ese horario.</p>'+
    '<div class="admin-cal-scroll" tabindex="0" aria-label="Calendario semanal de ocho a veintitrés horas"><div class="admin-cal-grid '+(filtered?'is-one-box':'is-all-boxes')+'">'+
    '<div class="admin-cal-axis"><div class="admin-cal-axis-heading">Hora · Chile</div><div class="admin-cal-time-body">'+axis+'</div></div>'+
    columns+'</div></div>'+
    (outside?'<p class="admin-cal-footnote">'+outside+' reserva(s) fuera de la franja de 08:00–23:00, no visible(s) en esta grilla.</p>':'')+
    '<p class="admin-cal-footnote">Consulta de reservas; no modifica horas ni saldos. Hora local de Chile (America/Santiago).</p></div>';
}
function bindAdminWeeklyCalendar() {
  const box=document.querySelector('#admin-cal-box');
  if(!box)return;
  const redraw=()=>render().catch(err=>toast(err.message));
  const scroll=document.querySelector('.admin-cal-scroll');
  if(scroll){
    if(adminCalScrollPosition){scroll.scrollTop=adminCalScrollPosition.top;scroll.scrollLeft=adminCalScrollPosition.left;}
    else scroll.scrollTop=0;
    scroll.addEventListener('scroll',()=>{adminCalScrollPosition={top:scroll.scrollTop,left:scroll.scrollLeft};},{passive:true});
  }
  box.onchange=()=>{adminCalBox=box.value;redraw();};
  document.querySelector('#admin-cal-professional').onchange=event=>{adminCalProfessional=event.target.value;redraw();};
  document.querySelector('#admin-cal-status').onchange=event=>{adminCalStatus=event.target.value;redraw();};
  document.querySelector('[data-admin-cal-today]').onclick=()=>{adminCalWeek=adminCalMonday(state.today||adminCalDate(new Date().toISOString()));adminCalScrollPosition=null;redraw();};
  document.querySelectorAll('[data-admin-cal-shift]').forEach(button=>button.onclick=()=>{adminCalWeek=adminCalShift(adminCalWeek,Number(button.dataset.adminCalShift));adminCalScrollPosition=null;redraw();});
  document.querySelectorAll('[data-admin-cal-open]').forEach(button=>button.onclick=()=>{
    const b=adminData.bookings.find(item=>Number(item.id)===Number(button.dataset.adminCalOpen));
    if(!b)return;
    const room=rooms[(Number(b.box)||1)-1]||'Box';
    modal.classList.remove('user-detail-modal');
    modal.innerHTML='<h2 id="modal-title">Detalle de reserva #'+Number(b.id)+'</h2>'+
      '<div class="modal-detail"><strong>'+escapeHTML(b.name||'Profesional')+'</strong><p>'+escapeHTML(room)+'</p>'+
      '<p>'+escapeHTML(dateText(b.start))+' · '+escapeHTML(sessionRange(b.start))+'</p>'+
      '<p>Estado: '+escapeHTML(labels[b.status]||b.status)+'</p>'+
      '<p>Modificaciones: '+Number(b.modifications||0)+'</p></div>'+
      '<div class="modal-actions"><button type="button" class="btn ghost" id="admin-cal-close">Cerrar</button>'+
      '<button type="button" class="btn" id="admin-cal-list">Ver en Reservas</button></div>';
    modal.showModal();
    document.querySelector('#admin-cal-close').onclick=()=>modal.close();
    document.querySelector('#admin-cal-list').onclick=()=>{modal.close();view='admin';adminTab='bookings';redraw();};
  });
}

const root = document.querySelector('#root');
const modal = document.querySelector('#modal');
let state = null, adminData = null, view = 'overview', adminTab = 'payments', selectedDate = '', modifying = null;
let activeProfile = 'admin';
let multiBooking=false, selectedBookings=[];
let menuScrollLeft=0;
let liveRefreshBusy=false,liveFormDirty=false,liveRefreshPending=false,liveEditRevision=0,renderGeneration=0;
for(const eventName of ['input','change'])document.addEventListener(eventName,event=>{if(event.target.closest?.('#content form')){liveFormDirty=true;liveEditRevision++;}});
let confirmedBookingIds=[],confirmationModified=false;
let rescheduleDeepLink=/^#reagendar-([1-9][0-9]*)$/.exec(location.hash)?.[1]||null;
try{if(rescheduleDeepLink)sessionStorage.setItem('valhalla-reschedule-link',rescheduleDeepLink);else rescheduleDeepLink=sessionStorage.getItem('valhalla-reschedule-link');}catch{}
let bookingsDeepLink=location.hash==='#mis-reservas'||Boolean(rescheduleDeepLink);
try{if(bookingsDeepLink)sessionStorage.setItem('valhalla-bookings-link','1');else bookingsDeepLink=sessionStorage.getItem('valhalla-bookings-link')==='1';}catch{}
const chosenSlot=(box,start)=>selectedBookings.some(slot=>slot.box===box&&slot.start===start);
let contactsDate='',dailyContacts=null;
let whatsappData=null,whatsappPreview=null,whatsappFile=null,whatsappCampaignId=null,whatsappFilter='new',whatsappSearch='',whatsappPage=0;
const waLabels={pending:'Pendiente',opened:'Abierto · sin confirmar envío',sent_manual:'Enviado (manual)',skipped:'Omitido',runner_claimed:'Intento reservado',runner_prepared:'Mensaje preparado',runner_actioned:'Envío accionado · pendiente de verificar',runner_confirmed_ui:'Envío comprobado en interfaz · no acredita entrega',runner_uncertain:'Incierto · no reenviar',runner_failed:'Detenido antes de enviar'};
function whatsappAdmin(){
  const d=whatsappData;if(!d)return '<p>Cargando contactos…</p>';
  const campaign=d.campaigns.find(c=>c.id===Number(whatsappCampaignId));
  const progress=new Map(d.progress.filter(p=>p.campaign_id===campaign?.id).map(p=>[p.phone,p.status]));
  let contacts=d.contacts.filter(c=>!whatsappSearch||[c.name,c.phone,...c.emails].join(' ').toLowerCase().includes(whatsappSearch.toLowerCase()));
  contacts=contacts.filter(c=>whatsappFilter==='all'||whatsappFilter==='new'&&!c.registered&&!c.opted_out||whatsappFilter==='registered'&&c.registered&&!c.opted_out||whatsappFilter==='optout'&&c.opted_out||whatsappFilter==='pending'&&!c.opted_out&&['pending','opened'].includes(progress.get(c.phone)||'pending'));
  const pages=Math.max(1,Math.ceil(contacts.length/40));whatsappPage=Math.min(whatsappPage,pages-1);
  const runnerPhones=contacts.filter(c=>!c.opted_out&&['pending','opened'].includes(progress.get(c.phone)||'pending')).map(c=>c.phone);
  const visible=contacts.slice(whatsappPage*40,whatsappPage*40+40);
  return `<h2>Campañas WhatsApp</h2><p class="section-intro">Contactos históricos separados de las cuentas y saldos. Abre el mensaje personalizado y presiona Enviar en WhatsApp. Abrir no confirma el envío ni la entrega.</p>
  <div class="notice info"><strong>${d.contacts.length} contactos únicos</strong> · ${d.contacts.filter(c=>c.registered).length} con correo en la plataforma · ${d.contacts.filter(c=>!c.registered).length} sin coincidencia · ${d.contacts.filter(c=>c.opted_out).length} bajas. ${escapeHTML(d.matching_note)}</div>
  <details><summary>1. Importar contactos históricos</summary><form id="wa-import-form" class="form-stack"><label>Excel de clientes<input id="wa-file" type="file" accept=".xlsx" required></label><button class="btn secondary" type="submit">Revisar archivo</button></form>
  ${whatsappPreview?`<div class="notice info">${whatsappPreview.rows} filas · ${whatsappPreview.unique} teléfonos válidos únicos · ${whatsappPreview.duplicates} filas repetidas · ${whatsappPreview.issues.length} para revisar · ${whatsappPreview.registered} coinciden por correo · ${whatsappPreview.existing_contacts} ya importados.</div><p>La importación conserva las bajas y el avance de campañas anteriores.</p><button class="btn" id="wa-confirm-import">Importar contactos revisados</button>${whatsappPreview.issues.length?`<details><summary>Filas para revisar</summary>${whatsappPreview.issues.map(i=>`<p>Fila ${i.row}: ${escapeHTML(i.name)} · ${escapeHTML(i.reason)}</p>`).join('')}</details>`:''}`:''}</details>
  <details><summary>2. Crear campaña y revisar mensaje</summary><form id="wa-campaign-form" class="form-stack"><label>Nombre de la campaña<input name="name" maxlength="100" value="Nueva plataforma Valhalla Office" required></label><label>Mensaje · usa {nombre} para personalizar<textarea name="message" id="wa-message" rows="10" maxlength="3000" required>${escapeHTML(d.default_message)}</textarea></label><p class="muted">Ejemplo con el primer contacto:</p><pre id="wa-message-preview" style="white-space:pre-wrap;font:inherit"></pre><button class="btn" type="submit">Guardar campaña</button></form></details>
  <h3>3. Preparar conversaciones</h3><form id="wa-filter-form" class="form-stack"><label>Campaña<select id="wa-campaign"><option value="">Selecciona una campaña</option>${d.campaigns.map(c=>`<option value="${c.id}" ${campaign?.id===c.id?'selected':''}>${escapeHTML(c.name)}</option>`).join('')}</select></label><label>Filtrar<select id="wa-filter">${[['new','Sin coincidencia en plataforma'],['registered','Con correo en plataforma'],['pending','Pendientes de esta campaña'],['all','Todos'],['optout','Dados de baja']].map(([v,l])=>`<option value="${v}" ${v===whatsappFilter?'selected':''}>${l}</option>`).join('')}</select></label><label>Buscar nombre, teléfono o correo<input id="wa-search" value="${escapeHTML(whatsappSearch)}"></label><button class="btn secondary" type="submit">Aplicar filtros</button></form>
  ${campaign?`<details><summary>Ver mensaje guardado</summary><p style="white-space:pre-wrap">${escapeHTML(campaign.message)}</p></details>`:'<p>Guarda y selecciona una campaña para habilitar las conversaciones.</p>'}
  <p>${contacts.length} contactos · página ${whatsappPage+1} de ${pages} · ${d.progress.filter(p=>p.campaign_id===campaign?.id&&p.status==='sent_manual').length} marcados enviados en la campaña.</p>
  ${campaign?`<p><button class="btn secondary" id="wa-runner-connect" data-phones="${escapeHTML(JSON.stringify(runnerPhones))}" ${runnerPhones.length?'':'disabled'}>Conectar programa Windows · ${runnerPhones.length} pendientes del filtro completo</button></p><p class="muted">Conexión privada por 8 horas. No inicia envíos. La prueba local usa exclusivamente el número que indiques en el programa. Los intentos inciertos quedan bloqueados.</p>`:''}
  <div class="table-wrap"><table class="admin-table"><thead><tr><th>Contacto</th><th>Plataforma</th><th>Avance</th><th>Acciones</th></tr></thead><tbody>${visible.map(c=>{const status=progress.get(c.phone)||'pending';const attempt=d.runner_attempts?.find(a=>a.campaign_id===campaign?.id&&a.phone===c.phone);return `<tr><td>${escapeHTML(c.name)}<small>+${c.phone}</small><small>${c.emails.map(escapeHTML).join(', ')}</small></td><td>${c.registered?'Coincide por correo':'Sin coincidencia'}${c.opted_out?'<small>Dado de baja</small>':''}</td><td>${escapeHTML(waLabels[status]||status)}${attempt?.reason?`<small>${escapeHTML(attempt.reason)}</small>`:''}</td><td>${!c.opted_out&&campaign?`<button class="btn small" data-wa-open="${c.phone}" ${status==='sent_manual'||status.startsWith('runner_')?'disabled':''}>Abrir WhatsApp</button> <button class="btn secondary small" data-wa-status="sent_manual" data-wa-phone="${c.phone}">Marcar enviado</button> <button class="btn ghost small" data-wa-status="skipped" data-wa-phone="${c.phone}">Omitir</button> <button class="text-btn" data-wa-status="pending" data-wa-phone="${c.phone}">Restablecer</button>`:''}${!c.opted_out?` <button class="btn ghost small" data-wa-optout="${c.phone}">Dar de baja</button>`:''}</td></tr>`;}).join('')||'<tr><td colspan="4">No hay contactos para este filtro.</td></tr>'}</tbody></table></div><div class="row"><button class="btn secondary" id="wa-prev" ${whatsappPage===0?'disabled':''}>Anterior</button><button class="btn secondary" id="wa-next" ${whatsappPage>=pages-1?'disabled':''}>Siguiente</button></div>`;
}
function bindWhatsapp(){
  const form=document.querySelector('#wa-import-form');if(!form)return;
  form.onsubmit=async e=>{e.preventDefault();try{const file=document.querySelector('#wa-file').files[0];if(!file||file.size>3000000)throw new Error('Selecciona un XLSX de hasta 3 MB.');whatsappFile=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});whatsappPreview=await api('admin/whatsapp/preview',{content:whatsappFile});await render();document.querySelector('#wa-confirm-import')?.closest('details').setAttribute('open','');}catch(e){toast(e.message);}};
  const confirm=document.querySelector('#wa-confirm-import');if(confirm)confirm.onclick=async()=>{confirm.disabled=true;try{const result=await api('admin/whatsapp/import',{content:whatsappFile,confirmed:true});whatsappFile=null;whatsappPreview=null;await render();toast(`${result.unique} contactos procesados.`);}catch(e){confirm.disabled=false;toast(e.message);}};
  const connect=document.querySelector('#wa-runner-connect');
  if(connect)connect.onclick=async()=>{
    try{
      const result=await api('admin/whatsapp/runner-connect',{campaign_id:whatsappCampaignId,phones:JSON.parse(connect.dataset.phones)});
      showModal('Conectar programa Windows',`<p>${result.count} destinatarios habilitados de esta campaña. Caduca en 8 horas. Pega la clave en el programa; no la compartas.</p><textarea id="wa-runner-key" readonly rows="3" style="width:100%">${escapeHTML(result.token)}</textarea><p>Generar la conexión no envía mensajes.</p>`,'Copiar clave',async()=>{await navigator.clipboard.writeText(result.token);toast('Clave copiada.');});
    }catch(e){toast(e.message);}
  };
  const message=document.querySelector('#wa-message'),preview=document.querySelector('#wa-message-preview');
  const updatePreview=()=>preview.textContent=message.value.replaceAll('{nombre}',whatsappData.contacts[0]?.first_name||'Andrea');message.oninput=updatePreview;updatePreview();
  document.querySelector('#wa-campaign-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const result=await api('admin/whatsapp/campaign',Object.fromEntries(new FormData(e.target)));whatsappCampaignId=result.id;await render();toast('Campaña guardada.');}catch(e){button.disabled=false;toast(e.message);}};
  document.querySelector('#wa-filter-form').onsubmit=async e=>{e.preventDefault();whatsappCampaignId=Number(document.querySelector('#wa-campaign').value)||null;whatsappFilter=document.querySelector('#wa-filter').value;whatsappSearch=document.querySelector('#wa-search').value;whatsappPage=0;await render();};
  document.querySelector('#wa-prev').onclick=()=>{whatsappPage--;render();};document.querySelector('#wa-next').onclick=()=>{whatsappPage++;render();};
  document.querySelectorAll('[data-wa-open]').forEach(button=>button.onclick=async()=>{const win=window.open('about:blank','_blank');if(!win){toast('Permite abrir ventanas para continuar.');return;}win.opener=null;button.disabled=true;try{const result=await api('admin/whatsapp/open',{phone:button.dataset.waOpen,campaign_id:whatsappCampaignId});const mobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);win.location.replace(mobile?result.url:result.web_url);await render();}catch(e){win.close();button.disabled=false;toast(e.message);}});
  document.querySelectorAll('[data-wa-status]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await api('admin/whatsapp/status',{phone:button.dataset.waPhone,campaign_id:whatsappCampaignId,status:button.dataset.waStatus});await render();}catch(e){button.disabled=false;toast(e.message);}});
  document.querySelectorAll('[data-wa-optout]').forEach(button=>button.onclick=()=>showModal('Dar de baja','<p>Este contacto quedará excluido de todas las campañas de WhatsApp, incluso si vuelves a importar el archivo.</p>','Dar de baja',async()=>{await api('admin/whatsapp/optout',{phone:button.dataset.waOptout});}));
}
let paymentsMonth='';
let showArchivedPlans=false;
let officeGallery = [], galleryCatalog = [];
let googleEnabled = false, microsoftEnabled = false;
const googleResult = new URLSearchParams(location.search).get('google_result');
const microsoftResult = new URLSearchParams(location.search).get('microsoft_result');
let completingGoogleProfile=googleResult==='profile_required'||microsoftResult==='profile_required',profileSavedForDocuments=false;
if(googleResult){const clean=new URL(location.href);clean.searchParams.delete('google_result');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
if(microsoftResult){const clean=new URL(location.href);clean.searchParams.delete('microsoft_result');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
async function continueWithGoogle(link=false){
  const button=document.querySelector(link?'#link-google':'#google-access');if(button)button.disabled=true;
  try{const result=await api(link?'google/link':'google/start',{});const target=new URL(result.authorization_url);if(target.origin!=='https://accounts.google.com')throw new Error('No se pudo abrir Google.');location.assign(target.href);}
  catch(e){toast(e.message);if(button)button.disabled=false;}
}
async function continueWithMicrosoft(link=false){
  const button=document.querySelector(link?'#link-microsoft':'#microsoft-access');if(button)button.disabled=true;
  try{const result=await api(link?'microsoft/link':'microsoft/start',{});const target=new URL(result.authorization_url);if(target.origin!=='https://login.microsoftonline.com'||target.pathname!=='/consumers/oauth2/v2.0/authorize')throw new Error('No se pudo abrir Microsoft.');location.assign(target.href);}
  catch(e){toast(e.message);if(button)button.disabled=false;}
}
const microsoftIcon='<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="#f25022" d="M1 1h10v10H1z"/><path fill="#7fba00" d="M13 1h10v10H13z"/><path fill="#00a4ef" d="M1 13h10v10H1z"/><path fill="#ffb900" d="M13 13h10v10H13z"/></svg>';
const canBookParallel = () => state?.user.owner_booking_privileges===true;
const isOwner = () => state?.user.role==='admin';
const hasManagementAccess = () => isOwner()||state?.user.management_access===true;
const adminMode = () => hasManagementAccess() && activeProfile==='admin';
let disposeWelcomeCarousel = () => {};
let toastTimer;
const paymentResult = new URLSearchParams(window.location.search).get('payment_result');
let paymentReturn = paymentResult !== null;
if(paymentReturn){const clean=new URL(window.location.href);clean.searchParams.delete('payment_result');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
let passwordResetToken = new URLSearchParams(window.location.search).get('reset_password');
if(passwordResetToken){const clean=new URL(window.location.href);clean.searchParams.delete('reset_password');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
let emailConfirmationToken = new URLSearchParams(window.location.search).get('verify_email');
if(emailConfirmationToken){const clean=new URL(window.location.href);clean.searchParams.delete('verify_email');history.replaceState(null,'',clean.pathname+clean.search+clean.hash);}
const money = n => new Intl.NumberFormat('es-CL', {style:'currency', currency:'CLP', maximumFractionDigits:0}).format(n);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const dateText = value => new Intl.DateTimeFormat('es-CL', {timeZone:'America/Santiago', day:'numeric',month:'short',year:'numeric'}).format(new Date(value));
const hourText = value => new Intl.DateTimeFormat('es-CL', {timeZone:'America/Santiago',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
const sessionRange = start => `${hourText(start)}–${hourText(new Date(new Date(start).getTime()+55*60000))}`;
const timingLabels={in_session:'En horario de atención',buffer:'Margen entre atenciones',upcoming:'Próxima reserva',finished:'Atención finalizada'};
const labels = {pending:'Pendiente',paid:'Confirmado',rejected:'Rechazado',approved:'Aprobado',confirmed:'Confirmada',cancelled:'Cancelada'};
const pill = status => `<span class="pill ${escapeHTML(status)}">${labels[status] || escapeHTML(status)}</span>`;
const brand = `<a class="brand" href="https://valhallaoffice.cl/" aria-label="Ir al inicio de Valhalla Office"><img src="/images/valhalla-logo.png" alt="Valhalla Office · logo oficial" width="210" height="210" decoding="async"></a>`;
const rooms = ['Box 1','Box 2','Box infantil'];

async function api(path, body) {
  const response = await fetch('/api/' + path, body === undefined ? {} : {
    method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':state?.csrf || ''},body:JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && !['login','register','me'].includes(path)) { state = null; auth(); }
    throw new Error(data.error || 'No se pudo completar la solicitud.');
  }
  return data;
}
function toast(message) {
  clearTimeout(toastTimer); const box = document.querySelector('#toast');
  box.textContent = message; box.hidden = false; toastTimer = setTimeout(() => box.hidden = true, 6000);
}
function empty(message) { return `<div class="empty"><span class="empty-symbol" aria-hidden="true">◇</span>${escapeHTML(message)}</div>`; }
function pendingBalance() { return state.packages.filter(p=>p.status==='paid').reduce((sum,p)=>sum+p.remaining,0); }
function upcoming() { return state.bookings.filter(b=>b.status==='confirmed' && new Date(b.start)>new Date()); }
function canModify(b) { return b.status==='confirmed' && (canBookParallel()?new Date(b.start)>new Date():b.modifications===0&&new Date(b.start)-Date.now()>=7200000); }

function welcomeCarousel() {
  const order=['box-1','box-2','box-infantil','recepcion','entrada'];
  const groups=order.map(id=>officeGallery.find(group=>group.id===id)).filter(Boolean);
  const slides=groups.flatMap(group=>group.photos.map(photo=>({...photo,title:group.title})));
  if(!slides.length)return '';
  return `<section class="welcome-carousel" role="region" aria-roledescription="carrusel" aria-label="Fotos de Valhalla Office"><div class="welcome-photo-stage"><button type="button" class="welcome-photo-frame" id="welcome-photo-next" aria-label="Ver la siguiente foto de Valhalla Office"><img id="welcome-photo" src="${escapeHTML(slides[0].image_url)}" alt="${escapeHTML(slides[0].alt)}" decoding="async" fetchpriority="high"></button><button type="button" class="welcome-photo-arrow welcome-photo-previous" id="welcome-previous" aria-label="Mostrar foto anterior">‹</button><button type="button" class="welcome-photo-arrow welcome-photo-following" id="welcome-next" aria-label="Mostrar foto siguiente">›</button></div><div class="welcome-photo-caption"><div><span class="eyebrow">CONOCE TU PRÓXIMO ESPACIO</span><strong id="welcome-photo-title">${escapeHTML(slides[0].title)}</strong></div><span id="welcome-photo-count">1 / ${slides.length}</span></div><div class="welcome-carousel-controls"><div class="welcome-dots" role="group" aria-label="Elegir foto">${slides.map((slide,index)=>`<button type="button" data-slide="${index}" aria-label="Foto ${index+1}: ${escapeHTML(slide.title)}" aria-pressed="${index===0}"></button>`).join('')}</div></div></section>`;
}
function bindWelcomeCarousel() {
  disposeWelcomeCarousel();
  const carousel=document.querySelector('.welcome-carousel');if(!carousel)return;
  const order=['box-1','box-2','box-infantil','recepcion','entrada'];
  const slides=order.flatMap(id=>{const group=officeGallery.find(group=>group.id===id);return group?group.photos.map(photo=>({...photo,title:group.title})):[];});
  const image=carousel.querySelector('#welcome-photo');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let index=0,gesture=null,suppressClick=false;
  const paint=()=>{
    const slide=slides[index];image.src=slide.image_url;image.alt=slide.alt;
    image.classList.remove('slide-arrival');if(!reduced.matches)requestAnimationFrame(()=>image.isConnected&&image.classList.add('slide-arrival'));
    carousel.querySelector('#welcome-photo-title').textContent=slide.title;
    carousel.querySelector('#welcome-photo-count').textContent=`${index+1} / ${slides.length}`;
    carousel.querySelectorAll('[data-slide]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.slide)===index)));
  };
  const show=next=>{index=(next+slides.length)%slides.length;paint();};
  carousel.querySelector('#welcome-previous').onclick=()=>show(index-1);
  carousel.querySelector('#welcome-next').onclick=()=>show(index+1);
  const frame=carousel.querySelector('#welcome-photo-next');
  image.draggable=false;
  frame.onclick=event=>{if(suppressClick&&event.detail!==0){event.preventDefault();suppressClick=false;return;}show(index+1);};
  frame.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0)return;
    suppressClick=false;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY,vertical:false};
    frame.setPointerCapture(event.pointerId);
  };
  frame.onpointermove=event=>{
    if(!gesture||event.pointerId!==gesture.id)return;
    const dx=Math.abs(event.clientX-gesture.x),dy=Math.abs(event.clientY-gesture.y);
    if(Math.max(dx,dy)>10)suppressClick=true;
    if(dy>14&&dy>dx*1.3)gesture.vertical=true;
  };
  frame.onpointerup=event=>{
    if(!gesture||event.pointerId!==gesture.id)return;
    const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
    const swipe=!gesture.vertical&&Math.abs(dx)>=24&&Math.abs(dx)>Math.abs(dy)*1.25;
    suppressClick=suppressClick||Math.max(Math.abs(dx),Math.abs(dy))>10;
    gesture=null;
    if(frame.hasPointerCapture(event.pointerId))frame.releasePointerCapture(event.pointerId);
    if(swipe)show(index+(dx<0?1:-1));
  };
  const cancelGesture=event=>{if(gesture&&event.pointerId===gesture.id){gesture=null;suppressClick=true;}};
  frame.onpointercancel=cancelGesture;frame.onlostpointercapture=cancelGesture;
  carousel.querySelectorAll('[data-slide]').forEach(button=>button.onclick=()=>show(Number(button.dataset.slide)));
  carousel.onkeydown=event=>{if(event.key==='ArrowRight'){event.preventDefault();show(index+1);}if(event.key==='ArrowLeft'){event.preventDefault();show(index-1);}};
}
let publicPromotion = null;
const promotionIntent = 'valhalla-promotion-checkout';
const promotionSeen = new Set();

function activePromotion(offer) {
  return offer && (!offer.ends_at || Date.now() < Date.parse(offer.ends_at));
}

function showPromotionDialog(offer, anchor, seenKey = 'welcome') {
  if (!activePromotion(offer) || !anchor) return;
  const banner = document.createElement('button');
  banner.type = 'button';
  banner.className = 'btn secondary full flash-banner';
  const christmas = offer.id === 'christmas_2026';
  const hours = offer.hours || 30;
  banner.textContent = `${christmas ? 'Promo Navidad y Año Nuevo' : 'Black Monday'} · ${hours} horas por ${money(offer.price)}`;
  anchor.prepend(banner);

  banner.onclick = () => {
    if (!activePromotion(offer)) { banner.remove(); return; }
    const dialog = document.createElement('dialog');
    dialog.className = christmas ? 'flash-promotion christmas-promotion' : 'flash-promotion';
    dialog.setAttribute('aria-labelledby', 'flash-title');
    const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const calendar = icon('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>');
    const pig = icon('<path d="M5 10 4 7l4 1a8 8 0 0 1 10 3l3 1v4h-3l-2 3h-3v-2H9v2H6l-1-3a4 4 0 0 1 0-6Zm2 2h.01M11 5h3M19 11l2-2"/>');
    const infinity = icon('<path d="M12 12c-2-3-4-5-6-5a5 5 0 0 0 0 10c2 0 4-2 6-5s4-5 6-5a5 5 0 0 1 0 10c-2 0-4-2-6-5Z"/>');
    dialog.innerHTML = christmas ? `
      <div class="christmas-content">
        <span class="christmas-brand">
          <img class="christmas-logo" src="/images/christmas-stag.webp" alt="">
          Valhalla Office
        </span>
        <h2 id="flash-title">Navidad y Año Nuevo</h2>
        <p class="christmas-offer">${hours} horas por <strong>${money(offer.price)}</strong></p>
        <p class="christmas-stock">Promoción hasta agotar stock</p>
        <button type="button" class="btn flash-buy">Comprar ${hours} horas</button>
      </div>
      <button type="button" class="flash-close" aria-label="Cerrar promoción">×</button>` : `
      <button class="flash-close" aria-label="Cerrar promoción">×</button>
      <img class="flash-logo" src="/images/valhalla-logo.png" alt="Valhalla Office">
      <p class="eyebrow">BLACK MONDAY</p>
      <h2 id="flash-title">AHORRA $45.000</h2>
      <p class="flash-plan">30 horas de box</p>
      <p class="flash-price"><del>$144.990</del> <strong>$99.990</strong></p>
      <p class="flash-unit">$3.333 por hora <small>· Sesiones de 55 minutos</small></p>
      <ul class="flash-benefits">
        <li>${calendar}<span>30 horas<br>de box</span></li>
        <li>${pig}<span>Ahorras<br>$45.000</span></li>
        <li>${infinity}<span>Horas sin<br>vencimiento</span></li>
      </ul>
      <p class="flash-deadline">Hasta el martes 1 de diciembre a las 23:59</p>
      <button type="button" class="btn full flash-buy">Comprar 30 horas →</button>`;
    document.body.append(dialog);
    dialog.querySelector('.flash-close').onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.querySelector('.flash-buy').onclick = async () => {
      dialog.close();
      if (!activePromotion(offer)) { banner.remove(); toast('La promoción terminó.'); return; }
      sessionStorage.setItem(promotionIntent, offer.id);
      if (state) {
        try { await reload(); } catch (error) { toast(error.message); }
      } else {
        document.querySelector('#auth-form input[name="email"]')?.focus();
        toast(`Inicia sesión o regístrate para comprar las ${hours} horas.`);
      }
    };
    dialog.showModal();
  };

  if (!promotionSeen.has(seenKey) && !sessionStorage.getItem(promotionIntent)) {
    promotionSeen.add(seenKey);
    banner.click();
  }
}

function showAccountPromotion(openCheckout) {
  if (openCheckout || adminMode()) return;
  showPromotionDialog(state.promotion, document.querySelector('#content'), `account:${state.user.id}`);
}

function pendingPromotion() {
  if (!sessionStorage.getItem(promotionIntent) || adminMode()) return false;
  if (!activePromotion(state.promotion) || state.promotion.id !== sessionStorage.getItem(promotionIntent)) {
    sessionStorage.removeItem(promotionIntent);
    toast('La promoción ya no está disponible.');
    return false;
  }
  if (state.user.profile_required) return false;
  view = 'packages';
  return Boolean(state.user.email_verified);
}

function finishPromotion(openCheckout) {
  if (!openCheckout) return;
  const plan = state.catalog.find(item => item.promotion);
  if (!plan) return;
  sessionStorage.removeItem(promotionIntent);
  purchaseModal(plan);
}

function auth(register = false, administrator = false) {
  adminData=null;
  multiBooking=false;selectedBookings=[];menuScrollLeft=0;
  disposeWelcomeCarousel();
  root.innerHTML = `<div class="auth welcome-layout"><section class="auth-story">
    ${brand}
    <div class="welcome-story-body">
      <h1>Sigue tu vocación.<br><em>Nosotros tenemos el espacio.</em></h1>
      ${welcomeCarousel()}
      <div class="welcome-actions">
        ${officeGallery.length?'<a class="btn ghost" href="#office-gallery-title">Ver todos los espacios</a>':''}
        <button type="button" class="btn ghost" id="welcome-values">Valores</button>
      </div>
    </div>
    </section>
    <section class="auth-form"><div class="auth-inner">
    ${!administrator&&!register?'<div class="welcome-signup"><span>¿Usuario nuevo?</span><button type="button" class="btn ghost small" id="auth-switch">Crea tu cuenta</button></div>':''}
    <h2>${administrator?'Acceso administrador':register?'Crea tu cuenta profesional':'<span>¿Ya tienes tu cuenta?</span> Inicia sesión'}</h2>
    ${administrator?'<p class="muted">Ingresa con tu correo autorizado y tu contraseña privada.</p>':register?'<p class="muted">Regístrate y envía tu documentación para comenzar.</p>':'<p class="muted">¿Buscas un box? Inicia sesión para ver la disponibilidad de los box y comprar horas.</p>'}
    ${googleEnabled&&!administrator?'<button type="button" class="btn google-signin full" id="google-access"><svg class="google-icon" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Ingresar con Google</span></button>':''}
    ${microsoftEnabled&&!administrator?`<button type="button" class="btn microsoft-signin full" id="microsoft-access">${microsoftIcon}<span>Ingresar con Microsoft</span></button>`:''}
    <form id="auth-form" class="form-stack">${register ? '<label>Nombre completo<input name="name" autocomplete="name" required minlength="2" maxlength="100"></label><label>Profesión o especialidad<input name="specialty" required minlength="2" maxlength="100" placeholder="Ej. Psicología"></label>' : ''}
    <label>Correo electrónico<input name="email" type="email" autocomplete="username" required maxlength="200" placeholder="tu@correo.cl"></label><label>Contraseña<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" required minlength="${register?10:1}" maxlength="200" placeholder="${register?'Mínimo 10 caracteres':'Tu contraseña'}"></label>
    ${register?'<label>Confirmar contraseña<input name="password_confirmation" type="password" autocomplete="new-password" required minlength="10" maxlength="200" placeholder="Repite tu contraseña"></label>':''}
    <p id="auth-error" class="error" role="alert"></p><button class="btn full" type="submit">${register?'Crear cuenta':'Iniciar sesión'} <span aria-hidden="true">→</span></button></form>
    ${!register?'<button class="text-btn" id="forgot-password">Olvidé mi contraseña</button>':''}
    ${administrator||register?`<div class="auth-switch"><button type="button" class="text-btn" id="auth-switch">${administrator?'Volver al inicio':'¿Ya tienes tu cuenta? Inicia sesión'}</button></div>`:''}
    </div></section></div>${gallerySection()}`;
  bindGallery();
  bindWelcomeCarousel();
  if (!administrator) showPromotionDialog(publicPromotion, document.querySelector('.auth-inner'));
  const googleButton=document.querySelector('#google-access');if(googleButton)googleButton.onclick=()=>continueWithGoogle();
  const microsoftButton=document.querySelector('#microsoft-access');if(microsoftButton)microsoftButton.onclick=()=>continueWithMicrosoft();
  const forgot=document.querySelector('#forgot-password');if(forgot)forgot.onclick=()=>passwordRecovery(false,administrator);
  document.querySelector('#auth-switch').onclick = () => administrator ? auth() : auth(!register);
  document.querySelector('#welcome-values').onclick = () => {
    modal.classList.remove('user-detail-modal');
    modal.innerHTML = `<h2 id="modal-title">Valores</h2>${galleryPlanValues()}<div class="modal-actions"><button type="button" class="btn" id="values-close">Cerrar</button></div>`;
    modal.querySelector('#values-close').onclick = () => modal.close();
    modal.showModal();
  };
  document.querySelector('#auth-form').onsubmit = async event => {
    event.preventDefault(); const form=event.currentTarget, button=form.querySelector('button[type=submit]');button.disabled=true;
    try { const credentials=Object.fromEntries(new FormData(form)); if(register&&credentials.password!==credentials.password_confirmation)throw new Error('Las contraseñas no coinciden.'); credentials.portal=administrator?'admin':'professional'; const result=await api(register?'register':'login', credentials); activeProfile=administrator?'admin':'professional'; view=administrator?'admin':'overview'; await reload({ showPromotion: true }); if(result.email_verification?.message)toast(result.email_verification.message); }
    catch(e) { document.querySelector('#auth-error').textContent=e.message; }
    finally { button.disabled=false; }
  };
}
async function reload({ showPromotion = false } = {}) {
  state = await api('me');
  if (!selectedDate) selectedDate=state.earliest_booking_date||state.today;
  applyBookingsDeepLink();
  if(adminMode()) { adminData=await api('admin');view='admin'; }
  else if(view==='admin') view='overview';
  const openCheckout = pendingPromotion();
  await render();
  finishPromotion(openCheckout);
  if (showPromotion) showAccountPromotion(openCheckout);
}
const navigationIcons={
  "overview": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9.5 20v-7h5v7\"/></svg>",
  "availability": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 3v4m10-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01\"/></svg>",
  "bookings": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"3\"/><path d=\"M7 3v4m10-4v4M3 10h18M8 15l2.5 2.5L16 13\"/></svg>",
  "packages": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 2v20m5-16H9a4 4 0 0 0 0 8h6a4 4 0 0 1 0 8H6\" transform=\"translate(1 -1) scale(.92)\"/></svg>",
  "documents": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2\" y=\"5\" width=\"20\" height=\"15\" rx=\"3\"/><circle cx=\"8\" cy=\"11\" r=\"2\"/><path d=\"M4.5 17c0-4 7-4 7 0m3-7h4m-4 4h4\"/></svg>",
  "profile": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"7\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2\"/></svg>",
  "admin": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"2\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"2\"/></svg>"
};
function shell() {
  disposeWelcomeCarousel();
  const u = state.user;
  const links = adminMode() ? [['admin',isOwner()?'Administración':'Gestión de oficina'],['availability','Disponibilidad']] : [['overview','Mi espacio'],['availability','Disponibilidad'],['bookings','Mis reservas'],['packages','Comprar horas'],['documents','Documentación'],['profile','Mi perfil']];
  root.innerHTML=`<div class="shell"><aside class="sidebar" id="main-sidebar">${brand}<button class="mobile-menu-close btn ghost" aria-label="Cerrar menú">× Cerrar</button><nav aria-label="Navegación principal">${links.map(([id,label])=>`<button class="nav-item ${view===id?'active':''}" data-view="${id}" aria-label="${label}" title="${label}" ${view===id?'aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${navigationIcons[id]}</span><span class="nav-label">${label}</span></button>`).join('')}</nav><div class="sidebar-bottom"><div class="sidebar-note"><strong>Un saldo, tres espacios</strong><p>Tus horas te acompañan en cualquiera de nuestros box.</p></div><div class="profile"><span class="avatar">${escapeHTML(u.name.split(' ').map(s=>s[0]).slice(0,2).join(''))}</span><div><div class="profile-name">${escapeHTML(u.name)}</div><small>${adminMode()?(isOwner()?'Administración':'Gestión de oficina'):escapeHTML(u.specialty)||'Perfil profesional'}</small></div></div><button class="btn ghost small full" data-logout>Cerrar sesión</button></div></aside>
  <button class="menu-backdrop" aria-label="Cerrar menú" hidden></button><main class="main"><header class="topbar"><button class="mobile-menu-toggle btn ghost small" aria-label="Abrir menú" aria-expanded="false" aria-controls="main-sidebar" title="Expandir menú"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="M8 4v16m4-12 4 4-4 4"/></svg><span>Menú</span></button><span class="topbar-date">Tu espacio profesional / ${links.find(l=>l[0]===view)?.[1]||'Reservas'}</span>${brand}<div class="topbar-right">${state.webpay_mode==='production'?'':'<span class="demo-label">DEMO · SIN COBROS</span>'}${adminMode()?`<span class="pill">${isOwner()?'Administración':'Gestión de oficina'}</span>`:`<span class="pill ${u.verified?'approved':'pending'}">${u.verified?(u.identity_source==='administrator'?'✓ Cuenta administradora':u.identity_source==='personal'?'✓ Aprobación personal':u.identity_source==='legacy'?'✓ Validación anterior':'✓ Documentos aprobados'):'Por verificar'}</span>`}<button class="btn ghost small mobile-logout" data-logout aria-label="Cerrar sesión">Salir</button></div></header>${hasManagementAccess()?`<section class="profile-switcher row spread" aria-label="Cambiar perfil"><div><strong>Perfil activo</strong><p>${adminMode()?(isOwner()?'Administración del centro':'Consulta de agenda, pagos, perfiles y carga de horas'):'Tu agenda y saldo personal'}</p></div><div class="row"><button class="btn ${adminMode()?'':'ghost'} small" data-mode="admin" aria-pressed="${adminMode()}">${isOwner()?'Administración':'Gestión de oficina'}</button><button class="btn ${adminMode()?'ghost':''} small" data-mode="professional" aria-pressed="${!adminMode()}">Perfil profesional</button></div></section>`:''}${!u.email_verified?`<div class="notice" role="status"><strong>Confirma tu correo electrónico</strong><p>${state.email_delivery_available?(state.email_verification_delivery==='accepted'?'El proveedor aceptó tu correo de confirmación. Revisa entrada y spam.':state.email_verification_delivery==='error'?'No se pudo enviar la confirmación. Administración debe revisar el diagnóstico de correo.':'Tu correo aún no está confirmado. Solicita un enlace con el botón de abajo.'):'El envío de confirmaciones todavía no está habilitado. Administración debe configurarlo antes de que puedas confirmar tu correo y reservar.'}</p><button class="btn ghost small" id="resend-email" ${state.email_delivery_available?'':'disabled'}>Reenviar confirmación</button></div>`:adminMode()&&!state.email_delivery_available?'<div class="notice">El envío de correos aún no está habilitado. Configura el servicio de correo para que los profesionales puedan confirmar sus cuentas y reservar.</div>':''}<div id="content"></div></main></div>`;
  const menuButton=document.querySelector('.mobile-menu-toggle'),backdrop=document.querySelector('.menu-backdrop'),sidebar=document.querySelector('.sidebar');
  const closeMenu=()=>{sidebar.classList.remove('menu-open');backdrop.hidden=true;menuButton.setAttribute('aria-expanded','false');};
  menuButton.onclick=()=>{const open=!sidebar.classList.contains('menu-open');sidebar.classList.toggle('menu-open',open);backdrop.hidden=!open;menuButton.setAttribute('aria-expanded',String(open));if(open)sidebar.querySelector('.mobile-menu-close').focus();};
  sidebar.querySelector('.mobile-menu-close').onclick=()=>{closeMenu();menuButton.focus();};backdrop.onclick=closeMenu;
  sidebar.onkeydown=event=>{if(event.key==='Escape'){closeMenu();menuButton.focus();}};
  const navigation=document.querySelector('.sidebar nav');navigation.scrollLeft=menuScrollLeft;
  if(window.matchMedia('(max-width:720px)').matches){const active=navigation.querySelector('[aria-current="page"]');if(active){const item=active.getBoundingClientRect(),frame=navigation.getBoundingClientRect();if(item.right>frame.right)navigation.scrollLeft+=item.right-frame.right;else if(item.left<frame.left)navigation.scrollLeft+=item.left-frame.left;}}
  menuScrollLeft=navigation.scrollLeft;navigation.onscroll=()=>{menuScrollLeft=navigation.scrollLeft;};
  const resend=document.querySelector('#resend-email');if(resend)resend.onclick=async()=>{resend.disabled=true;try{const result=await api('email-verification/resend',{});toast(result.message||'Tu correo ya está confirmado.');await reload();}catch(e){toast(e.message);}finally{resend.disabled=false;}};
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=async()=>{activeProfile=b.dataset.mode;multiBooking=false;selectedBookings=[];view=adminMode()?'admin':'overview';modifying=null;try{await reload();}catch(e){toast(e.message);}});
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;if(view==='availability'&&adminMode()){adminAgendaView='week';adminCalScrollPosition=null;}modifying=null;render().catch(e=>toast(e.message));});
  document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=async()=>{try{await api('logout',{});state=null;selectedDate='';contactsDate='';dailyContacts=null;view='overview';auth();}catch(e){toast(e.message);}});
}
function head(title,subtitle,action='') {return `<div class="page-head"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;}
function gallerySection() {
  if(!officeGallery.length)return '';
  return `<section class="office-gallery" aria-labelledby="office-gallery-title"><div class="gallery-intro"><div class="eyebrow">CONOCE VALHALLA</div><h2 id="office-gallery-title">Un espacio para cada atención</h2><p>Recorre la entrada, la recepción y nuestros tres box. Pulsa una foto para verla completa.</p></div><div class="office-gallery-grid">${officeGallery.map(group=>`<article class="gallery-group"><div class="row spread"><h3>${escapeHTML(group.title)}</h3><span class="pill neutral">${group.photos.length} ${group.photos.length===1?'foto':'fotos'}</span></div><div class="gallery-photos">${group.photos.map((photo,index)=>`<button class="gallery-photo" data-gallery="${escapeHTML(group.id)}" data-photo-index="${index}" aria-label="Ver ${escapeHTML(photo.alt)}"><img src="${escapeHTML(photo.image_url)}" alt="${escapeHTML(photo.alt)}" loading="lazy" decoding="async"></button>`).join('')}</div></article>`).join('')}</div></section>`;
}
function galleryPlanValues() {
  const plans = state?.catalog || galleryCatalog.map(plan =>
    activePromotion(publicPromotion) && publicPromotion.id === String(plan.hours)
      ? {...plan, price: publicPromotion.price} : plan);
  if (!state && activePromotion(publicPromotion) && publicPromotion.hours &&
      !plans.some(plan => plan.hours === publicPromotion.hours)) {
    plans.push(publicPromotion);
    plans.sort((a, b) => a.hours - b.hours);
  }
  if(!plans.length)return '<p class="muted">Los valores no están disponibles en este momento. Vuelve a intentarlo recargando la página.</p>';
  return `<table class="gallery-plan-table"><thead><tr><th scope="col">Horas</th><th scope="col">Valor del plan</th></tr></thead><tbody>${plans.map(plan => {
    const christmas = plan.id === 'christmas_2026';
    return `<tr${christmas?' class="gallery-plan-promo"':''}><td>${escapeHTML(String(plan.hours))} ${plan.hours===1?'hora':'horas'}${christmas?' <span class="gallery-plan-promo-label"><img src="/images/christmas-tree.webp" width="44" height="44" alt=""> <span>Promo hasta agotar stock</span></span>':''}</td><td>${money(plan.price)}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function bindGallery() {
  document.querySelectorAll('[data-gallery]').forEach(button=>button.onclick=()=>{
    const group=officeGallery.find(group=>group.id===button.dataset.gallery);if(!group)return;
    let index=Number(button.dataset.photoIndex||0),valuesOpen=false;
    const show=()=>{
      const photo=group.photos[index];
      modal.innerHTML=`<h2 id="modal-title">${escapeHTML(group.title)}</h2><p class="muted">Foto ${index+1} de ${group.photos.length}</p><img class="room-photo-full" src="${escapeHTML(photo.image_url)}" alt="${escapeHTML(photo.alt)}"><div class="modal-actions gallery-controls">${group.photos.length>1?`<button class="btn ghost small" id="photo-previous" aria-label="Foto anterior">← Anterior</button><button class="btn ghost small" id="photo-next" aria-label="Foto siguiente">Siguiente →</button>`:''}<button type="button" class="btn secondary small" id="photo-values" aria-expanded="${valuesOpen}" aria-controls="photo-plan-values">Valores asociados</button><button class="btn small" id="photo-close">Cerrar foto</button></div><section id="photo-plan-values" class="gallery-plan-values" aria-label="Valores asociados" ${valuesOpen?'':'hidden'}>${galleryPlanValues()}</section>`;
      document.querySelector('#photo-close').onclick=()=>modal.close();
      const valuesButton=modal.querySelector('#photo-values'),valuesPanel=modal.querySelector('#photo-plan-values');
      valuesButton.onclick=()=>{
        valuesOpen=!valuesOpen;valuesPanel.hidden=!valuesOpen;valuesButton.setAttribute('aria-expanded',String(valuesOpen));
        if(valuesOpen)valuesPanel.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});
      };
      const previous=document.querySelector('#photo-previous'),next=document.querySelector('#photo-next');
      if(previous)previous.onclick=()=>{index=(index+group.photos.length-1)%group.photos.length;valuesOpen=false;show();modal.scrollTop=0;};
      if(next)next.onclick=()=>{index=(index+1)%group.photos.length;valuesOpen=false;show();modal.scrollTop=0;};
    };
    show();modal.showModal();
  });
}
function roomPhoto(box, large=false) {
  const group=officeGallery.find(group=>group.box===box);
  const photo=group?.photos[0];
  return photo ? `<button class="room-photo ${large?'room-photo-large':''}" data-gallery="${escapeHTML(group.id)}" data-photo-index="0" aria-label="Ver fotos de ${escapeHTML(group.title)}"><img src="${escapeHTML(photo.image_url)}" alt="${escapeHTML(photo.alt)}" loading="lazy" decoding="async"><span>${escapeHTML(group.title)} · ${group.photos.length} ${group.photos.length===1?'foto':'fotos'}</span></button>` : '';
}
function bookingLinks(b){
  const links=b.links||{};
  if(!links.calendar){
    const compact=value=>new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
    links.calendar='https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Valhalla Office · '+rooms[b.box-1],dates:compact(b.start)+'/'+compact(new Date(new Date(b.start).getTime()+55*60000)),ctz:'America/Santiago',location:'Colo Colo 222, oficina 710',details:'Consulta tu reserva en https://valhallaoffice.cl/#mis-reservas'});
    links.directions='https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:'Valhalla Office, Colo Colo 222, oficina 710'});
  }
  return `<div class="row booking-links"><a class="btn ghost small" href="${escapeHTML(links.calendar)}" target="_blank" rel="noopener noreferrer">Agregar a mi calendario</a><a class="btn ghost small" href="${escapeHTML(links.directions)}" target="_blank" rel="noopener noreferrer">Cómo llegar</a><button class="btn ghost small" data-go="bookings">Mis reservas</button></div>`;
}
function bookingConfirmation(){
  const bookings=state.bookings.filter(booking=>confirmedBookingIds.includes(booking.id)&&booking.status==='confirmed');if(!bookings.length)return '';
  return `<section class="card booking-confirmation" role="region" aria-label="Confirmación de reserva"><span class="eyebrow">Tu espacio está listo</span><h2>${confirmationModified?'Reserva modificada':bookings.length===1?'Reserva confirmada':'Reservas confirmadas'}</h2>${bookings.map(booking=>`<div class="confirmation-reservation"><strong>${rooms[booking.box-1]}</strong><p>${dateText(booking.start)} · ${sessionRange(booking.start)} · Hora de Chile</p><p>Colo Colo 222, oficina 710</p>${bookingLinks(booking)}</div>`).join('')}<p class="confirmation-balance"><strong>Saldo restante: ${pendingBalance()} sesiones</strong></p><p class="data-note">Agregar al calendario abre Google Calendar para que guardes el evento. Si modificas una reserva, actualiza también tu calendario.</p></section>`;
}
function applyBookingsDeepLink(){
  if(!bookingsDeepLink)return;bookingsDeepLink=false;
  const requested=rescheduleDeepLink;rescheduleDeepLink=null;
  try{sessionStorage.removeItem('valhalla-reschedule-link');}catch{}
  try{sessionStorage.removeItem('valhalla-bookings-link');}catch{}activeProfile='professional';view='bookings';history.replaceState(null,'',location.pathname+location.search);
  if(requested){
    const booking=state.bookings.find(b=>String(b.id)===requested);
    if(booking&&canModify(booking)){
      multiBooking=false;selectedBookings=[];modifying=booking;
      selectedDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date(booking.start));
      view='availability';
    }else toast('Esta reserva no está disponible para reagendar. Revisa tus reservas o contacta a administración.');
  }
}
addEventListener('hashchange',()=>{if(location.hash==='#mis-reservas'||/^#reagendar-[1-9][0-9]*$/.test(location.hash)){rescheduleDeepLink=/^#reagendar-([1-9][0-9]*)$/.exec(location.hash)?.[1]||null;try{if(rescheduleDeepLink)sessionStorage.setItem('valhalla-reschedule-link',rescheduleDeepLink);else sessionStorage.removeItem('valhalla-reschedule-link');}catch{}bookingsDeepLink=true;try{sessionStorage.setItem('valhalla-bookings-link','1');}catch{}if(state){applyBookingsDeepLink();render().catch(error=>toast(error.message));}}});
function canCancelReservation(booking) {
  return state.user.can_cancel_reservations && booking.status === 'confirmed' && new Date(booking.start) > new Date();
}

function cancelReservationButton(booking) {
  return canCancelReservation(booking)
    ? `<button class="btn danger small" data-admin="cancel" data-id="${booking.id}">Cancelar y devolver hora</button>`
    : '';
}

function bookingItem(b, actions=true) {
  const modify = actions && canModify(b) ? `<button class="btn ghost small" data-modify="${b.id}">Modificar</button>` : '';
  const cancel = actions ? cancelReservationButton(b) : '';
  return `<div class="booking-item"><div class="booking-info"><span class="box-avatar">0${b.box}</span><div><strong>${rooms[b.box-1]}</strong><p>${dateText(b.start)} · ${sessionRange(b.start)} · 55 min</p>${pill(b.status)} ${b.modifications?(canBookParallel()?`<span class="pill neutral">${b.modifications} cambios administrativos</span>`:'<span class="pill neutral">Cambio utilizado</span>'):''}${b.status==='confirmed'?bookingLinks(b):''}</div></div>${modify||cancel?`<div class="row">${modify}${cancel}</div>`:''}</div>`;
}
function stats() {
  return `<div class="grid stats"><div class="stat"><div class="stat-top"><span>Sesiones disponibles</span><span>◇</span></div><div class="value">${pendingBalance()} <small>ses.</small></div><small>Compartidas entre los 3 box</small></div><div class="stat"><div class="stat-top"><span>Próximas reservas</span><span>◷</span></div><div class="value">${upcoming().length}</div><small>Tu agenda en Valhalla</small></div><div class="stat"><div class="stat-top"><span>Tu cuenta</span><span>✓</span></div><div class="value account-value">${state.user.verified?'Verificada':'En revisión'}</div><small>${state.user.verified?(state.user.email_verified?'Identidad validada':'Falta confirmar tu correo'):'Revisa carnet y certificado de título'}</small></div></div>`;
}
function overview() {
  const first = escapeHTML(state.user.name.split(' ')[0]);
  return head(`Hola, ${first} <span aria-hidden="true">✦</span>`, 'Un buen día empieza con un espacio para ti.', '<button class="btn" data-go="availability">Reservar un box →</button>')+stats()+
  `${!state.user.verified?'<div class="notice">Tu cuenta necesita carnet de identidad aprobado para reservar. <button class="text-btn" data-go="documents">Enviar carnet →</button></div>':''}
  <section class="hero"><div><div class="eyebrow">ESPACIO PARA LO QUE IMPORTA</div><h2>Tú cuidas de tus pacientes.<br>Nosotros, de tu espacio.</h2><p>Elige el box y el horario que mejor se adapten a ti. Tus horas funcionan en los tres espacios.</p><button class="btn" data-go="availability">Ver disponibilidad <span aria-hidden="true">→</span></button></div><div class="hero-art" aria-hidden="true"><div class="arch">01</div><div class="arch">02</div><div class="arch">03</div></div></section>
  <div class="grid columns"><section class="card"><div class="card-head"><h2>Tus próximas atenciones</h2><button class="text-btn" data-go="bookings">Ver todas →</button></div>${upcoming().slice(0,3).map(b=>bookingItem(b)).join('')||empty('Tu agenda está abierta. Reserva tu primera hora.')}</section><section class="card"><h2>Tres box. Tu elección.</h2><p class="section-intro">Un entorno privado para tu práctica profesional.</p>${rooms.map((r,i)=>`<div class="room">${roomPhoto(i+1)||`<span class="room-badge">0${i+1}</span>`}<div><p>${r}</p><small>Uso profesional · Atención de 55 minutos</small></div></div>`).join('')}<small>Horarios: 07:00 a 23:00 · Última reserva: 22:00 · Chile</small></section></div>${gallerySection()}`;
}
function batchBookingSummary(bottom=false){
  const count=selectedBookings.length;
  return `<div class="row spread batch-summary"><strong aria-live="polite">${count} horas seleccionadas · ${Math.max(0,pendingBalance()-count)} sesiones para después</strong><button class="btn" id="${bottom?'confirm-multiple-bottom':'confirm-multiple'}" data-confirm-multiple ${count?'':'disabled'}>Revisar y confirmar horas</button></div>`;
}
function batchBookingPanel(){
  return `<section class="card batch-booking"><div class="row spread"><div><h2>Organiza tus horas</h2><p>Tienes ${pendingBalance()} sesiones disponibles. Puedes reservar varias ahora y dejar las demás para después.</p></div><button class="btn ${multiBooking?'ghost':'secondary'} small" id="toggle-multiple">${multiBooking?'Volver a reserva individual':'Seleccionar varias horas'}</button></div>${multiBooking?`<p class="data-note">Marca horarios en uno o varios días y box. Esta selección todavía no reserva ni descuenta saldo.</p><div class="batch-list">${selectedBookings.map((slot,index)=>`<div class="row spread"><span>${rooms[slot.box-1]} · ${dateText(slot.start)} · ${sessionRange(slot.start)}</span><button class="text-btn" data-remove-selected="${index}" aria-label="Quitar ${rooms[slot.box-1]}, ${dateText(slot.start)}, ${hourText(slot.start)}">Quitar</button></div>`).join('')}</div>${batchBookingSummary()}`:''}</section>`;
}
function bindBatchBookings(){
  const toggle=document.querySelector('#toggle-multiple');if(toggle)toggle.onclick=()=>{multiBooking=!multiBooking;selectedBookings=[];render().catch(e=>toast(e.message));};
  document.querySelectorAll('[data-remove-selected]').forEach(button=>button.onclick=()=>{selectedBookings.splice(Number(button.dataset.removeSelected),1);render().catch(e=>toast(e.message));});
  document.querySelectorAll('[data-confirm-multiple]').forEach(confirm=>confirm.onclick=()=>{
    const slots=selectedBookings.map(slot=>({...slot})).sort((a,b)=>a.start.localeCompare(b.start));
    const remaining=pendingBalance()-slots.length;
    if(!slots.length||remaining<0){toast('Revisa tu selección y el saldo disponible.');return;}
    const request_key=crypto.randomUUID();
    showBookingModal('Confirma tus horas',`<p>Se descontarán ${slots.length} sesiones de tu saldo confirmado. Cada hora dura 55 minutos.</p><ul class="batch-review">${slots.map(slot=>`<li>${rooms[slot.box-1]} · ${dateText(slot.start)} · ${sessionRange(slot.start)}</li>`).join('')}</ul>${remaining>0?`<label class="identity-confirmation"><input type="checkbox" id="book-rest-later" checked>Agendar las ${remaining} sesiones restantes más adelante.</label><p class="data-note">El saldo restante se conserva en tu cuenta, sin elegir fechas ahora.</p>`:'<p>Usarás todas tus sesiones disponibles.</p>'}<p>Se confirma la selección completa. Si algún horario deja de estar disponible, no se confirma ninguno ni se descuenta saldo. Cada reserva tendrá su propia modificación, según las normas.</p>`,'Confirmar horas seleccionadas',async rules_acceptance=>{
      if(remaining>0&&!document.querySelector('#book-rest-later').checked)throw new Error('Marca la opción de agendar el resto después o vuelve para seleccionar más horas.');
      const result=await api('bookings/batch',{slots,request_key,rules_acceptance});selectedBookings=[];multiBooking=false;confirmedBookingIds=result.ids;confirmationModified=false;view='bookings';toast(`${result.ids.length} reservas confirmadas. ${result.remaining??remaining} sesiones quedan disponibles para después.`);
    });
  });
}
const scheduleDay=(value,offset=0)=>new Date(new Date(value+'T12:00:00Z').getTime()+offset*86400000).toISOString().slice(0,10);
function reschedulingToday(){return modifying && canModify(modifying) && new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date(modifying.start))===state.today;}
function scheduleBounds(){return {min:adminMode()||reschedulingToday()?state.today:state.earliest_booking_date||state.today,max:scheduleDay(state.today,90)};}
function weeklyCalendar(data){
  const {min,max}=scheduleBounds(),selected=new Date(selectedDate+'T12:00:00Z');
  const monday=scheduleDay(selectedDate,-((selected.getUTCDay()+6)%7));
  const end=scheduleDay(monday,6),format=new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'});
  const previous=scheduleDay(selectedDate,-7),next=scheduleDay(selectedDate,7);
  return `<section class="week-calendar" aria-label="Calendario semanal"><div class="week-toolbar"><button class="week-arrow" data-week="${previous<min?min:previous}" aria-label="Semana anterior" ${selectedDate<=min?'disabled':''}>‹</button><strong>${new Date(monday+'T12:00:00Z').getUTCDate()}–${new Date(end+'T12:00:00Z').getUTCDate()} · ${format.format(new Date(end+'T12:00:00Z'))}</strong><button class="week-arrow" data-week="${next>max?max:next}" aria-label="Semana siguiente" ${selectedDate>=max?'disabled':''}>›</button><label class="calendar-date-picker">▦<span class="sr-only">Fecha de atención</span><input id="schedule-date" aria-label="Fecha de atención" type="date" value="${selectedDate}" min="${min}" max="${max}"></label></div><div class="week-days">${['Lu','Ma','Mi','Ju','Vi','Sa','Do'].map((label,index)=>{const day=scheduleDay(monday,index),active=day===selectedDate;return `<button class="week-day ${active?'active':''}" data-day="${day}" aria-pressed="${active}" aria-label="${label}, ${day}" ${day<min||day>max?'disabled':''}><span>${label}</span><strong>${Number(day.slice(-2))}</strong>${active?`<i class="week-indicator ${data.slots.some(slot=>slot.boxes.some(box=>box.available))?'has-space':''}" aria-hidden="true"></i>`:'<i aria-hidden="true"></i>'}</button>`;}).join('')}</div></section>`;
}
function adminAgendaSwitcher() {
  return `<div class="admin-agenda-switch" role="group" aria-label="Tipo de visualización de la agenda">
    <button type="button" class="btn ${adminAgendaView==='day'?'':'ghost'} small" data-admin-agenda-view="day" aria-pressed="${adminAgendaView==='day'}">Agenda por día</button>
    <button type="button" class="btn ${adminAgendaView==='week'?'':'ghost'} small" data-admin-agenda-view="week" aria-pressed="${adminAgendaView==='week'}">Vista semanal</button>
  </div>`;
}
async function availability() {
  if(adminMode()&&adminAgendaView==='week')return '<div class="admin-week-shell">'+head('Agenda y ocupación de los box','Vista semanal para consultar todas las reservas por día, horario y box.')+adminAgendaSwitcher()+adminWeeklyCalendar()+'</div>';

  if(selectedDate<scheduleBounds().min)selectedDate=scheduleBounds().min;
  const data=await api((adminMode()?'admin/availability':'availability')+'?date='+selectedDate+(!adminMode()&&modifying?'&reschedule_id='+modifying.id:''));
  return head(adminMode()?'Agenda y ocupación de los box':modifying?'Modifica tu reserva':'Encuentra tu próximo espacio',adminMode()?'Consulta quién reservó cada box, con nombre y horario de atención.':modifying?'Un único cambio, sin consumir sesiones adicionales.':'Sesiones de 55 minutos, con inicios cada hora.')+
  `${adminMode()?adminAgendaSwitcher():''}
  ${modifying?`<div class="notice info">Reserva #${modifying.id}: ${rooms[modifying.box-1]} · ${dateText(modifying.start)} · ${hourText(modifying.start)}. <button class="text-btn" id="abort-change">Salir sin modificar</button></div>`:''}
  ${!state.user.verified&&!adminMode()?'<div class="notice">Para reservar necesitas carnet y certificado de título aprobados, correo confirmado y saldo disponible.</div>':''}
  ${!adminMode()?manualRulesNotice():''}
  ${!adminMode()&&!modifying?batchBookingPanel():''}
  ${weeklyCalendar(data)}<section class="card agenda-card"><div class="calendar-toolbar"><div><button class="btn ghost small" id="refresh-agenda">Actualizar agenda</button><div class="legend"><span><i class="dot"></i>Disponible</span><span><i class="dot busy"></i>No disponible</span></div><p class="data-note">Hora de Chile · 55 min de atención + 5 min de margen · ${canBookParallel()?'Tu cuenta administradora puede reservar horarios futuros sin anticipación mínima':state.user.same_day_booking_privileges?'Tu cuenta puede reservar horarios futuros disponibles, incluso durante el mismo día, sin anticipación mínima.':reschedulingToday()?'Puedes cambiar tu reserva a otra hora de hoy, conservando tu acceso del día. Mínimo 2 horas de anticipación para ambos horarios. Para otro día, reserva hasta las 21:30 del día anterior.':state.user.same_day_access_ready?'Puedes reservar un horario disponible para hoy. Recibirás el código de acceso en la confirmación. Para otras fechas, reserva hasta las 21:30 del día anterior.':'Para reservar con anticipación, confirma hasta las 21:30 del día anterior.'}</p></div></div><div class="table-wrap"><table class="availability"><thead><tr><th scope="col">Hora</th>${rooms.map((r,index)=>`<th scope="col"><span class="room-heading">${r}</span><span class="room-subtitle">${index===2?'Atención infantil':'Espacio profesional'}</span></th>`).join('')}</tr></thead><tbody>${data.slots.map(slot=>`<tr><td>${slot.label}</td>${slot.boxes.map(box=>`<td>${adminMode()&&box.booking?`<div class="admin-occupied ${box.booking.timing==='in_session'?'current':''}"><strong>${adminUserLink(box.booking.user_id,box.booking.name)}</strong><small>${escapeHTML(box.booking.email)}</small><span>${sessionRange(box.booking.start)}</span><small>${timingLabels[box.booking.timing]}</small></div>`:`<button class="slot ${multiBooking&&!modifying&&chosenSlot(box.box,slot.start)?'selected-slot':''}" data-slot="${slot.start}" data-box="${box.box}" ${multiBooking&&!modifying&&!adminMode()?`aria-pressed="${chosenSlot(box.box,slot.start)}"`:""} ${box.available?'':'disabled'} aria-label="${rooms[box.box-1]}, ${slot.label}, ${box.available?'disponible':'no disponible'}">${multiBooking&&!modifying&&chosenSlot(box.box,slot.start)?'Seleccionada':box.available?'Disponible':'—'}</button>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>${!adminMode()&&!modifying&&multiBooking?`<section class="card batch-booking spaced-card" aria-label="Confirmar horarios seleccionados">${batchBookingSummary(true)}</section>`:''}<p class="data-note">${adminMode()?'La agenda muestra reservas y su horario; no confirma presencia física en el centro. ':''}Las reservas se confirman con saldo y verificación vigentes. ${canBookParallel()?'Tu cuenta administradora puede reservar varios box disponibles a la misma hora; cada box descuenta una sesión.':'Un profesional no puede ocupar dos box a la misma hora.'}</p>${!adminMode()&&(state.rooms||[]).length?`<section class="room-gallery" aria-label="Fotos de los box">${state.rooms.map(room=>roomPhoto(room.box,true)).join('')}</section>`:''}`;
}
function bookings() {
  return bookingConfirmation()+head('Tu agenda, en orden',canBookParallel()?'Puedes modificar tus reservas mientras no hayan comenzado.':'Una sola modificación por reserva, con al menos 2 horas de anticipación.','<button class="btn" data-go="availability">Nueva reserva →</button>')+
  `<section class="card"><div class="card-head"><h2>Próximas reservas</h2><span class="pill neutral">${upcoming().length} reservas</span></div>${upcoming().map(b=>bookingItem(b)).join('')||empty('No tienes reservas próximas.')}</section><section class="card spaced-card"><div class="card-head"><h2>Historial</h2></div>${state.bookings.filter(b=>!upcoming().some(u=>u.id===b.id)).map(b=>bookingItem(b,false)).join('')||empty('Aquí aparecerán tus reservas anteriores o canceladas.')}</section><p class="data-note">${state.user.can_cancel_reservations?'Al cancelar una reserva futura, se libera el horario y se devuelve una hora al saldo.':'Para cancelar una reserva, contacta a administración.'}</p>`;
}
function packages() {
  return manualRulesNotice()+head('Comprar horas','Primero compra tus horas y, cuando el pago esté confirmado y tu cuenta validada, agenda con tu saldo en Disponibilidad. Cada hora incluye una sesión de 55 minutos en cualquiera de los tres box.')+
  `<div class="notice info">${state.webpay_mode==='production'?(state.webpay_live_sales_enabled?'Compra tus horas con tarjeta a través de Webpay. El saldo se acredita al verificarse el pago.':'Las compras se están habilitando. Contacta a administración para más información.'):state.webpay_mode==='integration'?'Webpay en ambiente de pruebas: usa únicamente tarjetas de prueba. No se realizan cargos reales. El saldo se carga automáticamente al aprobarse el pago.':'Los pagos siguen siendo simulados; solicitar un plan no genera un cobro real.'} Para reservar necesitas correo confirmado, identidad validada y saldo disponible.</div>`+
  `<div class="grid package-grid">${state.catalog.map(p=>`<section class="package${p.hours===10?' featured':''}${p.id==='christmas_2026'?' christmas-package':''}">${p.id==='christmas_2026'?'<span class="christmas-package-ornament" aria-hidden="true"><img src="/images/christmas-wreath.webp" alt="" width="88" height="88"></span>':''}${p.hours===10?'<span class="recommend">Plan de 10 horas</span>':''}<div class="eyebrow">${p.hours===1?'SESIÓN INDIVIDUAL':p.id==='christmas_2026'?'PLAN MIXTO':'PLAN MIXTO · TODOS LOS BOX'}</div><div class="hours">${p.hours} <span>${p.hours===1?'hora':'horas'}</span></div><p class="muted small-text">${p.hours} ${p.hours===1?'sesión':'sesiones'} · 55 minutos cada una</p><div class="price">${money(p.price)}</div><small>${money(p.price/p.hours)} por sesión</small><ul><li>Usable en cualquiera de los 3 box</li><li>Inicios cada hora, de 07:00 a 22:00 · Cierre: 23:00</li><li>5 minutos de margen entre atenciones</li><li>Uso exclusivo de tu cuenta</li></ul><button class="btn ${p.hours===10?'':'secondary'} full" data-buy="${p.id}" ${state.webpay_mode==='production'&&!state.webpay_live_sales_enabled?'disabled':''}>${state.webpay_mode==='production'?(state.webpay_live_sales_enabled?'Comprar':'Próximamente'):state.webpay_mode==='integration'?'Comprar en Webpay · prueba':'Solicitar'} ${p.hours===1?'sesión':'plan'} →</button></section>`).join('')}</div>
  <section class="card"><div class="card-head"><h2>Mis planes</h2><span class="pill neutral">${pendingBalance()} sesiones disponibles</span></div>${state.packages.length?`<div class="table-wrap"><table><thead><tr><th>Plan</th><th>Sesiones restantes</th><th>Total</th><th>Origen / estado</th></tr></thead><tbody>${state.packages.map(p=>`<tr><td>#${p.id} · ${p.hours} ${p.hours===1?'hora':'horas'}${p.balance_adjustment?`<small>Ajuste administrativo: ${signedSessions(p.balance_adjustment)} sesiones</small>`:''}</td><td>${p.status==='paid'?p.remaining:'No habilitado'}</td><td>${money(p.price)}${p.discount_code?`<small>Código ${escapeHTML(p.discount_code)} · ${p.discount_percent}% de descuento</small>`:''}</td><td>${packageSource(p)} ${pill(p.status)}</td></tr>`).join('')}</tbody></table></div>`:empty('Aún no has solicitado un plan.')}</section>${paymentList()}<p class="data-note">Cada reserva descuenta una sesión. Los planes son personales y sus sesiones se comparten entre box. Los planes existentes conservan su saldo y precio histórico.</p>`;
}
function profile() {
  return head('Mi perfil profesional',state.user.profile_required?'Antes de continuar, completa tu profesión o especialidad. Tus horas ya cargadas se conservan en tu cuenta.':'Tu cuenta conserva el mismo correo, saldo y reservas al cambiar de perfil.')+
    `<section class="card"><form id="profile-form" class="form-stack"><label>Nombre completo<input name="name" autocomplete="name" required minlength="2" maxlength="100" value="${escapeHTML(state.user.name)}"></label><label>Profesión o especialidad<input name="specialty" required minlength="2" maxlength="100" value="${escapeHTML(state.user.specialty)}" placeholder="Ej. Psicología"></label><label>Correo de la cuenta<input type="email" value="${escapeHTML(state.user.email)}" disabled></label><p class="data-note">Cambiar tu nombre requiere una nueva revisión del carnet. Tu correo y permisos se conservan.</p>${googleEnabled&&state.user.role==='professional'?`<div class="notice"><strong>Acceso con Google</strong><p>${state.user.google_linked?'Tu cuenta está vinculada. Puedes iniciar sesión con Google.':'Vincula la cuenta de Google que utiliza este mismo correo. Conservarás tus reservas y saldo.'}</p>${state.user.google_linked?'':'<button class="btn secondary small" type="button" id="link-google">Vincular Google</button>'}</div>`:''}${microsoftEnabled&&state.user.role==='professional'?`<div class="notice"><strong>Acceso con Microsoft</strong><p>${state.user.microsoft_linked?'Tu cuenta está vinculada. Puedes iniciar sesión con Microsoft.':'Vincula tu cuenta personal Hotmail u Outlook con este mismo correo. Conservarás tus reservas y saldo.'}</p>${state.user.microsoft_linked?'':'<button class="btn secondary small" type="button" id="link-microsoft">Vincular Microsoft</button>'}</div>`:''}<p id="profile-error" class="error" role="alert"></p><button class="btn" type="submit">Guardar perfil</button></form></section>`;
}
function documentLinks(document) {
  const files=document.files||[{filename:document.filename,download_url:'/api/documents/'+document.id}];
  return files.map(file=>`<a class="btn ghost small" href="${escapeHTML(file.download_url)}">${escapeHTML(file.filename)}</a>`).join(' ');
}
function documents() {
  if(state.user.identity_source==='administrator')return head('Cuenta administradora habilitada','Tu perfil profesional utiliza los permisos de tu cuenta administradora.')+'<section class="card"><h2>No necesitas aprobar tus documentos</h2><p>Puedes reservar los box disponibles sin anticipación mínima y modificar tus reservas antes de que comiencen. Se mantienen el saldo, las normas y el horario de atención.</p></section>';
  if(state.user.identity_source==='personal')return head('Aprobado personalmente por administración','Administración te conoce y aprobó personalmente tu cuenta.')+'<section class="card"><h2>No necesitas presentar carnet ni certificado de título</h2><p>Para reservar necesitas confirmar tu correo, aceptar las normas de tu plan y contar con sesiones disponibles.</p></section>';
  if(state.user.identity_source==='legacy')return head('Validación anterior reconocida','Administración reconoció tu validación del sistema anterior.')+'<section class="card"><h2>No necesitas reenviar documentos</h2><p>Tu validación anterior se conserva. Para reservar necesitas correo confirmado y sesiones disponibles.</p></section>';
  const uploadSection=(kind,title,copy,input,form)=>`<section class="card spaced-card"><h2>${title}</h2><p class="section-intro">${copy}</p><form id="${form}" data-document-kind="${kind}"><div class="upload-card"><strong>${title}</strong><p>Hasta 5 archivos y 10 MB por envío · Acceso privado</p><label>${kind==='identity'?'Seleccionar archivos':'Seleccionar certificado de título'}<input id="${input}" type="file" multiple required></label></div><p class="muted upload-note">Un nuevo envío de este documento requiere otra revisión. Tus reservas existentes se conservan.</p><p class="error" data-upload-error role="alert"></p><button class="btn" type="submit">${kind==='identity'?'Enviar a revisión →':'Enviar certificado a revisión →'}</button></form></section>`;
  return head('Documentación profesional','Se requieren dos aprobaciones separadas: carnet de identidad y certificado de título.')+
  `<div class="notice ${state.user.verified?'info':''}">${state.user.verified?'✓ Ambos documentos están aprobados. Puedes reservar con correo confirmado y saldo disponible.':'Para reservar deben estar aprobados ambos documentos.'}<p>Carnet: ${state.user.identity_approved?'aprobado':'pendiente de aprobación'} · Certificado de título: ${state.user.degree_approved?'aprobado':'pendiente de aprobación'}</p></div>`+
  uploadSection('identity','Envía tu carnet de identidad','Adjunta el anverso y reverso, juntos o en archivos separados. Administración revisará su legibilidad y correspondencia con tu cuenta.','document-file','upload-form')+
  uploadSection('degree','Envía tu certificado de título','Adjunta tu certificado de título profesional. Administración debe comprobarlo y aprobarlo por separado del carnet.','degree-file','degree-upload-form')+
  `<section class="card spaced-card"><h2>Estado de tus documentos</h2>${state.documents.length?state.documents.map(d=>`<div class="booking-item"><div><strong class="document-name">${escapeHTML(d.filename)}</strong><p class="muted caption-text">${d.kind==='identity'?'Carnet de identidad':d.kind==='degree'?'Certificado de título':'Documento anterior: requiere nueva acreditación'}</p><p class="muted caption-text">Enviado el ${dateText(d.created_at)}</p>${d.note?`<p class="small-text">Observación: ${escapeHTML(d.note)}</p>`:''}</div><div class="row">${pill(d.status)}${documentLinks(d)}</div></div>`).join(''):empty('Todavía no has enviado documentos.')}</section>`;
}
function migrationAdmin() {
  return `<h2>Migración de clientes anteriores</h2><div class="notice">Mientras la plataforma siga sin almacenamiento persistente, usa clientes y saldos ficticios. Antes de migrar saldos reales, confirma que existe un respaldo y que los datos se conservan al desplegar.</div><p class="section-intro">Carga únicamente el saldo restante, sin incluir sesiones ya usadas. Los clientes validados no tendrán que reenviar el carnet; conservarán su cuenta personal y deberán confirmar su correo. Puedes dejar la especialidad vacía: se les pedirá completarla al ingresar. La migración no envía correos de carga de horas.</p>
  <section class="migration-section"><h3>Importar una planilla</h3><p>Desde Excel guarda como CSV. Usa las columnas de la plantilla y conserva sus encabezados. Hasta 500 clientes y 1 MB por archivo.</p><button class="btn ghost small" id="migration-template">Descargar plantilla CSV</button><form id="migration-csv-form" class="form-stack"><label>Planilla CSV<input id="migration-csv" type="file" accept=".csv,text/csv" required></label><label class="identity-confirmation"><input id="migration-csv-validated" type="checkbox" required>Confirmo que todos estos clientes ya tienen su identidad validada en el sistema anterior y que revisé sus saldos.</label><p class="error" id="migration-csv-error" role="alert"></p><button class="btn" type="submit">Revisar planilla</button></form><div id="migration-preview" aria-live="polite"></div></section>
  <section class="migration-section"><h3>Cargar un cliente individual</h3><form id="migration-form" class="form-stack"><label>Nombre completo<input name="name" required minlength="2" maxlength="100"></label><label>Correo del cliente<input name="email" type="email" required maxlength="200"></label><label>Profesión o especialidad (opcional)<input name="specialty" minlength="2" maxlength="100" placeholder="Si queda vacía, se pedirá al ingresar"></label><label>Referencia del sistema anterior<input name="reference" required minlength="2" maxlength="100" placeholder="Ej. antiguo-juanita-001"></label><label>Sesiones restantes<input name="sessions" type="number" min="0" max="10000" step="1" required></label><label>Observación de respaldo (opcional)<textarea name="note" maxlength="500" placeholder="Origen del saldo y fecha de revisión"></textarea></label><label class="identity-confirmation"><input name="identity_confirmed" type="checkbox" required>Confirmo que este cliente ya fue validado y que el saldo es correcto.</label><p class="error" id="migration-error" role="alert"></p><button class="btn" type="submit">Revisar migración</button></form></section>
  <h3>Migraciones registradas</h3><div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Referencia</th><th>Saldo inicial migrado</th><th>Cuenta</th><th>Registro</th></tr></thead><tbody>${(adminData.migrations||[]).map(m=>`<tr><td>${escapeHTML(m.name)}<small>${escapeHTML(m.email)}</small></td><td>${escapeHTML(m.reference)}</td><td>${m.sessions} sesiones<small>${m.identity_valid?'Identidad validada previamente':'Validación retirada: requiere revisión'}</small></td><td>${m.user_id?'Vinculada a #'+m.user_id:'Pendiente de registro'}</td><td>${dateText(m.created_at)}<small>${escapeHTML(m.operator_name)}</small><small>${escapeHTML(m.note)}</small></td></tr>`).join('')||'<tr><td colspan="5">No hay clientes migrados.</td></tr>'}</tbody></table></div>`;
}
function bindMigration() {
  const form=document.querySelector('#migration-form');if(!form)return;
  form.onsubmit=event=>{
    event.preventDefault();const data=Object.fromEntries(new FormData(form));data.sessions=Number(data.sessions);data.identity_confirmed=form.elements.identity_confirmed.checked;
    showModal('Confirmar migración',`<p><strong>${escapeHTML(data.name)}</strong> · ${escapeHTML(data.email)}</p><p>Se cargarán <strong>${data.sessions} sesiones</strong> del sistema anterior. No se cobrará dinero y no se solicitará nuevamente el carnet.</p><p>La referencia y el correo solo pueden importarse una vez. Verifica el titular y el saldo antes de continuar.</p>`,'Migrar cliente',async()=>{await api('admin/migrations',data);toast('Cliente migrado. El saldo quedará en su cuenta personal.');});
  };
  document.querySelector('#migration-template').onclick=()=>{
    const blob=new Blob(['\ufeffreferencia,nombre,correo,especialidad,sesiones,observacion\r\nantiguo-001,Juanita Ejemplo,juanita@example.com,Psicología,10,Saldo restante revisado en sistema anterior\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='plantilla-migracion-valhalla.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const csvForm=document.querySelector('#migration-csv-form'),input=document.querySelector('#migration-csv'),box=document.querySelector('#migration-preview');let csvText=null;
  const clear=()=>{csvText=null;box.innerHTML='';};input.onchange=clear;document.querySelector('#migration-csv-validated').onchange=clear;
  csvForm.onsubmit=async event=>{
    event.preventDefault();clear();const button=csvForm.querySelector('button');button.disabled=true;
    document.querySelector('#migration-csv-error').textContent='';
    try{
      const file=input.files[0];if(!file||file.size>1000000)throw new Error('Selecciona un CSV de hasta 1 MB.');
      const bytes=await file.arrayBuffer();let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{text=new TextDecoder('windows-1252').decode(bytes);}
      const result=await api('admin/migrations/preview',{csv:text,identity_confirmed:document.querySelector('#migration-csv-validated').checked});csvText=text;
      box.innerHTML=`<h3>Vista previa: ${result.count} clientes · ${result.sessions} sesiones</h3><p>No se ha guardado ningún cambio. Revisa nombres, correos y saldos.</p><div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Correo</th><th>Sesiones</th><th>Referencia</th></tr></thead><tbody>${result.rows.map(row=>`<tr><td>${escapeHTML(row.name)}</td><td>${escapeHTML(row.email)}</td><td>${row.sessions}</td><td>${escapeHTML(row.reference)}</td></tr>`).join('')}</tbody></table></div><button class="btn" id="commit-migration">Confirmar importación</button>`;
      document.querySelector('#commit-migration').onclick=()=>showModal('Importar clientes validados',`<p>Se importarán <strong>${result.count} clientes</strong> con <strong>${result.sessions} sesiones restantes</strong>. La importación es completa: si una fila ya existe o es inválida, no se cargará ninguna.</p>`,'Importar clientes',async()=>{await api('admin/migrations/import',{csv:csvText,identity_confirmed:true});csvText=null;toast('Planilla importada correctamente.');});
    }catch(error){document.querySelector('#migration-csv-error').textContent=error.message;}finally{button.disabled=false;}
  };
}
const paymentStates={creating:'Preparando pago',ready:'Pendiente en Webpay',uncertain:'Pendiente de conciliación',review:'Revisión requerida',approved:'Aprobado',rejected:'Rechazado',processing:'Comprobando'};
function paymentList(admin=false) {
  const payments=(admin?(adminData.payments||[]):(state.payments||[])).filter(payment=>!admin||showArchivedPlans||!payment.archived);
  if(!payments.length)return '';
  return `<section class="card spaced-card"><h2>Compras Webpay</h2><p>Cada operación indica su ambiente. El saldo se acredita solo tras una aprobación verificada con Transbank.</p><div class="table-wrap"><table><thead><tr>${admin?'<th>Profesional</th>':''}<th>Orden</th><th>Plan</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${payments.map(p=>`<tr>${admin?`<td>${escapeHTML(p.name)}</td>`:''}<td>${escapeHTML(p.buy_order)}</td><td>${p.hours===0?'Validación de $50 · sin sesiones':p.hours+' sesiones'}<small>${money(p.amount)} · ${p.environment==='production'?'Cobro real':'Prueba sin cobro'}</small></td><td>${paymentStates[p.state]||escapeHTML(p.state)}${p.archived?'<span class="pill neutral">Archivado</span>':''}</td><td>${(!admin||isOwner())&&!['approved','rejected'].includes(p.state)?`<button class="btn ghost small" data-payment-status="${p.id}" data-payment-admin="${admin}">Consultar estado</button>${!admin&&p.state==='ready'&&p.environment===state.webpay_mode?`<button class="btn small" data-payment-resume="${p.id}">Retomar pago</button>`:''}`:'—'}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function sendToWebpay(checkout, amount, hours) {
  const target=new URL(checkout.url);
  if(target.protocol!=='https:'||target.hostname!==(checkout.mode==='production'?'webpay3g.transbank.cl':'webpay3gint.transbank.cl')||!['integration','production'].includes(checkout.mode)||target.pathname!=='/webpayserver/initTransaction'||target.username||target.password||target.search||target.hash)throw new Error('Destino de pago inválido.');
  try{sessionStorage.setItem('valhalla-webpay-checkout',String(checkout.payment_id));}catch{}
  const form=document.createElement('form');form.method='POST';form.action=checkout.url;
  const token=document.createElement('input');token.type='hidden';token.name='token_ws';token.value=checkout.token;form.appendChild(token);document.body.appendChild(form);
  if(checkout.mode==='production')window.valhallaMeta?.trackCheckout(amount,hours);
  form.submit();
}
let checkoutReturnBusy=false;
async function discardReturnedCheckout(){
  if(!state||checkoutReturnBusy)return;
  let aid;try{aid=Number(sessionStorage.getItem('valhalla-webpay-checkout'));}catch{return;}
  if(!Number.isSafeInteger(aid)||aid<=0)return;
  checkoutReturnBusy=true;
  try{
    const result=await api('webpay/abandon',{id:aid});
    try{if(Number(sessionStorage.getItem('valhalla-webpay-checkout'))===aid)sessionStorage.removeItem('valhalla-webpay-checkout');}catch{}
    if(result.archived){if(modal.open)modal.close();await reload();toast('Compra anterior descartada. Puedes iniciar una nueva compra.');}
  }catch{} // New purchases also retire abandoned attempts if the browser cannot report a return.
  finally{checkoutReturnBusy=false;}
}
window.addEventListener('pageshow',discardReturnedCheckout);
function discountsAdmin(){
  return `<h2>Códigos de descuento</h2><p class="section-intro">Personaliza un código y su porcentaje (1% a 99%). Se aplica a cualquier plan, una vez por compra. Puedes desactivarlo para futuras compras.</p><form id="discount-form" class="form-stack"><label>Código personalizado<input name="code" required minlength="3" maxlength="40" pattern="[A-Za-z0-9_-]{3,40}" placeholder="Ej. BIENVENIDA20"></label><label>Porcentaje de descuento<input name="percent" type="number" min="1" max="99" step="1" required placeholder="Ej. 20"></label><p class="error" id="discount-admin-error" role="alert"></p><button class="btn" type="submit">Guardar código</button></form><div class="table-wrap"><table><thead><tr><th>Código</th><th>Descuento</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${(adminData.discount_codes||[]).map(d=>`<tr><td>${escapeHTML(d.code)}</td><td>${d.percent}%</td><td>${d.active?'Activo':'Desactivado'}</td><td><button class="btn ghost small" data-discount-edit="${escapeHTML(d.code)}">Editar</button> <button class="btn ghost small" data-discount-toggle="${escapeHTML(d.code)}">${d.active?'Desactivar':'Activar'}</button></td></tr>`).join('')}</tbody></table></div>`;
}
function bindDiscounts(){
  const form=document.querySelector('#discount-form');if(!form)return;
  form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;try{await api('admin/discounts',{code:form.elements.code.value,percent:Number(form.elements.percent.value),active:true});await reload();toast('Código guardado.');}catch(e){document.querySelector('#discount-admin-error').textContent=e.message;}finally{button.disabled=false;}};
  document.querySelectorAll('[data-discount-edit]').forEach(b=>b.onclick=()=>{const d=adminData.discount_codes.find(d=>d.code===b.dataset.discountEdit);form.elements.code.value=d.code;form.elements.percent.value=d.percent;form.elements.percent.focus();});
  document.querySelectorAll('[data-discount-toggle]').forEach(b=>b.onclick=async()=>{b.disabled=true;const d=adminData.discount_codes.find(d=>d.code===b.dataset.discountToggle);try{await api('admin/discounts',{code:d.code,percent:d.percent,active:!d.active});await reload();}catch(e){toast(e.message);b.disabled=false;}});
}
async function purchaseModal(plan, resumeId=null){
  const rules=state.purchase_rules;
  if(!rules?.items?.length){toast('No se pudieron cargar las normas. Actualiza la página antes de comprar.');return;}
  const live=state.webpay_mode==='production',validation=plan.id==='validation_50';
  const bank=['integration','production'].includes(state.webpay_mode);
  if (bank && (!state.user.email_verified || (live && !validation && !state.user.purchase_documents_approved))) {
    const accountId = state.user.id;
    try {
      const fresh = await api('me');
      if (fresh.user.id !== accountId || state?.user.id !== accountId) {
        toast('Tu sesión cambió. Actualiza la página antes de comprar.');
        return;
      }
      state.user = fresh.user;
    } catch (error) {
      toast(error.message);
      return;
    }
  }
  if (live && !validation && !state.user.purchase_documents_approved) {
    toast('Para comprar, envía tu carnet y certificado de título desde Documentación y espera su aprobación en esta cuenta.');
    return;
  }
  if(bank&&!state.user.email_verified){toast('Confirma tu correo antes de comprar.');return;}
  const existingPayment=state.payments.find(p=>p.id===resumeId),existingPlan=existingPayment?state.packages.find(p=>p.id===existingPayment.package_id):null;
  let appliedCode=existingPlan?.discount_code||'';
  const shownPrice=existingPayment?.amount??plan.price;
  let quotedPrice=shownPrice;
  const key=crypto.randomUUID();
  const acceptance=()=>({accepted:document.querySelector('#purchase-rules-accepted')?.checked===true,version:rules.version});
  showModal(live?(validation?'Validación de producción · $50':'Comprar horas · Webpay'):bank?'Comprar plan · Webpay de pruebas':'Solicitar paquete',`<p>${validation?'Compra de validación · no acredita sesiones':plan.hours+' sesiones'} · ${money(shownPrice)}${live?'':bank?'. Continuarás al sitio de pruebas de Transbank. No habrá cargos reales.':'. Esta operación es simulada y no genera un cobro real.'}</p><section class="purchase-rules" aria-label="Normas de uso"><h3>Normas de Valhalla Office</h3><ol>${rules.items.map(item=>`<li><strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.text)}</p></li>`).join('')}</ol><p><a href="/normas" target="_blank" rel="noopener">Abrir las normas en otra pestaña</a></p></section><label class="identity-confirmation"><input type="checkbox" id="purchase-rules-accepted">He leído y acepto las 12 normas de uso de Valhalla Office para esta compra.</label><section class="discount-checkout"><h3>¿Tienes un código de descuento?</h3>${validation?'<p>La validación tiene un monto fijo de $50 y no admite descuentos.</p>':plan.promotion&&!resumeId?'<p>El precio de la promoción se aplica automáticamente.</p>':resumeId?'<p>Esta compra conserva el precio y el código con los que fue iniciada.</p>':'<label>Agrega tu código antes de comprar<input id="purchase-discount-code" maxlength="40" autocomplete="off" placeholder="Ej. BIENVENIDA20"></label><button type="button" class="btn secondary" id="apply-discount">Aplicar código</button>'}<p id="discount-result" role="status" aria-live="polite">${appliedCode?`Código ${escapeHTML(appliedCode)} aplicado. `:''}Total a pagar: <strong>${money(shownPrice)}</strong></p><p class="error" id="discount-error" role="alert"></p></section>`,live?(validation?'Pagar $50 con tarjeta real':'Pagar con Webpay'):bank?'Ir a Webpay de pruebas':'Solicitar sin cobro',async()=>{
    const input=document.querySelector('#purchase-discount-code');if(input&&input.value.trim().toUpperCase()!==appliedCode)throw new Error('Aplica el código para revisar el precio antes de comprar, o deja el campo vacío.');
    const rules_acceptance=acceptance();if(!rules_acceptance.accepted)throw new Error('Debes aceptar las normas para continuar.');
    if(bank)sendToWebpay(await api('webpay/create',{catalog_id:plan.id,idempotency_key:key,rules_acceptance,discount_code:appliedCode,expected_price:quotedPrice,resume_payment_id:resumeId}),quotedPrice,plan.hours);
    else{await api('packages',{catalog_id:plan.id,rules_acceptance,discount_code:appliedCode,expected_price:quotedPrice});toast('Solicitud registrada. Pago simulado pendiente de confirmación.');}
  });
  const checkbox=document.querySelector('#purchase-rules-accepted'),button=document.querySelector('#modal-confirm');button.disabled=true;checkbox.onchange=()=>button.disabled=!checkbox.checked;
  const apply=document.querySelector('#apply-discount'),input=document.querySelector('#purchase-discount-code');
  if(apply){
    input.oninput=()=>{appliedCode='';quotedPrice=plan.price;document.querySelector('#discount-result').textContent='Total sin descuento: '+money(plan.price)+'. Aplica el código para ver el nuevo precio.';};
    apply.onclick=async()=>{apply.disabled=true;button.disabled=true;input.disabled=true;try{const quote=await api('discounts/quote',{catalog_id:plan.id,discount_code:input.value});appliedCode=quote.code;quotedPrice=quote.price;input.value=quote.code;document.querySelector('#discount-error').textContent='';document.querySelector('#discount-result').innerHTML=quote.code?`Código <strong>${escapeHTML(quote.code)}</strong> aplicado · ${quote.percent}% de descuento.<br>Precio original: <s>${money(quote.original_price)}</s><br>Ahorras: ${money(quote.discount)}<br>Total a pagar: <strong>${money(quote.price)}</strong>`:`Total a pagar: <strong>${money(quote.price)}</strong>`;}catch(e){appliedCode='';document.querySelector('#discount-error').textContent=e.message;}finally{apply.disabled=false;input.disabled=false;button.disabled=!checkbox.checked;}};
  }

}
function bindPayments() {
  document.querySelectorAll('[data-payment-status]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await api(button.dataset.paymentAdmin==='true'?'admin/webpay/reconcile':'webpay/reconcile',{id:Number(button.dataset.paymentStatus)});await reload();if(result.state==='approved'&&button.dataset.paymentAdmin!=='true')window.valhallaMeta?.trackApprovedPayment(state.payments?.find(p=>p.id===result.payment_id));toast(paymentStates[result.state]||'Estado actualizado.');}catch(error){toast(error.message);button.disabled=false;}});
  document.querySelectorAll('[data-payment-resume]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{const payment=state.payments.find(p=>p.id===Number(button.dataset.paymentResume));purchaseModal(payment.hours===0?{id:'validation_50',hours:0,price:50}:payment.hours===3&&payment.amount===9990?{id:'christmas_2026',hours:3,price:9990,promotion:true}:state.catalog.find(p=>p.id===String(payment.hours)),payment.id);button.disabled=false;}catch(error){toast(error.message);button.disabled=false;}});
}
const mailCategories={invalid_key:'Clave rechazada: revisa VALHALLA_RESEND_API_KEY o la clave del proveedor seleccionado.',permissions_or_domain:'Acceso rechazado: revisa el dominio verificado, el alcance de la clave o filtros del proveedor.',invalid_sender_or_payload:'Revisa el remitente y su dominio autorizado.',invalid_request:'Solicitud rechazada por el proveedor.',provider_endpoint:'No se encontró el servicio del proveedor.',rate_limited:'Se alcanzó un límite del proveedor; revisa el plan y reintenta más tarde.',provider_unavailable:'El proveedor no está disponible temporalmente.',network_error:'No se pudo conectar con el proveedor. Revisa la conexión desde Render.',unexpected_response:'El proveedor devolvió una respuesta no reconocida.',provider_rejected:'El proveedor rechazó la solicitud.',delivery_error:'El servicio no confirmó el envío.',account_or_limit:'No se envió: cuenta profesional no disponible o enlace solicitado recientemente.'};
function emailAdmin() {
  const config=adminData.email_config||{};
  return `<h2>Servicio de correo</h2><p class="section-intro">Comprueba primero el envío a tu correo administrador. Esta prueba no modifica contraseñas ni verifica cuentas. El proveedor debe aceptar el mensaje y después tu buzón debe recibirlo.</p><dl class="mail-config"><dt>Proveedor</dt><dd>${escapeHTML(config.provider||'Sin configurar')}</dd><dt>Remitente</dt><dd>${escapeHTML(config.sender||'Falta configurar')}</dd><dt>Dirección de los enlaces</dt><dd>${escapeHTML(config.public_url||'Falta configurar')}</dd><dt>Clave privada</dt><dd>${config.api_key_present?'Configurada (valor oculto)':'No configurada'}</dd><dt>Configuración básica</dt><dd>${config.configured?'Completa: falta comprobar envío y recepción':'Incompleta o inválida'}</dd></dl><button class="btn" id="email-test" ${config.configured?'':'disabled'}>Enviar prueba a mi correo administrador</button><p id="email-test-result" role="status"></p><div class="spaced-card"><h3>Prueba del aviso de cambio de plataforma</h3><p>Envío único a <strong>clubdeamixgpt@gmail.com</strong>, desde el remitente corporativo configurado en Resend. No envía la campaña masiva.</p><button class="btn" id="migration-email-test" ${config.configured && config.provider==='resend'?'':'disabled'}>Enviar prueba de migración</button><p id="migration-email-result" role="status"></p></div><div class="spaced-card"><h3>Campaña: 79 profesionales</h3><p>Selecciona el CSV con los 79 correos aprobados. No se consultan ni modifican saldos.</p><input id="migration-campaign-csv" type="file" accept=".csv,text/csv"><button class="btn" id="migration-campaign-start">Enviar individualmente a los 79</button><p id="migration-campaign-result" role="status"></p></div><p>El destinatario de prueba es únicamente el correo administrador autorizado. Espera un minuto entre pruebas.</p><button class="btn ghost small" id="refresh-mail">Actualizar diagnóstico</button><h3>Últimos intentos</h3><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Tipo / cuenta</th><th>Resultado</th><th>Diagnóstico</th></tr></thead><tbody>${(adminData.mail_events||[]).map(event=>`<tr><td>${dateText(event.created_at)}<small>${hourText(event.created_at)}</small></td><td>${{test:'Prueba administradora',verification:'Confirmación de correo',recovery:'Recuperación de contraseña',admin_signup:'Nueva inscripción → administración',admin_document:'Documento recibido → administración',document_approved:'Documento aprobado → profesional',hours_credited:'Horas cargadas → profesional',booking_confirmed:'Comprobante de reserva',booking_modified:'Reserva modificada',booking_cancelled:'Reserva cancelada'}[event.kind]||escapeHTML(event.kind)}<small>${escapeHTML(event.name||'Sin cuenta destinataria')}</small></td><td>${{pending:'En proceso',accepted:'Aceptado por el proveedor',error:'Error de envío',skipped:'No se intentó enviar'}[event.status]||escapeHTML(event.status)}</td><td>${event.http_status?'HTTP '+event.http_status+' · ':''}${mailCategories[event.category]||'—'}</td></tr>`).join('')||'<tr><td colspan="4">Todavía no hay intentos registrados en esta versión. Envía una prueba.</td></tr>'}</tbody></table></div><h3>Avisos automáticos</h3><p>Inscripciones y documentos se notifican al administrador; las aprobaciones de carnet y título, los comprobantes y las cargas de horas por compra o cortesía se envían al profesional. Si hay un fallo, se reintenta hasta cinco veces.</p><div class="table-wrap"><table><thead><tr><th>Cuenta</th><th>Aviso</th><th>Estado</th><th>Intentos</th></tr></thead><tbody>${(adminData.notification_queue||[]).map(job=>`<tr><td>${escapeHTML(job.name)}</td><td>${{admin_signup:'Nueva inscripción',admin_document:'Documento recibido',document_approved:'Documento aprobado',hours_credited:'Horas cargadas',booking_confirmed:'Reserva confirmada',booking_modified:'Reserva modificada',booking_cancelled:'Reserva cancelada'}[job.kind]||escapeHTML(job.kind)}</td><td>${{pending:'Pendiente',processing:'Enviando',retry:'Pendiente de reintento',failed:'No se pudo enviar',accepted:'Aceptado por el proveedor',superseded:'Sustituido por una actualización'}[job.status]||escapeHTML(job.status)}</td><td>${job.attempts} / 5</td></tr>`).join('')||'<tr><td colspan="4">No hay avisos automáticos nuevos.</td></tr>'}</tbody></table></div><p class="data-note">«Aceptado» no confirma la entrega en el buzón. Comprueba Resend → Emails para conocer entregas o rebotes. Los errores no muestran claves, contenido del correo ni enlaces privados.</p>`;
}
function bindEmailAdmin() {
  const button=document.querySelector('#email-test');
  if(button)button.onclick=async()=>{
    button.disabled=true;
    try{const result=await api('admin/email/test',{});await reload();document.querySelector('#email-test-result').textContent=result.message;}
    catch(error){document.querySelector('#email-test-result').textContent=error.message;button.disabled=false;}
  };
  const migrationButton=document.querySelector('#migration-email-test');
  if(migrationButton)migrationButton.onclick=async()=>{
    if(!confirm('¿Enviar exclusivamente a clubdeamixgpt@gmail.com la prueba corporativa?'))return;
    migrationButton.disabled=true;
    try{const result=await api('admin/email/migration-preview',{confirmation:'ENVIAR PRUEBA VALHALLA'});const output=document.querySelector('#migration-email-result');if(output)output.textContent=result.message;}
    catch(error){const output=document.querySelector('#migration-email-result');if(output)output.textContent=error.message;migrationButton.disabled=false;}
  };
  const bulk=document.querySelector('#migration-campaign-start');
  if(bulk)bulk.onclick=async()=>{
    const file=document.querySelector('#migration-campaign-csv')?.files?.[0];
    if(!file){toast('Selecciona el CSV de los 79 destinatarios.');return;}
    const text=await file.text();
    const rows=text.trim().split(/\r?\n/).slice(1);
    const emails=rows.map(line=>line.split(',')[1]?.replaceAll('"','').trim().toLowerCase()).filter(Boolean);
    if(emails.length!==79 || new Set(emails).size!==79){toast('El archivo debe contener exactamente 79 correos únicos.');return;}
    if(!confirm('Se enviará el correo corporativo, uno por uno, a exactamente 79 destinatarios. ¿Confirmas?'))return;
    bulk.disabled=true;const result=document.querySelector('#migration-campaign-result');
    try{
      for(let i=0;i<79;i++){
        const response=await api('admin/email/migration-campaign',{emails,confirmation:'CONFIRMO 79 DESTINATARIOS'});
        if(response.complete){result.textContent='Campaña completada o ya procesada.';break;}
        result.textContent='Solicitudes individuales aceptadas: '+(i+1)+' de 79.';
        if(i===78)result.textContent='79 solicitudes procesadas; verifica las entregas en Resend.';
      }
    }catch(error){result.textContent='Envío detenido: '+error.message;}
    bulk.disabled=false;
  };
  const refresh=document.querySelector('#refresh-mail');if(refresh)refresh.onclick=()=>reload().catch(error=>toast(error.message));
}
function dailyContactsAdmin() {
  const report=dailyContacts||{contacts:[],emails:[],total_professionals:0,total_bookings:0,total_skedu_bookings:0};
  return `<h2>Correos de profesionales agendados</h2><p class="section-intro">Consolidado de administración por fecha en horario de Chile. Reúne las reservas confirmadas de la plataforma y los agendamientos vigentes importados desde Skedu, una sola vez por correo.</p><div class="row spread"><label>Día del consolidado<input id="daily-contacts-date" type="date" value="${escapeHTML(contactsDate)}" required></label><button class="btn ghost small" id="refresh-daily-contacts">Actualizar consolidado</button></div><p><strong>${report.total_professionals} ${report.total_professionals===1?'profesional':'profesionales'}</strong> · ${report.total_bookings} reservas de la plataforma${report.total_skedu_bookings?` · ${report.total_skedu_bookings} agendamientos de Skedu`:''} · Horario de Chile</p><label>Correos del día<textarea id="daily-email-list" rows="3" readonly placeholder="No hay personas agendadas este día.">${escapeHTML(report.emails.join('; '))}</textarea></label><button class="btn small" id="copy-daily-emails" ${report.emails.length?'':'disabled'}>Copiar correos</button><div class="table-wrap spaced-card daily-contacts-table"><table><thead><tr><th>Profesional</th><th>Correo</th><th>Reservas del día</th></tr></thead><tbody>${report.contacts.map(person=>`<tr><td>${escapeHTML(person.name)}</td><td>${escapeHTML(person.email)}</td><td>${person.bookings.map(booking=>`<div>${rooms[booking.box-1]} · ${sessionRange(booking.start)}<small>Reserva #${booking.id} · Plataforma</small></div>`).join('')}${(person.skedu_bookings||[]).map(booking=>`<div>${rooms[booking.box-1]} · ${hourText(booking.start)}–${hourText(booking.end)}<small>Skedu · ${booking.original_status==='no confirmada'?'No confirmada en origen, incorporada como vigente':'Confirmada en origen'}</small></div>`).join('')}${person.skedu_bookings?.length?`<button class="text-btn" data-remove-skedu="${escapeHTML(person.email)}">Quitar de Skedu para este día</button>`:''}</td></tr>`).join('')||'<tr><td colspan="3">No hay personas agendadas para este día.</td></tr>'}</tbody></table></div><p class="data-note">Esta pantalla no envía correos al copiar ni al importar. Los correos de Skedu se incorporan a los destinatarios del envío automático del código de acceso para su día, cuando el servicio de envío está habilitado. Una importación posterior a ese envío no reenvía automáticamente un código ya emitido.</p>
  <details class="skedu-import spaced-card"><summary>Incorporar agendamientos desde Excel de Skedu</summary><p>Se leerá la segunda hoja del Excel: fecha, persona, correo y horario. No crea reservas en la agenda, no descuenta horas y no envía mensajes al importar.</p><form id="skedu-contacts-form" class="form-stack"><label>Excel original de Skedu (XLSX, hasta 3 MB)<input id="skedu-contacts-file" type="file" accept=".xlsx" required></label><label class="identity-confirmation"><input id="skedu-include-unconfirmed" type="checkbox" checked>Incluir también “No confirmada”: estos agendamientos siguen vigentes.</label><p id="skedu-contacts-error" class="error" role="alert"></p><button class="btn" type="submit">Revisar Excel por fecha</button></form></details>`;
}
function bindDailyContacts() {
  const date=document.querySelector('#daily-contacts-date');if(!date)return;
  date.onchange=()=>{if(date.value){contactsDate=date.value;render().catch(error=>toast(error.message));}};
  document.querySelector('#refresh-daily-contacts').onclick=()=>render().catch(error=>toast(error.message));
  document.querySelector('#copy-daily-emails').onclick=async()=>{
    const text=document.querySelector('#daily-email-list');
    try{await navigator.clipboard.writeText(text.value);toast('Correos del día copiados.');}
    catch{text.focus();text.select();toast('Seleccionados. Usa Copiar o Ctrl+C.');}
  };
  document.querySelectorAll('[data-remove-skedu]').forEach(button=>button.onclick=()=>{
    const person=dailyContacts.contacts.find(person=>person.email===button.dataset.removeSkedu);
    const references=person.skedu_bookings.map(booking=>booking.reference);
    showModal('Quitar contacto de Skedu',`<p>${escapeHTML(person.name)} · ${escapeHTML(person.email)}</p><p>Se quitarán sus agendamientos importados de Skedu del listado y de los futuros envíos de acceso del ${escapeHTML(contactsDate)}. Las reservas creadas en la plataforma se conservan.</p>`,'Quitar de este día',async()=>{await api('admin/daily-contacts/skedu/remove',{references,confirmed:true});toast('Contacto de Skedu retirado para este día.');});
  });
  const form=document.querySelector('#skedu-contacts-form');
  form.onsubmit=async event=>{
    event.preventDefault();const button=form.querySelector('button[type=submit]'),error=document.querySelector('#skedu-contacts-error');button.disabled=true;error.textContent='';
    try{
      const file=document.querySelector('#skedu-contacts-file').files[0];
      if(!file||file.size>3_000_000||!file.name.toLowerCase().endsWith('.xlsx'))throw new Error('Selecciona el Excel XLSX original, de hasta 3 MB.');
      const content=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('No se pudo leer el Excel.'));reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(file);});
      const body={content,include_unconfirmed:document.querySelector('#skedu-include-unconfirmed').checked};
      const preview=await api('admin/daily-contacts/skedu/preview',body);
      showModal('Revisar destinatarios de Skedu',`<p>Segunda hoja: ${escapeHTML(preview.sheet)}. ${preview.total_bookings} agendamientos vigentes; ${preview.unconfirmed} sin confirmación en origen incluidos y ${preview.skipped} excluidos.</p><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Agendamientos</th><th>Correos únicos</th></tr></thead><tbody>${preview.days.map(day=>`<tr><td>${escapeHTML(day.date)}</td><td>${day.bookings}</td><td>${day.contacts}</td></tr>`).join('')}</tbody></table></div><p>Al confirmar se añadirán a “Correos del día” y a los destinatarios del código automático de su fecha. No se envía ningún correo ahora. Volver a importar el mismo Excel no duplica agendamientos ni destinatarios.</p>`,'Incorporar al listado y al envío automático',async()=>{await api('admin/daily-contacts/skedu/import',{...body,confirmed:true});toast('Agendamientos de Skedu incorporados por fecha. No se enviaron correos al importar.');});
    }catch(e){error.textContent=e.message;}
    finally{button.disabled=false;}
  };
}
function transbankAdmin() {
  const config=adminData.webpay_config||{mode:'disabled',commerce_code:'',sandbox_enabled:false};
  if(config.mode==='production')return `<section class="webpay-settings"><div class="eyebrow">WEBPAY PLUS · PRODUCCIÓN</div><h2>Pagos con Transbank</h2><p>Código de comercio: <strong>${escapeHTML(config.commerce_code)}</strong></p><p>${config.live_sales_enabled?'Ventas reales habilitadas.':'Ventas normales pausadas hasta completar la validación de $50 y activarlas.'}</p><button class="btn" id="webpay-validation">Realizar compra de validación de $50</button><p class="data-note">Usa una tarjeta real. Esta compra no agrega horas a tu cuenta.</p>${config.validation_paid?`<p>Compra de $50 aprobada y verificada con Transbank.</p><button class="btn secondary" id="webpay-live-sales" data-enabled="${!config.live_sales_enabled}">${config.live_sales_enabled?'Pausar ventas reales':'Activar ventas reales'}</button>`:'<p>Cuando se confirme el pago, aparecerá la opción de activar las ventas normales.</p>'}<p>La clave privada se guarda únicamente en Render.</p></section>${paymentList(true)}`;
  return `<div class="webpay-settings"><div class="row spread"><div><span class="eyebrow webpay-brand">WEBPAY PLUS · TRANSBANK</span><h2>Pagos con Transbank</h2></div><span class="pill ${config.sandbox_enabled?'pending':'neutral'}">${config.sandbox_enabled?'Pruebas activas':'Desactivado'}</span></div><p>Permite preparar la compra de planes con tarjetas de crédito o débito a través de Webpay Plus.</p><form id="webpay-settings-form" class="form-stack"><label>Código de comercio Webpay Plus<input name="commerce_code" inputmode="numeric" pattern="[0-9]{8,12}" maxlength="12" value="${escapeHTML(config.commerce_code)}" placeholder="Código de comercio entregado por Transbank" aria-describedby="commerce-help"></label><p id="commerce-help" class="muted">Usa el código que Transbank confirme para tu integración directa, tal como fue entregado, sin agregar ceros. Guardarlo aquí prepara la configuración; no activa cargos reales.</p><label class="webpay-toggle"><span><strong>Habilitar Webpay de pruebas</strong><small>Usa únicamente tarjetas de prueba. No mueve dinero.</small></span><input type="checkbox" role="switch" name="sandbox_enabled" ${config.sandbox_enabled?'checked':''}></label><div class="notice info"><strong>Activación de cobros reales pendiente</strong><p>Se necesita almacenamiento persistente para conservar cuentas, compras y saldos; las credenciales de producción de tu contrato directo y una prueba completa de integración. La clave secreta se guarda únicamente en Render.</p></div><p id="webpay-settings-error" class="error" role="alert"></p><button class="btn" type="submit">Guardar configuración</button></form><div class="webpay-operation"><h3>Acreditación de planes</h3><p>El pago aprobado debe coincidir con la orden, el importe y la cuenta que inició la compra. Solo entonces se cargan las sesiones, una vez. Un pago rechazado o pendiente no carga saldo.</p><p class="muted">Retorno de Webpay: <code>${escapeHTML(config.return_url||'https://valhallaoffice.cl/api/webpay/return')}</code></p></div></div>${paymentList(true)}`;
}
function bindTransbankAdmin(){
  const validation=document.querySelector('#webpay-validation');if(validation)validation.onclick=()=>purchaseModal({id:'validation_50',hours:0,price:50});
  const sales=document.querySelector('#webpay-live-sales');if(sales)sales.onclick=()=>{const enabled=sales.dataset.enabled==='true';showModal(enabled?'Activar ventas reales':'Pausar ventas reales',`<p>${enabled?'Los clientes podrán comprar planes con tarjetas reales y se acreditarán las horas tras la aprobación de Transbank.':'Se pausarán nuevas compras. Los pagos ya iniciados seguirán conciliándose y los saldos se conservan.'}</p>`,enabled?'Activar ventas':'Pausar ventas',async()=>{await api('admin/webpay/live-sales',{enabled,confirmed:true});toast(enabled?'Ventas reales activadas.':'Ventas pausadas.');});};
  const form=document.querySelector('#webpay-settings-form');if(!form)return;
  form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;
    try{await api('admin/webpay/settings',{commerce_code:form.elements.commerce_code.value,sandbox_enabled:form.elements.sandbox_enabled.checked});await reload();toast('Configuración guardada. Los cobros reales siguen desactivados.');}
    catch(error){document.querySelector('#webpay-settings-error').textContent=error.message;button.disabled=false;}
  };
}
const manualMethods={cash:'Efectivo',transfer:'Transferencia',courtesy:'Cortesía administrativa'};
const packageSource=plan=>plan.source==='manual_credit'?(manualMethods[plan.manual_method]||'Carga administrativa'):plan.source==='migration'?'Saldo anterior':plan.source==='webpay_integration'?'Webpay · pruebas':plan.source==='webpay_production'?'Webpay · pago real':plan.source==='webpay_validation'?'Validación productiva · $50 · sin sesiones':'Pago simulado';
function manualCreditsAdmin(){
  const users=adminData.users.filter(user=>user.active&&!user.deleted_at&&!user.blocked_email&&(user.role==='professional'||user.owner_booking_privileges));
  return `<h2>Cargar horas a un profesional</h2><p class="section-intro">Registra un pago que ya recibiste en efectivo o transferencia, o una cortesía autorizada. No se cobra ni se transfiere dinero desde esta pantalla.</p><form id="manual-credit-form" class="form-stack manual-credit-form"><label>Profesional<select name="user_id" required><option value="">Selecciona una cuenta existente</option>${users.map(user=>`<option value="${user.id}">${escapeHTML(user.name)} · ${escapeHTML(user.email)}</option>`).join('')}</select></label><div class="manual-credit-fields"><label>Sesiones a cargar<input name="hours" type="number" min="1" max="200" step="1" required placeholder="Ej. 5"></label><label>Medio de pago o motivo<select name="method" required><option value="cash">Efectivo</option><option value="transfer">Transferencia</option><option value="courtesy">Cortesía administrativa</option></select></label><label>Monto recibido (CLP)<input name="amount" type="number" min="1" max="100000000" step="1" required placeholder="Ej. 28990"></label></div><label>Fecha de recepción<input name="received_on" type="date" value="${state.today}" max="${state.today}" required></label><label><span id="manual-reference-label">Referencia única del pago o carga</span><input name="reference" minlength="3" maxlength="120" required placeholder="Ej. Banco/fecha/operación o Caja/fecha/comprobante"></label><label>Observación de respaldo (opcional)<textarea name="note" maxlength="500" placeholder="Indica qué verificaste o el motivo de la cortesía"></textarea></label><label class="identity-confirmation"><input type="checkbox" name="confirmed" required>Confirmo que verifiqué el pago recibido o autoricé esta cortesía.</label><p class="data-note">Las horas se cargarán de inmediato en esa cuenta. El profesional aceptará las normas al agendar, antes de confirmar su reserva. Esta carga no aprueba documentos ni confirma su correo.</p><p class="error" id="manual-credit-error" role="alert"></p><button class="btn" type="submit">Revisar carga de horas</button></form><h3 class="manual-credit-history">Historial de cargas manuales</h3>${(adminData.manual_credits||[]).length?`<div class="table-wrap"><table><thead><tr><th>Profesional</th><th>Sesiones</th><th>Pago / referencia</th><th>Respaldo</th><th>Registro</th></tr></thead><tbody>${adminData.manual_credits.map(item=>`<tr><td>${adminUserLink(item.user_id,item.name)}<small>${escapeHTML(item.email)}</small></td><td>${item.hours}<small>${item.remaining} restantes · plan #${item.package_id}</small></td><td>${manualMethods[item.method]} · ${money(item.amount)}<small>${escapeHTML(item.reference)}</small><small>Recepción: ${escapeHTML(item.received_on)}</small></td><td>${escapeHTML(item.note)}</td><td>${dateText(item.created_at)} · ${hourText(item.created_at)}<small>${escapeHTML(item.operator_name)}</small></td></tr>`).join('')}</tbody></table></div>`:empty('Todavía no hay cargas manuales.')}`;
}
function bindManualCredits(){
  const form=document.querySelector('#manual-credit-form');if(!form)return;
  const key=crypto.randomUUID();
  form.elements.method.onchange=()=>{const courtesy=form.elements.method.value==='courtesy';form.elements.amount.readOnly=courtesy;form.elements.amount.min=courtesy?'0':'1';form.elements.amount.value=courtesy?'0':'';form.elements.reference.required=!courtesy;document.querySelector('#manual-reference-label').textContent=courtesy?'Referencia de la cortesía (opcional)':'Referencia única del pago o carga';};
  form.onsubmit=event=>{event.preventDefault();
    const fields=Object.fromEntries(new FormData(form));const body={user_id:Number(fields.user_id),hours:Number(fields.hours),amount:Number(fields.amount),method:fields.method,received_on:fields.received_on,reference:fields.reference,note:fields.note,confirmed:form.elements.confirmed.checked,request_key:key};
    const user=adminData.users.find(user=>user.id===body.user_id);if(!user)return;
    showModal('Confirma la carga de horas',`<p><strong>${escapeHTML(user.name)}</strong><br>${escapeHTML(user.email)}</p><div class="modal-detail">${body.hours} sesiones · ${manualMethods[body.method]} · ${money(body.amount)}<br>Referencia: ${escapeHTML(body.reference)||'Se asignará una referencia interna'}<br>Fecha de recepción: ${escapeHTML(body.received_on)}</div><p>Se registrará el saldo exclusivamente en esta cuenta y quedará una constancia administrativa. No se realizará ningún cobro por internet.</p>`,'Confirmar carga de horas',async()=>{const result=await api('admin/manual-credits',body);toast(result.repeated?'La carga ya estaba registrada. No se duplicaron las horas.':'Horas cargadas correctamente.');});
  };
}
function manualRulesNotice(){
  const pending=state.packages.filter(plan=>plan.source==='manual_credit'&&plan.status==='paid'&&plan.remaining>0&&!plan.rules_accepted);
  if(!pending.length)return '';
  return `<div class="notice"><strong>Tienes nuevas horas disponibles</strong><p>Al elegir un horario podrás leer y aceptar las normas antes de confirmar tu reserva. Si prefieres, también puedes revisarlas aquí.</p><div class="row">${pending.map(plan=>`<button class="btn ghost small" data-accept-manual="${plan.id}">Aceptar normas del plan #${plan.id} · ${plan.remaining} sesiones</button>`).join('')}</div></div>`;
}
function bindManualRules(){
  document.querySelectorAll('[data-accept-manual]').forEach(button=>button.onclick=()=>{
    const rules=state.purchase_rules;
    showModal('Normas de tus horas cargadas',`<section class="purchase-rules"><ol>${rules.items.map(item=>`<li><strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.text)}</p></li>`).join('')}</ol></section><label class="identity-confirmation"><input type="checkbox" id="accept-manual-rules">He leído y acepto las 12 normas para usar estas horas.</label>`,'Aceptar normas',async()=>{if(!document.querySelector('#accept-manual-rules').checked)throw new Error('Debes aceptar las normas para continuar.');await api('packages/accept-rules',{package_id:Number(button.dataset.acceptManual),rules_acceptance:{accepted:true,version:rules.version}});toast('Normas aceptadas. Tus horas están listas para reservar cuando completes la validación de tu cuenta.');});
    const checkbox=document.querySelector('#accept-manual-rules'),confirm=document.querySelector('#modal-confirm');confirm.disabled=true;checkbox.onchange=()=>confirm.disabled=!checkbox.checked;
  });
}
function adminUserLink(id,name){return `<button class="text-btn user-detail-link" data-user-detail="${id}">${escapeHTML(name)}</button>`;}
function monthlyPayments(){
  paymentsMonth=paymentsMonth||state.today.slice(0,7);
  const realWebpay=(adminData.payments||[]).filter(p=>p.environment==='production'&&p.state==='approved').map(p=>({...p,method:'webpay',reference:p.buy_order,received_on:new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date(p.approved_at||p.created_at))}));
  const records=[...(adminData.manual_credits||[]),...realWebpay].filter(item=>item.received_on?.slice(0,7)===paymentsMonth&&['cash','transfer','webpay'].includes(item.method));
  const sum=method=>records.filter(item=>!method||item.method===method).reduce((total,item)=>total+item.amount,0);
  return `<section class="monthly-payments" aria-label="Ingresos mensuales"><div class="row spread"><h2>Pagos recibidos por mes</h2><label>Mes de recepción<input id="payments-month" type="month" value="${paymentsMonth}" max="${state.today.slice(0,7)}"></label></div><div class="grid stats"><div class="stat"><div class="stat-top">Total recibido</div><div class="value" data-monthly-total>${money(sum())}</div><small>${records.length} pagos registrados · CLP</small></div><div class="stat"><div class="stat-top">Efectivo</div><div class="value">${money(sum('cash'))}</div></div><div class="stat"><div class="stat-top">Transferencias</div><div class="value">${money(sum('transfer'))}</div></div></div><p class="data-note">Montos brutos: efectivo y transferencia según recepción registrada; Webpay según fecha de aprobación. Se excluyen pagos simulados, Webpay de pruebas, solicitudes pendientes, saldos migrados y cortesías.</p>${records.length?`<div class="table-wrap"><table><thead><tr><th>Recepción</th><th>Profesional</th><th>Medio</th><th>Monto</th><th>Referencia</th></tr></thead><tbody>${records.map(item=>`<tr><td>${escapeHTML(item.received_on)}</td><td>${adminUserLink(item.user_id,item.name)}</td><td>${item.method==='webpay'?'Webpay':manualMethods[item.method]}</td><td>${money(item.amount)}</td><td>${escapeHTML(item.reference)}</td></tr>`).join('')}</tbody></table></div>`:empty('No hay pagos recibidos registrados para este mes.')}</section>`;
}
const signedSessions=value=>value>0?'+'+value:String(value);
function archiveToggle(detail=false){return `<button class="btn ghost small" id="${detail?'detail-toggle-archived':'toggle-archived'}">${showArchivedPlans?'Ocultar planes archivados':'Mostrar planes archivados'}</button>`;}
function planActions(plan){
  if(!isOwner())return '—';
  if(plan.archived_at)return `<span class="pill neutral">Archivado</span><small>${escapeHTML(plan.archive_reason)}</small>`;
  return plan.status==='paid'?`<button class="btn ghost small" data-adjust-plan="${plan.id}">Ajustar saldo</button>`:['pending','rejected'].includes(plan.status)?`<button class="btn danger small" data-archive-plan="${plan.id}">Eliminar de la vista</button>`:'—';
}
function archiveHistory(uid){
  const entries=(adminData.package_archive_events||[]).filter(entry=>entry.user_id===uid);
  return entries.length?`<h3>Historial de planes archivados</h3>${entries.map(entry=>`<p>Plan #${entry.package_id} · ${dateText(entry.created_at)}<br>${escapeHTML(entry.reason)}<br><small>${escapeHTML(entry.operator_name)}</small></p>`).join('')}`:'';
}
function adjustmentHistory(uid){
  const entries=(adminData.session_adjustments||[]).filter(entry=>entry.user_id===uid);
  return `<h3>Historial de ajustes de saldo</h3>${entries.length?`<div class="table-wrap"><table><thead><tr><th>Fecha / plan</th><th>Ajuste</th><th>Saldo anterior</th><th>Saldo final</th><th>Motivo / responsable</th></tr></thead><tbody>${entries.map(entry=>`<tr><td>${dateText(entry.created_at)} · ${hourText(entry.created_at)}<small>Plan #${entry.package_id}</small></td><td>${signedSessions(entry.delta)}</td><td>${entry.before_balance}</td><td>${entry.after_balance}</td><td>${escapeHTML(entry.reason)}<small>${escapeHTML(entry.operator_name)}</small></td></tr>`).join('')}</tbody></table></div>`:'<p>No hay ajustes administrativos registrados.</p>'}`;
}
function bindPlanActions(returnUser=null){
  const scope=returnUser?modal:document;
  scope.querySelectorAll('[data-adjust-plan]').forEach(button=>button.onclick=()=>{
    const plan=adminData.packages.find(plan=>plan.id===Number(button.dataset.adjustPlan));if(!plan)return;
    const user=adminData.users.find(user=>user.id===plan.user_id),key=crypto.randomUUID();modal.close();
    showModal('Ajustar saldo de sesiones',`<p><strong>${escapeHTML(user.name)}</strong> · ${escapeHTML(user.email)}<br>Plan #${plan.id} · saldo disponible: <strong>${plan.remaining} sesiones</strong></p><form id="balance-adjustment-form" class="form-stack"><label>Tipo de ajuste<select name="direction"><option value="subtract">Descontar sesiones</option><option value="add">Sumar sesiones</option></select></label><label>Sesiones a ajustar<input name="sessions" type="number" min="1" max="200" step="1" required></label><label>Motivo del ajuste (opcional)<textarea name="reason" maxlength="500" placeholder="Ej. 3 atenciones realizadas fuera de la plataforma durante la migración"></textarea></label></form><p class="modal-detail" id="adjustment-preview" aria-live="polite">Elige cuántas sesiones sumar o descontar.</p><p class="data-note">Se guardará un historial con el saldo anterior, el saldo final y tu usuario. No se registra un pago ni se modifican las reservas.</p>`,'Guardar ajuste',async()=>{
      const form=document.querySelector('#balance-adjustment-form');if(!form.reportValidity())throw new Error('Completa la cantidad de sesiones.');
      const delta=Number(form.elements.sessions.value)*(form.elements.direction.value==='add'?1:-1);
      await api('admin/session-adjustments',{user_id:plan.user_id,package_id:plan.id,delta,expected_remaining:plan.remaining,reason:form.elements.reason.value,request_key:key});toast('Saldo ajustado y registrado en el historial.');
    },()=>openUserDetail(returnUser||plan.user_id));
    const form=document.querySelector('#balance-adjustment-form');form.oninput=form.onchange=()=>{const amount=Number(form.elements.sessions.value),delta=amount*(form.elements.direction.value==='add'?1:-1);document.querySelector('#adjustment-preview').textContent=`Saldo anterior: ${plan.remaining} · Ajuste: ${signedSessions(delta)} · Saldo final: ${plan.remaining+delta} sesiones`;};
  });
  scope.querySelectorAll('[data-archive-plan]').forEach(button=>button.onclick=()=>{
    const plan=adminData.packages.find(plan=>plan.id===Number(button.dataset.archivePlan));if(!plan)return;modal.close();
    showModal('Eliminar plan de la vista',`<p>Plan #${plan.id} de <strong>${escapeHTML(plan.name)}</strong>.</p><p>Se archivará y dejará de aparecer en las listas habituales de administración y de la cuenta profesional. Su historial se conserva en “Mostrar planes archivados”.</p><form id="archive-plan-form"><label>Motivo (opcional)<textarea name="reason" maxlength="500" placeholder="Ej. Compra pendiente abandonada"></textarea></label></form><p class="data-note">Esto no cancela ni devuelve un pago en Transbank. Si posteriormente se verifica un pago aprobado, el plan volverá a mostrarse y sus sesiones se acreditarán.</p>`,'Eliminar de la vista',async()=>{const form=document.querySelector('#archive-plan-form');if(!form.reportValidity())throw new Error('Revisa los datos del plan.');await api('admin/packages/archive',{package_id:plan.id,reason:form.elements.reason.value});toast('Plan archivado. El historial se conserva.');},returnUser?()=>openUserDetail(returnUser):null);
  });
}
function blockedEmailsAdmin(){
  const entries=adminData.blocked_emails||[];
  return `<section class="spaced-card"><h3>Correos bloqueados</h3><p class="section-intro">El bloqueo impide el acceso con contraseña o Google y nuevos registros con ese correo, incluso si eliminas su cuenta. Quitar el bloqueo no reactiva cuentas desactivadas ni recupera cuentas eliminadas.</p>${entries.length?`<div class="table-wrap"><table><thead><tr><th>Correo</th><th>Registro</th><th>Acción</th></tr></thead><tbody>${entries.map(e=>`<tr><td>${escapeHTML(e.email)}</td><td>${dateText(e.created_at)}<small>${escapeHTML(e.operator_name)}</small>${e.note?`<small>${escapeHTML(e.note)}</small>`:''}</td><td><button class="btn ghost small" data-unblock-email="${escapeHTML(e.email)}">Quitar bloqueo</button></td></tr>`).join('')}</tbody></table></div>`:'<p>No hay correos bloqueados.</p>'}</section>`;
}
function confirmUserAccess(action,userId=null,email=null){
  const user=userId?adminData.users.find(u=>u.id===userId):null;
  const titles={block:'Bloquear correo',unblock:'Desbloquear correo',delete:'Eliminar cuenta'};
  const detail=action==='block'?'Se cerrarán sus sesiones y este correo no podrá entrar ni volver a registrarse, tampoco con Google. Sus reservas y saldo se conservan.':action==='unblock'?'Se quitará el bloqueo de este correo. Si la cuenta está desactivada, seguirá pausada hasta que la actives. Una cuenta eliminada no se recupera con esta acción.':'La cuenta dejará de aparecer en Usuarios y no tendrá acceso. Si no tiene movimientos se retirarán sus datos de perfil y documentos y el correo quedará disponible. Si tiene pagos o reservas, se conservará su historial interno. Esto no cancela reservas ni devuelve pagos.';
  showModal(titles[action],`<p><strong>${escapeHTML(user?.name||email)}</strong>${user?`<br>${escapeHTML(user.email)}`:''}</p><p>${detail}</p><label>Motivo (opcional)<textarea id="user-access-note" maxlength="500"></textarea></label>`,titles[action],async()=>{
    const result=await api('admin/users/access',{action,user_id:user?.id,email:email||user?.email,confirmed:true,note:document.querySelector('#user-access-note').value});
    toast(action==='delete'?(result.history_preserved?'Cuenta eliminada de Usuarios. Historial conservado.':'Cuenta eliminada.'):action==='block'?'Correo bloqueado.':'Bloqueo de correo retirado.');
  });
}
function personalApprovalsAdmin(){
  const users=adminData.users.filter(u=>u.role==='professional'&&u.active&&!u.deleted_at&&!u.blocked_email);
  return `<section class="card spaced-card"><h2>Aprobación personal de administración</h2><p class="section-intro">Para colegas que conoces personalmente. Esta aprobación sustituye la presentación del carnet y del título; no agrega horas ni confirma pagos o correos.</p><form id="personal-approval-form" class="form-stack"><label>Profesional a aprobar<select name="user_id" required><option value="">Selecciona una cuenta</option>${users.filter(u=>!u.personally_approved).map(u=>`<option value="${u.id}">${escapeHTML(u.name)} · ${escapeHTML(u.email)}</option>`).join('')}</select></label><button class="btn" type="submit">Aprobar personalmente</button></form><h3>Cuentas aprobadas personalmente</h3>${users.filter(u=>u.personally_approved).map(u=>{const record=(adminData.personal_approvals||[]).find(p=>p.user_id===u.id&&!p.revoked_at);return `<div class="booking-item"><div>${adminUserLink(u.id,u.name)}<p>${escapeHTML(u.email)}</p><small>${record?`${dateText(record.created_at)} · ${escapeHTML(record.operator_name)}`:''}</small></div><button class="btn ghost small" data-revoke-personal="${u.id}">Retirar aprobación personal</button></div>`;}).join('')||'<p>Sin aprobaciones personales activas.</p>'}</section>`;
}
function confirmPersonalApproval(uid,revoke=false){
  const user=adminData.users.find(u=>u.id===uid);if(!user)return;
  showModal(revoke?'Retirar aprobación personal':'Aprobar personalmente',`<p><strong>${escapeHTML(user.name)}</strong><br>${escapeHTML(user.email)}</p><p>${revoke?'Volverán a aplicarse los requisitos de documentos o validación anterior. Sus reservas y saldo se conservan.':'Confirmas que conoces personalmente a esta persona y autorizas que reserve sin presentar carnet ni certificado de título. Se mantienen correo confirmado, saldo y normas.'}</p><label class="identity-confirmation"><input id="personal-approval-confirmed" type="checkbox">${revoke?'Confirmo que deseo retirar esta aprobación.':'Conozco personalmente a esta persona y autorizo esta excepción.'}</label>`,revoke?'Retirar aprobación':'Confirmar aprobación personal',async()=>{if(!document.querySelector('#personal-approval-confirmed').checked)throw new Error('Confirma la decisión antes de continuar.');await api('admin',{action:'personal_approval',id:uid,decision:revoke?'revoked':'approved',confirmed:true});toast(revoke?'Aprobación personal retirada.':'Cuenta aprobada personalmente por administración.');});
}
function bindAdminDetails(){
  document.querySelectorAll('[data-user-access]').forEach(b=>b.onclick=()=>confirmUserAccess(b.dataset.userAccess,Number(b.dataset.userId)));
  document.querySelectorAll('[data-unblock-email]').forEach(b=>b.onclick=()=>confirmUserAccess('unblock',null,b.dataset.unblockEmail));
  const personalForm=document.querySelector('#personal-approval-form');if(personalForm)personalForm.onsubmit=event=>{event.preventDefault();confirmPersonalApproval(Number(personalForm.elements.user_id.value));};
  document.querySelectorAll('[data-revoke-personal]').forEach(b=>b.onclick=()=>confirmPersonalApproval(Number(b.dataset.revokePersonal),true));
  const month=document.querySelector('#payments-month');if(month)month.onchange=()=>{if(/^\d{4}-\d{2}$/.test(month.value)){paymentsMonth=month.value;render().catch(error=>toast(error.message));}};
  document.querySelectorAll('[data-user-detail]').forEach(button=>button.onclick=()=>openUserDetail(Number(button.dataset.userDetail)));
  bindPlanActions();
  const toggle=document.querySelector('#toggle-archived');if(toggle)toggle.onclick=()=>{showArchivedPlans=!showArchivedPlans;render().catch(error=>toast(error.message));};
}
function openUserDetail(userId){
    const user=adminData.users.find(user=>user.id===userId);if(!user)return;
    const plans=adminData.packages.filter(plan=>plan.user_id===user.id&&(showArchivedPlans||!plan.archived_at)),paid=plans.filter(plan=>plan.status==='paid');
    const bookings=adminData.bookings.filter(booking=>booking.user_id===user.id).sort((a,b)=>b.start.localeCompare(a.start));
    const confirmed=bookings.filter(booking=>booking.status==='confirmed'),time=Date.now();
    const completed=confirmed.filter(booking=>new Date(booking.start).getTime()+55*60000<=time).length;
    const reserved=confirmed.length-completed;
    const remaining=paid.reduce((total,plan)=>total+plan.remaining,0),credited=paid.reduce((total,plan)=>total+plan.hours,0);
    const docs=adminData.documents.filter(doc=>doc.user_id===user.id),credits=(adminData.manual_credits||[]).filter(item=>item.user_id===user.id);
    modal.innerHTML=`<h2 id="modal-title">Ficha de ${escapeHTML(user.name)}</h2><p>${escapeHTML(user.email)} · ${escapeHTML(user.specialty)||'Sin especialidad registrada'}</p><p>Cuenta ${user.deleted_at?'eliminada':user.blocked_email?'con correo bloqueado':user.active?'activa':'inactiva'} · Correo ${user.email_verified?'confirmado':'pendiente'} · ${user.owner_booking_privileges?'Cuenta administradora habilitada':user.personally_approved?'Aprobado personalmente por administración':`Documentación ${user.verified?'validada':'pendiente'}`}</p><div class="grid user-balance-stats"><div class="stat"><div class="stat-top">Horas acreditadas</div><div class="value">${credited}</div></div><div class="stat"><div class="stat-top">Atenciones realizadas</div><div class="value">${completed}</div></div><div class="stat"><div class="stat-top">Reservadas / en curso</div><div class="value">${reserved}</div></div><div class="stat"><div class="stat-top">Saldo disponible</div><div class="value" data-user-balance>${remaining}</div></div></div><p class="data-note">Cada hora equivale a una sesión de 55 minutos. Las horas acreditadas incluyen los saldos migrados; el consumo anterior a la migración no se reconstruye. Las reservas canceladas no cuentan como uso.</p><h3>Planes y saldos</h3><p class="data-note">Los ajustes suman o descuentan saldo sin registrar pagos ni cambiar reservas.</p>${archiveToggle(true)}<div class="table-wrap"><table><thead><tr><th>Plan / origen</th><th>Estado</th><th>Acreditadas</th><th>Ajustes</th><th>Consumidas o reservadas</th><th>Disponibles</th><th>Monto</th><th>Acciones</th></tr></thead><tbody>${plans.map(plan=>`<tr data-detail-plan="${plan.id}"><td>#${plan.id} · ${packageSource(plan)}<small>${dateText(plan.created_at)}</small><small>${plan.rules_accepted_at?'Normas aceptadas':'Sin aceptación registrada'}</small></td><td>${pill(plan.status)}</td><td>${plan.status==='paid'?plan.hours:0}</td><td>${signedSessions(plan.balance_adjustment||0)}</td><td>${plan.status==='paid'?plan.hours+(plan.balance_adjustment||0)-plan.remaining:0}</td><td>${plan.status==='paid'?plan.remaining:0}</td><td>${money(plan.price)}</td><td>${planActions(plan)}</td></tr>`).join('')||'<tr><td colspan="8">Sin planes registrados.</td></tr>'}</tbody></table></div>${adjustmentHistory(user.id)}${archiveHistory(user.id)}<h3>Historial de reservas</h3><div class="table-wrap"><table><thead><tr><th>Reserva</th><th>Espacio</th><th>Fecha / horario</th><th>Estado</th><th>Modificaciones</th></tr></thead><tbody>${bookings.map(booking=>`<tr><td>#${booking.id}</td><td>${rooms[booking.box-1]}</td><td>${dateText(booking.start)}<small>${sessionRange(booking.start)}</small></td><td>${pill(booking.status)}</td><td>${booking.modifications} / 1</td></tr>`).join('')||'<tr><td colspan="5">Sin reservas registradas.</td></tr>'}</tbody></table></div><h3>Pagos externos y cortesías</h3>${credits.map(item=>`<p>${escapeHTML(item.received_on)} · ${manualMethods[item.method]} · ${money(item.amount)} · ${item.hours} sesiones<br>Referencia: ${escapeHTML(item.reference)}<br>${escapeHTML(item.note)}<br><small>Registrado por ${escapeHTML(item.operator_name)} · ${dateText(item.created_at)}</small></p>`).join('')||'<p>Sin cargas manuales.</p>'}${isOwner()?`<h3>Documentación</h3>${docs.map(doc=>`<p>${doc.kind==='identity'?'Carnet':doc.kind==='degree'?'Certificado de título':'Acreditación anterior'} · ${pill(doc.status)}<br>${documentLinks(doc)}</p>`).join('')||'<p>Sin documentos adjuntos.</p>'}`:''}<div class="modal-actions"><button class="btn" id="close-user-detail">Cerrar ficha</button></div>`;
    modal.classList.add('user-detail-modal');modal.showModal();document.querySelector('#close-user-detail').onclick=()=>modal.close();
    bindPlanActions(user.id);const toggle=document.querySelector('#detail-toggle-archived');if(toggle)toggle.onclick=()=>{showArchivedPlans=!showArchivedPlans;modal.close();openUserDetail(user.id);};
}

function administration() {
  const allowedTabs=new Set(['payments','manual_credits','users','bookings']);
  if(!isOwner()&&!allowedTabs.has(adminTab))adminTab='payments';
  const pending=adminData.packages.filter(p=>p.status==='pending'&&!p.archived_at);
  let body='';
  if(adminTab==='discounts') body=discountsAdmin();
  if(adminTab==='daily_contacts') body=dailyContactsAdmin();
  if(adminTab==='email') body=emailAdmin();
  if(adminTab==='whatsapp'&&isOwner()) body=whatsappAdmin();
  if(adminTab==='transbank') body=transbankAdmin();
  if(adminTab==='manual_credits') body=manualCreditsAdmin();
  if(adminTab==='migration') body=migrationAdmin();
  if(adminTab==='payments') body=`<h2>Pagos y paquetes</h2><p class="section-intro">Consulta los planes y su origen. Para pagos recibidos fuera de Webpay, utiliza la pestaña Cargar horas. Las solicitudes simuladas se identifican por separado.</p><div class="table-wrap"><table class="admin-table"><thead><tr><th>Profesional</th><th>Paquete</th><th>Monto del plan</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${adminData.packages.filter(p=>showArchivedPlans||!p.archived_at).map(p=>`<tr><td>${adminUserLink(p.user_id,p.name)}<small>Titular #${p.user_id}</small></td><td>#${p.id} · ${p.hours} h<small>${p.remaining} h restantes · ${packageSource(p)}</small>${p.rules_accepted_at?`<small>Normas aceptadas: ${dateText(p.rules_accepted_at)} · ${hourText(p.rules_accepted_at)}</small>`:'<small>Sin aceptación registrada (plan anterior)</small>'}</td><td>${money(p.price)}${p.discount_code?`<small>Código ${escapeHTML(p.discount_code)} · ${p.discount_percent}% de descuento</small>`:''}</td><td>${pill(p.status)}</td><td>${p.status==='pending'&&!p.archived_at&&p.source==='simulated'&&isOwner()?`<div class="row"><button class="btn small" data-admin="payment" data-id="${p.id}" data-decision="paid">Confirmar pago simulado</button><button class="btn ghost small" data-admin="payment" data-id="${p.id}" data-decision="rejected">Rechazar</button></div>`:''}${planActions(p)}</td></tr>`).join('')}</tbody></table></div>`;
  if(adminTab==='payments') body=monthlyPayments()+archiveToggle()+body+paymentList(true);
  if(adminTab==='documents') body=`<h2>Revisión de documentación</h2><p class="section-intro">Descarga todos los adjuntos del último carnet y revisa ambos lados y su correspondencia con el titular antes de aprobar. Carnet y certificado de título se revisan y aprueban por separado. La revisión habitual requiere ambos documentos; la aprobación personal de administración se gestiona por separado.</p>${adminData.documents.length?`<div class="table-wrap"><table class="admin-table"><thead><tr><th>Profesional</th><th>Documento</th><th>Estado</th><th>Revisión</th></tr></thead><tbody>${adminData.documents.map(d=>{const latest=!adminData.documents.some(x=>x.user_id===d.user_id&&x.kind===d.kind&&x.id>d.id);return `<tr><td>${adminUserLink(d.user_id,d.name)}<small>Titular #${d.user_id}</small></td><td>${documentLinks(d)}<small>${dateText(d.created_at)} · ${d.kind==='identity'?'Carnet':d.kind==='degree'?'Certificado de título':'Acreditación anterior'}</small></td><td>${pill(d.status)}${d.note?`<small>${escapeHTML(d.note)}</small>`:''}</td><td>${latest?`<div class="row"><button class="btn small" data-admin="document" data-id="${d.id}" data-decision="approved">Aprobar</button><button class="btn ghost small" data-admin="document" data-id="${d.id}" data-decision="rejected">Rechazar</button></div>`:'Documento anterior'}</td></tr>`;}).join('')}</tbody></table></div>`:empty('No hay documentos para revisar.')}`;
  if(adminTab==='documents') body=personalApprovalsAdmin()+body;
  if(adminTab==='users') body=`<h2>Profesionales y usuarios</h2><p class="section-intro">${isOwner()?'Puedes gestionar el estado de las cuentas y su acceso de gestión. Los movimientos existentes se conservan.':'Abre el nombre de una persona para consultar sus planes, horas disponibles, pagos y reservas.'}</p><div class="table-wrap"><table class="admin-table"><thead><tr><th>Nombre</th><th>Correo</th><th>Especialidad</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${adminData.users.filter(u=>!u.deleted_at).map(u=>`<tr><td>${adminUserLink(u.id,u.name)}<small>${u.role==='admin'?'Administrador':'Profesional'}</small></td><td>${escapeHTML(u.email)}</td><td>${escapeHTML(u.specialty)||'—'}</td><td><span class="pill ${u.active&&!u.blocked_email?'approved':'rejected'}">${u.blocked_email?'Correo bloqueado':u.active?'Activa':'Inactiva'}</span><small>${u.owner_booking_privileges?'Cuenta administradora habilitada':u.management_granted?'Gestión de oficina autorizada':u.personally_approved?'Aprobado personalmente por administración':u.verified?'Verificada':'Por verificar'}</small></td><td>${u.role==='professional'&&isOwner()?`<button class="btn ghost small" data-admin="user" data-id="${u.id}" data-active="${!u.active}">${u.active?'Desactivar':'Activar'}</button> <button class="btn ghost small" data-user-access="${u.blocked_email?'unblock':'block'}" data-user-id="${u.id}">${u.blocked_email?'Desbloquear correo':'Bloquear correo'}</button> <button class="btn danger small" data-user-access="delete" data-user-id="${u.id}">Eliminar cuenta</button> <button class="btn ghost small" data-management-access="${u.id}" data-management-enabled="${!u.management_granted}">${u.management_granted?'Retirar gestión':'Dar acceso de gestión'}</button>`:'—'}</td></tr>`).join('')}</tbody></table></div>`;
  if(adminTab==='users'&&isOwner()) body+=blockedEmailsAdmin();
  if(adminTab==='bookings') body=`<h2>Agenda general</h2><p class="section-intro">Cancelar una reserva futura libera el box y devuelve 1 hora al paquete original, una sola vez.</p>${adminData.bookings.length?`<div class="table-wrap"><table class="admin-table"><thead><tr><th>Profesional</th><th>Box / fecha</th><th>Estado</th><th>Modificaciones</th><th>Acciones</th></tr></thead><tbody>${adminData.bookings.map(b=>`<tr><td>${adminUserLink(b.user_id,b.name)}<small>Reserva #${b.id}</small></td><td>${rooms[b.box-1]}<small>${dateText(b.start)} · ${sessionRange(b.start)}</small></td><td>${pill(b.status)}</td><td>${b.modifications} / 1</td><td>${cancelReservationButton(b)||'—'}</td></tr>`).join('')}</tbody></table></div>`:empty('No hay reservas registradas.')}`;
  if(adminTab==='audit') body=`<h2>Registro de operaciones</h2><p class="section-intro">Últimas 30 acciones realizadas en el prototipo.</p>${adminData.audit.map(a=>`<div class="audit-item"><strong>${escapeHTML(a.name||'Sistema')}</strong><p>${escapeHTML(a.action)} · registro #${escapeHTML(a.target)}</p><small>${dateText(a.created_at)} · ${hourText(a.created_at)}</small></div>`).join('')||empty('Aún no hay operaciones.')}`;
  return head(isOwner()?'Administración':'Gestión de oficina','La operación de Valhalla, en un solo lugar. Actualización automática cada 30 segundos; se pausa mientras editas o revisas una confirmación.','<button class="btn" data-go="availability">Ver agenda por box →</button>')+`<div class="grid stats"><div class="stat"><div class="stat-top">Profesionales</div><div class="value">${adminData.users.filter(u=>u.role==='professional'&&!u.deleted_at).length}</div><small>Cuentas registradas</small></div><div class="stat"><div class="stat-top">Pagos pendientes</div><div class="value">${pending.length}</div><small>Operaciones simuladas</small></div><div class="stat"><div class="stat-top">Reservas próximas</div><div class="value">${adminData.bookings.filter(b=>b.status==='confirmed'&&new Date(b.start)>new Date()).length}</div><small>Entre los tres box</small></div></div><div class="tabs" role="group" aria-label="Secciones de administración">${[['payments','Pagos'],['manual_credits','Cargar horas'],['discounts','Descuentos'],['transbank','Transbank'],['documents','Documentos'],['users','Usuarios'],['email','Correos'],['whatsapp','WhatsApp'],['daily_contacts','Correos del día'],['migration','Migración'],['bookings','Reservas'],['audit','Actividad']].filter(([id])=>isOwner()||allowedTabs.has(id)).map(([id,label])=>`<button class="tab ${adminTab===id?'active':''}" data-tab="${id}" aria-pressed="${adminTab===id}">${label}</button>`).join('')}</div><section class="card">${body}</section>`;
}

async function render(guard=null) {
  if(state.user.profile_required){view='profile';modifying=null;}
  const generation=++renderGeneration;
  if(adminMode()&&view==='admin'&&adminTab==='whatsapp'&&isOwner()){
    const report=await api('admin/whatsapp');
    if(generation!==renderGeneration||adminTab!=='whatsapp')return;
    whatsappData=report;
  }
  if(adminMode()&&view==='admin'&&adminTab==='daily_contacts'){
    contactsDate=contactsDate||state.today;const requestedDate=contactsDate;
    const report=await api('admin/daily-contacts?date='+encodeURIComponent(requestedDate));
    if(generation!==renderGeneration||!adminMode()||adminTab!=='daily_contacts'||contactsDate!==requestedDate)return;
    dailyContacts=report;
  }
  const html=view==='availability'?await availability():view==='packages'?packages():view==='bookings'?bookings():view==='documents'?documents():view==='profile'?profile():view==='admin'?administration():overview();
  if(generation!==renderGeneration||(guard&&!guard()))return;
  shell();document.querySelector('#content').innerHTML=(view==='documents'&&profileSavedForDocuments?'<div class="notice info" id="profile-saved-notice" role="status" tabindex="-1"><strong>Tu información se actualizó correctamente.</strong><p>Ahora continúa con tu documentación. Envía tu carnet de identidad y tu certificado de título para que administración los revise.</p></div>':'')+html;liveFormDirty=false;liveRefreshPending=false;bind();
}
function canRefreshLive(){
  return state&&!document.hidden&&!modal.open&&!document.querySelector('.sidebar.menu-open')&&!liveFormDirty&&!modifying&&!selectedBookings.length&&
    !document.activeElement?.matches('input,textarea,select,[contenteditable="true"]')&&
    !document.querySelector('#content form button:disabled');
}
async function refreshLiveData(){
  if(liveRefreshBusy||!canRefreshLive())return;
  liveRefreshBusy=true;
  const previousState=state,previousAdmin=adminData,content=document.querySelector('#content'),revision=liveEditRevision;
  const context=[view,adminTab,activeProfile,selectedDate,contactsDate,paymentsMonth].join('|');
  const safe=()=>state===previousState&&content===document.querySelector('#content')&&liveEditRevision===revision&&canRefreshLive()&&[view,adminTab,activeProfile,selectedDate,contactsDate,paymentsMonth].join('|')===context;
  try{
    const fresh=await api('me');if(!safe())return;
    const freshAdmin=adminMode()?await api('admin'):null;if(!safe())return;
    const changed=liveRefreshPending||JSON.stringify(fresh)!==JSON.stringify(previousState)||(freshAdmin&&JSON.stringify(freshAdmin)!==JSON.stringify(previousAdmin));
    if(!changed&&view!=='availability'&&!(adminMode()&&adminTab==='daily_contacts'))return;
    state=fresh;liveRefreshPending=true;if(freshAdmin)adminData=freshAdmin;
    const afterFetchSafe=()=>state===fresh&&content===document.querySelector('#content')&&liveEditRevision===revision&&canRefreshLive()&&[view,adminTab,activeProfile,selectedDate,contactsDate,paymentsMonth].join('|')===context;
    const position={x:scrollX,y:scrollY,tables:[...document.querySelectorAll('.table-wrap')].map(table=>table.scrollLeft),sidebar:document.querySelector('.sidebar')?.scrollTop||0};
    await render(afterFetchSafe);
    if(state===fresh&&document.querySelector('#content')!==content){window.scrollTo(position.x,position.y);document.querySelectorAll('.table-wrap').forEach((table,index)=>table.scrollLeft=position.tables[index]||0);const sidebar=document.querySelector('.sidebar');if(sidebar)sidebar.scrollTop=position.sidebar;}
  }catch{}finally{liveRefreshBusy=false;}
}
setInterval(refreshLiveData,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshLiveData();});
window.addEventListener('focus',refreshLiveData);
modal.addEventListener('close',()=>{if(!modal.open)modal.classList.remove('user-detail-modal');});
function showBookingModal(title,content,label,action,firstSlot=null){
  const rules=state.purchase_rules;
  if(!rules?.items?.length){toast('No se pudieron cargar las normas. Actualiza la página antes de reservar.');return;}
  const acceptance={accepted:true,version:rules.version};
  showModal('Normas para tu reserva',`${firstSlot&&pendingBalance()>1?'<section class="booking-mode-choice"><strong>¿Quieres reservar más de una hora?</strong><p>Puedes elegir otros horarios y confirmarlos todos juntos con tu saldo.</p><button class="btn secondary full" type="button" id="choose-more-hours">Seleccionar varias horas</button></section>':''}<p>Lee y acepta las normas antes de revisar la confirmación. Se aplican a cada hora reservada, también a las horas de cortesía.</p><section class="purchase-rules"><ol>${rules.items.map(item=>`<li><strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.text)}</p></li>`).join('')}</ol></section><label class="identity-confirmation"><input id="booking-rules-accepted" type="checkbox">He leído y acepto las 12 normas para esta reserva o selección de horas.</label>`,'Continuar a la confirmación',async()=>{
    if(!document.querySelector('#booking-rules-accepted').checked)throw new Error('Debes aceptar las normas para continuar.');
    modal.close();showModal(title,content,label,()=>action(acceptance));
    const later=document.querySelector('#book-rest-later');if(later)later.onchange=()=>document.querySelector('#modal-confirm').disabled=!later.checked;
    return false;
  });
  const more=document.querySelector('#choose-more-hours');if(more)more.onclick=()=>{modal.close();multiBooking=true;selectedBookings=[firstSlot];view='availability';render().then(()=>document.querySelector('.batch-booking')?.scrollIntoView({block:'start',behavior:'smooth'})).catch(e=>toast(e.message));};
  const checkbox=document.querySelector('#booking-rules-accepted'),button=document.querySelector('#modal-confirm');button.disabled=true;checkbox.onchange=()=>button.disabled=!checkbox.checked;
}
function showModal(title, content, confirmLabel, action, afterRefresh=null) {
  modal.classList.remove('user-detail-modal');
  modal.innerHTML=`<h2 id="modal-title">${title}</h2>${content}<p class="error modal-error" id="modal-error" role="alert"></p><div class="modal-actions"><button class="btn ghost" id="modal-close">Volver</button><button class="btn" id="modal-confirm">${confirmLabel}</button></div>`;
  modal.showModal();document.querySelector('#modal-close').onclick=()=>modal.close();
  document.querySelector('#modal-confirm').onclick=async event=>{
    const button=event.currentTarget;button.disabled=true;
    try {if(await action()===false)return;modal.close();await reload();if(afterRefresh)afterRefresh();}
    catch(e){document.querySelector('#modal-error').textContent=e.message;}
    finally{button.disabled=false;}
  };
}
function bind() {
  bindWhatsapp();
  document.querySelectorAll('[data-management-access]').forEach(button=>button.onclick=()=>{
    const user=adminData.users.find(user=>user.id===Number(button.dataset.managementAccess)),enabled=button.dataset.managementEnabled==='true';
    showModal(enabled?'Dar acceso de gestión':'Retirar acceso de gestión',`<p><strong>${escapeHTML(user.name)}</strong> · ${escapeHTML(user.email)}</p><p>${enabled?'Podrá consultar quién ocupa los box, ver pagos y perfiles con saldos y cargar horas para sí o para otras personas. Debe tener su correo confirmado.':'Dejará de tener acceso a la gestión de oficina y conservará su perfil profesional.'}</p>` ,enabled?'Dar acceso':'Retirar acceso',async()=>{await api('admin/management-access',{user_id:user.id,enabled,confirmed:true});toast(enabled?'Acceso de gestión autorizado.':'Acceso de gestión retirado.');});
  });
  bindDiscounts();bindMigration();bindPayments();bindEmailAdmin();bindDailyContacts();bindTransbankAdmin();bindBatchBookings();bindManualCredits();bindManualRules();bindAdminDetails();if(adminMode()&&view==='availability'&&adminAgendaView==='week')bindAdminWeeklyCalendar();
  document.querySelectorAll('[data-admin-agenda-view]').forEach(button=>button.onclick=()=>{if(!adminMode())return;adminAgendaView=button.dataset.adminAgendaView;adminCalScrollPosition=null;window.scrollTo(0,0);render().catch(e=>toast(e.message));});
  const refreshAgenda=document.querySelector('#refresh-agenda');if(refreshAgenda)refreshAgenda.onclick=()=>render().catch(e=>toast(e.message));
  bindGallery();
  const linkGoogle=document.querySelector('#link-google');if(linkGoogle)linkGoogle.onclick=()=>continueWithGoogle(true);
  const microsoftLink=document.querySelector('#link-microsoft');if(microsoftLink)microsoftLink.onclick=()=>continueWithMicrosoft(true);
  const profileForm=document.querySelector('#profile-form');if(profileForm)profileForm.onsubmit=async event=>{
    event.preventDefault();const button=profileForm.querySelector('button[type=submit]');button.disabled=true;
    const nextDocuments=state.user.role==='professional'&&(state.user.profile_required||completingGoogleProfile||(state.user.google_linked&&!state.user.specialty?.trim()));
    try{
      await api('profile',Object.fromEntries(new FormData(profileForm)));
      if(nextDocuments){completingGoogleProfile=false;profileSavedForDocuments=!['legacy','personal'].includes(state.user.identity_source);view=profileSavedForDocuments?'documents':'overview';}
      await reload();
      if(nextDocuments){window.scrollTo(0,0);document.querySelector('#profile-saved-notice')?.focus();}
      toast(nextDocuments?(profileSavedForDocuments?'Perfil actualizado. Continúa con tu documentación.':'Perfil actualizado. Ya puedes consultar tus horas y continuar con tus reservas.'):'Perfil profesional actualizado.');
    }catch(e){const error=document.querySelector('#profile-error');if(error)error.textContent=e.message;else toast(e.message);}
    finally{button.disabled=false;}
  };
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{view=b.dataset.go;modifying=null;render().catch(e=>toast(e.message));});
  document.querySelectorAll('[data-modify]').forEach(b=>b.onclick=()=>{multiBooking=false;selectedBookings=[];modifying=state.bookings.find(x=>x.id===Number(b.dataset.modify));selectedDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Santiago'}).format(new Date(modifying.start));view='availability';render().catch(e=>toast(e.message));});
  const abort=document.querySelector('#abort-change');if(abort)abort.onclick=()=>{modifying=null;view='bookings';render().catch(e=>toast(e.message));};
  document.querySelectorAll('[data-day],[data-week]').forEach(button=>button.onclick=()=>{selectedDate=button.dataset.day||button.dataset.week;render().catch(e=>toast(e.message));});
  const date=document.querySelector('#schedule-date');if(date)date.onchange=()=>{if(date.value){selectedDate=date.value;render().catch(e=>toast(e.message));}};
  document.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{
    if(adminMode()){toast('La agenda administrativa es de consulta. Las reservas se crean desde la cuenta profesional.');return;}
    if(!state.user.email_verified){toast('Confirma tu correo electrónico antes de reservar.');return;}
    if(!state.user.verified){toast('Primero envía tu carnet y certificado de título y espera la aprobación de ambos.');return;}
    if(!modifying && pendingBalance()===0){toast('Necesitas sesiones de un plan con pago confirmado.');return;}
    const box=Number(b.dataset.box),start=b.dataset.slot, current=modifying;
    if(multiBooking&&!current){
      const index=selectedBookings.findIndex(slot=>slot.box===box&&slot.start===start);
      if(index>=0)selectedBookings.splice(index,1);
      else{
        if(selectedBookings.length>=Math.min(pendingBalance(),200)){toast('No puedes seleccionar más horas que tu saldo disponible (máximo 200 por operación).');return;}
        if(!canBookParallel()&&(selectedBookings.some(slot=>slot.start===start)||state.bookings.some(booking=>booking.start===start&&booking.status==='confirmed'))){toast('Ya tienes esa hora seleccionada o reservada. No puedes ocupar dos box a la vez.');return;}
        selectedBookings.push({box,start});
      }
      render().catch(e=>toast(e.message));return;
    }

    showBookingModal(current?(canBookParallel()?'Confirma el cambio':'Confirma tu único cambio'):'Tu próxima atención',`<p>${current?(canBookParallel()?'Se conservará tu saldo. Puedes modificar la reserva antes de que comience.':'Se conservará el saldo y se utilizará tu única modificación.'):'Se descontará 1 sesión de tu plan confirmado más antiguo con saldo.'}</p><div class="modal-detail"><strong>${rooms[box-1]}</strong><br>${dateText(start)} · ${sessionRange(start)}<br>Atención: 55 minutos · 5 minutos de margen</div><p>${current?'El horario original se libera solo si el cambio se confirma.':'La reserva y su saldo pertenecen exclusivamente a tu cuenta.'}</p>`,current?'Confirmar cambio':'Confirmar reserva',async rules_acceptance=>{
      const result=await api(current?'bookings/'+current.id:'bookings',{box,start,rules_acceptance});confirmedBookingIds=[current?current.id:result.id];confirmationModified=Boolean(current);modifying=null;view='bookings';toast(current?(canBookParallel()?'Reserva modificada.':'Reserva modificada. Has utilizado tu único cambio.'):'Reserva confirmada. ¡Tu espacio te espera!');
    },current?null:{box,start});
  });
  document.querySelectorAll('[data-buy]').forEach(button=>button.onclick=()=>purchaseModal(state.catalog.find(p=>p.id===button.dataset.buy)));
  document.querySelectorAll('[data-document-kind]').forEach(upload=>upload.onsubmit=async event=>{
    event.preventDefault();const selected=Array.from(upload.querySelector('input[type=file]').files),button=upload.querySelector('button');
    if(!selected.length||selected.length>5||selected.some(file=>!file.size)||selected.reduce((sum,file)=>sum+file.size,0)>10*1024*1024){upload.querySelector('[data-upload-error]').textContent='Selecciona de 1 a 5 archivos, con un total de hasta 10 MB.';return;}
    button.disabled=true;
    try {
      const files=await Promise.all(selected.map(file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('No se pudo leer el archivo.'));reader.onload=()=>resolve({filename:file.name,content:String(reader.result).split(',')[1]});reader.readAsDataURL(file);})));
      await api('documents',{files,kind:upload.dataset.documentKind});toast('Documento enviado a revisión.');await reload();
    }catch(e){upload.querySelector('[data-upload-error]').textContent=e.message;}
    finally{button.disabled=false;}
  });
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{adminTab=b.dataset.tab;render().catch(e=>toast(e.message));});
  document.querySelectorAll('[data-admin]').forEach(b=>b.onclick=()=>{
    const action=b.dataset.admin,decision=b.dataset.decision,active=b.dataset.active==='true';
    const identityReview=action==='document'&&decision==='approved'&&adminData.documents.find(d=>d.id===Number(b.dataset.id))?.kind==='identity';
    const title=action==='payment'?(decision==='paid'?'Confirmar pago simulado':'Rechazar solicitud'):action==='document'?(decision==='approved'?'Aprobar documentación':'Rechazar documentación'):action==='user'?(active?'Activar profesional':'Desactivar profesional'):'Cancelar reserva';
    let copy=action==='payment'?'No se realizará ningún cobro ni devolución real.':action==='document'?'Confirma que revisaste el documento más reciente del profesional.':action==='user'?'Las reservas existentes se conservan. Desactivar cierra las sesiones del profesional.':'Se libera el horario y se devuelve 1 hora al paquete del titular. Esta acción no se puede deshacer.';
    showModal(title,`<p>${copy}</p>${identityReview?'<label class="identity-confirmation"><input type="checkbox" id="identity-confirmed">He revisado ambos lados del carnet y corresponden al titular de esta cuenta.</label>':''}${action==='document'?`<label class="review-label">Observación (opcional)<textarea id="review-note" rows="3" maxlength="500"></textarea></label>`:''}`,'Confirmar',async()=>{await api('admin',{action,id:Number(b.dataset.id),decision,active,identity_confirmed:document.querySelector('#identity-confirmed')?.checked===true,note:document.querySelector('#review-note')?.value||''});toast('Operación registrada.');});
  });
}
function passwordRecovery(reset = false, administrator = false) {
  disposeWelcomeCarousel();
  root.innerHTML=`<main class="email-confirmation">${brand}<section class="card"><div class="eyebrow">ACCESO A TU CUENTA</div><h1>${reset?'Crea una nueva contraseña':'Recuperar contraseña'}</h1><p>${reset?'El enlace dura 30 minutos y se utiliza una sola vez. Al guardar, se cerrarán las sesiones anteriores.':administrator?'La contraseña administradora se configura en Render → tu servicio → Environment → VALHALLA_ADMIN_PASSWORD. Actualízala allí y guarda con un nuevo despliegue. Para una cuenta profesional, usa la recuperación por correo.':'Ingresa el correo con el que registraste tu cuenta profesional. Te enviaremos un enlace para elegir otra contraseña.'}</p>${administrator?'':`<form id="recovery-form" class="form-stack">${reset?'<label>Nueva contraseña<input name="password" type="password" autocomplete="new-password" required minlength="10" maxlength="200"></label><label>Confirmar contraseña<input name="password_confirmation" type="password" autocomplete="new-password" required minlength="10" maxlength="200"></label>':'<label>Correo electrónico<input name="email" type="email" autocomplete="email" required maxlength="200"></label>'}<p id="recovery-error" class="error" role="alert"></p><p id="recovery-result" role="status"></p><button class="btn full" type="submit">${reset?'Guardar nueva contraseña':'Enviar enlace de recuperación'}</button></form>`}<button class="text-btn" id="back-to-login">Volver a iniciar sesión</button></section></main>`;
  document.querySelector('#back-to-login').onclick=()=>{passwordResetToken=null;auth(false,administrator);};
  const form=document.querySelector('#recovery-form');if(!form)return;
  form.onsubmit=async event=>{
    event.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;
    document.querySelector('#recovery-error').textContent='';
    try{
      const body=Object.fromEntries(new FormData(form));
      if(reset&&body.password!==body.password_confirmation)throw new Error('Las contraseñas no coinciden.');
      if(reset)body.token=passwordResetToken;
      const result=await api(reset?'password-reset/confirm':'password-reset/request',body);
      document.querySelector('#recovery-result').textContent=reset?'Contraseña actualizada. Inicia sesión con tu nueva contraseña.':result.message;
      if(reset){passwordResetToken=null;state=null;form.querySelectorAll('input').forEach(input=>{input.value='';input.disabled=true;});button.textContent='Contraseña actualizada';}
      else button.disabled=false;
    }catch(error){document.querySelector('#recovery-error').textContent=error.message;button.disabled=false;}
  };
}
function emailConfirmation() {
  disposeWelcomeCarousel();
  root.innerHTML=`<main class="email-confirmation">${brand}<section class="card"><div class="eyebrow">CONFIRMACIÓN DE CUENTA</div><h1>Confirma tu correo</h1><p>Pulsa el botón para confirmar que este correo te pertenece. El enlace vence a las 24 horas y se usa una sola vez.</p><p class="error" id="email-confirmation-error" role="alert"></p><button class="btn full" id="confirm-email-button">Confirmar mi correo</button><button class="text-btn" id="back-to-account">Volver a mi cuenta</button></section></main>`;
  document.querySelector('#back-to-account').onclick=async()=>{emailConfirmationToken=null;try{await reload();}catch{auth();}};
  document.querySelector('#confirm-email-button').onclick=async event=>{
    const button=event.currentTarget;button.disabled=true;
    try{await api('verify-email',{token:emailConfirmationToken});emailConfirmationToken=null;button.textContent='Correo confirmado';document.querySelector('#email-confirmation-error').textContent='';toast('Correo confirmado. Ya puedes continuar con tu carnet y tus reservas.');}
    catch(e){document.querySelector('#email-confirmation-error').textContent=e.message;button.disabled=false;}
  };
}
async function startApp() {
  if(passwordResetToken){passwordRecovery(true);return;}
  if(emailConfirmationToken){emailConfirmation();return;}
  const providers=await Promise.all([api('google/config').catch(()=>({enabled:false})),api('microsoft/config').catch(()=>({enabled:false}))]);
  googleEnabled=Boolean(providers[0].enabled);microsoftEnabled=Boolean(providers[1].enabled);
  try {const gallery=await api('gallery');officeGallery=gallery.groups||[];galleryCatalog=gallery.catalog||[];publicPromotion=gallery.promotion;}catch{officeGallery=[];galleryCatalog=[];}
  try{const data=await api('me');state=data;window.valhallaMeta?.trackApprovedReturn(data,paymentResult);selectedDate=data.earliest_booking_date||data.today;if(paymentReturn){view='packages';toast('Consulta el estado actualizado de tu compra en Comprar horas.');}if(googleResult==='profile_required'||microsoftResult==='profile_required')view='profile';if(hasManagementAccess()){adminData=await api('admin');view='admin';selectedDate=data.today;}applyBookingsDeepLink();const openCheckout = !paymentReturn && pendingPromotion();await render();finishPromotion(openCheckout);if(!paymentReturn)showAccountPromotion(openCheckout);}
  catch{auth(false,googleResult==='admin_password'||microsoftResult==='admin_password');}
  const googleMessages={success:'Ingresaste con Google.',profile_required:'Completa tu profesión o especialidad en Mi perfil. Para reservar también necesitas tu identidad validada y saldo.',link_required:'Ya existe una cuenta con ese correo. Ingresa con tu contraseña y selecciona Mi perfil → Vincular Google. Si la olvidaste, puedes recuperarla.',cancelled:'Se canceló el acceso con Google. Puedes volver a intentarlo.',admin_password:'La administración requiere tu contraseña privada. Google está disponible para cuentas profesionales.',error:'No se pudo completar el acceso con Google. Vuelve a intentarlo desde el inicio.'};
  if(googleResult&&googleMessages[googleResult])toast(googleMessages[googleResult]);
  const microsoftMessages={success:'Ingresaste con Microsoft.',profile_required:'Completa tu profesión o especialidad para continuar.',link_required:'Ya existe una cuenta con ese correo. Ingresa con tu contraseña y selecciona Mi perfil → Vincular Microsoft. Si la olvidaste, puedes recuperarla.',cancelled:'Se canceló el acceso con Microsoft. Puedes volver a intentarlo.',admin_password:'La administración requiere tu contraseña privada. Microsoft está disponible para cuentas profesionales.',unsupported_email:'Usa una cuenta personal Hotmail, Outlook, Live o MSN. Para otros correos puedes registrarte con una contraseña de Valhalla.',error:'No se pudo completar el acceso con Microsoft. Vuelve a intentarlo desde el inicio.'};
  if(microsoftResult&&microsoftMessages[microsoftResult])toast(microsoftMessages[microsoftResult]);
  await discardReturnedCheckout();
}
// Keep contact available across login, registration and account views.
const whatsappContact=document.createElement('a');
whatsappContact.className='whatsapp-contact';
whatsappContact.href='https://wa.me/56936680947?text='+encodeURIComponent('Hola, quisiera hacer una consulta sobre Valhalla Office.');
whatsappContact.target='_blank';
whatsappContact.rel='noopener noreferrer';
whatsappContact.setAttribute('aria-label','Hablar con Valhalla Office por WhatsApp (abre una nueva pestaña)');
whatsappContact.innerHTML=`<svg viewBox="0 0 32 32" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 2.4a10.6 10.6 0 1 1-5.7 19.5l-.4-.3-3.5.9.9-3.4-.3-.4A10.6 10.6 0 0 1 16 5.4zm-4.3 5c-.3 0-.6.1-.8.4-.5.5-1.1 1.2-1.1 2.5s1 2.6 1.2 2.8c.1.2 2.1 3.3 5.2 4.5 2.6 1 3.1.8 3.7.7.6-.1 1.9-.8 2.1-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.7-.4l-2.1-1c-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.3-.7.1-1-.4-1.9-.9-2.6-1.6-.7-.7-1.2-1.5-1.4-1.8-.1-.3 0-.4.2-.6l.6-.7.3-.6c.1-.2 0-.4 0-.6l-1-2.2c-.2-.6-.5-.6-.8-.6z"/></svg><span>¿Hablamos? <strong>WhatsApp</strong></span>`;
document.body.append(whatsappContact);
startApp();
