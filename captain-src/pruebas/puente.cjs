// Puente de PRUEBAS. Habla el idioma de Supabase contra un Postgres local REAL:
//  * /rest/v1/*  → si se le pasa `postgrest`, lo REENVÍA al PostgREST oficial (el mismo
//    servidor que usa Supabase); si no, ejecuta solo las rpc como rol anon (modo simple).
//  * /auth/v1/*  → login de prueba: emite un JWT firmado con el secreto que usa PostgREST,
//    con el id real de auth.users. No hay reglas: los permisos los decide la base.
//  * /storage/v1 → subir (como anon o como la persona logueada, respetando las reglas de
//    storage.objects), firmar URLs (solo si la regla de lectura deja ver el archivo) y bajar.
//  * El resto: sirve la carpeta ../captain con la CSP real de _headers.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto')
const { Pool } = require('pg')

function csp() {
  const h = fs.readFileSync(path.join(__dirname, '../../_headers'), 'utf8')
  const m = h.match(/^\s*Content-Security-Policy:\s*(.+)$/m)
  return m ? m[1].trim() : ''
}
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' }
const b64 = (b) => Buffer.from(b).toString('base64url')
function firmar(payload, secreto) {
  const cab = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), cu = b64(JSON.stringify(payload))
  return `${cab}.${cu}.${crypto.createHmac('sha256', secreto).update(`${cab}.${cu}`).digest('base64url')}`
}
function leer(tok, secreto) {
  if (!tok) return null
  const [a, b, c] = tok.split('.')
  if (!c || crypto.createHmac('sha256', secreto).update(`${a}.${b}`).digest('base64url') !== c) return null
  const p = JSON.parse(Buffer.from(b, 'base64url').toString())
  return p.exp * 1000 > Date.now() ? p : null
}

exports.CLAVE_PRUEBA = 'sb_publishable_de_prueba'
exports.arrancar = function arrancar({ puerto, db, raiz, postgrest = null, secreto = 'secreto-de-prueba-de-al-menos-32-caracteres!!', usuarios = {} }) {
  const pool = new Pool({ host: process.env.PGHOST || '/tmp', port: Number(process.env.PGPORT || 54329), user: process.env.PGUSER || 'postgres', database: db })
  const politica = csp()
  const log = [], archivos = new Map()
  const quien = (req) => leer((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), secreto)
  // ejecutar como el rol que correspondería en Supabase (anon o authenticated con su JWT)
  async function comoRol(req, fn) {
    const c = await pool.connect(), u = quien(req)
    try {
      await c.query('begin')
      await c.query(`set local role ${u ? 'authenticated' : 'anon'}`)
      if (u) await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(u)])
      await c.query(`select set_config('request.headers', $1, true)`, [JSON.stringify({ 'x-forwarded-for': req.headers['x-test-ip'] || '1.1.1.1' })])
      const r = await fn(c); await c.query('commit'); return r
    } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { c.release() }
  }
  function sesion(id, email) {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const user = { id, aud: 'authenticated', role: 'authenticated', email, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: new Date().toISOString() }
    return { access_token: firmar({ sub: id, role: 'authenticated', aud: 'authenticated', email, exp }, secreto), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: b64(JSON.stringify({ id, email })), user }
  }

  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x')
    const cuerpo = await new Promise((ok) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => ok(Buffer.concat(b))) })
    const json = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    try {
      // ── base de datos ──
      if (u.pathname.startsWith('/rest/v1/') && postgrest) {
        const h = { ...req.headers }; delete h.host; delete h.apikey; delete h['content-length']
        h['x-forwarded-for'] = req.headers['x-test-ip'] || '1.1.1.1'
        if (h.authorization && !quien(req)) delete h.authorization
        const r = await fetch(postgrest + u.pathname.replace('/rest/v1', '') + u.search, { method: req.method, headers: h, body: ['GET', 'HEAD'].includes(req.method) ? undefined : cuerpo })
        const t = Buffer.from(await r.arrayBuffer())
        if (r.status >= 400) log.push({ ruta: u.pathname, status: r.status, error: t.toString().slice(0, 300) })
        const out = {}; r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'connection'].includes(k)) out[k] = v })
        res.writeHead(r.status, out); return res.end(t)
      }
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        const fn = u.pathname.split('/').pop()
        if (!/^cx_[a-z_]+$/.test(fn)) return json(404, { message: 'no existe' })
        const args = cuerpo.length ? JSON.parse(cuerpo.toString()) : {}
        const ks = Object.keys(args)
        const sql = `select to_jsonb(public.${fn}(${ks.map((k, i) => `${k} => $${i + 1}`).join(', ')})) as r`
        const vals = ks.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]))
        try { const r = await comoRol(req, (c) => c.query(sql, vals)); log.push({ fn, ok: true }); return json(200, r.rows[0].r) }
        catch (e) { log.push({ fn, error: e.message }); return json(400, { message: e.message }) }
      }
      // ── login de prueba ──
      if (u.pathname === '/auth/v1/token' && req.method === 'POST') {
        const b = JSON.parse(cuerpo.toString() || '{}')
        let email = b.email
        if (u.searchParams.get('grant_type') === 'refresh_token') { try { email = JSON.parse(Buffer.from(b.refresh_token, 'base64url').toString()).email } catch { email = null } }
        else if (!email || usuarios[email.toLowerCase()] !== b.password) return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' })
        const r = await pool.query('select id from auth.users where lower(email) = lower($1)', [email])
        if (!r.rows[0]) return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' })
        return json(200, sesion(r.rows[0].id, email))
      }
      if (u.pathname === '/auth/v1/user') { const p = quien(req); return p ? json(200, sesion(p.sub, p.email).user) : json(401, { message: 'invalid' }) }
      if (u.pathname === '/auth/v1/logout') { res.writeHead(204); return res.end() }
      // ── depósito de fotos ──
      if (u.pathname.startsWith('/storage/v1/object/cx-media/') && req.method === 'POST') {
        const ruta = decodeURIComponent(u.pathname.replace('/storage/v1/object/cx-media/', ''))
        try {
          await comoRol(req, (c) => c.query(`insert into storage.objects(bucket_id, name, metadata) values ('cx-media', $1, $2::jsonb)`, [ruta, JSON.stringify({ size: cuerpo.length, mimetype: req.headers['content-type'] })]))
          archivos.set(ruta, { tipo: req.headers['content-type'], datos: cuerpo }); return json(200, { Key: 'cx-media/' + ruta })
        } catch (e) { log.push({ ruta, error: e.message }); return json(/row-level|permission/.test(e.message) ? 403 : 409, { message: e.message }) }
      }
      if (u.pathname === '/storage/v1/object/sign/cx-media' && req.method === 'POST') {
        const b = JSON.parse(cuerpo.toString() || '{}'), rutas = b.paths || []
        const vis = await comoRol(req, (c) => c.query(`select name from storage.objects where bucket_id = 'cx-media' and name = any($1)`, [rutas]))
        const ok = new Set(vis.rows.map((r) => r.name))
        return json(200, rutas.map((p) => ok.has(p)
          ? { path: p, signedURL: `/object/sign/cx-media/${p}?token=${b64(crypto.randomBytes(9))}`, error: null }
          : { path: p, signedURL: null, error: 'Object not found' }))
      }
      if (u.pathname.startsWith('/storage/v1/object/sign/cx-media/') && req.method === 'GET') {
        const a = archivos.get(decodeURIComponent(u.pathname.replace('/storage/v1/object/sign/cx-media/', '')))
        if (!a) { res.writeHead(404); return res.end() }
        res.writeHead(200, { 'Content-Type': a.tipo }); return res.end(a.datos)
      }
      // ── estáticos ──
      let p = decodeURIComponent(u.pathname)
      if (p === '/captain/config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(`window.CAPTAIN_CONFIG={supabaseUrl:"http://127.0.0.1:${puerto}",supabaseAnonKey:"${exports.CLAVE_PRUEBA}"}`) }
      if (p.endsWith('/')) p += 'index.html'
      const f = path.join(raiz, p)
      if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no') }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': politica, 'Cache-Control': 'no-store' })
      fs.createReadStream(f).pipe(res)
    } catch (e) { log.push({ ruta: u.pathname, error: String(e) }); json(500, { message: String(e) }) }
  })
  return new Promise((ok) => srv.listen(puerto, '127.0.0.1', () => ok({ cerrar: () => { srv.close(); return pool.end() }, log, pool })))
}
