// Código compartido por todas las páginas: conexión, menú lateral y notificaciones.
// Escala la interfaz según la pantalla: celular sin cambios, tablet y computadora más grandes.
(() => {
  const ajustar = () => {
    const w = window.innerWidth;
    const z = w <= 720 || window.innerHeight < 500 ? 1 : w < 1000 ? 1.15 : Math.min(1.6, Math.max(1.25, w / 1280));
    document.documentElement.style.zoom = z.toFixed(2);
    document.documentElement.style.setProperty('--z', z.toFixed(2));
  };
  ajustar(); window.addEventListener('resize', ajustar);
})();
// Icono de la pestaña del navegador (se aplica a todas las páginas)
(() => {
  let l = document.querySelector('link[rel~="icon"]');
  if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
  l.href = 'logo-u.png?v=1';
})();
// Requiere cargar antes supabase-js. La URL y la clave se configuran SOLO aquí.
const APP = (() => {
  const SUPABASE_URL = 'https://pdkayaafgngqceanhsve.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gw_Q-8rs4m5IRon3AjXqHg_4l22jlHH';   // clave publishable (nunca la secret)
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Para agregar una página nueva: añade una línea aquí.
  const PAGES = [
    ['entrevistas', 'index.html', '📋', 'Entrevistas'],
    ['fichas',      'fichas.html', '🪪', 'Fichas misioneras'],
    ['misioneros',  'misioneros.html', '✈️', 'Misioneros'],
    ['calendario',  'calendario.html', '📅', 'Centro de reuniones'],
    ['finanzas', 'finanzas.html', '💰', 'Finanzas'],
  ];
  const hoy = () => new Date().toLocaleDateString('en-CA');

  function mount(active) {
    document.body.classList.add('has-side');
    const a = document.createElement('aside');
    a.id = 'side';
    a.innerHTML = `
      <div class="sb-top"><div class="sb-brand"><img src="logo-u.png" alt="" class="logo-u" style="height:30px;width:auto"><div><b>Estaca Umacollo</b><small>Panel de gestión</small></div></div><button id="sbToggle" aria-label="Mostrar u ocultar menú" title="Mostrar u ocultar menú">☰</button></div>
      <a id="notif" class="notif" href="index.html#revisar" hidden></a>
      <nav style="visibility:hidden">${PAGES.map(p => `<a href="${p[1]}" data-p="${p[0]}" class="${p[0] === active ? 'on' : ''}">
        <span>${p[2]}</span><em>${p[3]}</em><i class="bdg" id="bdg-${p[0]}" hidden></i></a>`).join('')}</nav>
      <button id="sbSalir">Salir</button>`;
    document.body.prepend(a);
    // Menú plegable (☰): se recuerda la elección en este navegador
    let pref = null;
    try { pref = localStorage.getItem('sideMin'); } catch (e) {}
    if (pref === '1' || (pref === null && window.innerWidth < 1100)) document.body.classList.add('side-min');
    document.getElementById('sbToggle').onclick = () => {
      const min = document.body.classList.toggle('side-min');
      try { localStorage.setItem('sideMin', min ? '1' : '0'); } catch (e) {}
    };
    document.getElementById('sbSalir').onclick = async () => { try { sessionStorage.removeItem('inicioHecho'); } catch (e) {} await sb.auth.signOut(); location.href = 'index.html'; };
    perfil().then(p => {
      const lim = LIMITE[p?.rol];
      if (lim) {
        a.querySelectorAll('nav a').forEach(x => { if (!lim.includes(x.dataset.p)) x.remove(); });
        document.getElementById('notif')?.remove();
        if (!lim.includes(active)) return location.replace(archivo(lim.includes(p.inicio) ? p.inicio : lim[0]));
      }
      a.querySelector('nav').style.visibility = '';
      notificar(lim);
    });
  }

  // ── Perfil del usuario: rol, página de inicio y presidente asignado (se consulta una vez) ──
  // Roles con acceso limitado: solo ven estas pestañas (y solo lectura donde la base de datos lo exige).
  const LIMITE = { comunicaciones: ['misioneros', 'calendario'], barrio: ['finanzas'] };
  const archivo = k => PAGES.find(x => x[0] === k)?.[1];
  let _perfil;
  async function perfil() {
    if (_perfil === undefined) {
      try {
        let r = await sb.from('perfiles').select('rol,inicio,pdte,unidad').maybeSingle();
        if (r.error) r = await sb.from('perfiles').select('rol,inicio,pdte').maybeSingle();   // por si aún no se ejecutó el SQL nuevo
        if (r.error) r = await sb.from('perfiles').select('rol').maybeSingle();
        _perfil = r.data || null;
      } catch (e) { _perfil = null; }
    }
    return _perfil;
  }
  // A qué página enviar al usuario (null = quedarse en Entrevistas).
  // "apertura" = primera carga de la sesión: ahí se aplica la página de inicio personalizada.
  function destino(p, apertura) {
    const lim = LIMITE[p?.rol];
    if (lim && !lim.includes('entrevistas')) return archivo(lim.includes(p.inicio) ? p.inicio : lim[0]);
    if (apertura && p?.inicio && p.inicio !== 'entrevistas') return archivo(p.inicio) || null;
    return null;
  }

  // Avisos: entrevistas pasadas sin marcar como realizadas, y pendientes de hoy.
  async function notificar(limitado) {
    if (!limitado || limitado.includes('misioneros')) avisarMisioneros();
    if (limitado) return;
    try {
      const h = hoy();
      const [p, t] = await Promise.all([
        sb.from('entrevistas').select('id', { count: 'exact', head: true }).lt('fecha', h).in('estado', ['Pendiente', 'Confirmo']),
        sb.from('entrevistas').select('id', { count: 'exact', head: true }).eq('fecha', h).neq('estado', 'Entrevistado')
      ]);
      const np = p.count || 0, nt = t.count || 0, el = document.getElementById('notif');
      if (!np && !nt) return;
      el.innerHTML = `<b>⚠ Algo a revisar</b>` +
        (np ? `<span>${np} entrevista${np > 1 ? 's' : ''} pasada${np > 1 ? 's' : ''} sin marcar</span>` : '') +
        (nt ? `<span>${nt} de hoy sin realizar</span>` : '');
      el.hidden = false;
      const b = document.getElementById('bdg-entrevistas');
      b.textContent = np + nt; b.hidden = false;
    } catch (e) { /* los avisos nunca deben romper la página */ }
  }

  // Insignia en "Misioneros": en el campo sin fecha de fin, o que terminan en 30 días o menos.
  async function avisarMisioneros() {
    try {
      const h = hoy(), l = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA');
      const { count } = await sb.from('misioneros').select('id', { count: 'exact', head: true })
        .lte('fecha_inicio', h).or(`fecha_fin.is.null,and(fecha_fin.gte.${h},fecha_fin.lte.${l})`);
      const b = document.getElementById('bdg-misioneros');
      if (count) { b.textContent = count; b.hidden = false; }
    } catch (e) { /* los avisos nunca deben romper la página */ }
  }

  // ¿El usuario es secretario? (se consulta una vez). Las pestañas de secretaría usan esto
  // para ocultar Nuevo/Editar/Eliminar; el bloqueo real lo hacen las políticas de Supabase.
  let _sec;
  async function esSecretario() {
    if (_sec === undefined) {
      try { const { data } = await sb.from('perfiles').select('rol').maybeSingle(); _sec = data?.rol === 'secretario'; }
      catch (e) { _sec = false; }
    }
    return _sec;
  }

  function unaVez(guardar) {
    let ocupado = false;
    return async ev => {
      ev.preventDefault();
      if (ocupado) return;
      ocupado = true;
      const b = ev.submitter, texto = b?.textContent;
      if (b) { b.disabled = true; b.textContent = 'Guardando…'; }
      try { await guardar(ev); }
      finally { ocupado = false; if (b) { b.disabled = false; b.textContent = texto; } }
    };
  }

  return { sb, mount, hoy, esSecretario, unaVez, perfil, destino };
})();
