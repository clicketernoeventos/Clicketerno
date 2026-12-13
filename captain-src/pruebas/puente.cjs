// Puente de PRUEBAS: habla el mismo idioma que Supabase (POST /rest/v1/rpc/<función> y la subida
// a Storage) pero contra un Postgres local REAL. No contiene ninguna regla de negocio: cada
// llamada se ejecuta como el rol "anon" y todo se decide dentro de las funciones SQL de verdad.
// También sirve la carpeta ../captain con las cabeceras de seguridad (CSP) del sitio.
const http = require('http'), fs = require('fs'), path = require('path')
const { Pool } = require('pg')

function csp() {
  const h = fs.readFileSync(path.join(__dirname, '../../_headers'), 'utf8')
  const m = h.match(/^\s*Content-Security-Policy:\s*(.+)$/m)
  return m ? m[1].trim() : ''
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.json': 'application/json' }

exports.arrancar = function arrancar({ puerto, db, raiz }) {
  const pool = new Pool({ host: process.env.PGHOST || '/tmp', port: Number(process.env.PGPORT || 54329), user: process.env.PGUSER || 'postgres', database: db })
  const politica = csp()
  const log = []
  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x')
    const cuerpo = await new Promise((ok) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => ok(Buffer.concat(b))) })
    const json = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    try {
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const fn = u.pathname.split('/').pop()
        if (!/^cx_[a-z_]+$/.test(fn)) return json(404, { message: 'no existe' })
        const args = cuerpo.length ? JSON.parse(cuerpo.toString()) : {}
        const ks = Object.keys(args)
        const sql = `select to_jsonb(public.${fn}(${ks.map((k, i) => `${k} => $${i + 1}`).join(', ')})) as r`
        const vals = ks.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))
        const c = await pool.connect()
        try {
          await c.query('begin'); await c.query('set local role anon')
          await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ 'x-forwarded-for': req.headers['x-test-ip'] || '1.1.1.1' })])
          const r = await c.query(sql, vals); await c.query('commit')
          log.push({ fn, ok: true }); return json(200, r.rows[0].r)
        } catch (e) { await c.query('rollback').catch(() => {}); log.push({ fn, error: e.message }); return json(400, { message: e.message }) }
        finally { c.release() }
      }
      if (u.pathname.startsWith('/storage/v1/object/cx-media/') && req.method === 'POST') {
        const ruta = decodeURIComponent(u.pathname.replace('/storage/v1/object/cx-media/', ''))
        const c = await pool.connect()
        try {
          await c.query('begin'); await c.query('set local role anon')
          await c.query(`insert into storage.objects(bucket_id, name, metadata) values ('cx-media', $1, $2::jsonb)`, [ruta, JSON.stringify({ size: cuerpo.length, mimetype: req.headers['content-type'] })])
          await c.query('commit'); return json(200, { Key: 'cx-media/' + ruta })
        } catch (e) { await c.query('rollback').catch(() => {}); return json(/row-level/.test(e.message) ? 403 : 409, { message: e.message }) }
        finally { c.release() }
      }
      // estáticos
      let p = decodeURIComponent(u.pathname)
      if (p === '/captain/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.CAPTAIN_CONFIG={supabaseUrl:"http://127.0.0.1:${puerto}",supabaseAnonKey:"anon-de-prueba"}`) }
      if (p.endsWith('/')) p += 'index.html'
      const f = path.join(raiz, p)
      if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no') }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': politica, 'Cache-Control': 'no-store' })
      fs.createReadStream(f).pipe(res)
    } catch (e) { json(500, { message: String(e) }) }
  })
  return new Promise((ok) => srv.listen(puerto, '127.0.0.1', () => ok({ cerrar: () => { srv.close(); return pool.end() }, log, pool })))
}
