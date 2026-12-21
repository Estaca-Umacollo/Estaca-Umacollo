// Código compartido por todas las páginas: conexión, avisos y permisos. (boot.js dibuja el menú lateral y el tamaño.)
// Requiere cargar antes supabase-js. La URL y la clave se configuran SOLO aquí.
const APP = (() => {
  const SUPABASE_URL = 'https://pdkayaafgngqceanhsve.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gw_Q-8rs4m5IRon3AjXqHg_4l22jlHH';   // clave publishable (nunca la secret)
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const PAGES = Shell.PAGES;
  const hoy = () => new Date().toLocaleDateString('en-CA');

  function mount(active) {
    document.documentElement.classList.add('has-side');
    const el = document.getElementById('side');
    if (!el || !el.firstElementChild) {          // páginas sin el menú precargado (o recién iniciada la sesión)
      if (!el) document.body.prepend(Object.assign(document.createElement('aside'), { id: 'side' }));
      Shell.render(active);
    }
    // Se confirma el perfil con Supabase en segundo plano; el menú ya se vio con el último conocido.
    cargarPerfil().then(p => {
      const lim = LIMITE[p?.rol];
      if (Shell.pintado !== (p?.rol || '')) Shell.render(active);   // el rol cambió respecto a lo guardado
      if (lim && !lim.includes(active)) return location.replace(archivo(lim.includes(p.inicio) ? p.inicio : lim[0]));
      notificar(lim);
    });
  }
  async function salir() {
    try { sessionStorage.removeItem('inicioHecho'); } catch (e) {}
    Shell.limpiar();
    await sb.auth.signOut();
    location.href = 'index.html';
  }
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') Shell.limpiar(); });

  // ── Perfil del usuario: rol, página de inicio y presidente asignado (se consulta una vez) ──
  // Roles con acceso limitado: solo ven estas pestañas (y solo lectura donde la base de datos lo exige).
  const LIMITE = Shell.LIMITE;
  const archivo = k => PAGES.find(x => x[0] === k)?.[1];
  let _fresco;
  // Siempre consulta a Supabase (una vez por página) y deja el resultado guardado para la próxima.
  function cargarPerfil() {
    if (!_fresco) _fresco = (async () => {
      let p = null;
      try {
        let r = await sb.from('perfiles').select('rol,inicio,pdte,unidad').maybeSingle();
        if (r.error) r = await sb.from('perfiles').select('rol,inicio,pdte').maybeSingle();   // por si aún no se ejecutó el SQL nuevo
        if (r.error) r = await sb.from('perfiles').select('rol').maybeSingle();
        if (!r.error) {
          p = r.data || null;
          const { data } = await sb.auth.getSession();
          Shell.guardar({ ok: true, perfil: p, uid: data.session?.user.id });
        }
      } catch (e) { p = null; }
      return p;
    })();
    return _fresco;
  }
  // Rápido: usa el último perfil guardado de ESTE usuario; solo si no lo hay espera a la red.
  async function perfil() {
    const c = Shell.leer();
    if (c.ok) {
      const { data } = await sb.auth.getSession();
      if (data.session && data.session.user.id === c.uid) return c.perfil;
      Shell.limpiar();
    }
    return cargarPerfil();
  }
  // A qué página enviar al usuario (null = quedarse en Entrevistas).
  // "apertura" = primera carga de la sesión: ahí se aplica la página de inicio personalizada.
  function destino(p, apertura) {
    const lim = LIMITE[p?.rol];
    if (lim && !lim.includes('entrevistas')) return archivo(lim.includes(p.inicio) ? p.inicio : lim[0]);
    if (apertura && p?.inicio && p.inicio !== 'entrevistas') return archivo(p.inicio) || null;
    return null;
  }

  // Avisos (se recuerdan para pintarlos al instante en la siguiente pestaña)
  function ponerBadge(k, n) {
    const b = document.getElementById('bdg-' + k);
    if (b) { b.textContent = n || ''; b.hidden = !n; }
    if (Shell.leer().ok) Shell.guardar({ badges: Object.assign({}, Shell.leer().badges, { [k]: n || 0 }) });   // no recrear datos tras cerrar sesión
  }
  function ponerNotif(html) {
    const el = document.getElementById('notif');
    if (el) { el.innerHTML = html || ''; el.hidden = !html; }
    if (Shell.leer().ok) Shell.guardar({ notif: html || '' });
  }
  // Entrevistas pasadas sin marcar como realizadas, y pendientes de hoy.
  async function notificar(limitado) {
    if (!limitado || limitado.includes('misioneros')) avisarMisioneros();
    if (limitado) return;
    try {
      const h = hoy();
      const [p, t] = await Promise.all([
        sb.from('entrevistas').select('id', { count: 'exact', head: true }).lt('fecha', h).in('estado', ['Pendiente', 'Confirmo']),
        sb.from('entrevistas').select('id', { count: 'exact', head: true }).eq('fecha', h).neq('estado', 'Entrevistado')
      ]);
      if (p.error || t.error) return;
      const np = p.count || 0, nt = t.count || 0;
      ponerNotif(!np && !nt ? '' : `<b>⚠ Algo a revisar</b>` +
        (np ? `<span>${np} entrevista${np > 1 ? 's' : ''} pasada${np > 1 ? 's' : ''} sin marcar</span>` : '') +
        (nt ? `<span>${nt} de hoy sin realizar</span>` : ''));
      ponerBadge('entrevistas', np + nt);
    } catch (e) { /* los avisos nunca deben romper la página */ }
  }

  // Insignia en "Misioneros": en el campo sin fecha de fin, o que terminan en 30 días o menos.
  async function avisarMisioneros() {
    try {
      const h = hoy(), l = new Date(Date.now() + 30 * 864e5).toLocaleDateString('en-CA');
      const { count, error } = await sb.from('misioneros').select('id', { count: 'exact', head: true })
        .lte('fecha_inicio', h).or(`fecha_fin.is.null,and(fecha_fin.gte.${h},fecha_fin.lte.${l})`);
      if (!error) ponerBadge('misioneros', count || 0);
    } catch (e) { /* los avisos nunca deben romper la página */ }
  }

  // ¿El usuario es secretario? (se consulta una vez). Las pestañas de secretaría usan esto
  // para ocultar Nuevo/Editar/Eliminar; el bloqueo real lo hacen las políticas de Supabase.
  async function esSecretario() { return (await perfil())?.rol === 'secretario'; }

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

  return { sb, mount, hoy, esSecretario, unaVez, perfil, destino, salir, olvidar: Shell.limpiar };
})();
