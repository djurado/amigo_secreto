# Amigo Secreto en Familia

Aplicación web para organizar el intercambio de regalos de amigo secreto entre varias familias.

- Hay dos tipos de sorteo:
  - **Por familias:** cada familia entra con la cuenta de Gmail de sus responsables (1 o 2 por familia), sin contraseñas propias.
  - **Individual:** cada participante entra con su propio Gmail y ve solo a quién le regala.
- Primero se arma el grupo y cada familia recibe una invitación por correo. **El sorteo se habilita cuando todas las familias han ingresado.**
- El sorteo forma **una sola cadena circular**, en la que nadie le regala a alguien de su propia familia.
- **Todo el contenido se guarda cifrado.** Cada familia ve únicamente sus propias asignaciones; ni el organizador ve las de las demás.
- Hay listas de deseos con fotos, un botón anónimo para "Pedir sugerencias" y avisos por correo.
- Es gratis: usa Vercel (plan Hobby) y Firebase (plan Spark), sin tarjeta de crédito.

La especificación completa está en [ESPECIFICACIONES.md](ESPECIFICACIONES.md).

## Cómo se protege la información

- El sorteo se calcula en el servidor, y el resultado de cada familia se cifra por separado con AES-256-GCM antes de guardarse.
- La llave de cifrado solo existe en las variables de entorno de Vercel. En la base de datos no hay ningún nombre, correo, asignación, deseo ni foto legible.
- Los correos se buscan por una "huella" (HMAC) que no permite recuperarlos.
- Desde el navegador no se puede leer la base de datos. Todo pasa por el servidor, que verifica la cuenta de Google y entrega a cada familia solo lo suyo.
- El pie de página de la aplicación muestra qué versión del código está ejecutando, con un enlace a ese código en este repositorio.

Los detalles, y el límite de este esquema, están en la [sección 7 de la especificación](ESPECIFICACIONES.md#7-seguridad-y-cifrado).

## Desarrollo local

Requisitos: Node.js 22 y Java 21 (para los emuladores de Firebase).

```bash
npm install
npm run emulators   # terminal 1: emuladores de Firebase (inicio de sesión y base de datos)
npm run dev         # terminal 2: aplicación en http://localhost:5173
```

En desarrollo, todo funciona con los emuladores:
- **Inicio de sesión:** "Ingresar con Google" abre una ventana del emulador. Ahí se puede crear una cuenta de prueba con cualquier correo `@gmail.com`.
- **Llave de cifrado:** se usa una de desarrollo.
- **Correos:** se simulan y en la consola solo aparecen el asunto y la cantidad de destinatarios.
- **Datos:** se pueden revisar en la interfaz de los emuladores, en http://localhost:4000. Ahí se ve que todo está cifrado.

### Pruebas

```bash
npm test                  # unitarias: algoritmo del sorteo, validaciones y cifrado
npm run test:integration  # de punta a punta contra los emuladores: permisos, cifrado en la base de datos, reglas de Firestore
```

GitHub Actions las ejecuta en cada *pull request*.

## Publicación

### 1. Firebase (plan Spark, gratis)

1. En el proyecto, activa **Authentication → Google**.
2. Crea **Firestore** en modo producción.
3. En **Authentication → Configuración → Dominios autorizados**, agrega el dominio de Vercel, por ejemplo `amigo-secreto.vercel.app`.
4. Publica las reglas de acceso:
   ```bash
   npx firebase login
   npx firebase deploy --only firestore:rules
   ```
5. En **Configuración del proyecto → Cuentas de servicio**, pulsa **Generar nueva clave privada**. Se descarga un archivo JSON: **no lo subas a GitHub**.

### 2. Vercel (plan Hobby, gratis)

1. Importa este repositorio desde GitHub. Vercel detecta la configuración de [vercel.json](vercel.json).
2. En **Settings → Environment Variables**, carga estos secretos para *Production* y *Preview*:

   | Variable | Valor |
   |---|---|
   | `ENCRYPTION_KEY` | La llave de cifrado: 32 bytes aleatorios en base64. Se genera con `openssl rand -base64 32`. **Guarda una copia en tu gestor de contraseñas:** si se pierde, nada de lo guardado se puede volver a leer. |
   | `FIREBASE_SERVICE_ACCOUNT` | El contenido completo del archivo JSON de la cuenta de servicio. |
   | `GMAIL_USER` | La cuenta de Gmail que envía los avisos. |
   | `GMAIL_APP_PASSWORD` | La contraseña de aplicación de esa cuenta. Se crea en https://myaccount.google.com/apppasswords y requiere la verificación en dos pasos. |

3. Borra el archivo JSON de la cuenta de servicio de tu computador.

### 3. GitHub

- **Settings → Branches:** protege `main` y exige *pull request* y que el flujo **pruebas** pase antes de integrar. Aplica la regla también a los administradores.
- **Settings → Code security:** activa *Secret scanning* y *Push protection*.

## Estructura

| Carpeta | Contenido |
|---|---|
| `shared/` | Código común al navegador y al servidor: límites, validaciones y algoritmo del sorteo. |
| `server/` | API: autenticación, cifrado, acceso a datos, sorteo, correos y permisos. |
| `api/` | Función de Vercel que expone `server/`. |
| `src/` | Interfaz en React. |
| `tests/integration/` | Pruebas contra los emuladores de Firebase. |
| `firestore.rules` | Reglas de acceso de Firestore. |

## Licencia

[MIT](LICENSE)
