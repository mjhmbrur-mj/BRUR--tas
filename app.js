/* BRUR-TAS — free GitHub Pages build.
   Firebase handles sign-in and profiles; ratings remain local to this browser.
*/
const YEAR = 2026;
const ADMIN_PASSCODE = 'brur-admin-2026'; // change this in app.js before sharing
const LS = { users:'brurTasUsersV1', session:'brurTasSessionV1', ratings:'brurTasRatingsV1', claims:'brurTasTeacherClaimsV1', flags:'brurTasFlagsV1', admin:'brurTasAdminV1' };
localStorage.removeItem('brurTasUseSeedV1');

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hashStr(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function initials(name){ return name.replace(/^(Prof\.|Dr\.|Md\.|Mst\.|Most|Mr\.|Mrs\.)\s*/i,'').split(/[\s.]+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('') || 'BR'; }
function stars(avg){ const f=Math.round(avg/2); return '★'.repeat(f)+'☆'.repeat(5-f); }
function fmtAvg(n){ return (Math.round(n*10)/10).toFixed(1); }
function googleLogo(){
  return `<svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303C33.94 31.658 29.313 35 24 35c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.045 5.053 29.268 3 24 3 12.955 3 4 11.955 4 23s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/>
    <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.462 15.108 18.825 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.045 5.053 29.268 3 24 3c-7.682 0-14.344 4.337-17.694 10.691z"/>
    <path fill="#4CAF50" d="M24 43c5.166 0 9.86-1.977 13.409-5.197l-6.19-5.238C29.143 34.21 26.715 35 24 35c-5.166 0-9.529-3.108-11.123-7.49l-6.571 5.08C9.656 38.663 16.318 43 24 43z"/>
    <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.779 2.216-2.231 4.095-4.084 5.383l6.19 5.238C41.089 35.251 44 29.494 44 23c0-1.341-.138-2.65-.389-3.917z"/>
  </svg>`;
}
function load(k, fb){ try{ const v=JSON.parse(localStorage.getItem(k)); return v==null?fb:v; }catch(e){ return fb; } }
function save(k, v){ localStorage.setItem(k, JSON.stringify(v)); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.hidden=false; setTimeout(()=>t.hidden=true, 3200); }
function studentKey(email){ return 's'+hashStr(email.toLowerCase().trim()).toString(36); }

let cloudUser=null;
let revealObserver=null;

/* ---------- real data ---------- */
function getRatings(){ return load(LS.ratings, []); }
function getUsers(){ return load(LS.users, []); }
function getClaims(){ return load(LS.claims, {}); }
function currentUser(){ return cloudUser; }
function getStats(t){
  let count=0, sum=0, dist={1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:0,9:0,10:0}, first=Infinity;
  for(const r of getRatings()){
    if(r.teacherId!==t.id || r.year!==YEAR) continue;
    count++; sum+=r.score; dist[r.score]=(dist[r.score]||0)+1; first=Math.min(first, r.createdAt);
  }
  return { count, avg: count? sum/count : 0, dist, first: first===Infinity? null : first };
}
function getFeedbackFor(t){
  const list=[];
  for(const r of getRatings()){
    if(r.teacherId===t.id && r.year===YEAR) list.push({ id:r.id, teacherId:t.id, score:r.score, positive:r.positive, negative:r.negative, improvement:r.improvement, createdAt:r.createdAt, anon:'Anonymous student' });
  }
  const flags=load(LS.flags, []);
  return list.filter(f=>!flags.includes(f.id)).sort((a,b)=>b.createdAt-a.createdAt);
}
function teacherById(id){ return TEACHERS.find(t=>t.id===id); }
function deptById(id){ return DEPARTMENTS.find(d=>d.id===id); }
function teachersOf(deptId){ return TEACHERS.filter(t=>t.departmentId===deptId); }

function rankTeachers(list){
  return list.map(t=>({ t, s:getStats(t) }))
    .filter(x=>x.s.count>0)
    .sort((a,b)=> b.s.avg-a.s.avg || b.s.count-a.s.count || (a.s.first||0)-(b.s.first||0));
}
function top10(){
  return rankTeachers(TEACHERS).slice(0,10);
}
function bestTeachersOf(deptId){
  const ranked=rankTeachers(teachersOf(deptId));
  if(!ranked.length) return [];
  const top=ranked[0];
  // joint winners only when avg (2dp) AND count are both exactly equal
  return ranked.filter(x=> Math.round(x.s.avg*100)===Math.round(top.s.avg*100) && x.s.count===top.s.count);
}

/* ---------- shared bits ---------- */
function teacherCard(x, opts={}){
  const t=x.t||x, s=x.s||getStats(t);
  const best=bestTeachersOf(t.departmentId).some(b=>b.t.id===t.id);
  return `<article class="card teacher-card page-reveal">
    <div class="t-head"><div class="avatar">${esc(initials(t.name))}</div>
      <div class="who"><div class="t-name"><a href="#/teacher/${esc(t.id)}">${esc(t.name)}</a>${t.status?` <span class="badge grey">${esc(t.status)}</span>`:''}</div>
      <div class="t-desig">${esc(t.designation)} · ${esc(t.department)}</div>
      <div class="small muted">${esc(t.faculty)}</div></div>
      ${opts.rank?`<div class="rank-no">#${opts.rank}</div>`:''}
    </div>
    <div class="rating-line"><span class="score">${s.count?fmtAvg(s.avg):'—'}<small>/10</small></span><span class="stars">${s.count?stars(s.avg):'☆☆☆☆☆'}</span><span class="small muted">${s.count} rating${s.count===1?'':'s'} in ${YEAR}</span></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${best?'<span class="badge gold">🏆 Best Teacher · '+esc(t.department)+'</span>':''}<a class="btn soft sm" href="#/teacher/${esc(t.id)}">View profile</a><a class="btn sm" href="#/teacher/${esc(t.id)}">Rate</a></div>
  </article>`;
}
function distHtml(s){
  let h='';
  for(let v=10; v>=1; v--){ const c=s.dist[v]||0, pct=s.count? Math.round(c/s.count*100):0;
    h+=`<div class="dist-row"><span>${v} ★</span><div class="dist-bar"><i style="width:${pct}%"></i></div><span>${c} (${pct}%)</span></div>`; }
  return h;
}
function renderTopActions(){
  const u=currentUser();
  $('#topActions').innerHTML = u
    ? `<span class="small" style="font-weight:700">${esc(u.role==='teacher'?'👩‍🏫':'🎓')} ${esc(u.fullName.split(' ')[0])}</span><a class="btn soft sm" href="#/profile">Profile</a><button class="btn ghost sm" onclick="logout()">Log out</button>`
    : `<button class="btn sm" onclick="openAuth()">Sign in</button>`;
}
async function logout(){
  localStorage.removeItem(LS.session);
  cloudUser=null;
  try{ if(window.brurFirebaseAuth) await window.brurFirebaseAuth.signOut(); }
  catch(error){ toast('Signed out here, but Firebase sign-out failed: '+authErrorMessage(error)); }
  toast('Logged out.'); location.hash='#/home'; render();
}
window.logout=logout;

/* ---------- router ---------- */
window.addEventListener('hashchange', render);
document.addEventListener('DOMContentLoaded', async ()=>{
  $('#menuBtn').onclick=()=>{
    const isOpen=$('#mainNav').classList.toggle('open');
    $('#menuBtn').setAttribute('aria-expanded',String(isOpen));
  };
  $('#authClose').onclick=closeAuth;
  $('#genericClose').onclick=()=>{ $('#genericModal').hidden=true; };
  $('#adminBtn').onclick=openAdmin;
  const pendingStudentRedirectMode=window.brurFirebaseAuth?.getPendingStudentRedirectMode();
  try{
    if(pendingStudentRedirectMode){
      const identity=await window.brurFirebaseAuth.consumeStudentRedirectIdentity();
      if(identity&&pendingStudentRedirectMode==='existing') await completeExistingStudentSignIn(identity);
      else if(identity) await completeStudentSignIn(identity);
      else{
        openAuth('student');
        showAuthFailure('Google sign-in failed',new Error('Google did not return a completed sign-in. Please try again.'));
      }
    }else{
      const identity=await window.brurFirebaseAuth.getCurrentIdentity();
      if(identity){
        const existing=await window.brurFirestoreApi.getProfile(identity.uid);
        if(existing){
          cloudUser=existing;
          if(existing.role==='student'){
            const studentInfo=await window.brurFirestoreApi.getStudentInfo(identity.uid);
            if(studentInfo?.status==='pending_google'){
              await window.brurFirestoreApi.completeStudentInfo(identity.uid,identity.email);
            }
          }
        }else{
          const studentInfo=await window.brurFirestoreApi.getStudentInfo(identity.uid);
          if(studentInfo&&(studentInfo.status==='pending_google'||studentInfo.status==='registered')){
            await completeStudentSignIn(identity,existing,studentInfo);
          }
        }
      }
    }
  }catch(error){
    console.error('Unable to load the Firebase profile.', error);
    if(pendingStudentRedirectMode){
      if(pendingStudentRedirectMode==='link'&&error?.code==='auth/credential-already-in-use'){
        renderStudentGoogle();
      }else{
        openAuth('student');
      }
      showAuthFailure('Google sign-in failed',error);
    }else{
      toast('Could not load your profile from Firestore. Check the Firestore security rules.');
    }
  }
  render();
});
function closeAuth(){ $('#authModal').hidden=true; }
function openModal(html){ $('#genericBody').innerHTML=html; $('#genericModal').hidden=false; }
function setActive(route){ document.querySelectorAll('[data-route]').forEach(a=>a.classList.toggle('active', a.dataset.route===route)); }

function render(){
  if(revealObserver){ revealObserver.disconnect(); revealObserver=null; }
  const mainNav=$('#mainNav');
  if(mainNav) mainNav.classList.remove('open');
  $('#menuBtn')?.setAttribute('aria-expanded','false');
  renderTopActions();
  const raw=(location.hash||'#/home').replace(/^#\//,'');
  const [path, query]=raw.split('?');
  const parts=path.split('/');
  const params=new URLSearchParams(query||'');
  const app=$('#app');
  if(parts[0]===''||parts[0]==='home'){ setActive('home'); app.innerHTML=viewHome(); bindHome(); }
  else if(parts[0]==='departments'){ setActive('departments'); app.innerHTML=viewDepartments(params.get('q')||''); }
  else if(parts[0]==='department'&&parts[1]){ setActive('departments'); app.innerHTML=viewDepartment(parts[1], params.get('q')||''); }
  else if(parts[0]==='teachers'){ setActive('teachers'); app.innerHTML=viewTeachers(params); }
  else if(parts[0]==='top10'){ setActive('teachers'); app.innerHTML=viewTeachers(new URLSearchParams('view=top10')); }
  else if(parts[0]==='teacher'&&parts[1]){ setActive('teachers'); app.innerHTML=viewTeacher(parts[1]); bindTeacher(parts[1]); }
  else if(parts[0]==='profile'){ setActive(''); app.innerHTML=viewProfile(); bindProfile(); }
  else if(parts[0]==='admin'){ app.innerHTML=viewAdmin(); bindAdmin(); }
  else { setActive('home'); app.innerHTML=viewHome(); bindHome(); }
  bindPageInteractions();
  bindRevealAnimations();
  const section=params.get('section');
  if(section){
    requestAnimationFrame(()=>{
      const target=document.getElementById(section);
      if(target) target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    });
  }else window.scrollTo({top:0});
}

/* ---------- views ---------- */
function viewHome(){
  const featuredTeachers=top10().slice(0,3);
  const featuredDepartments=[...DEPARTMENTS]
    .sort((a,b)=>teachersOf(b.id).length-teachersOf(a.id).length)
    .slice(0,4);
  const facultyCount=new Set(DEPARTMENTS.map(d=>d.faculty)).size;
  return `
  <section class="home-hero home-reveal">
    <div class="home-copy">
      <span class="home-eyebrow">Begum Rokeya University · Rangpur</span>
      <h1>Discover the people shaping BRUR.</h1>
      <p class="home-lead">Explore teachers and departments, or help improve teaching with thoughtful student feedback.</p>
      <div class="search-big home-search">
        <input id="homeSearch" placeholder="Search a teacher or department" aria-label="Search teachers and departments" autocomplete="off">
        <button class="btn" onclick="doHomeSearch()">Search</button>
      </div>
      <div id="homeResults" class="home-results" aria-live="polite"></div>
      <div class="home-actions">
        <a class="btn" href="#/teachers">Explore teachers <span aria-hidden="true">→</span></a>
        <a class="btn home-btn-ghost" href="#/departments">Browse departments</a>
        <button class="linklike home-signin" onclick="openAuth()">Sign in to rate</button>
      </div>
    </div>
    <div class="home-visual" aria-hidden="true">
      <div class="home-orbit"></div>
      <div class="home-logo-shell"><img src="BRUR%20_TAS%20_%20logo.png" alt=""></div>
      <span class="home-visual-caption">One university · many voices</span>
    </div>
  </section>

  <div class="home-stats home-reveal" aria-label="University directory totals">
    <div class="home-stat"><strong>${DEPARTMENTS.length}</strong><span>Departments</span></div>
    <div class="home-stat"><strong>${facultyCount}</strong><span>Faculties</span></div>
    <div class="home-stat"><strong>${TEACHERS.length}</strong><span>Teachers listed</span></div>
  </div>

  <section class="section home-section home-reveal">
    <div class="section-head">
      <div><span class="home-section-kicker">University ranking · ${YEAR}</span><h2>University Top 10</h2></div>
      <a href="#/top10">See full ranking <span aria-hidden="true">→</span></a>
    </div>
    <div class="grid teachers home-teachers">${featuredTeachers.map((x,i)=>teacherCard(x,{rank:i+1})).join('')||'<p class="empty-state">No ratings yet this year.</p>'}</div>
  </section>

  <section class="section home-section home-reveal">
    <div class="section-head">
      <div><span class="home-section-kicker">Find your community</span><h2>Explore departments</h2></div>
      <a href="#/departments">All 22 departments <span aria-hidden="true">→</span></a>
    </div>
    <div class="home-dept-grid">${featuredDepartments.map(d=>`
      <a class="home-dept-card" href="#/department/${esc(d.id)}">
        <span>${esc(d.faculty)}</span>
        <strong>${esc(d.name)}</strong>
        <small>${teachersOf(d.id).length} teachers <span aria-hidden="true">↗</span></small>
      </a>`).join('')}</div>
  </section>

  <section class="home-how home-reveal">
    <div><span class="home-section-kicker">Simple and focused</span><h2>Make every rating useful.</h2></div>
    <div class="home-step-grid">
      <div class="home-step"><span>01</span><p>Submit your student information, then connect Google.</p></div>
      <div class="home-step"><span>02</span><p>Choose a teacher in your department.</p></div>
      <div class="home-step"><span>03</span><p>Share a rating and constructive feedback.</p></div>
    </div>
  </section>

  <section class="home-guidelines home-reveal" id="rules" aria-labelledby="guidelinesTitle">
    <header class="guidelines-heading">
      <div><span class="home-section-kicker">Clear, fair, respectful</span><h2 id="guidelinesTitle">Rules &amp; Guidelines</h2>
      <p>Open a section to see the expectations for each type of user.</p></div>
      <span class="guidelines-hint">Choose a guideline group <span aria-hidden="true">↓</span></span>
    </header>
    <div class="guideline-grid">
      <details class="guideline-card">
        <summary><span class="guideline-icon" aria-hidden="true">🎓</span><span class="guideline-summary-copy"><strong>Student Guidelines</strong><small>9 rules for fair student feedback</small></span><span class="guideline-chevron" aria-hidden="true"></span></summary>
        <div class="guideline-body"><ol>
          <li>Submit your real name, department, student ID, current year, semester and session first.</li>
          <li>After the information is saved, link your account using Google.</li>
          <li>You may rate only teachers in your registered department.</li>
          <li>You may rate each teacher once per calendar year.</li>
          <li>Rate honestly using the scale of 1–10.</li>
          <li>You may share positive aspects, negative aspects and suggestions for improvement.</li>
          <li>Keep feedback honest, constructive and respectful. Avoid abusive language, personal attacks and irrelevant comments.</li>
          <li>Your name and email are not displayed to teachers alongside your feedback.</li>
          <li>Do not create multiple accounts to submit extra ratings.</li>
        </ol></div>
      </details>
      <details class="guideline-card">
        <summary><span class="guideline-icon" aria-hidden="true">👩‍🏫</span><span class="guideline-summary-copy"><strong>Teacher Guidelines</strong><small>8 rules for teacher accounts and feedback</small></span><span class="guideline-chevron" aria-hidden="true"></span></summary>
        <div class="guideline-body"><ol>
          <li>Register using the official email address associated with your listed BRUR profile.</li>
          <li>Sign in with Google using that same eligible email address.</li>
          <li>Teachers cannot submit ratings or feedback for themselves or other teachers.</li>
          <li>You may access only your own feedback dashboard.</li>
          <li>You may view feedback submitted about your own profile.</li>
          <li>You cannot see the names or email addresses of students who submitted feedback.</li>
          <li>You cannot edit or delete student ratings or feedback.</li>
          <li>If you cannot register, log in or access your account, first update your official email address on the BRUR website, then contact the developer.</li>
        </ol><a class="btn guideline-contact" href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=junaed.12220017%40student.brur.ac.bd&amp;su=BRUR-TAS%20teacher%20account%20support" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">✉</span> Send Email Developer</a></div>
      </details>
      <details class="guideline-card guideline-general">
        <summary><span class="guideline-icon" aria-hidden="true">🌐</span><span class="guideline-summary-copy"><strong>General Platform Guidelines</strong><small>6 expectations for all visitors</small></span><span class="guideline-chevron" aria-hidden="true"></span></summary>
        <div class="guideline-body"><ol>
          <li>BRUR-TAS is an independent student feedback platform unless officially authorized by BRUR.</li>
          <li>All visitors may view public teacher profiles, ratings, rankings and awards.</li>
          <li>Only registered students may submit ratings.</li>
          <li>Ratings and awards are calculated separately for each calendar year.</li>
          <li>Department Best Teacher awards are announced annually on 1 January.</li>
          <li>Do not misuse the platform or submit false, misleading or inappropriate information.</li>
        </ol></div>
      </details>
    </div>
  </section>`;
}
function bindHome(){
  const inp=$('#homeSearch'); if(!inp) return;
  inp.addEventListener('keydown', e=>{ if(e.key==='Enter') doHomeSearch(); });
  inp.addEventListener('input', doHomeSearch);
}
function bindRevealAnimations(){
  const targets=[...new Set(document.querySelectorAll('#app .home-reveal, #app .page-reveal, #app section.section'))];
  if(!targets.length) return;
  if(!('IntersectionObserver' in window)||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    document.body.classList.remove('motion-ready');
    targets.forEach(el=>el.classList.add('is-visible'));
    return;
  }
  document.body.classList.add('motion-ready');
  revealObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },{threshold:0});
  targets.forEach(el=>revealObserver.observe(el));
}
function bindPageInteractions(){
  ['deptSearch','tSearch','allSearch'].forEach(id=>{
    const input=$('#'+id);
    if(!input) return;
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'){
        event.preventDefault();
        input.closest('.toolbar')?.querySelector('button')?.click();
      }
    });
  });
  const departmentFilter=$('#deptFilter');
  if(departmentFilter) departmentFilter.addEventListener('change',applyTeacherFilter);
}
window.doHomeSearch=function(){
  const q=($('#homeSearch').value||'').trim().toLowerCase();
  const box=$('#homeResults'); if(!box) return;
  if(q.length<2){ box.innerHTML=''; return; }
  const departments=DEPARTMENTS.filter(d=>d.name.toLowerCase().includes(q)||d.faculty.toLowerCase().includes(q)).slice(0,4);
  const teachers=TEACHERS.filter(t=>t.name.toLowerCase().includes(q)||t.department.toLowerCase().includes(q)).slice(0,5);
  if(!departments.length&&!teachers.length){
    box.innerHTML='<div class="home-search-results">No matches yet. Try a teacher name or department.</div>';
    return;
  }
  box.innerHTML=`<div class="home-search-results">
    ${departments.length?`<div class="home-result-group"><strong>Departments</strong>${departments.map(d=>`<a href="#/department/${esc(d.id)}">${esc(d.name)} <span aria-hidden="true">→</span></a>`).join('')}</div>`:''}
    ${teachers.length?`<div class="home-result-group"><strong>Teachers</strong>${teachers.map(t=>`<a href="#/teacher/${esc(t.id)}">${esc(t.name)} <small>${esc(t.department)}</small></a>`).join('')}</div>`:''}
    <a class="home-result-all" href="#/teachers?q=${encodeURIComponent(q)}">See all results <span aria-hidden="true">→</span></a>
  </div>`;
};

function viewDepartments(q=''){
  const query=q.toLowerCase();
  const groups={};
  DEPARTMENTS.forEach(d=>{ (groups[d.faculty]=groups[d.faculty]||[]).push(d); });
  let html=`<section class="section page-section">
  <header class="page-intro page-reveal">
    <div><span class="page-kicker">BRUR directory</span><h1>Explore departments</h1>
    <p>Find your faculty and discover the teachers in each department.</p></div>
    <div class="page-count"><strong>${DEPARTMENTS.length}</strong><span>departments · ${new Set(DEPARTMENTS.map(d=>d.faculty)).size} faculties</span></div>
  </header>
  <div class="toolbar directory-toolbar page-reveal">
    <input id="deptSearch" aria-label="Search departments" placeholder="Search departments or faculties…" value="${esc(q)}">
    <button class="btn" onclick="location.hash='#/departments?q='+encodeURIComponent(document.getElementById('deptSearch').value)">Search</button>
  </div>`;
  let hasResults=false;
  for(const fac of Object.keys(groups)){
    const list=groups[fac].filter(d=>!query||d.name.toLowerCase().includes(query)||fac.toLowerCase().includes(query));
    if(!list.length) continue;
    hasResults=true;
    html+=`<div class="faculty-heading page-reveal"><h2>${esc(fac)}</h2><span>${list.length} department${list.length===1?'':'s'}</span></div><div class="grid depts">`;
    for(const d of list){
      const ts=teachersOf(d.id);
      html+=`<a class="card dept-card page-reveal" href="#/department/${esc(d.id)}">
        <div class="faculty-tag">${esc(fac)}</div><h3>${esc(d.name)}</h3>
        <p class="muted">${ts.length} teachers</p>
        <span class="btn soft sm">Explore department <span aria-hidden="true">→</span></span></a>`;
    }
    html+='</div>';
  }
  if(!hasResults) html+='<p class="empty-state">No departments match that search. Try another name or faculty.</p>';
  return html+'</section>';
}

function viewDepartment(deptId, q=''){
  const d=deptById(deptId); if(!d) return '<section class="section"><h1>Department not found</h1><p><a href="#/departments">Back to all departments</a></p></section>';
  const query=q.toLowerCase();
  let list=teachersOf(deptId).filter(t=>!query||t.name.toLowerCase().includes(query)||t.designation.toLowerCase().includes(query));
  const ranked=rankTeachers(list);
  const ratedIds=new Set(ranked.map(x=>x.t.id));
  const directory=[...ranked.map(x=>x.t), ...list.filter(t=>!ratedIds.has(t.id)).sort((a,b)=>a.name.localeCompare(b.name))];
  const best=bestTeachersOf(deptId);
  const u=currentUser();
  return `<section class="section page-section">
    <header class="page-intro page-reveal">
      <div><p class="page-breadcrumb"><a href="#/departments">All Departments</a> <span aria-hidden="true">/</span> ${esc(d.faculty)}</p>
      <span class="page-kicker">${esc(d.faculty)}</span><h1>${esc(d.name)}</h1>
      <p>Browse the department's teachers and their public ratings.</p></div>
      <div class="page-count"><strong>${teachersOf(deptId).length}</strong><span>teachers</span></div>
    </header>
    ${best.length?`<div class="notice amber best-banner page-reveal">🏆 <strong>Best Teacher ${YEAR}${best.length>1?' (Joint)':''}:</strong> ${best.map(b=>`<a href="#/teacher/${esc(b.t.id)}">${esc(b.t.name)}</a>`).join(' · ')}</div>`:''}
    ${u&&u.role==='student'&&u.departmentId!==deptId?`<div class="notice red">You are a ${esc(deptById(u.departmentId)?.name||'')} student. You can browse this department, but you can only rate teachers of your own department.</div>`:''}
    ${u&&u.role==='student'&&u.departmentId===deptId?`<div class="notice green">You are signed in as a ${esc(d.name)} student — you can rate these teachers.</div>`:''}
    <div class="toolbar directory-toolbar page-reveal"><input id="tSearch" aria-label="Search teachers in this department" placeholder="Search teachers…" value="${esc(q)}"><button class="btn" onclick="location.hash='#/department/${esc(deptId)}?q='+encodeURIComponent(document.getElementById('tSearch').value)">Search</button></div>
    <p class="results-meta">${list.length} teacher${list.length===1?'':'s'} · rated teachers first</p>
    <div class="grid teachers">${directory.map(t=>teacherCard(t)).join('')||'<p class="empty-state">No teachers match that search.</p>'}</div>
  </section>`;
}

function viewTeachers(params){
  const q=(params.get('q')||'').toLowerCase();
  const dept=params.get('dept')||'';
  let list=TEACHERS.filter(t=>(!q||t.name.toLowerCase().includes(q)||t.department.toLowerCase().includes(q)||t.designation.toLowerCase().includes(q)) && (!dept||t.departmentId===dept));
  const ranked=rankTeachers(list);
  const ratedIds=new Set(ranked.map(x=>x.t.id));
  const directory=[...ranked.map(x=>x.t), ...list.filter(t=>!ratedIds.has(t.id)).sort((a,b)=>a.name.localeCompare(b.name))];
  const rankedTop=top10();
  if(params.get('view')==='top10'){
    return `<section class="section page-section">
      <header class="page-intro page-reveal">
        <div><p class="page-breadcrumb"><a href="#/teachers">All Teachers</a> <span aria-hidden="true">/</span> University ranking</p>
        <span class="page-kicker">Annual ranking · ${YEAR}</span><h1>University Top 10</h1>
        <p>Teachers ranked by average score, rating count, then first valid rating.</p></div>
      </header>
      <div class="page-count"><strong>${rankedTop.length}</strong><span>top teachers</span></div>
      <div class="grid teachers">${rankedTop.map((x,i)=>teacherCard(x,{rank:i+1})).join('')||'<p class="empty-state">No ratings yet this year.</p>'}</div>
    </section>`;
  }
  return `<section class="section page-section">
    <header class="page-intro page-reveal">
      <div><span class="page-kicker">BRUR directory</span><h1>All Teachers</h1>
      <p>Search the university directory by name, department, or designation.</p></div>
      <div class="page-count"><strong>${TEACHERS.length}</strong><span>teachers</span></div>
    </header>
    <div class="toolbar directory-toolbar page-reveal">
      <input id="allSearch" aria-label="Search teachers" placeholder="Search name or designation…" value="${esc(params.get('q')||'')}">
      <select id="deptFilter" aria-label="Filter by department"><option value="">All departments</option>${DEPARTMENTS.map(d=>`<option value="${esc(d.id)}" ${d.id===dept?'selected':''}>${esc(d.name)}</option>`).join('')}</select>
      <button class="btn" onclick="applyTeacherFilter()">Search</button>
    </div>
    <p class="results-meta">${list.length} of ${TEACHERS.length} teachers</p>
    <div class="grid teachers">${directory.map(t=>teacherCard(t)).join('')||'<p class="empty-state">No teachers match those filters.</p>'}</div>
  </section>`;
}
window.applyTeacherFilter=function(){
  const q=document.getElementById('allSearch').value, d=document.getElementById('deptFilter').value;
  location.hash='#/teachers?q='+encodeURIComponent(q)+(d?'&dept='+d:'');
};

function viewTeacher(id){
  const t=teacherById(id);
  if(!t) return '<section class="section"><h1>Teacher not found</h1><p><a href="#/teachers">Back to all teachers</a></p></section>';
  const s=getStats(t);
  const best=bestTeachersOf(t.departmentId).some(b=>b.t.id===t.id);
  const u=currentUser();
  const claims=getClaims();
  const isOwnTeacher = u && u.role==='teacher' && u.teacherId===t.id;
  const myRating = u && u.role==='student' ? getRatings().find(r=>r.teacherId===t.id && r.studentKey===studentKey(u.email) && r.year===YEAR) : null;

  let action='';
  if(!u){
    action=`<div class="notice blue">Please <button class="linklike" onclick="openAuth()"><strong>sign in as a Student</strong></button> to rate this teacher. Guests can view the rating, but cannot vote.</div>`;
  } else if(u.role==='teacher'){
    action = isOwnTeacher
      ? `<div class="notice green">This is your profile. Your anonymous student feedback is shown below — only you can see it.</div>`
      : `<div class="notice amber">Teachers cannot rate anyone and cannot see another teacher's feedback.</div>`;
  } else if(u.departmentId!==t.departmentId){
    action=`<div class="notice red"><strong>Department locked.</strong> You are a ${esc(deptById(u.departmentId)?.name||'')} student. Only ${esc(t.department)} students can rate ${esc(t.name)}. <a href="#/department/${esc(u.departmentId)}">Go to your department →</a></div>`;
  } else if(myRating){
    action=`<div class="notice green"><strong>You already rated this teacher in ${YEAR}.</strong> Your score: <strong>${myRating.score}/10</strong> on ${new Date(myRating.createdAt).toLocaleDateString()}. One rating per teacher per calendar year.</div>`;
  } else {
    action=`<div class="card rate-panel page-reveal"><h3>Rate ${esc(t.name)}</h3>
      <p class="muted">Your rating is anonymous. The teacher will never see your name, ID, or email.</p>
      <label>Your rating (1–10) *</label><div class="score-pick" id="scorePick">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" data-score="${n}" onclick="pickScore(${n})">${n}</button>`).join('')}</div>
      <label for="fPos">Positive aspects</label><textarea id="fPos" placeholder="What does this teacher do well?"></textarea>
      <label for="fNeg">Negative aspects</label><textarea id="fNeg" placeholder="What could be better? (optional)"></textarea>
      <label for="fImp">Where should they improve?</label><textarea id="fImp" placeholder="One clear suggestion…"></textarea>
      <div style="margin-top:14px"><button class="btn block" onclick="submitRating('${esc(t.id)}')">Submit anonymous rating</button></div>
      <p class="small muted" style="margin-top:8px">By submitting you confirm this is your honest assessment for ${YEAR}.</p></div>`;
  }

  const feedbackHtml = isOwnTeacher ? `
    <section class="section page-reveal"><h2>Your private feedback — only you can see this</h2>
    <p class="muted">All feedback below is anonymous. If any feedback is abusive, use Report and the developer (admin) will review it.</p>
    ${getFeedbackFor(t).map(f=>`<div class="feedback"><div class="f-meta"><span>🕶️ ${esc(f.anon)} · ${new Date(f.createdAt).toLocaleDateString()}</span><span><strong>${f.score}/10</strong></span></div>
      <p><strong>Positive:</strong> ${esc(f.positive||'—')}</p><p><strong>Negative:</strong> ${esc(f.negative||'—')}</p><p><strong>Improve:</strong> ${esc(f.improvement||'—')}</p>
      <button class="btn danger sm" onclick="reportFeedback('${f.id}')">Report this feedback</button></div>`).join('') || '<p>No feedback yet.</p>'}
    </section>` : '';

  return `<section class="section page-section">
    <nav class="page-breadcrumb page-reveal" aria-label="Breadcrumb"><a href="#/departments">Departments</a> <span aria-hidden="true">/</span> <a href="#/department/${esc(t.departmentId)}">${esc(t.department)}</a> <span aria-hidden="true">/</span> ${esc(t.name)}</nav>
    <div class="card teacher-profile-card page-reveal"><div class="t-head teacher-title-row"><div class="avatar lg">${esc(initials(t.name))}</div>
      <div class="who"><h1 style="margin-bottom:4px">${esc(t.name)}</h1>
      <p class="muted">${esc(t.designation)} · ${esc(t.department)} · ${esc(t.faculty)}${t.status?` · <span class="badge grey">${esc(t.status)}</span>`:''}</p>
      <p class="small">BRUR profile: <a href="${esc(t.profileUrl)}" target="_blank" rel="noopener">View on brur.ac.bd ↗</a></p>
      <p>${best?'<span class="badge gold">🏆 Best Teacher · '+esc(t.department)+' '+YEAR+'</span> ':''}${claims[t.id]?'<span class="badge green">✓ Verified teacher account</span>':'<span class="badge grey">Not yet claimed — teacher sign-up required</span>'}</p></div></div>
      <div class="rating-line" style="margin-top:14px"><span class="score">${s.count?fmtAvg(s.avg):'—'}<small>/10</small></span><span class="stars">${s.count?stars(s.avg):'☆☆☆☆☆'}</span><span>${s.count} rating${s.count===1?'':'s'} in ${YEAR}</span></div>
      <h3 style="margin-top:18px">Rating distribution</h3>${distHtml(s)}
    </div>
    ${action}
    ${feedbackHtml}
  </section>`;
}
let pickedScore=null;
window.pickScore=function(n){ pickedScore=n; document.querySelectorAll('#scorePick button').forEach(b=>b.classList.toggle('sel', +b.dataset.score===n)); };
function bindTeacher(id){ pickedScore=null; }
window.submitRating=function(teacherId){
  const u=currentUser();
  if(!u||u.role!=='student'){ toast('Please sign in as a Student first.'); openAuth('student'); return; }
  const t=teacherById(teacherId);
  if(u.departmentId!==t.departmentId){ toast('You can only rate your own department.'); return; }
  if(!pickedScore){ toast('Please pick a score from 1 to 10.'); return; }
  if(getRatings().some(r=>r.teacherId===teacherId && r.studentKey===studentKey(u.email) && r.year===YEAR)){ toast('You already rated this teacher in '+YEAR+'.'); return; }
  const pos=($('#fPos')?.value||'').trim(), neg=($('#fNeg')?.value||'').trim(), imp=($('#fImp')?.value||'').trim();
  const ratings=getRatings();
  ratings.push({ id:'r'+Date.now(), teacherId, studentKey:studentKey(u.email), score:pickedScore, positive:pos, negative:neg, improvement:imp, createdAt:Date.now(), year:YEAR });
  save(LS.ratings, ratings);
  toast('Thank you — your anonymous rating was submitted.');
  render();
};
window.reportFeedback=function(fid){
  const flags=load(LS.flags, []); if(!flags.includes(fid)){ flags.push(fid); save(LS.flags, flags); }
  toast('Reported. The developer (admin) will review it.'); render();
};

/* ---------- profile ---------- */
function viewProfile(){
  const u=currentUser();
  if(!u) return `<section class="section page-section page-reveal"><span class="page-kicker">Your account</span><h1>Your profile</h1><p>Please sign in to view your profile.</p><button class="btn" onclick="openAuth()">Sign in</button></section>`;
  const isTeacher=u.role==='teacher';
  const t=isTeacher? teacherById(u.teacherId): null;
  const myRatings=isTeacher?[]:getRatings().filter(r=>r.studentKey===studentKey(u.email));
  return `<section class="section page-section">
  <header class="page-intro page-reveal">
    <div><span class="page-kicker">Your account</span><h1>Your profile</h1><p>Manage your account details and review your activity.</p></div>
    <span class="badge ${isTeacher?'navy':'green'}">${isTeacher?'Teacher account':'Student account'}</span>
  </header>
  <p class="profile-status"><span class="badge green">Firebase Google sign-in</span></p>
  <div class="grid two profile-grid">
    <div class="card profile-card page-reveal">
      <div style="display:flex;gap:14px;align-items:center"><div class="avatar lg">${u.photo?`<img src="${esc(u.photo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`:esc(initials(u.fullName))}</div>
      <div><h2 style="margin:0">${esc(u.fullName)}</h2><p class="muted">${esc(u.email)}</p></div></div>
      <label for="photoInput">Change photo (only photo can be edited)</label>
      <input type="file" id="photoInput" accept="image/*">
      <p class="small muted">All other information is locked and cannot be changed. Contact the developer (admin) for corrections.</p>
      <dl class="kv" style="margin-top:14px">
        <dt>Role</dt><dd>${isTeacher?'Teacher':'Student'}</dd>
        <dt>Department</dt><dd>${esc(deptById(u.departmentId)?.name||'')}</dd>
        ${isTeacher?`<dt>Designation</dt><dd>${esc(t?.designation||'')}</dd><dt>BRUR profile</dt><dd><a href="${esc(t?.profileUrl||'')}" target="_blank" rel="noopener">View on brur.ac.bd ↗</a></dd>`
        :`<dt>Student ID</dt><dd>${esc(u.studentId||'')}</dd><dt>Year / Semester</dt><dd>${esc(u.year||'')} · ${esc(u.semester||'')}</dd><dt>Session</dt><dd>${esc(u.session||'')}</dd>`}
        <dt>Email</dt><dd>${esc(u.email)}</dd>
      </dl>
      <div style="margin-top:14px"><button class="btn danger" onclick="logout()">Log out</button></div>
    </div>
    <div class="card profile-card page-reveal">
      ${isTeacher && t ? `<h3>Your feedback dashboard</h3><p class="muted">Only you can see this. <a href="#/teacher/${t.id}">Open your public teacher page →</a></p>
        <p><strong>Average:</strong> ${fmtAvg(getStats(t).avg)}/10 · <strong>${getStats(t).count}</strong> ratings in ${YEAR}</p>
        ${distHtml(getStats(t))}
        <h3 style="margin-top:16px">Latest anonymous feedback</h3>
        ${getFeedbackFor(t).slice(0,3).map(f=>`<div class="feedback"><div class="f-meta"><span>🕶️ Anonymous · ${new Date(f.createdAt).toLocaleDateString()}</span><span><strong>${f.score}/10</strong></span></div><p><strong>Positive:</strong> ${esc(f.positive)}</p><p><strong>Improve:</strong> ${esc(f.improvement)}</p></div>`).join('')||'<p>No feedback yet.</p>'}
        <a class="btn" href="#/teacher/${t.id}">See all my feedback</a>`
      : `<h3>My ratings (${YEAR})</h3><p class="muted">One rating per teacher per calendar year.</p>
        ${myRatings.length? myRatings.map(r=>{ const tt=teacherById(r.teacherId); return `<div class="feedback"><div class="f-meta"><span><a href="#/teacher/${esc(r.teacherId)}">${esc(tt?.name||'')}</a> · ${esc(tt?.department||'')}</span><span><strong>${r.score}/10</strong></span></div><p class="small muted">${new Date(r.createdAt).toLocaleDateString()}</p></div>`; }).join('') : '<p>You have not rated anyone yet.</p>'}
        <a class="btn" href="#/department/${esc(u.departmentId)}">Rate my department's teachers →</a>`}
    </div>
  </div></section>`;
}
function bindProfile(){
  const inp=$('#photoInput'); if(!inp) return;
  inp.addEventListener('change', async ()=>{
    const f=inp.files[0]; if(!f) return;
    if(f.size>500000){ toast('Please choose a profile photo smaller than 500 KB.'); inp.value=''; return; }
    const rd=new FileReader();
    rd.onload=async ()=>{
      const u=currentUser();
      if(!u?.firebaseUid){ toast('A Firebase profile is required to save a photo.'); return; }
      try{
        await window.brurFirestoreApi.updateProfile(u.firebaseUid,{photo:rd.result});
        cloudUser={...u,photo:rd.result};
        toast('Photo updated.'); render();
      }catch(error){ toast('Could not update your photo: '+authErrorMessage(error)); }
    };
    rd.readAsDataURL(f);
  });
}

/* ---------- auth ---------- */
let authState={};
window.openAuth=function(role){
  authState={};
  const body=$('#authBody');
  if(role==='student') return renderStudentForm();
  if(role==='teacher') return renderTeacherPick(body);
  body.innerHTML=`<h2>Sign in to BRUR-TAS</h2><p class="muted">Choose your role. One email can have only one account.</p>
  <div class="role-pick">
    <button class="role-card" onclick="openAuth('student')"><span class="role-icon" aria-hidden="true">🎓</span><span class="role-card-copy"><b>Student</b><span class="muted">Submit your information first, then connect Google.</span></span></button>
    <button class="role-card" onclick="openAuth('teacher')"><span class="role-icon" aria-hidden="true">👩‍🏫</span><span class="role-card-copy"><b>Teacher</b><span class="muted">Use your listed BRUR profile and verified @brur.ac.bd Google account.</span></span></button>
  </div>
  <p class="small muted">Guests can browse everything public without signing in. Only signed-in students can rate.</p>`;
  $('#authModal').hidden=false;
};
function finishLogin(user){
  cloudUser=user;
  localStorage.setItem(LS.session, user.email);
  closeAuth(); toast('Welcome, '+user.fullName.split(' ')[0]+'!');
  location.hash='#/profile'; render();
}
function emailTaken(email, role){
  const u=getUsers().find(x=>x.email.toLowerCase()===email.toLowerCase());
  return u ? u.role : null;
}

/* Student: save information first, then link it to Google. */
function authErrorMessage(error){
  if(error?.code==='unavailable'||/client is offline/i.test(error?.message||'')){
    return 'The browser cannot reach Cloud Firestore. Check your internet connection and confirm an active Firestore database exists in Firebase project brur-ats, then retry.';
  }
  if(error?.code==='permission-denied'){
    return 'Firestore rules are blocking this request. Publish the project Firestore rules before using student information and profiles.';
  }
  if(error?.code==='auth/operation-not-allowed'){
    return 'A required sign-in provider is disabled. Enable Google and Anonymous under Authentication → Sign-in method.';
  }
  if(error?.code==='auth/unauthorized-domain'){
    return 'This website address is not authorized in Firebase. Add its hostname under Authentication → Settings → Authorized domains.';
  }
  if(error?.code==='auth/popup-blocked'){
    return 'The Google sign-in popup was blocked. Allow popups for this site and try again.';
  }
  if(error?.code==='auth/credential-already-in-use'){
    return 'This Google account is already registered. Use the existing-account sign-in option below.';
  }
  if(error?.code==='auth/popup-closed-by-user') return 'Google sign-in was cancelled.';
  return error?.message||'Please try again.';
}
function showAuthFailure(title,error){
  const body=$('#authBody');
  let alert=body.querySelector('[data-auth-error]');
  if(!alert){
    alert=document.createElement('p');
    alert.className='notice red';
    alert.setAttribute('role','alert');
    alert.dataset.authError='true';
    body.appendChild(alert);
  }
  alert.textContent=`${title}${error?.code?` (${error.code})`:''}: ${authErrorMessage(error)}`;
}
async function googleSignIn(){
  if(!window.brurFirebaseAuth) throw new Error('Firebase is still loading. Please try again.');
  return window.brurFirebaseAuth.signInWithGoogle();
}
window.studentGoogleNext=async function(){
  try{
    if(!window.brurFirebaseAuth) throw new Error('Firebase is still loading. Please try again.');
    await window.brurFirebaseAuth.signInStudentWithGoogleRedirect();
  }
  catch(error){ showAuthFailure('Google sign-in failed',error); return; }
};
async function completeStudentSignIn(identity, existing, studentInfo){
  if(existing===undefined) existing=await window.brurFirestoreApi.getProfile(identity.uid);
  if(studentInfo===undefined) studentInfo=await window.brurFirestoreApi.getStudentInfo(identity.uid);
  if(existing){
    if(existing.role!=='student'){
      await window.brurFirebaseAuth.signOut();
      openAuth('student');
      showAuthFailure('Account already registered',new Error('This Google account is registered as a Teacher. Use Teacher sign-in.'));
      return;
    }
    if(studentInfo?.status==='pending_google'){
      await window.brurFirestoreApi.completeStudentInfo(identity.uid,identity.email);
    }
    window.brurFirestoreApi.clearStudentInfoDraft();
    finishLogin(existing);
    return;
  }
  if(!studentInfo||(studentInfo.status!=='pending_google'&&studentInfo.status!=='registered')){
    throw new Error('Your saved student information was not found. Please submit the form again.');
  }
  const profile={
    role:'student',
    email:identity.email,
    firebaseUid:identity.uid,
    fullName:studentInfo.fullName,
    departmentId:studentInfo.departmentId,
    studentId:studentInfo.studentId,
    year:studentInfo.year,
    semester:studentInfo.semester,
    session:studentInfo.session,
    photo:null,
    createdAt:studentInfo.createdAt
  };
  await window.brurFirestoreApi.createProfile(profile);
  if(studentInfo.status==='pending_google'){
    await window.brurFirestoreApi.completeStudentInfo(identity.uid,identity.email);
  }
  window.brurFirestoreApi.clearStudentInfoDraft();
  finishLogin(profile);
}
async function completeExistingStudentSignIn(identity){
  const existing=await window.brurFirestoreApi.getProfile(identity.uid);
  if(existing?.role==='student'){
    window.brurFirestoreApi.clearStudentInfoDraft();
    finishLogin(existing);
    return;
  }
  if(!existing){
    const draft=window.brurFirestoreApi.getStudentInfoDraft();
    if(draft){
      const studentInfo=await window.brurFirestoreApi.saveRegisteredStudentInfo(draft,identity.email);
      await completeStudentSignIn(identity,existing,studentInfo);
      return;
    }
  }
  window.brurFirestoreApi.clearStudentInfoDraft();
  await window.brurFirebaseAuth.signOut();
  openAuth('student');
  const message=existing?.role==='teacher'
    ? 'This Google account is registered as a Teacher. Use Teacher sign-in.'
    : 'No student profile is linked to this Google account. Complete the information form first.';
  showAuthFailure('Student account not found',new Error(message));
}
function renderStudentForm(){
  const body=$('#authBody');
  body.innerHTML=`<h2>Student information</h2><p class="muted">Submit this required information first. You can continue with Google after it is saved.</p>
  <label>Full Name *</label><input id="sName" placeholder="Your full name">
  <label>Department *</label><select id="sDept"><option value="">Select your department…</option>${DEPARTMENTS.map(d=>`<option value="${d.id}">${esc(d.name)} — ${esc(d.faculty)}</option>`).join('')}</select>
  <label>Student ID *</label><input id="sId" placeholder="e.g. 220101001">
  <label>Current Year *</label><select id="sYear"><option value="">Select…</option><option>1st Year</option><option>2nd Year</option><option>3rd Year</option><option>4th Year</option></select>
  <label>Current Semester *</label><select id="sSem"><option value="">Select…</option><option>1st Semester</option><option>2nd Semester</option></select>
  <label>Session *</label><input id="sSession" placeholder="e.g. 2023-24">
  <p id="studentSubmitError" class="notice red" role="alert" hidden></p>
  <div style="margin-top:16px"><button id="studentSubmitBtn" class="btn block" onclick="submitStudent()">Submit information</button></div>`;
  $('#authModal').hidden=false;
}
function renderStudentGoogle(){
  const body=$('#authBody');
  body.innerHTML=`<h2>Information saved</h2>
  <p class="notice green">Your information is saved privately. Continue with Google to finish student registration.</p>
  <div style="margin-top:14px"><button class="btn block google-signin-btn" onclick="studentGoogleNext()">${googleLogo()}<span>Continue with Google</span></button></div>
  <p class="small muted" style="text-align:center;margin:14px 0">Already registered?</p>
  <button class="btn block soft" onclick="studentExistingGoogleLogin()">${googleLogo()}<span>Sign in to existing student account</span></button>`;
  $('#authModal').hidden=false;
}
window.studentExistingGoogleLogin=async function(){
  try{
    if(!window.brurFirebaseAuth) throw new Error('Firebase is still loading. Please try again.');
    await window.brurFirebaseAuth.signInExistingStudentWithGoogleRedirect();
  }catch(error){ showAuthFailure('Google sign-in failed',error); }
};
window.submitStudent=async function(){
  const v=id=>($('#'+id)?.value||'').trim();
  const data={ fullName:v('sName'), departmentId:v('sDept'), studentId:v('sId'), year:v('sYear'), semester:v('sSem'), session:v('sSession') };
  const errorBox=$('#studentSubmitError'), button=$('#studentSubmitBtn');
  const showError=message=>{ if(errorBox){ errorBox.textContent=message; errorBox.hidden=false; } toast(message); };
  if(!data.fullName||!data.departmentId||!data.studentId||!data.year||!data.semester||!data.session){ showError('Please complete all required fields.'); return; }
  if(button){ button.disabled=true; button.textContent='Saving information…'; }
  try{
    if(!window.brurFirestoreApi) throw new Error('Firebase is still loading. Please try again.');
    await window.brurFirestoreApi.saveStudentInfo(data);
    renderStudentGoogle();
  }
  catch(error){ showError('Could not save your information to Firestore: '+authErrorMessage(error)); }
  finally{
    if(button?.isConnected){ button.disabled=false; button.textContent='Submit information'; }
  }
};

/* Teacher: pick listed teacher -> official email -> Google same email */
function renderTeacherPick(body){
  body.innerHTML=`<h2>Teacher sign-in</h2>
  <p class="muted">Step 1 of 2 — find your BRUR profile. You must be listed on brur.ac.bd.</p>
  <label>Department *</label><select id="tDept" onchange="fillTeacherSelect()"><option value="">Select department…</option>${DEPARTMENTS.map(d=>`<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
  <label>Your name *</label><select id="tPick"><option value="">Select department first…</option></select>
  <div style="margin-top:14px"><button class="btn block" onclick="teacherPickNext()">Continue →</button></div>
  <p class="small muted">Can't find your name? Your profile may be missing from brur.ac.bd. Contact the developer (admin) — do not create a duplicate profile.</p>`;
  $('#authModal').hidden=false;
}
window.fillTeacherSelect=function(){
  const d=$('#tDept').value;
  $('#tPick').innerHTML='<option value="">Select your name…</option>'+teachersOf(d).map(t=>`<option value="${t.id}">${esc(t.name)} — ${esc(t.designation)}</option>`).join('');
};
window.teacherPickNext=function(){
  const id=$('#tPick').value, dept=$('#tDept').value;
  if(!id){ toast('Please select your name.'); return; }
  const claims=getClaims();
  if(claims[id]){ toast('This teacher profile is already claimed. If this is you, use Teacher sign-in with your verified email.'); }
  authState={ role:'teacher', teacherId:id, departmentId:dept };
  renderTeacherEmail();
};
function renderTeacherEmail(){
  const t=teacherById(authState.teacherId);
  $('#authBody').innerHTML=`<h2>Teacher verification</h2>
  <p class="muted">Step 2 of 2 — <strong>${esc(t.name)}</strong>, ${esc(t.designation)}, ${esc(t.department)}</p>
  <div class="notice blue">Enter your official <strong>@brur.ac.bd</strong> address. You must then sign in with Google using that exact, university-issued account.</div>
  <label>Official university email *</label><input id="tEmail" type="email" placeholder="you@brur.ac.bd">
  <div style="margin-top:14px"><button class="btn block google-signin-btn" onclick="teacherGoogleStart()">${googleLogo()}<span>Continue with Google</span></button></div>`;
}
window.teacherGoogleStart=function(){
  const email=($('#tEmail').value||'').trim().toLowerCase();
  if(!/^[^@\s]+@brur\.ac\.bd$/.test(email)){ toast('Please enter your official @brur.ac.bd email.'); return; }
  authState.email=email;
  window.teacherGoogleFinish();
};
window.teacherGoogleFinish=async function(){
  let identity;
  try{ identity=await googleSignIn(); }
  catch(error){ showAuthFailure('Google sign-in failed',error); return; }
  if(identity.email!==authState.email||!identity.emailVerified){
    await window.brurFirebaseAuth.signOut();
    toast('Sign in with the exact verified @brur.ac.bd email you entered.'); return;
  }
  let existing;
  try{ existing=await window.brurFirestoreApi.getProfile(identity.uid); }
  catch(error){ showAuthFailure('Could not check your Firestore profile',error); return; }
  if(existing&&existing.role!=='teacher'){
    await window.brurFirebaseAuth.signOut();
    toast('This email is already a Student account. One email = one account.'); return;
  }
  const t=teacherById(authState.teacherId);
  if(existing&&existing.teacherId!==t.id){
    await window.brurFirebaseAuth.signOut();
    toast('This Google account is already linked to a different teacher profile.'); return;
  }
  const claims=getClaims();
  if(Object.values(claims).some(email=>email===identity.email&&claims[t.id]!==identity.email)){
    await window.brurFirebaseAuth.signOut();
    toast('This email is already linked to another teacher.'); return;
  }
  if(claims[t.id]&&claims[t.id]!==identity.email){
    await window.brurFirebaseAuth.signOut();
    toast('This teacher profile is already linked to another account. Contact the developer.'); return;
  }
  const user=existing||{ role:'teacher', email:identity.email, firebaseUid:identity.uid, fullName:t.name, departmentId:t.departmentId, teacherId:t.id, photo:null, createdAt:Date.now() };
  if(!existing){
    try{ await window.brurFirestoreApi.createProfile(user); }
    catch(error){ toast('Could not save your profile to Firestore: '+authErrorMessage(error)); return; }
  }
  claims[t.id]=identity.email; save(LS.claims, claims);
  finishLogin(user);
};

/* ---------- admin (developer only) ---------- */
window.openAdmin=function(){
  if(localStorage.getItem(LS.admin)==='1'){ location.hash='#/admin'; render(); return; }
  openModal(`<h2>Developer Admin</h2><p class="muted">Only the developer has admin access. Enter the admin passcode from README.md (default in this demo: <code>brur-admin-2026</code> — change it in app.js).</p>
  <label>Admin passcode</label><input id="adminPass" type="password" placeholder="••••••••">
  <div style="margin-top:14px"><button class="btn block" onclick="adminLogin()">Open admin</button></div>`);
};
window.adminLogin=function(){
  if($('#adminPass').value===ADMIN_PASSCODE){ localStorage.setItem(LS.admin,'1'); $('#genericModal').hidden=true; location.hash='#/admin'; render(); }
  else toast('Wrong passcode.');
};
function viewAdmin(){
  if(localStorage.getItem(LS.admin)!=='1') return '<section class="section"><h1>Admin</h1><p>Please use Developer Admin in the footer.</p></section>';
  const users=getUsers(), ratings=getRatings(), flags=load(LS.flags,[]);
  return `<section class="section"><h1>Developer Admin</h1>
  <p class="muted">You are the only admin. You manage corrections, account issues, reports and the website.</p>
  <div class="stats"><div class="stat"><b>${users.length}</b><span>Accounts</span></div><div class="stat"><b>${ratings.length}</b><span>Ratings</span></div><div class="stat"><b>${flags.length}</b><span>Reported feedback</span></div></div>
  <div class="grid two">
    <div class="card"><h3>Data management</h3>
    <button class="btn danger" onclick="resetDemo()">Reset all demo data</button>
    <h3 style="margin-top:18px">Export</h3><button class="btn soft" onclick="exportData()">Download ratings + users (JSON)</button></div>
    <div class="card"><h3>Reported feedback</h3>${flags.length?flags.map(f=>`<p>• ${esc(f)} <button class="linklike" onclick="unflag('${esc(f)}')">Restore</button></p>`).join(''):'<p class="muted">No reported feedback. Reported items are hidden from teachers until you restore them.</p>'}
    <h3 style="margin-top:16px">Accounts</h3>${users.map(u=>`<p class="small">• ${esc(u.fullName)} — ${esc(u.email)} — ${esc(u.role)} — ${esc(deptById(u.departmentId)?.name||'')}</p>`).join('')||'<p class="muted">No accounts yet.</p>'}</div>
  </div>
  <p style="margin-top:14px"><button class="btn ghost" onclick="localStorage.removeItem('${LS.admin}');location.hash='#/home';render()">Log out of admin</button> <a class="btn soft" href="#/home">Back to site</a></p>
  <div class="notice blue"><strong>To correct a teacher:</strong> edit <code>data/teachers.json</code> and <code>data/teachers.csv</code>, then regenerate <code>data.js</code> (see README.md). Never edit teacher names inside the browser — the source of truth is the BRUR list.</div>
  </section>`;
}
function bindAdmin(){}
window.resetDemo=function(){ if(!confirm('Reset ALL demo data (accounts, ratings, claims)? This cannot be undone.')) return; [LS.users,LS.session,LS.ratings,LS.claims,LS.flags].forEach(k=>localStorage.removeItem(k)); toast('Demo data reset.'); location.hash='#/home'; render(); };
window.unflag=function(id){ save(LS.flags, load(LS.flags,[]).filter(x=>x!==id)); render(); };
window.exportData=function(){
  const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(), users:getUsers(), ratings:getRatings(), claims:getClaims()}, null, 2)], {type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='brur-tas-export.json'; a.click();
};
