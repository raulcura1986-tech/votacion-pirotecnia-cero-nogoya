# Votación sobre pirotecnia cero en Nogoyá

Aplicación web simple para una votación online anónima con resultados privados para administrador.

## Tecnología

- Node.js + Express
- SQLite con `better-sqlite3`
- HTML/EJS
- Chart.js para el gráfico de torta
- Cookie, localStorage, hash de IP y hash de user-agent para reducir votos repetidos

## Instalación local

1. Instalá Node.js 20.18 o superior.
2. Entrá a la carpeta del proyecto:

```bash
cd votacion-pirotecnia-cero
```

3. Instalá dependencias:

```bash
npm install
```

4. Configurá variables de entorno. El proyecto ya trae un `.env` local de desarrollo. Para crear uno nuevo:

```bash
cp .env.example .env
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

5. Iniciá el sistema:

```bash
npm start
```

La base SQLite se crea automáticamente en `data/votacion.sqlite`.

## URLs

Con la configuración local por defecto:

- URL pública para votar: `http://localhost:3000/votar`
- URL privada de administrador: `http://localhost:3000/admin`

También podés entrar a `/`, que muestra la misma votación pública.

## Usuario administrador

Las credenciales se configuran en `.env`:

```env
ADMIN_USER=admin
ADMIN_PASSWORD=cambiar_esta_clave
```

Cambiá `ADMIN_PASSWORD` antes de publicar el sitio. También conviene cambiar `SESSION_SECRET` y `VOTE_HASH_SALT` por valores largos y aleatorios.

## Panel administrador

Desde `/admin` se puede:

- Ver total general de votos.
- Ver votos y porcentajes por opción.
- Ver un gráfico tipo torta con Chart.js.
- Activar la votación.
- Cerrar la votación.
- Reiniciar todos los votos escribiendo `BORRAR` y confirmando la acción.
- Cambiar la contraseña del administrador.
- Cerrar sesión.

Los resultados no se muestran en la página pública.

## Privacidad y votos repetidos

La aplicación no pide nombre, DNI, teléfono ni correo. No guarda IP ni user-agent en texto plano: guarda hashes con salt.

Para reducir votos repetidos usa:

- Cookie firmada.
- localStorage en el navegador.
- Hash de IP.
- Hash de user-agent.

Esta protección es básica y razonable, pero no es inviolable si una persona cambia de dispositivo, navegador o red.

## Subir a un servidor

### Opción recomendada: Render

Este proyecto incluye `render.yaml` para crear un servicio web en Render con disco persistente para SQLite.

1. Subí esta carpeta a un repositorio de GitHub.
2. Entrá a Render y creá un nuevo Blueprint desde ese repositorio.
3. Render va a leer `render.yaml`.
4. Cuando te pida variables, cargá:

```env
ADMIN_PASSWORD=una_clave_segura
```

5. Render generará automáticamente `SESSION_SECRET` y `VOTE_HASH_SALT`.
6. Cuando termine el deploy, Render mostrará una URL pública parecida a:

```text
https://votacion-pirotecnia-cero-nogoya.onrender.com
```

La votación queda en `/votar` y el panel administrador en `/admin`.

Importante: SQLite necesita disco persistente. El archivo de base de datos se guarda en `/opt/render/project/src/data/votacion.sqlite`, dentro del disco configurado en `render.yaml`.

### Servidor propio

1. Copiá el proyecto al servidor.
2. Instalá dependencias con `npm install`.
3. Creá un `.env` de producción:

```env
PORT=3000
NODE_ENV=production
BASE_URL=https://tu-dominio.com
ADMIN_USER=tu_usuario
ADMIN_PASSWORD=una_clave_segura
SESSION_SECRET=un_secreto_largo_aleatorio
VOTE_HASH_SALT=otro_secreto_largo_aleatorio
TRUST_PROXY=true
DB_PATH=./data/votacion.sqlite
```

4. Ejecutá la app con un administrador de procesos, por ejemplo PM2:

```bash
npm install -g pm2
pm2 start src/server.js --name votacion-pirotecnia-cero
pm2 save
```

5. Publicá detrás de HTTPS con Nginx, Caddy, Apache o el proxy de tu hosting. Si usás proxy inverso, dejá `TRUST_PROXY=true`.

6. Hacé copias de seguridad periódicas del archivo `data/votacion.sqlite`.
