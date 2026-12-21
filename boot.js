// Se carga en el <head> de CADA página, antes de que se dibuje nada.
// Deja listo el tamaño y el menú lateral al instante, para que al cambiar de pestaña no haya parpadeos ni saltos.
(() => {
  // Escala la interfaz según la pantalla: celular sin cambios, tablet y computadora más grandes.
  const ajustar = () => {
    const w = window.innerWidth;
    const z = w <= 720 || window.innerHeight < 500 ? 1 : w < 1000 ? 1.15 : Math.min(1.6, Math.max(1.25, w / 1280));
    document.documentElement.style.zoom = z.toFixed(2);
    document.documentElement.style.setProperty('--z', z.toFixed(2));
  };
  ajustar(); window.addEventListener('resize', ajustar);
  const h = document.documentElement;
  // Si hay una sesión guardada en este navegador, el espacio del menú se reserva desde el primer instante
  try { if (Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k))) h.classList.add('has-side'); } catch (e) {}
  // Menú plegado o abierto (☰): se recuerda la elección
  try { const m = localStorage.getItem('sideMin'); if (m === '1' || (m === null && window.innerWidth < 1100)) h.classList.add('side-min'); } catch (e) {}
  // Icono de la pestaña del navegador
  let l = document.querySelector('link[rel~="icon"]');
  if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); }
  l.href = 'logo-u.png?v=1';
})();

const Shell = (() => {
  // Para agregar una página nueva: añade una línea aquí.
  const PAGES = [
    ['entrevistas', 'index.html', '📋', 'Entrevistas'],
    ['fichas',      'fichas.html', '🪪', 'Fichas misioneras'],
    ['misioneros',  'misioneros.html', '✈️', 'Misioneros'],
    ['calendario',  'calendario.html', '📅', 'Centro de reuniones'],
    ['finanzas',    'finanzas.html', '💰', 'Finanzas'],
  ];
  // Roles con acceso limitado: solo ven estas pestañas
  const LIMITE = { comunicaciones: ['misioneros', 'calendario'], barrio: ['finanzas'] };
  const KEY = 'umacollo.shell';   // último perfil y avisos conocidos, para pintar el menú sin esperar a la red
  const leer = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const guardar = o => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(leer(), o))); } catch (e) {} };
  const limpiar = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
  let pintado = null;   // rol con el que se dibujó el menú (null = aún no se conocía)

  function render(active) {
    const el = document.getElementById('side');
    if (!el || !document.documentElement.classList.contains('has-side')) return;
    const c = leer(), rol = c.ok ? (c.perfil?.rol || '') : null, lim = LIMITE[rol], badges = c.badges || {};
    pintado = rol;
    el.innerHTML = `
      <div class="sb-top"><div class="sb-brand"><img src="logo-u.png" alt="" class="logo-u" style="height:30px;width:auto"><div><b>Estaca Umacollo</b><small>Panel de gestión</small></div></div><button id="sbToggle" aria-label="Mostrar u ocultar menú" title="Mostrar u ocultar menú">☰</button></div>
      <a id="notif" class="notif" href="index.html#revisar"${!lim && c.notif ? '' : ' hidden'}>${!lim && c.notif ? c.notif : ''}</a>
      <nav${c.ok ? '' : ' style="visibility:hidden"'}>${PAGES.filter(p => !lim || lim.includes(p[0])).map(p => `<a href="${p[1]}" data-p="${p[0]}" class="${p[0] === active ? 'on' : ''}">
        <span>${p[2]}</span><em>${p[3]}</em><i class="bdg" id="bdg-${p[0]}"${badges[p[0]] ? '' : ' hidden'}>${badges[p[0]] || ''}</i></a>`).join('')}</nav>
      <button id="sbSalir">Salir</button>`;
    document.getElementById('sbToggle').onclick = () => {
      const min = document.documentElement.classList.toggle('side-min');
      try { localStorage.setItem('sideMin', min ? '1' : '0'); } catch (e) {}
    };
    document.getElementById('sbSalir').onclick = () => { if (typeof APP !== 'undefined') APP.salir(); };
  }
  return { PAGES, LIMITE, leer, guardar, limpiar, render, get pintado() { return pintado; } };
})();
