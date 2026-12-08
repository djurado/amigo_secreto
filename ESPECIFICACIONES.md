# Amigo Secreto en Familia: Especificación del proyecto

> **Estado:** aprobada; v0.9 en revisión · **Versión:** 0.9 · **Fecha:** 8 de diciembre de 2026
> Todas las decisiones están resueltas (sección 12).

### Historial de cambios
- **v0.9:** **dos tipos de sorteo: por familias o individual** (sección 4.4).
  - En el modo individual no hay familias, sino **participantes**.
  - Cada participante tiene su propio Gmail, que es obligatorio para sortear, y ve solo a quién le regala él.
  - El tipo se elige al crear el sorteo y se puede cambiar mientras no se haya sorteado (RF-37, RF-38).
- **v0.8:** **el sorteo espera a que todas las familias ingresen.**
  - Primero se arma el grupo y cada familia recibe la invitación por correo.
  - Una familia "ingresó" cuando al menos uno de sus responsables abre el sorteo con su Gmail (RF-35).
  - El organizador ve qué familias ingresaron y puede reenviar la invitación a las pendientes (RF-36).
  - Solo cuando todas ingresaron se habilita el sorteo, que avisa a todos por correo.
  - Los correos llevan directo al sorteo.
- **v0.7**
  - Se integran las respuestas a todas las decisiones pendientes.
  - **Se cifra todo** el contenido de los sorteos, no solo las asignaciones.
  - Nuevas funciones:
    - presupuesto definido por el organizador;
    - **lista de deseos** con foto y enlace;
    - botón "Pedir sugerencias";
    - **notificaciones por correo**;
    - reutilizar familias de sorteos anteriores;
    - los responsables pueden corregir los nombres de sus integrantes.
  - Solo cuentas `@gmail.com`.
  - Tiempo máximo del sorteo: 60 segundos.
  - Rama `main` protegida en GitHub.
- **v0.6.1:** se confirma Firebase para el inicio de sesión y la base de datos.
- **v0.6:** acceso solo con Gmail, sin clave secreta; cifrado en el servidor.
- **v0.5:** límite de 70 integrantes, registro del proceso y código abierto en GitHub.
- **v0.4:** restricciones del proyecto, arquitectura Vercel + Firebase y lista "Mis sorteos".
- **v0.3:** el organizador no ve las asignaciones de otras familias; sorteo en el servidor; contador de sorteos.
- **v0.2:** acceso por familia, con 1 o 2 correos responsables; sin turnos de entrega.

---

## 1. Objetivo

Una aplicación web para organizar el intercambio de regalos de **amigo secreto entre varias familias**, o **entre personas** en el modo individual (sección 4.4).

- El organizador registra las familias, sus integrantes, los correos de los responsables de cada familia y el presupuesto.
- El sistema hace el sorteo automáticamente.
- Los responsables entran con su cuenta de Gmail para ver, en privado, a quién le tiene que regalar cada integrante de su familia. También pueden consultar la lista de deseos de esas personas.
- **Ningún usuario, ni siquiera el organizador, puede ver las asignaciones de otra familia.**

### 1.1 Restricciones del proyecto (obligatorias)

| ID | Restricción |
|---|---|
| **C-01** | **Accesible desde internet:** la aplicación tiene una dirección pública con HTTPS (`*.vercel.app`) y se abre desde cualquier navegador, en celular o computador. |
| **C-02** | **Solo Gmail:** la única forma de entrar es "Iniciar sesión con Google" con una cuenta **`@gmail.com`**. La aplicación **no tiene usuarios ni contraseñas propios, ni claves adicionales.** |
| **C-03** | **Gratis:** el costo es $0 y **no se registra ninguna tarjeta de crédito**. Solo se usan planes gratuitos. |
| **C-04** | **Cifrado y privacidad:** <ul><li>**Todo** el contenido de los sorteos se guarda **cifrado** en la base de datos: nombres, fechas, lugares, presupuestos, familias, integrantes, correos, asignaciones, listas de deseos y fotos. Quien vea la base de datos solo encuentra texto ilegible.</li><li>Ningún usuario puede ver las asignaciones de otra familia.</li><li>Nadie ve sorteos en los que no participa.</li><li>El límite de esta restricción está explicado en la sección 7.4.</li></ul> |

## 2. Glosario

| Término | Significado |
|---|---|
| **Sorteo** (evento) | Un intercambio concreto, por ejemplo "Navidad 2026". Tiene nombre, fecha, lugar, presupuesto y familias. |
| **Familia** | Un grupo de personas. Ningún integrante puede regalarle a alguien de su propia familia. |
| **Integrante** | Una persona que participa en el intercambio: da y recibe un regalo. Solo necesita un nombre; no necesita correo. |
| **Responsable** | Una persona, normalmente el papá o la mamá, que inicia sesión con su Gmail y gestiona lo de toda su familia. Cada familia tiene 1 o 2 responsables. |
| **Organizador** | Quien crea un sorteo. Siempre es también responsable de su propia familia en ese sorteo, o participante en el modo individual. |
| **Tipo de sorteo** | **Por familias** o **individual** (sección 4.4). |
| **Participante** | En el modo individual, una persona con su propio Gmail. Da y recibe un regalo, y ve solo su propia asignación. No pertenece a ninguna familia. |
| **Presupuesto** | El monto sugerido para cada regalo, en dólares. Lo escribe el organizador. |
| **Lista de deseos** | Ideas de regalo para un integrante. Cada idea tiene un texto, y opcionalmente una foto y un enlace. |
| **Llave de cifrado** | Una llave secreta que **solo conoce el servidor**. Con ella se cifra y descifra todo. Los usuarios no la ven ni la necesitan. |
| **Cadena** | El círculo único de regalos que forman todos los integrantes (ver sección 4). |

## 3. Usuarios y roles

No hay tipos de cuenta distintos. **Todo usuario es igual**, y su papel depende de cada sorteo:
- En los sorteos que **creó**, es **organizador** y, a la vez, responsable de su familia.
- En los sorteos donde otro organizador registró su correo, es **responsable de familia**.
- Una misma persona puede organizar varios sorteos y ser responsable en otros.

### 3.1 Lo que puede hacer el organizador (en sus sorteos)
- Crear, editar y eliminar el sorteo, y definir su presupuesto.
- Registrar las familias, sus integrantes y los correos de los responsables. Por eso ve **quiénes participan**, pero no **quién le regala a quién**.
- Copiar las familias de un sorteo anterior que haya organizado.
- Ver qué familias ya ingresaron a la aplicación y reenviar la invitación a las que faltan.
- Lanzar el sorteo, cuando todas las familias hayan ingresado, y repetirlo.
- Todo lo que puede hacer un responsable, en su propia familia.

### 3.2 Lo que puede hacer el responsable de familia
- Ver la asignación de **cada integrante de su familia**: a quién le regala y de qué familia es esa persona.
- Corregir los **nombres** de los integrantes de su familia. No puede agregar ni quitar integrantes, ni cambiar el nombre de la familia.
- Escribir la **lista de deseos** de cada integrante de su familia.
- Ver la lista de deseos de las personas a quienes les regala su familia, y **pedir sugerencias** si está vacía o incompleta.
- **No** ve las asignaciones de otras familias, ni quién le regala a su familia, ni sorteos en los que no está registrado.

### 3.3 Integrante sin cuenta (por ejemplo, un niño)
- No inicia sesión. Su responsable le comunica a quién le regala y escribe su lista de deseos.

### 3.4 Participante (modo individual)
- Entra con su propio Gmail y ve **solo a quién le regala él**, con la lista de deseos de esa persona.
- Corrige su propio nombre y escribe su propia lista de deseos.
- El organizador es uno de los participantes.
- En el modo individual no hay integrantes sin cuenta: quien no tenga Gmail debe participar en un sorteo por familias.

## 4. Reglas del sorteo (núcleo del sistema)

### 4.1 Reglas obligatorias
1. **R1, una entrega y una recepción por persona:** cada integrante le da exactamente un regalo a una persona y recibe exactamente uno de otra.
2. **R2, nadie se regala a sí mismo.**
3. **R3, nadie le regala a alguien de su propia familia.**
4. **R4, una sola cadena circular:** todos los integrantes forman **un único círculo** (A → B → C → … → Z → A), sin subgrupos que se regalen solo entre sí. La regla R3 también se cumple en el cierre del círculo (Z → A). La cadena **no** define un orden de entrega: el día de la reunión, los regalos se entregan en cualquier orden.
5. **R5, aleatoriedad:** cada sorteo produce un resultado al azar. Repetir el sorteo da, con altísima probabilidad, un resultado distinto.
6. **R6, privacidad del resultado:**
   - El sorteo se calcula en el servidor.
   - El resultado de cada familia se cifra por separado antes de guardarse.
   - El resultado completo **nunca se guarda sin cifrar**, ni se envía al navegador de nadie.
   - Cada responsable recibe, descifradas, **solo** las asignaciones de su familia.

El presupuesto **no** forma parte del sorteo: lo escribe el organizador.

### 4.2 Condiciones para poder sortear
- Al menos **2 familias** con integrantes.
- **Como máximo 70 integrantes** en total. Como cada familia tiene al menos un integrante, también puede haber como máximo 70 familias.
- **Ninguna familia puede tener más de la mitad del total de integrantes.** Es una condición matemática necesaria y suficiente para que exista la cadena. Por ejemplo, con 10 personas, una familia puede tener como máximo 5. Si no se cumple, el sistema lo explica y sugiere agregar personas a otras familias.
- Todos los integrantes tienen nombre, y **no hay dos integrantes con el mismo nombre en una misma familia**. La comparación ignora mayúsculas, tildes y espacios: "José" y "jose " se consideran iguales.
- Cada familia tiene **al menos 1 y como máximo 2 correos responsables**, todos `@gmail.com` válidos.
- Un mismo correo no puede ser responsable de dos familias en el mismo sorteo.
- El correo del organizador es responsable de una de las familias.
- **Todas las familias ingresaron** a la aplicación (RF-35). Basta con que entre **uno** de sus responsables. La familia del organizador cuenta como ingresada desde que crea el sorteo.

Mientras no se sortea, el organizador puede seguir cambiando todo: integrantes, familias y correos. Una familia nueva, o una cuyo responsable cambió, queda pendiente hasta que alguno de sus responsables actuales ingrese.

### 4.3 Repetir el sorteo
- El organizador puede repetir el sorteo, después de confirmarlo. **No hay límite de repeticiones.**
- Al repetirlo, todas las asignaciones anteriores se reemplazan, y los responsables reciben el correo "Se repitió el sorteo".
- Para repetirlo también deben haber ingresado todas las familias **actuales**: si después del primer sorteo se agregó una familia o se cambió un responsable, hay que esperar a que ingrese.
- **Transparencia:** todas las familias ven la fecha del último sorteo y cuántas veces se ha realizado ("Sorteo #2, realizado el 10 de diciembre"). Así, si el organizador repite el sorteo hasta que a su familia le toque alguien en particular, todos lo notan.
- Si el organizador **agrega o quita integrantes después del sorteo**, el sistema muestra el aviso "Debes volver a sortear". Mientras no lo haga, las familias siguen viendo el sorteo anterior.
- Hay cambios que **no** obligan a sortear de nuevo y tienen **efecto inmediato**:
  - el nombre, la fecha, el lugar y el presupuesto del evento;
  - el nombre de una familia;
  - los correos responsables;
  - **corregir el nombre de un integrante**. Quien le regala ve el nombre nuevo automáticamente, porque las asignaciones guardan referencias a las personas, no sus nombres.

### 4.4 Tipos de sorteo: por familias o individual

| | **Por familias** | **Individual** |
|---|---|---|
| Quién participa | Familias, con integrantes. | Participantes, cada uno por su cuenta. |
| Correo | 1 o 2 responsables por familia; los integrantes no necesitan correo. | **Exactamente un Gmail por participante, obligatorio para sortear.** No puede haber dos participantes con el mismo correo. |
| Nombres | No se repiten dentro de una familia. | No se repiten en todo el sorteo. |
| Regla R3 | Nadie le regala a alguien de su familia. | No aplica: cualquiera le puede regalar a cualquiera, salvo a sí mismo (R2). |
| Quién ve cada asignación | Los responsables de la familia del que regala. | Solo el participante que regala. |
| Mínimo para sortear | 2 familias. | **3 participantes.** Con 2, cada uno sabría quién le regala. |
| "Ingresó" (RF-35) | Uno de los responsables abrió el sorteo. | El participante abrió el sorteo. |

Todo lo demás es igual en los dos tipos: una sola cadena circular (R4), cifrado, listas de deseos, "Pedir sugerencias", correos, ingreso antes del sorteo, repeticiones y límite de 70 personas.

**Cambiar el tipo** (RF-38) solo es posible antes del primer sorteo:
- **De familias a individual:** cada integrante pasa a ser un participante y conserva su lista de deseos.
  - Recibe correo automáticamente el integrante único de una familia, que toma el correo de su responsable, y el organizador.
  - El organizador completa los correos que falten.
  - Si dos integrantes de familias distintas se llaman igual, se les agrega el nombre de su familia.
- **De individual a familias:** cada participante pasa a ser una familia de una persona, con su correo como responsable. Luego el organizador puede renombrar las familias y agregarles integrantes.

## 5. Requerimientos funcionales

### 5.1 Autenticación
| ID | Requerimiento |
|---|---|
| RF-01 | El inicio de sesión es **solo** con Google, y **solo con cuentas `@gmail.com`**. No hay usuario, contraseña ni clave propios de la aplicación (sección 7.5). |
| RF-02 | Si alguien entra con una cuenta de Google que no es `@gmail.com`, la aplicación cierra la sesión y muestra "Solo se permiten cuentas @gmail.com". |
| RF-03 | El sistema reconoce a cada usuario **por su correo verificado por Google**. |
| RF-04 | **Correos normalizados:** se pasan a minúsculas, se ignoran los puntos y lo que va después de un "+", y `@googlemail.com` cuenta como `@gmail.com`. Así, `Juan.Perez+x@gmail.com` y `juanperez@gmail.com` son el mismo responsable, igual que para Gmail. |
| RF-05 | La sesión se mantiene abierta en el dispositivo hasta que el usuario pulsa "Salir". |

### 5.2 Pantalla de inicio: "Mis sorteos"
| ID | Requerimiento |
|---|---|
| RF-10 | Una sola lista con **todos** mis sorteos, tanto los que organizo como aquellos donde soy responsable de una familia. |
| RF-11 | Cada sorteo muestra mi papel ("Organizador · Familia Pérez" o "Familia Gómez"), la fecha, el lugar, el presupuesto y el estado: *Sin sortear*, *Sorteado* o *Volver a sortear*. |
| RF-12 | Un botón "Nuevo sorteo" que cualquier usuario puede usar. |
| RF-13 | Si la lista está vacía, se muestra un mensaje que indica con qué correo inicié sesión, para detectar si me registraron con otro. |

### 5.3 Gestión de un sorteo (solo el organizador)
| ID | Requerimiento |
|---|---|
| RF-20 | Crear un sorteo con nombre (obligatorio), tipo (RF-37), fecha, lugar y presupuesto (opcionales). Su familia se crea automáticamente con su correo como responsable; en el modo individual, queda como primer participante. |
| RF-21 | **Copiar familias de un sorteo anterior:** al crear un sorteo, se pueden copiar las familias, los integrantes y los correos responsables, o los participantes, de otro sorteo **que yo haya organizado**. No se copian las listas de deseos ni las asignaciones. Si el sorteo copiado es de otro tipo, se convierte como indica RF-38. Después se puede editar todo. |
| RF-22 | **Presupuesto:** un monto en dólares, opcional, que el organizador escribe y puede cambiar cuando quiera. Todas las familias lo ven. |
| RF-23 | Agregar, renombrar y eliminar familias. |
| RF-24 | En cada familia: agregar, editar y quitar integrantes (solo el nombre). |
| RF-25 | En cada familia: registrar 1 o 2 correos responsables `@gmail.com`. |
| RF-26 | Validar en vivo las reglas de la sección 4.2 y mostrar los errores en lenguaje claro. |
| RF-27 | Guardar los cambios sin sortear. Al guardar, cada correo responsable nuevo recibe el correo "Te agregaron a un sorteo" (sección 5.6). |
| RF-28 | Lanzar el sorteo, que se ejecuta en el servidor. El botón queda deshabilitado mientras haya errores o falten familias por ingresar (RF-35). |
| RF-29 | Volver a sortear, con confirmación; el contador de sorteos aumenta. |
| RF-30 | Copiar el enlace de la aplicación para enviarlo por otros medios, como WhatsApp. |
| RF-31 | Eliminar un sorteo, con confirmación. Se borran sus asignaciones, listas de deseos, fotos y registros. |
| RF-32 | Al llegar a 70 integrantes, el botón "Agregar integrante" se deshabilita y aparece el mensaje "Se alcanzó el máximo de 70 integrantes por sorteo". El servidor también rechaza sorteos de más de 70. |
| RF-33 | Mientras se hace el sorteo, se muestra un indicador con el paso en curso. **Si tarda más de 5 segundos**, aparece el **registro del proceso** y se indica si se está reintentando (sección 7.6). |
| RF-34 | Consultar los registros de **todos** los sorteos realizados en ese evento: el último y los anteriores. |
| RF-35 | **Ingreso de las familias:** una familia "ingresó" cuando al menos uno de sus responsables actuales abre el sorteo en la aplicación con su Gmail. Cada familia muestra *✔ Ingresó* o *⏳ Pendiente*, y el sorteo muestra "Ingresaron X de Y familias" con la lista de las que faltan y un botón "Actualizar estado". En "Mis sorteos", el organizador ve "Esperando N familias". |
| RF-36 | **Reenviar invitación:** en cada familia pendiente hay un botón que vuelve a enviar el correo "Te agregaron a un sorteo" a sus responsables. Si la familia nunca ingresa, el organizador puede cambiar su correo responsable o quitarla. |
| RF-37 | **Tipo de sorteo:** al crear el sorteo se elige "Por familias" o "Individual" (sección 4.4). En el modo individual, la pantalla de administración muestra una lista de **participantes**, cada uno con su nombre, su Gmail y su estado (RF-35), en vez de familias. En todas las pantallas y correos se habla de "participantes" en lugar de "familias". |
| RF-38 | **Cambiar el tipo de sorteo** mientras no se haya hecho el primer sorteo, con confirmación y la conversión de la sección 4.4. Después del primer sorteo, el tipo queda fijo. |

### 5.4 Vista de mi familia en un sorteo (todos los responsables, incluido el organizador)

En el modo individual, esta vista es la del participante: "¿A quién le regalas?", con una sola asignación (la suya), "Corregir mi nombre" y "Mi lista de deseos".

| ID | Requerimiento |
|---|---|
| RF-40 | Ver el nombre del evento, la fecha, el lugar, el presupuesto, el nombre de mi familia y el número y la fecha del sorteo. |
| RF-41 | Ver la lista de integrantes de mi familia, y para cada uno, a quién le regala y de qué familia es. El servidor envía **solo** las de mi familia. |
| RF-42 | Cada asignación aparece **oculta**. Hay un botón "Revelar" en cada integrante, para que un niño no vea la de su hermano, y un botón "Revelar todas". También hay un botón para volver a ocultarlas. |
| RF-43 | **Corregir nombres:** puedo cambiar el nombre de cualquier integrante de mi familia. No puedo agregar ni quitar integrantes, ni cambiar el nombre de la familia. Se aplica la regla de nombres no repetidos. |
| RF-44 | Si el sorteo aún no se ha realizado, se muestra "Tu familia ya ingresó y está confirmada", y si faltan familias, que el sorteo se hará cuando todas hayan ingresado. Mientras tanto, puedo escribir las listas de deseos de mi familia. |

### 5.5 Lista de deseos
| ID | Requerimiento |
|---|---|
| RF-50 | Cada integrante tiene una lista de deseos con **hasta 5 ideas**. |
| RF-51 | Cada idea tiene un **texto** (obligatorio, hasta 300 caracteres), una **foto** (opcional) y un **enlace** (opcional, `https://`). |
| RF-52 | **Foto:** se puede elegir un archivo, tomar una foto con el celular o **pegarla** con copiar y pegar. Antes de guardarla, se puede **recortar**. El navegador la reduce a un máximo de 1024 píxeles por lado y unos **300 KB**, y se guarda **cifrada en la base de datos**, sin un servicio aparte de archivos. |
| RF-53 | **Quién la edita:** los responsables de la familia del integrante. |
| RF-54 | **Quién la ve:** los responsables de la familia del integrante y los responsables de la familia **que le regala** a ese integrante. Nadie más. |
| RF-55 | Al revelar una asignación, junto al nombre de la persona a quien se le regala aparece su lista de deseos, o el mensaje "Todavía no tiene ideas en su lista". |
| RF-56 | **Pedir sugerencias:** junto a la lista de deseos de la persona a quien se le regala hay un botón "Pedir sugerencias". El botón envía un correo con un **mensaje fijo, que no se puede editar**, a los responsables de la familia de esa persona (sección 5.6). |
| RF-57 | **El correo de "Pedir sugerencias" es anónimo:** no revela quién lo pidió ni de qué familia es. |
| RF-58 | Se puede pedir sugerencias **una vez cada 24 horas por integrante**. Mientras tanto, el botón muestra "Ya se pidió; podrás volver a pedir en X horas". |

### 5.6 Notificaciones por correo
| ID | Requerimiento |
|---|---|
| RF-60 | Se envían **tres** tipos de correo, todos con un texto fijo y un enlace directo al sorteo. Ninguno contiene asignaciones. |
| RF-61 | **"Te agregaron a un sorteo":** se envía a un correo responsable cuando se agrega a un sorteo, o cuando el organizador reenvía la invitación (RF-36). *"{Organizador} te agregó como responsable de la familia {familia} en el sorteo {sorteo}. Entra con tu cuenta de Gmail para confirmar que tu familia participa: el sorteo se hará cuando todas las familias hayan ingresado."* |
| RF-61b | En el modo individual: *"{Organizador} te agregó como participante en el sorteo {sorteo}. Entra con tu cuenta de Gmail para confirmar que participas: el sorteo se hará cuando todos los participantes hayan ingresado."* |
| RF-62 | **"Ya se hizo el sorteo"** (o **"Se repitió el sorteo"**, si es el sorteo #2 o posterior): se envía a todos los responsables. *"Ya se realizó el sorteo #{n} de {sorteo}. Entra para ver a quién le regala cada integrante de tu familia."* |
| RF-63 | **"Pedir sugerencias":** se envía a los responsables de la familia del integrante. *"Alguien que tiene como amigo secreto a {integrante} en el sorteo {sorteo} te pide que agregues ideas a su lista de deseos."* En el modo individual se envía al propio participante: *"Alguien que te tiene como amigo secreto en el sorteo {sorteo} te pide que agregues ideas a tu lista de deseos."* |
| RF-64 | Los correos salen de una **cuenta de Gmail dedicada a la aplicación**, que entrega el dueño del proyecto (sección 8.2). |
| RF-65 | Si un correo no se puede enviar, la operación principal se completa igual: el sorteo o el guardado no fallan por eso. El error queda en el registro. |

## 6. Requerimientos no funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | **Privacidad:** cumple C-04. Todo acceso a datos pasa por el servidor, que verifica el correo de quien pregunta y descifra solo lo que le corresponde. Manipular la aplicación o usar la consola del navegador no permite ver datos ajenos. |
| RNF-02 | **Idioma:** toda la interfaz y los correos están en español. |
| RNF-03 | **Dispositivos:** la aplicación funciona bien en celulares, que es donde la mayoría la abrirá. Esto incluye tomar, pegar y recortar fotos. |
| RNF-04 | **Costo:** cumple C-03. El uso de reuniones familiares queda muy por debajo de los límites gratuitos (sección 8). |
| RNF-05 | **Escala:** como máximo **70 integrantes** por sorteo, y por lo tanto como máximo 70 familias. En condiciones normales, el sorteo completo tarda menos de 5 segundos. Si tarda más, se aplica RF-33. Hay un tiempo máximo de **60 segundos**, pasado el cual el sorteo se cancela sin publicar nada. |
| RNF-06 | **Pruebas:** hay pruebas automáticas de: <ul><li>el algoritmo del sorteo (R1 a R5 y sección 4.2);</li><li>el cifrado: cifrar y descifrar, detectar alteraciones, e impedir descifrar los datos de una familia como si fueran de otra;</li><li>los permisos: quién puede ver y editar cada cosa;</li><li>la normalización de correos;</li><li>el límite de "Pedir sugerencias".</li></ul> |
| RNF-07 | **Código abierto en GitHub:** el código completo se publica en el repositorio público `github.com/djurado/amigo_secreto`, con licencia **MIT**. Así, cualquiera puede comprobar que el servidor solo entrega a cada familia lo suyo y que no guarda ni registra datos sin cifrar (sección 8.1). |

## 7. Seguridad y cifrado

### 7.1 Qué se protege y de quién

| Dato | ¿Quién puede verlo? | En la base de datos |
|---|---|---|
| **Asignaciones** | Cada responsable, solo las de su familia. | Cifradas. |
| **Datos del sorteo** (nombre, fecha, lugar, presupuesto) | El organizador y los responsables del sorteo. | Cifrados. |
| **Familias, integrantes y correos responsables** | <ul><li>El organizador, todos.</li><li>Cada responsable, los de su familia.</li><li>Además, cada responsable ve el nombre y la familia de las personas a quienes regala su familia.</li></ul> | Cifrados. Los correos tienen además una "huella" que permite buscarlos (sección 7.2). |
| **Listas de deseos y fotos** | La familia del integrante y la familia que le regala (RF-54). | Cifradas. |
| **Registros del sorteo** | El organizador. No contienen datos secretos. | Sin cifrar: solo tienen pasos, cantidades y tiempos. |
| **Qué familias ingresaron** | El organizador. | Solo como huellas de los correos que ingresaron (sección 7.2), sin nombres ni correos legibles. |
| Correo, nombre y foto de la cuenta de Google de cada usuario | El administrador técnico, en la lista de usuarios de Firebase Authentication. | **No se pueden cifrar:** los guarda Firebase Authentication, que maneja Google. |
| Llave de cifrado | Solo el servidor. | **No está en la base de datos:** es una variable de entorno secreta en Vercel, y **nunca** está en GitHub. |

### 7.2 Cómo se cifra
- **Algoritmo:** **AES-256-GCM**, el estándar de la industria, incluido en Node.js.
- **Llaves derivadas:** de la llave de cifrado se derivan llaves distintas para cada sorteo y familia, con HKDF. Cada dato se cifra con un valor aleatorio único.
- **Sello de integridad:** cada dato cifrado está atado a su lugar (sorteo, familia, integrante). Si alguien lo altera o lo copia a otro lugar, el servidor lo detecta y se niega a descifrarlo.
- **Búsqueda sin revelar correos:** para encontrar "mis sorteos", cada correo responsable se guarda también como una **huella** (HMAC-SHA-256 con una llave derivada). El servidor calcula la huella del correo de quien inicia sesión y busca coincidencias. La huella no permite recuperar el correo.
- **Fotos:** se cifran igual que el resto y se guardan como texto en la base de datos, cada una en su propio documento.
- **El sorteo:**
  1. El servidor calcula la cadena **en memoria**.
  2. Cifra el resultado de cada familia por separado.
  3. Guarda solo lo cifrado.
  4. Al organizador le responde solo "éxito" o los errores.

### 7.3 Cómo accede cada usuario
1. La aplicación le hace al servidor una petición, por ejemplo "las asignaciones de mi familia en este sorteo", y adjunta el comprobante firmado de Google.
2. El servidor:
   - verifica la firma de Google, que el correo esté verificado y que sea `@gmail.com`;
   - con los **datos actuales** del sorteo, determina qué papel tiene ese correo: organizador, responsable de qué familia, o ninguno;
   - descifra **solo** lo que ese papel permite ver y lo envía.
3. Si no tiene permiso, el servidor responde "sin acceso" y no descifra nada.

Como el acceso se decide con los datos actuales, cambiar un correo responsable tiene efecto inmediato, sin volver a cifrar nada.

### 7.4 Límite del cifrado
Al elegir el acceso **solo con Gmail** (C-02), sin una clave que conozca únicamente el usuario, **el servidor es quien descifra**:

| ¿Quién? | ¿Puede ver datos de otra familia o de otro sorteo? |
|---|---|
| Otras familias | **No.** El servidor solo les entrega lo suyo. |
| El organizador | **No ve asignaciones de otras familias.** Ve los integrantes y correos de su sorteo, porque él los registra. |
| Alguien que solo vea la base de datos (desde la consola de Firebase o con una copia filtrada) | **No.** Solo ve texto cifrado. |
| El **administrador técnico** (el dueño del proyecto), que tiene acceso **a la vez** a la llave en Vercel y a la base de datos en Firebase | **Técnicamente sí.** Es el límite aceptado de no tener una clave por usuario. **Decisión:** el dueño del proyecto guarda la llave, aunque participe en sorteos. |

**Medidas para reducir ese riesgo:**
- La llave se guarda solo en Vercel, en una plataforma distinta de la base de datos.
- El código es público (RNF-07), así que se puede comprobar que el servidor no registra ni guarda datos descifrados.

**Respaldo de la llave:** si se pierde la llave de cifrado, **todos** los datos quedan ilegibles para siempre. El dueño del proyecto guarda una copia en un gestor de contraseñas.

### 7.5 Inicio de sesión con Google: qué se guarda y qué no
El inicio de sesión usa **"Iniciar sesión con Google"**, basado en los estándares OAuth 2.0 y OpenID Connect. Es el mismo mecanismo de los botones "Continuar con Google" de otros sitios.

1. El usuario pulsa "Ingresar con Google" y se abre una ventana **de Google**, no de la aplicación.
2. El usuario escribe su contraseña **solo en Google**. Si tiene verificación en dos pasos, Google se la pide igual que siempre.
3. Google le entrega a la aplicación un **comprobante firmado** que dice "esta persona es fulano@gmail.com, y su correo está verificado". El comprobante vence en una hora y se renueva solo.
4. En cada operación, el servidor verifica la firma de Google y usa el correo del comprobante para decidir qué puede ver esa persona.

| Dato | ¿La aplicación lo guarda? |
|---|---|
| Contraseña de Gmail | **No.** La aplicación nunca la ve, nunca pasa por ella y no puede obtenerla. |
| Acceso a correos, contactos o Drive del usuario | **No.** Solo se pide el permiso básico de identidad: nombre, correo y foto. La aplicación no puede leer el correo de los usuarios ni enviar correos en su nombre. |
| Usuario, contraseña o clave propios de la aplicación | **No existen.** |
| Correo, nombre y foto de Google | **Sí:** Firebase Authentication los guarda junto con la fecha del último acceso. |

**Ventajas de seguridad:** la aplicación no puede filtrar contraseñas, porque no tiene ninguna. Además, el usuario hereda la protección de su cuenta de Google: verificación en dos pasos, alertas de acceso sospechoso, etc. Puede revocar el acceso cuando quiera desde su cuenta de Google, en "Seguridad → Apps de terceros con acceso a tu cuenta".

### 7.6 Progreso y registro del sorteo
**Qué ve el organizador:**
- **Antes de 5 segundos:** un indicador con el paso en curso, por ejemplo "Cifrando resultados…".
- **Después de 5 segundos:**
  - Aparece el mensaje "Está tardando más de lo normal".
  - Se despliega el **registro del proceso**: una lista de pasos con su hora, que se actualiza en vivo.
  - Si hay un reintento, se indica de forma destacada: "Reintentando (intento 2 de 3)", con el motivo.
- **Al terminar:** "Sorteo realizado" o un error claro. El registro queda disponible con un botón "Ver detalles".

**Ejemplo de registro:**
```
18:02:01  Inicio del sorteo #2
18:02:01  Permisos verificados
18:02:01  Validación correcta: 12 familias, 45 integrantes
18:02:01  Calculando la cadena…
18:02:01  Cadena encontrada (3 combinaciones descartadas)
18:02:02  Cifrando resultados: familia 12 de 12
18:02:03  Guardando resultados…
18:02:07  ⚠ Error al guardar (conexión con la base de datos). Reintentando (intento 2 de 3)…
18:02:08  Resultados guardados
18:02:09  Correos enviados: 21 de 21
18:02:09  ✔ Sorteo #2 realizado
```

**Reglas del registro:**
- **Sin datos secretos:** el registro **nunca** contiene asignaciones, nombres ni correos. Solo incluye pasos, cantidades, tiempos y errores técnicos. Lo mismo aplica a los registros técnicos del servidor en Vercel.
- **Reintentos automáticos:** hasta 3 intentos, solo ante fallos temporales como un error de conexión o un conflicto al guardar. Los errores de validación no se reintentan: se informan de inmediato.
- **Sin efectos duplicados:**
  - Cada pulsación de "Realizar sorteo" tiene un identificador único.
  - Si se reintenta o se pulsa dos veces, el sorteo se publica **una sola vez**, el contador aumenta **una sola vez** y los correos se envían **una sola vez**.
  - Como los resultados se guardan en una sola operación, un reintento nunca deja resultados a medias.
- **Un sorteo a la vez:** mientras hay un sorteo en curso para un evento, no se puede iniciar otro.
- **Tiempo máximo:** 60 segundos. Si se supera, el sorteo se cancela sin publicar nada.
- **Conservación:** se guardan los registros de **todos** los sorteos del evento, y se borran solo cuando se elimina el sorteo.

## 8. Arquitectura (todo gratis, sin tarjeta)

| Capa | Tecnología | Plan gratuito |
|---|---|---|
| Interfaz y hosting | React + Vite, publicada en **Vercel** | Hobby: gratis para uso personal no comercial, sin tarjeta, con HTTPS y dirección `*.vercel.app`. |
| Servidor | **Funciones de Vercel** (Node.js) | Incluidas en el plan Hobby. Todas las rutas van en una sola función, para respetar los límites del plan. |
| Inicio de sesión | **Firebase Authentication** con Google | Plan Spark: gratis, sin tarjeta. |
| Base de datos | **Firebase: Cloud Firestore** | Plan Spark: 1 GiB, 50 000 lecturas y 20 000 escrituras por día. |
| Fotos | Guardadas **cifradas, como texto, en Firestore** | Sin servicio adicional. Firebase Storage exige tarjeta, así que no se usa. |
| Cifrado | **AES-256-GCM**, HKDF y HMAC, con el módulo `crypto` de Node.js | Incluido en Node.js. |
| Correo | **Gmail** (SMTP con contraseña de aplicación), desde una cuenta dedicada | Gratis; unos 500 destinatarios por día. |
| Pruebas | Vitest + emulador de Firebase | Gratis. |
| Código fuente | **GitHub**: `djurado/amigo_secreto`, público, MIT | Gratis. |
| Integración continua | **GitHub Actions** | Gratis e ilimitado para repositorios públicos. |

**Capacidad del plan gratuito de Firestore:**
- En el peor caso, un sorteo con 70 integrantes y 5 fotos de 300 KB cada uno ocupa unos 100 MB.
- En la práctica, con pocas fotos, un sorteo ocupa unos pocos MB.
- El espacio se libera al eliminar sorteos.

**Por qué no Cloud Functions de Firebase:** requieren el plan Blaze, que exige tarjeta, y eso incumple C-03.

**Funciones del servidor** (todas verifican primero el comprobante de Google):

| Ruta | Quién | Qué hace |
|---|---|---|
| `GET /api/sorteos` | Cualquier usuario | "Mis sorteos": los que organizo y aquellos donde soy responsable. |
| `POST /api/sorteos` | Cualquier usuario | Crea un sorteo; opcionalmente copia las familias de uno que organicé. |
| `GET /api/sorteos/:id` | Organizador | Detalle completo para editar, sin asignaciones. |
| `PUT /api/sorteos/:id` | Organizador | Guarda los cambios y avisa a los responsables nuevos. |
| `DELETE /api/sorteos/:id` | Organizador | Elimina el sorteo y todo lo asociado. |
| `POST /api/sorteos/:id/familias/:familia/reenviar-invitacion` | Organizador | Reenvía la invitación a una familia pendiente (RF-36). |
| `POST /api/sorteos/:id/sortear` | Organizador | Comprueba que todas las familias ingresaron, valida, sortea, cifra, guarda, avisa por correo y registra el proceso. |
| `GET /api/sorteos/:id/mi-familia` | Responsable | Datos del evento, mis integrantes y sus asignaciones. La primera vez, marca que la familia ingresó (RF-35). |
| `PATCH /api/sorteos/:id/mi-familia` | Responsable | Corrige nombres de mis integrantes. |
| `GET` y `PUT /api/sorteos/:id/deseos/:integrante` | Según RF-53 y RF-54 | Ver y editar una lista de deseos. |
| `POST /api/sorteos/:id/deseos/:integrante/pedir-sugerencias` | Familia que le regala | Envía el correo anónimo, con el límite de 24 horas. |

### 8.1 Código abierto en GitHub y despliegue
**Repositorio:**
- `github.com/djurado/amigo_secreto`, **público** y con licencia **MIT**.
- Contiene todo el código: interfaz, servidor, reglas de Firestore, pruebas y esta especificación.
- Un `README` en español explica qué hace la aplicación, cómo funciona el cifrado y cómo instalar una copia propia.

**Rama `main` protegida:**
- Nadie, ni siquiera el dueño, sube cambios directamente a `main`.
- Todo cambio entra mediante un *pull request*, que solo se puede integrar si las pruebas de GitHub Actions pasan.
- Vercel publica automáticamente cada cambio integrado en `main`. Como solo entran cambios con las pruebas en verde, **nunca se publica código que no pasó las pruebas**.
- Cada *pull request* tiene además una versión de prueba en Vercel, para revisarla antes de integrarla.

**Secretos fuera del repositorio:**
- Se guardan **únicamente** en las variables de entorno de Vercel, **nunca** en GitHub:
  - la llave de cifrado;
  - la credencial de servicio de Firebase;
  - las credenciales de la cuenta de Gmail de envío.
- La configuración web de Firebase (apiKey, projectId, etc.) **no es secreta**: Firebase la diseñó para ser pública. Puede estar en el repositorio.
- Se activan el **escaneo de secretos** de GitHub y su **protección al subir cambios**, que bloquea cualquier intento de subir una clave por error.

**Versión verificable:** el pie de página de la aplicación muestra la versión en ejecución, es decir, el identificador del *commit*, con un enlace a ese código en GitHub.

### 8.2 Envío de correos
- Los correos salen de una **cuenta de Gmail dedicada a la aplicación**, que entrega el dueño del proyecto.
- La cuenta debe tener activada la verificación en dos pasos, para poder crear una "contraseña de aplicación". Esa contraseña es la que usa el servidor, guardada como variable de entorno en Vercel.
- **Límite:** Gmail permite unos 500 destinatarios por día. Un sorteo de 70 familias con 2 responsables cada una envía como máximo 140 correos.
- Los correos indican claramente que son automáticos y que no hay que responderlos.

## 9. Modelo de datos

Todos los campos marcados con 🔒 se guardan cifrados. Los usuarios **no** acceden directamente a ninguna colección, salvo a la lectura en vivo de los registros del sorteo: todo pasa por el servidor.

**`events/{eventId}`**: el sorteo.
```
ownerUid, createdAt, updatedAt,
version,                                       // detecta ediciones simultáneas (organizador y responsables)
drawLock: { requestId, startedAt } | null,     // un sorteo a la vez
guardianHashes: [ ... ],                       // huellas de los correos responsables, para buscar "mis sorteos"
joinedHashes: [ ... ],                         // huellas de los responsables que abrieron el sorteo (RF-35);
                                               // al quitar un responsable, su huella se borra
data 🔒: {
  mode: "familias" | "individual",              // sin valor = "familias" (sorteos anteriores a v0.9)
  name, date, place, budgetUsd, ownerEmail,
  families: [ { id, name, guardianEmails: [ correo1, correo2? ], members: [ { id, name } ] } ]
  // En el modo individual, cada elemento es un participante: un solo integrante, un solo correo
  // y name = nombre del participante. Así el sorteo, el cifrado y los permisos son los mismos.
},
draw: { count, drawnAt, memberIds: [ ... ] } | null
// draw.memberIds sirve para detectar "Volver a sortear" (integrantes agregados o quitados).
// Corregir un nombre no cambia los ids, así que no obliga a sortear de nuevo.
```

**`familyResults/{eventId}_{familyId}`**: las asignaciones de una familia.
```
eventId, familyId, drawCount, drawnAt, keyVersion,
assignments 🔒: [ { giverMemberId, receiverMemberId, receiverFamilyId } ]
// Guarda ids, no nombres: los nombres se toman de events.data al mostrarlos.
```

**`wishItems/{eventId}_{memberId}_{itemId}`**: una idea de la lista de deseos (máximo 5 por integrante).
```
eventId, memberId, createdAt, updatedAt, keyVersion,
item 🔒: { text, url?, photo? }                // photo: imagen comprimida, como texto (≤ 300 KB)
```

**`suggestionRequests/{eventId}_{memberId}`**: control del límite de "Pedir sugerencias".
```
lastRequestedAt
```

**`drawRuns/{eventId}_{requestId}`**: el registro de cada pulsación de "Realizar sorteo". Se conservan todos.
```
eventId, ownerUid, drawNumber, requestId,
status: "en_curso" | "reintentando" | "completado" | "error",
attempt, maxAttempts, startedAt, finishedAt,
log: [ { at, level: "info" | "aviso" | "error", message } ]   // sin datos secretos
```

**Reglas de acceso de Firestore:**
- `events`, `familyResults`, `wishItems` y `suggestionRequests`: **ningún usuario** puede leerlas ni escribirlas directamente. Solo el servidor accede, con su credencial de servicio.
- `drawRuns`: **lectura** solo por el organizador (`ownerUid`), para ver el avance en vivo; **escritura** prohibida para los usuarios.
- La cadena completa **no se guarda** en ningún documento, ni cifrada ni sin cifrar.

## 10. Flujos principales

**Primera vez de cualquier usuario:**
1. Abre el enlace y pulsa "Ingresar con Google" con su cuenta `@gmail.com`.
2. Ve "Mis sorteos" de inmediato, sin pasos adicionales.

**Organizador:**
1. Pulsa "Nuevo sorteo" y escribe nombre, fecha, lugar y presupuesto. Opcionalmente, copia las familias de un sorteo anterior. Se crea su familia con su correo.
2. Completa las familias con su nombre, sus integrantes y 1 o 2 correos responsables. Al guardar, los responsables nuevos reciben "Te agregaron a un sorteo".
3. Espera a que todas las familias ingresen. Mientras tanto, puede seguir cambiando integrantes y familias, y reenviar la invitación a las pendientes.
4. Cuando todas ingresaron, pulsa "Realizar sorteo". Todos los responsables reciben "Ya se hizo el sorteo".
5. Como responsable de su familia, revisa las asignaciones de su propia familia.

**Responsable de familia:**
1. Recibe el correo "Te agregaron", abre el enlace y entra con su Gmail. Con eso, su familia queda como ingresada.
2. Corrige los nombres de sus integrantes si hace falta y escribe sus listas de deseos.
3. Cuando se hace el sorteo, recibe el correo "Ya se hizo el sorteo" y vuelve a entrar.
4. Revela, uno por uno o todas, a quién le regala cada integrante, y se lo comunica a cada uno.
5. Consulta la lista de deseos de cada persona a quien le regala su familia. Si está vacía, pulsa "Pedir sugerencias".

**Día de la reunión:** cada persona entrega su regalo en el orden que el grupo prefiera.

## 11. Casos límite

| Caso | Comportamiento |
|---|---|
| Familia de una sola persona | Permitido; esa persona es también su responsable. |
| Una familia con más de la mitad de los integrantes | No se puede sortear; el sistema lo explica. |
| Familia sin correo responsable | No se puede sortear; el sistema indica qué familia falta. |
| Correo responsable que no es `@gmail.com` | No se acepta; el sistema lo marca como error. |
| Alguien entra con una cuenta de Google que no es `@gmail.com` | Se cierra la sesión y se muestra "Solo se permiten cuentas @gmail.com". Su registro queda en la lista de usuarios de Firebase, pero no accede a nada. |
| Correo escrito con puntos, mayúsculas, "+algo" o `@googlemail.com` | Se normaliza (RF-04): es el mismo responsable. |
| Dos integrantes de la misma familia con el mismo nombre | No se permite, ni al crearlos ni al corregir un nombre. |
| El organizador quita su propio correo de su familia | No se permite. |
| Responsable entra con otro correo | No ve el sorteo; la pantalla le muestra con qué correo entró (RF-13). |
| El mismo correo es responsable de dos familias en el mismo sorteo | No se permite. |
| Una familia nunca ingresa | No se puede sortear. El organizador le reenvía la invitación, cambia su correo responsable o la quita. |
| Una familia tiene 2 responsables y solo uno ingresó | La familia cuenta como ingresada. |
| Se cambia el responsable que ingresó | La familia vuelve a quedar pendiente hasta que ingrese alguno de sus responsables actuales. |
| Se agrega una familia antes del sorteo | Queda pendiente hasta que ingrese. |
| Sorteo individual con un participante sin correo | Se puede guardar, pero no sortear: el sistema indica quién no tiene correo. |
| Sorteo individual con 2 participantes | No se puede sortear: se necesitan al menos 3. |
| Dos participantes con el mismo correo o el mismo nombre | No se permite. |
| Se intenta cambiar el tipo de sorteo después de sortear | No se permite (RF-38). |
| Alguien sin Gmail quiere participar en un sorteo individual | No puede: el organizador debe usar el modo por familias. |
| Se agrega, cambia o quita un correo responsable después del sorteo | Efecto inmediato, sin volver a sortear. El correo nuevo recibe "Te agregaron a un sorteo". Para **repetir** el sorteo, esa familia debe ingresar de nuevo. |
| Un responsable corrige el nombre de un integrante después del sorteo | No hace falta sortear de nuevo; quien le regala ve el nombre nuevo. |
| El organizador agrega o quita un integrante después del sorteo | Aparece "Debes volver a sortear". |
| Se elimina un integrante que tenía lista de deseos | Su lista y sus fotos se borran al guardar. |
| Se pide sugerencias dos veces en menos de 24 horas | La segunda se rechaza y se indica cuánto falta. |
| Foto demasiado grande | El navegador la reduce automáticamente; si aun así supera el límite, pide recortarla más. |
| Enlace de la lista de deseos que no empieza con `https://` | No se acepta. |
| Falla el envío de un correo | La operación principal se completa igual; el fallo queda en el registro. |
| Se alcanza el límite diario de Gmail | Los correos que faltan se informan como no enviados en el registro. |
| Alguien intenta leer datos ajenos desde la consola del navegador | Las reglas de Firestore y el servidor lo rechazan. Además, los datos están cifrados. |
| Alguien altera o copia un dato cifrado en la base de datos | El sello de integridad falla y el servidor se niega a descifrarlo. |
| Se pierde la llave de cifrado | Todos los datos quedan ilegibles. Por eso se respalda la llave (sección 7.4). |
| Falla el servidor a mitad del sorteo | Los resultados se escriben todos juntos en una sola operación: o se publican todos o ninguno. Si el fallo es temporal, se reintenta hasta 3 veces. |
| El sorteo tarda más de 5 segundos | Se muestra "Está tardando más de lo normal" y el registro en vivo. |
| El sorteo supera los 60 segundos | Se cancela sin publicar nada; el registro muestra en qué paso quedó. |
| El organizador pulsa "Realizar sorteo" dos veces | El sorteo, el contador y los correos ocurren una sola vez. |
| El organizador cierra la pestaña durante el sorteo | El servidor termina el sorteo igual. Al volver, el organizador ve el resultado y el registro. |
| Se intenta agregar el integrante número 71 | No se permite (RF-32). |
| Navegador que bloquea la ventana emergente de Google | Se usa el inicio de sesión por redirección. |

## 12. Decisiones tomadas

| # | Tema | Decisión |
|---|---|---|
| 1 | Organizadores | Cualquier usuario puede organizar sorteos y participar en los de otros. |
| 2 | Organizador y su familia | Es responsable de su familia y no ve las asignaciones de las demás. |
| 3 | Niños | Se gestionan a través de los responsables de su familia. |
| 4 | Orden de entrega | No hay. |
| 5 | Cadena única (R4) | **Se mantiene.** |
| 6 | Restricciones | Internet, solo Gmail, gratis sin tarjeta y cifrado. |
| 7 | Inicio de sesión y base de datos | Firebase Authentication con Google, y Cloud Firestore. |
| 8 | Clave adicional | **No hay.** El cifrado se hace con una llave del servidor. |
| 9 | Qué se cifra | **Todo** el contenido de los sorteos. |
| 10 | Guardián de la llave | El dueño del proyecto. |
| 11 | Repeticiones del sorteo | Sin límite; solo el contador visible para todos. |
| 12 | GitHub | `djurado/amigo_secreto`, público, MIT, `main` protegida y escaneo de secretos activado. |
| 13 | Cuentas aceptadas | Solo `@gmail.com`. |
| 14 | Revelar | Uno por uno y "Revelar todas". |
| 15 | Presupuesto | Monto en dólares que escribe el organizador. |
| 16 | Lista de deseos | Hasta 5 ideas por integrante, con texto, foto y enlace opcionales, y botón "Pedir sugerencias". |
| 17 | Fotos | Comprimidas y cifradas, guardadas como texto en Firestore. |
| 18 | Notificaciones | Tres correos: "Te agregaron", "Ya se hizo el sorteo" y "Pedir sugerencias". Salen de una cuenta de Gmail dedicada. |
| 19 | Seguimiento de quién revisó sus asignaciones | No. (Es distinto de saber qué familias ingresaron antes del sorteo, decisión 27.) |
| 20 | Restricciones adicionales de sorteo | No. |
| 21 | Reutilizar familias | Sí, de sorteos que uno organizó, sin las listas de deseos. |
| 22 | Edición por responsables | Pueden corregir nombres de integrantes. No pueden agregarlos ni quitarlos, ni cambiar el nombre de la familia. |
| 23 | Dominio | `*.vercel.app`. |
| 24 | Registros del sorteo | Se conservan todos. |
| 25 | Nombres repetidos | Prohibidos dentro de una misma familia. |
| 26 | Tiempo máximo del sorteo | 60 segundos. |
| 27 | Cuándo se puede sortear | Cuando **todas** las familias ingresaron; basta un responsable por familia. |
| 28 | Familias que no ingresan | El organizador puede reenviarles la invitación, cambiar su correo o quitarlas. No se puede sortear sin ellas. |
| 29 | Tipos de sorteo | Por familias o individual, elegido al crear. En el individual, cada participante tiene su propio Gmail y no hay familias. |
| 30 | Organizador en el modo individual | Siempre es uno de los participantes. |
| 31 | Cambiar el tipo | Permitido antes del primer sorteo, con conversión automática. |
| 32 | Mínimo en el modo individual | 3 participantes. |

## 13. Fuera del alcance (versión 1)

- Orden de entrega o pantalla para la reunión.
- Claves propias de la aplicación, o cifrado con una clave que solo conozca cada usuario: se descartó para que el acceso sea solo con Gmail.
- Un sorteo donde ninguna máquina conozca el resultado completo.
- Cuentas de Google que no sean `@gmail.com`.
- Seguimiento de qué familias revisaron sus asignaciones.
- Restricciones de sorteo adicionales, como evitar repetir la asignación del año anterior.
- Correos con texto personalizado.
- Chat o mensajes anónimos entre participantes, aparte de "Pedir sugerencias".
- Pagos o compra de regalos dentro de la aplicación.
- Aplicaciones nativas de iOS o Android.
- Dominio propio.

## 14. Criterios de aceptación

**Restricciones e infraestructura:**
- [ ] La aplicación está publicada en `*.vercel.app` con HTTPS y funciona en celular y computador (C-01).
- [ ] Solo se puede entrar con Google y una cuenta `@gmail.com`; la aplicación no pide ninguna otra clave (C-02).
- [ ] Ningún servicio usado tiene tarjeta registrada ni genera cobros (C-03).
- [ ] El código completo está en `github.com/djurado/amigo_secreto`, con licencia MIT y sin secretos. La aplicación muestra qué versión del código está ejecutando (RNF-07).
- [ ] `main` está protegida: solo recibe cambios por *pull request* con las pruebas en verde.

**Privacidad y cifrado:**
- [ ] En la base de datos, todo el contenido de los sorteos existe solo cifrado. Con acceso a la base de datos, pero sin la llave, no se puede leer ningún nombre, correo, asignación, deseo ni foto (C-04).
- [ ] Un usuario ve únicamente los sorteos que organiza y aquellos donde es responsable.
- [ ] El organizador no puede ver las asignaciones de otras familias por ningún medio de la aplicación.
- [ ] Una lista de deseos solo la ven la familia del integrante y la familia que le regala.
- [ ] El correo de "Pedir sugerencias" no revela quién lo pidió.
- [ ] Ningún correo contiene asignaciones.
- [ ] Los registros del sorteo y los registros técnicos del servidor no contienen nombres, correos ni asignaciones.

**Sorteo:**
- [ ] Con familias válidas, el sorteo produce siempre una cadena única que cumple R1 a R4.
- [ ] Con una familia de más de la mitad, sin correo responsable o con nombres repetidos, el sistema impide sortear y lo explica.
- [ ] Al repetir el sorteo, todas las familias ven las nuevas asignaciones, el contador aumenta y reciben el correo correspondiente.
- [ ] Reintentar o pulsar dos veces no publica el sorteo dos veces, ni aumenta el contador dos veces, ni duplica correos.
- [ ] Corregir el nombre de un integrante no obliga a sortear de nuevo y se refleja para quien le regala.
- [ ] No se puede sortear mientras alguna familia no haya ingresado. El organizador ve cuáles faltan y puede reenviarles la invitación.
- [ ] En un sorteo individual, cada participante tiene su propio Gmail, ve solo a quién le regala él y nadie se regala a sí mismo. No se puede sortear si a alguien le falta el correo.
- [ ] El tipo de sorteo se puede cambiar antes del primer sorteo, sin perder las listas de deseos, y no después.

**Funciones adicionales:**
- [ ] Se pueden copiar las familias de un sorteo organizado anteriormente.
- [ ] Se puede agregar una foto a una idea eligiendo un archivo, tomándola con la cámara o pegándola, y recortarla.
- [ ] "Pedir sugerencias" funciona una vez cada 24 horas por integrante.
- [ ] Los tres correos llegan con el texto definido.

**Límites y rendimiento:**
- [ ] No se puede sortear con más de 70 integrantes; con 70, el sorteo normal tarda menos de 5 segundos.
- [ ] Si el sorteo tarda más de 5 segundos, se muestra el registro en vivo y se indica si se está reintentando.
- [ ] Si el sorteo supera los 60 segundos, se cancela sin publicar nada.
