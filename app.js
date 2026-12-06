// Código compartido por todas las páginas: conexión, menú lateral y notificaciones.
// Requiere cargar antes supabase-js. La URL y la clave se configuran SOLO aquí.
const APP = (() => {
  const SUPABASE_URL = 'https://pdkayaafgngqceanhsve.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_gw_Q-8rs4m5IRon3AjXqHg_4l22jlHH';   // clave publishable (nunca la secret)
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Para agregar una página nueva: añade una línea aquí.
  const PAGES = [
    ['entrevistas', 'index.html', '📋', 'Entrevistas'],
    ['fichas',      'fichas.html', '🪪', 'Fichas misioneras'],
  ];
  const hoy = () => new Date().toLocaleDateString('en-CA');

  function mount(active) {
    document.body.classList.add('has-side');
    const a = document.createElement('aside');
    a.id = 'side';
    a.innerHTML = `
      <div class="sb-brand"><b>Estaca Umacollo</b><small>Panel de gestión</small></div>
      <a id="notif" class="notif" href="index.html#revisar" hidden></a>
      <nav>${PAGES.map(p => `<a href="${p[1]}" class="${p[0] === active ? 'on' : ''}">
        <span>${p[2]}</span><em>${p[3]}</em><i class="bdg" id="bdg-${p[0]}" hidden></i></a>`).join('')}</nav>
      <button id="sbSalir">Salir</button>`;
    document.body.prepend(a);
    document.getElementById('sbSalir').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };
    notificar();
  }

  // Avisos: entrevistas pasadas sin marcar como realizadas, y pendientes de hoy.
  async function notificar() {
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

  return { sb, mount, hoy };
})();
