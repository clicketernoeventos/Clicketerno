// Banco de pruebas: base nueva con el SQL real (shim + 001–007), PostgREST oficial en Docker
// y el puente (login y depósito simulados). Lo usan e2e.cjs (capitán) y admin.cjs (panel).
const { execSync } = require('child_process')
const path = require('path')
const { arrancar } = require('./puente.cjs')

const SQL = path.join(__dirname, '../sql')
const env = { ...process.env, PGHOST: process.env.PGHOST || '/tmp', PGPORT: process.env.PGPORT || '54329', PGUSER: process.env.PGUSER || 'postgres', PGOPTIONS: '-c client_min_messages=warning' }
const SECRETO = 'secreto-de-prueba-de-al-menos-32-caracteres!!'
const IMAGEN = 'postgrest/postgrest:v12.2.3'

exports.preparar = async function preparar({ db, puerto, usuarios = {}, postgrest = true }) {
  const psql = (base, args) => execSync(`psql -q -v ON_ERROR_STOP=1 -d ${base} ${args}`, { env, encoding: 'utf8' })
  execSync(`docker rm -f cx-pgrst-${db} >/dev/null 2>&1 || true`)
  psql('postgres', `-c "drop database if exists ${db} with (force)" -c "create database ${db}"`)
  for (const f of ['tests/00_shim_supabase', '001_esquema', '002_seguridad', '003_capitan', '004_operador', '005_storage', '006_biblioteca']) psql(db, `-f ${SQL}/${f}.sql`)
  const salida = execSync(`psql -At -F'|' -v ON_ERROR_STOP=1 -d ${db} -f ${SQL}/007_demo.sql`, { env, encoding: 'utf8' }).trim().split('\n').map((l) => l.split('|'))
  const tokens = Object.fromEntries(salida.filter((r) => /^\d+$/.test(r[0])).map((r) => [r[0], r[1]]))
  const q = (sql) => execSync(`psql -q -At -v ON_ERROR_STOP=1 -d ${db} -f -`, { env, encoding: 'utf8', input: sql }).trim()
  // usuarios de Auth (el disparador les crea el perfil, como en Supabase)
  for (const email of Object.keys(usuarios)) q(`insert into auth.users(email) values ('${email}')`)

  let pgrst = null, contenedor = null
  if (postgrest) {
    q(`do $$ begin if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit; end if; end $$`)
    q(`grant anon, authenticated to authenticator`)
    const pp = puerto + 1000
    contenedor = `cx-pgrst-${db}`
    execSync(`docker rm -f ${contenedor} >/dev/null 2>&1 || true`)
    execSync(`docker run -d --name ${contenedor} --network host -e PGRST_DB_URI=postgres://authenticator@127.0.0.1:${env.PGPORT}/${db} -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET='${SECRETO}' -e PGRST_SERVER_PORT=${pp} -e PGRST_SERVER_HOST=127.0.0.1 ${IMAGEN}`, { stdio: 'ignore' })
    pgrst = `http://127.0.0.1:${pp}`
    for (let i = 0; i < 60; i++) { try { const r = await fetch(pgrst + '/'); if (r.ok) break } catch {} await new Promise((r) => setTimeout(r, 500)) }
  }
  const puente = await arrancar({ puerto, db, raiz: path.join(__dirname, '../..'), postgrest: pgrst, secreto: SECRETO, usuarios })
  return {
    tokens, q, psql: (a) => psql(db, a), puente, url: `http://127.0.0.1:${puerto}/captain/`,
    cerrar: async () => { await puente.cerrar(); if (contenedor) execSync(`docker rm -f ${contenedor} >/dev/null 2>&1 || true`) },
  }
}
