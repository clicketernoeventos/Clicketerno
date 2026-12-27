-- ════════════════════════════════════════════════════════════════════
--  CAPTAIN EXPERIENCE — 006: paquetes, plantillas visuales y biblioteca
--  de misiones. Se puede volver a correr: no pisa lo que ya editaste.
-- ════════════════════════════════════════════════════════════════════

-- Los paquetes son datos, no código: se cambian acá, sin tocar la app.
insert into public.cx_packages(id, name, features, limits) values
 ('basic',   'Captain Basic',
   '{"qr":true,"revelacion":true,"equipo":true,"misiones":true,"tema":true,"progreso":true}',
   '{"mesas":40}'),
 ('premium', 'Captain Premium',
   '{"qr":true,"revelacion":true,"equipo":true,"misiones":true,"tema":true,"progreso":true,
     "fotos":true,"trivia":true,"puntos":true,"ranking":true,"ruleta":true,"bingo":true,"galeria":true}',
   '{"mesas":60}'),
 ('live',    'Captain Live',
   '{"qr":true,"revelacion":true,"equipo":true,"misiones":true,"tema":true,"progreso":true,
     "fotos":true,"trivia":true,"puntos":true,"ranking":true,"ruleta":true,"bingo":true,"galeria":true,
     "panel_dj":true,"pantalla":true,"juegos_sync":true,"sorpresa":true,"votaciones":true,
     "premiacion":true,"estadisticas":true}',
   '{"mesas":100}')
on conflict (id) do nothing;

insert into public.cx_themes(id, name, reveal, colors, fonts, animation_settings, background_settings) values
 ('luxury',  'Luxury',        'sobre',
   '{"fondo":"#0b0a08","superficie":"#17140f","texto":"#f6ecd6","tenue":"#a89a7c","primario":"#d4af37","acento":"#f1dfae","sobre_primario":"#17110a"}',
   '{"titulos":"Poppins","texto":"Montserrat"}', '{"brillo":true,"intensidad":1}', '{"tipo":"destellos"}'),
 ('neon',    'Neon Party',    'tarjeta',
   '{"fondo":"#0a0618","superficie":"#150c2e","texto":"#f4ecff","tenue":"#a597d1","primario":"#ff2fd0","acento":"#3d7bff","sobre_primario":"#ffffff"}',
   '{"titulos":"Poppins","texto":"Montserrat"}', '{"brillo":true,"intensidad":1.3}', '{"tipo":"neon"}'),
 ('disco',   'Disco Chrome',  'caja',
   '{"fondo":"#0c0d10","superficie":"#1a1c22","texto":"#f2f4f8","tenue":"#9aa1b0","primario":"#d9dee8","acento":"#8fb4ff","sobre_primario":"#0c0d10"}',
   '{"titulos":"Poppins","texto":"Montserrat"}', '{"brillo":true,"intensidad":1.1}', '{"tipo":"espejos"}'),
 ('agent',   'Secret Agent',  'credencial',
   '{"fondo":"#0a0a0a","superficie":"#161212","texto":"#f2eeee","tenue":"#a39595","primario":"#e11d2e","acento":"#ff6b6b","sobre_primario":"#ffffff"}',
   '{"titulos":"Montserrat","texto":"Montserrat"}', '{"brillo":false,"intensidad":1}', '{"tipo":"rejilla"}'),
 ('wedding', 'Wedding',       'sobre',
   '{"fondo":"#fbf7f0","superficie":"#ffffff","texto":"#2e2a24","tenue":"#7a7064","primario":"#b08a4e","acento":"#d9c3a0","sobre_primario":"#ffffff"}',
   '{"titulos":"Poppins","texto":"Montserrat"}', '{"brillo":false,"intensidad":0.6}', '{"tipo":"petalos"}'),
 ('festival','Festival',      'credencial',
   '{"fondo":"#101820","superficie":"#1b2733","texto":"#fff8ea","tenue":"#a9b8c6","primario":"#ffb703","acento":"#fb5607","sobre_primario":"#101820"}',
   '{"titulos":"Poppins","texto":"Montserrat"}', '{"brillo":true,"intensidad":1.2}', '{"tipo":"confeti"}')
on conflict (id) do nothing;

-- Biblioteca: 35 consignas voluntarias, para todas las edades, sin alcohol.
-- Puntos por dificultad: fácil 100, intermedia 150, difícil 250.
insert into public.cx_mission_templates(title, description, category, response_type, difficulty, default_points, icon)
select v.t, v.d, v.c, v.r, v.f, case v.f when 'facil' then 100 when 'media' then 150 else 250 end, v.i
from (values
 -- fotográficas
 ('Selfie con toda la mesa','Que entren todos en la foto. ¡Cuenta el que llegó último también!','fotografica','foto','facil','camera'),
 ('Portada de revista','Recreen la tapa de una revista: título inventado y poses de portada.','fotografica','foto','media','sparkles'),
 ('Foto con el homenajeado','Encuentren a quien festeja y sáquense una foto juntos.','fotografica','foto','facil','heart'),
 ('Foto con otro capitán','Busquen a un capitán de otra mesa y sáquense una selfie.','fotografica','foto','facil','users'),
 ('Foto de la infancia','Recreen una foto de cuando el homenajeado era chico.','fotografica','foto','dificil','clock'),
 ('Una pose distinta por persona','Una foto en la que cada integrante hace una pose diferente.','fotografica','foto','media','camera'),
 ('Tres generaciones juntas','Una foto con abuelos, padres e hijos de la mesa.','fotografica','foto','media','users'),
 ('La foto más divertida de la noche','Sorprendan: la más graciosa gana.','fotografica','foto','media','smile'),
 -- musicales
 ('Himno de la mesa','Inventen un himno de 15 segundos para su mesa y grábenlo.','musical','video','media','music'),
 ('Coreografía grupal','Una coreografía corta con toda la mesa.','musical','video','dificil','music'),
 ('Videoclip de 15 segundos','Grábense como si fueran una banda.','musical','video','media','video'),
 ('Adivinar una canción','El animador pone una canción: ¡adivinen cuál es!','musical','animador','facil','music'),
 ('Completar la letra','Terminen la frase de la canción que suena.','musical','animador','media','music'),
 ('Identificar al artista','¿Quién la canta? El animador valida.','musical','animador','facil','mic'),
 ('Bailen un clásico','Recreen un baile famoso en la pista.','musical','video','media','music'),
 ('Que baile toda la mesa','Lleven a todos los de la mesa a bailar una canción.','musical','animador','dificil','music'),
 -- secretas
 ('La palabra oculta','Hay una palabra escondida en la fiesta. Descúbranla.','secreta','codigo','media','key'),
 ('Código de otro capitán','Consigan el código que tiene otro capitán.','secreta','codigo','dificil','key'),
 ('Pista escondida en el salón','Encuentren la pista y cuenten qué decía.','secreta','texto','media','search'),
 ('Descifren el acertijo','Resuelvan el acertijo y escriban la respuesta.','secreta','texto','media','puzzle'),
 ('La contraseña final','Armen la contraseña con las pistas de la noche.','secreta','codigo','dificil','lock'),
 ('El capitán misterioso','¿Quién es el capitán misterioso? Escriban su nombre.','secreta','texto','dificil','search'),
 ('Mensaje secreto entre mesas','Intercambien un mensaje con otra mesa y cuenten cuál fue.','secreta','texto','media','mail'),
 -- emotivas
 ('Mensaje para el homenajeado','Grábenle un mensaje cortito y de corazón.','emotiva','video','facil','heart'),
 ('Una anécdota divertida','Cuenten una anécdota con el homenajeado.','emotiva','texto','facil','message'),
 ('Un consejo para el futuro','Escriban un consejo para lo que viene.','emotiva','texto','facil','message'),
 ('Carta grupal','Escriban entre todos una carta para el homenajeado.','emotiva','texto','media','mail'),
 ('Descríbanlo en tres palabras','Tres palabras que lo definan.','emotiva','texto','facil','heart'),
 ('Saludo para dentro de diez años','Grábense un saludo para ver en una década.','emotiva','video','media','clock'),
 -- grupales
 ('Grito de guerra','Inventen el grito de guerra de la mesa.','grupal','video','facil','megaphone'),
 ('Saludo exclusivo del equipo','Creen un saludo que solo hace su mesa.','grupal','video','facil','hand'),
 ('Todos participan','Una foto en la que no falte nadie, ni los chicos.','grupal','foto','facil','users'),
 ('Historia entre todos','Escriban una historia divertida, una frase cada uno.','grupal','texto','media','book'),
 ('El integrante más bailarín','Elijan al más bailarín y cuenten por qué.','grupal','texto','facil','trophy'),
 ('Presentación del equipo','Preséntense frente al animador. ¡Lo valida él!','grupal','animador','media','trophy')
) as v(t, d, c, r, f, i)
where not exists (select 1 from public.cx_mission_templates);
