"""    python3 pruebas/hacer_panelmodelo.py

Arma panelmodelo/index.html: la plantilla del panel + datos inventados + un
servidor de mentira que vive en la pestaña. Se vuelve a correr cada vez que
cambia la plantilla (así el modelo es siempre el panel de verdad)."""
import os
raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
t = open(raiz + '/invitaciones/plantilla-panel/index.html', encoding='utf8').read()

def cambia(a, b):
    global t
    assert t.count(a) == 1, (a[:70], t.count(a))
    t = t.replace(a, b)

# 1 · el CONFIG del modelo: todo prendido, con direcciones de mentira
i = t.index('const CONFIG = {'); j = t.index('\n};', i) + 3
cfg = '''const CONFIG = {
  nombreEvento: "Los 18 de Violeta (MODELO)",
  evento: "",
  appsScriptUrl: "https://modelo.invalid/exec",   // no existe: la atiende el servidor de mentira de arriba
  puerta: true,
  muro: "/muro?demo=1",
  rollo: "/rollo?demo=1",
  mensajes: true,
  canciones: true,
};'''
t = t[:i] + cfg + t[j:]

# 2 · el servidor de mentira, ANTES del script del panel
fake = r'''<script>
/* ══════════ MODELO: datos inventados, nada se guarda ni se manda ══════════
   Un servidor de mentira que vive en esta pestaña y contesta como la planilla
   de verdad. Al recargar, todo vuelve a como estaba. Los nombres son
   inventados. */
(function(){
  const URL = 'https://modelo.invalid/exec', real = window.fetch.bind(window);
  const hace = (m) => { const d = new Date(Date.now() - m * 60000);
    return d.toLocaleDateString('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }) + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' }); };
  const fila = (cuando, nombre, confirma, cuantos, extra) => Object.assign({ 'Cuándo': hace(cuando), Nombre: nombre, Confirma: confirma, 'Cuántos': cuantos, Comida: 'Ninguno',
    'Invitado 2': '', 'Comida 2': '', 'Invitado 3': '', 'Comida 3': '', Mensaje: '', 'Canción': '', Familia: '' }, extra || {});
  const invitados = [
    fila(9000, 'Ramiro Aguirre', 'Sí', '3', { 'Invitado 2': 'Belén Aguirre', 'Invitado 3': 'Tomás Aguirre', 'Comida 2': 'Vegetariano', Familia: 'f1', Mensaje: 'Emi, que sea la noche más linda de tu vida. Te queremos mucho.', 'Canción': 'Danza Kuduro - Don Omar' }),
    fila(8200, 'Dolores Quiroga', 'Sí', '3', { 'Invitado 2': 'Agustín Quiroga', 'Invitado 3': 'Marcela Quiroga', 'Comida 3': 'Celíaco', Familia: 'f2', Mensaje: 'Dieciocho años! Ya sos una mujer. Disfrutá todo.' }),
    fila(7000, 'Joaquín Salas', 'Sí', '2', { 'Invitado 2': 'Lorena Salas', Familia: 'f3', 'Canción': 'Bailando - Enrique Iglesias' }),
    fila(5400, 'Bautista Ferreyra', 'Sí', '2', { 'Invitado 2': 'Nélida Ferreyra', 'Comida 2': 'Diabético', Familia: 'f4', Mensaje: 'Un abrazo enorme. Nos vemos en la pista.' }),
    fila(3000, 'Ezequiel Domínguez', 'No', '', { Familia: 'f5', Mensaje: 'No llego, pero te abrazo fuerte desde Córdoba.' }),
    fila(1500, 'Facundo Ríos', 'Sí', '1', { Comida: 'No tolerante a la lactosa', 'Canción': 'Tusa - Karol G' }),
  ];
  const familias = [
    { id: 'f1', nombre: 'Familia Aguirre', lugares: 3, tel: '341 555-0101', mesa: 'm1' },
    { id: 'f2', nombre: 'Familia Quiroga', lugares: 3, tel: '341 555-0102', mesa: 'm1' },
    { id: 'f3', nombre: 'Familia Salas', lugares: 2, tel: '341 555-0103', mesa: 'm2' },
    { id: 'f4', nombre: 'Familia Ferreyra', lugares: 2, tel: '341 555-0104', mesa: 'm2' },
    { id: 'f5', nombre: 'Tío Ezequiel', lugares: 1, tel: '', mesa: '' },
    { id: 'f6', nombre: 'Familia Paz', lugares: 4, tel: '341 555-0106', mesa: '' },
  ];
  const mesas = [ { id: 'm1', nombre: 'Mesa principal', lugares: 8, principal: true }, { id: 'm2', nombre: 'Mesa 2', lugares: 6, principal: false } ];
  let personas = [], puerta = [{ key: 'f1|ramiro aguirre', hora: '21:12' }, { key: 'f1|belén aguirre', hora: '21:12' }, { key: 'f2|dolores quiroga', hora: '21:40' }];
  let canciones = [
    { id: 'c1', cuando: hace(600), cancion: 'Cuando pase el temblor', artista: 'Soda Stereo', quien: 'Lorena', estado: 'pendiente' },
    { id: 'c2', cuando: hace(300), cancion: 'La Bachata', artista: 'Manuel Turizo', quien: 'Tomás', estado: 'pendiente' },
    { id: 'c3', cuando: hace(200), cancion: 'Mi Gente', artista: 'J Balvin', quien: '', estado: 'aprobada' },
  ];
  const json = (o) => Promise.resolve(new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  const id6 = () => Math.random().toString(16).slice(2, 8);
  window.fetch = function(u, o){
    if (typeof u !== 'string' || u.indexOf(URL) !== 0) return real(u, o);
    const q = Object.fromEntries(new window.URL(u).searchParams), a = q.accion;
    if (!a) return json({ invitados, resumen: { total: invitados.length, confirmados: 5, no: 1, personas: 11 },
      columnas: { nombre: 'Nombre', confirma: 'Confirma', cuantos: 'Cuántos' }, familias, mesas, personas, puerta, version: 2 });
    if (a === 'canciones') return json({ ok: true, canciones, resumen: {} });
    if (a === 'cancionEstado'){ const c = canciones.find(x => x.id === q.id); if (c) c.estado = q.valor; return json({ ok: true }); }
    if (a === 'llegada'){ puerta = puerta.filter(x => x.key !== q.key); if (q.hora) puerta.push({ key: q.key, hora: q.hora }); return json({ ok: true }); }
    if (a === 'familia'){ const f = familias.find(x => x.id === q.id); if (f){ Object.assign(f, { nombre: q.nombre, lugares: +q.lugares || 1, tel: q.tel || '' }); return json({ ok: true, id: f.id }); }
      const n = { id: id6(), nombre: q.nombre, lugares: +q.lugares || 1, tel: q.tel || '', mesa: '' }; familias.push(n); return json({ ok: true, id: n.id }); }
    if (a === 'borrarFamilia'){ const i = familias.findIndex(x => x.id === q.id); if (i >= 0) familias.splice(i, 1); return json({ ok: true }); }
    if (a === 'sentar'){ const f = familias.find(x => x.id === q.id); if (f) f.mesa = q.mesa || ''; return json({ ok: true }); }
    if (a === 'mesa'){ const m = mesas.find(x => x.id === q.id); if (m){ Object.assign(m, { nombre: q.nombre, lugares: +q.lugares || 1, principal: q.principal === '1' }); return json({ ok: true, id: m.id }); }
      const n = { id: id6(), nombre: q.nombre, lugares: +q.lugares || 1, principal: q.principal === '1' }; mesas.push(n); return json({ ok: true, id: n.id }); }
    if (a === 'borrarMesa'){ const i = mesas.findIndex(x => x.id === q.id); if (i >= 0) mesas.splice(i, 1); familias.forEach(f => { if (f.mesa === q.id) f.mesa = ''; }); return json({ ok: true }); }
    if (a === 'persona'){ const p = personas.find(x => x.id === q.id); if (p){ p.nombre = q.nombre; p.familia = q.familia || ''; return json({ ok: true, id: p.id }); }
      const n = { id: id6(), nombre: q.nombre, familia: q.familia || '', mesa: '' }; personas.push(n); return json({ ok: true, id: n.id }); }
    if (a === 'borrarPersona'){ personas = personas.filter(x => x.id !== q.id); return json({ ok: true }); }
    if (a === 'sentarPersona'){ let p = personas.find(x => x.id === q.id) || personas.find(x => x.nombre === q.nombre && x.familia === (q.familia || ''));
      if (!p){ p = { id: id6(), nombre: q.nombre, familia: q.familia || '', mesa: '' }; personas.push(p); } p.mesa = q.mesa || ''; return json({ ok: true, id: p.id }); }
    return json({ ok: false, error: 'accion' });
  };
  /* entra solo, y avisa arriba que es un modelo */
  addEventListener('load', () => {
    const c = document.getElementById('clave-input'), b = document.getElementById('gate-btn');
    if (c && b){ c.value = 'modelo'; b.click(); }
    const f = document.querySelector('.cab .fila.mini');
    if (f) f.insertAdjacentHTML('afterend', '<p class="mini" style="background:#fff;color:#07101E;display:inline-block;padding:4px 10px;border-radius:4px;margin:8px 0 0;font-weight:700">MODELO · datos inventados · nada se guarda</p>');
  });
})();
</script>
'''
# justo antes del <script> grande del panel (el primero que dice CONFIGURACIÓN)
k = t.index('<script>\n/* ======================================================\n   CONFIGURACIÓN')
t = t[:k] + fake + t[k:]

# 3 · sin buscadores y marcado de modelo
cambia('<meta name="robots" content="noindex">', '<meta name="robots" content="noindex">') if '<meta name="robots" content="noindex">' in t else None
t = t.replace('../../lib/', '../lib/')   # la carpeta está un nivel más arriba que la plantilla
os.makedirs(raiz + '/panelmodelo', exist_ok=True)
open(raiz + '/panelmodelo/index.html', 'w', encoding='utf8').write(t)
print('ok', len(t))
