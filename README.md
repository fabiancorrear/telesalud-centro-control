# Telesalud · Centro de Control — CESFAM Vista Hermosa

**Proyecto Firebase:** `telesalud-vh`. **Hosting:** GitHub Pages. **Base:** Cloud Firestore. **Acceso:** Firebase Authentication con lista de usuarios autorizados.

**Página:** https://fabiancorrear.github.io/telesalud-centro-control/

## 1. Configuración necesaria en Firebase Console (obligatoria)

1. Abre https://console.firebase.google.com/project/telesalud-vh/overview .
2. **Build → Authentication → Sign-in method**: habilita **Email/Password**.
3. **Authentication → Users → Add user**: crea un usuario administrador con una contraseña segura. Copia su **UID** (no la contraseña).
4. **Build → Firestore Database**: crea la base de datos en modo **Producción**; elige la región adecuada para tu institución y cumplimiento.
5. **Firestore Database → Rules**: pega TODO el contenido de [firestore.rules](firestore.rules) y pulsa **Publish**. Estas reglas no se publican automáticamente al actualizar GitHub Pages.
6. **Firestore Database → Data → Start collection**:
   - ID de colección: `access`
   - ID de documento: **UID del usuario creado** (idéntico, distingue mayúsculas).
   - Campo: `active` | Tipo: **boolean** | Valor: **true**.
   - Guardar. **No crear `workspaces` manualmente**; lo hará la aplicación al subir el respaldo.
7. Repetir el punto 6 para cada usuario autorizado a consultar/modificar la información, si corresponde. **Todos los usuarios autorizados acceden al mismo dashboard compartido**, no a copias individuales.
8. **Authentication → Settings → Authorized domains**: si Firebase lo requiere, agrega `fabiancorrear.github.io` (sin https ni ruta).

## 2. Primera carga del respaldo privado

1. Abre la página GitHub Pages y **actualiza** para cargar la versión Firebase.
2. Inicia sesión con el usuario creado en Firebase Authentication.
3. Confirma que la aplicación diga que está autorizada y que la nube está vacía.
4. Pulsa **↑ Restaurar JSON privado**. Selecciona `private/respaldo-inicial-privado-2026-11.json` del paquete entregado por separado. **Nunca publiques este archivo en GitHub.**
5. Pulsa **↑ Carga inicial a Firebase**. Se crea `workspaces/vistahermosa` **únicamente si aún no existe**.
6. Verifica en Firebase Console la versión 1, y luego prueba una modificación desde la web. Confirma que aparezca versión 2 y que otro navegador con la misma cuenta vea el cambio mediante escucha en tiempo real.

## 3. Datos y formato

El dashboard usa un JSON completo con `schemaVersion: 1`, `operational`, `demand` y `months`. No se incorporan datos históricos privados dentro del código público. El respaldo completo disponible llega hasta noviembre 2026 y tiene discrepancias históricas de cierre documentadas; no inventar correcciones.

El estado compartido usa `workspaces/vistahermosa`. Cada modificación genera una **revisión secuencial**, el documento previo queda en `history`, y las transacciones cancelan cambios basados en versiones obsoletas. Cuando se detecta un conflicto, exporta el respaldo local antes de recuperar los datos de la nube. Evita cerrar el navegador mientras haya «Cambios sin confirmar».

## 4. Seguridad y límites

- La **configuración web de Firebase es pública**, pero no es una clave de servidor. Las reglas Firestore son la protección principal: **deben publicarse y probarse** antes de cargar datos.
- **No introducir RUT, nombres, diagnósticos, antecedentes clínicos ni fichas de pacientes**. Este proyecto está destinado exclusivamente a indicadores agregados y necesita autorización y evaluación de seguridad institucional antes de uso en producción.
- No incorporar JSON históricos, archivos `.env`, claves privadas ni backups a este repositorio público.
- El diseño guarda el estado en un solo documento y tiene límite de tamaño (aprox. 850 KB recomendado). Si supera este tamaño o el número de revisiones aumenta mucho, migrar a colecciones de documentos normalizadas y planificar retención de historial.
- Los niveles gratuitos de Firebase tienen límites, cuotas y posible facturación según la configuración, uso y servicios habilitados. Configura alertas de presupuesto si habilitas facturación.
- GitHub Pages despliega el HTML/JS. **No** ejecuta ni publica reglas de Firestore.

## 5. Archivos de este repositorio

- `index.html`: dashboard sin datos institucionales precargados; muestra pantalla de acceso.
- `firebase-sync.js`: inicio de sesión Firebase, consulta en tiempo real, escritura transaccional con detección de conflictos, exportación y restauración privada.
- `firestore.rules`: reglas que limitan el acceso a UID autorizados.
- `README.md`: esta guía.

**Estado:** Código en GitHub. La creación real de usuarios, base Firestore, publicación de reglas, permiso por UID e importación privada son pasos independientes pendientes de completar en Firebase Console.


## Nueva pestaña: Resumen para funcionarios (diciembre 2026)

La navegación incorpora **▤ Resumen para funcionarios**. Muestra el formato compacto de la planilla institucional de pendientes: dos matrices de 11 estamentos (revisar triage y agendar), números, fechas más antiguas y totales, perfiles de derivación, pendientes de cierre, diferencia registrada y otros pendientes de agendar.

- Cambia **Fecha de corte** en la parte superior. La pestaña usa las cifras guardadas para esa fecha y se actualiza al cargar una revisión de Firestore mediante la misma API del dashboard.
- **Copiar para compartir**: copia tablas HTML y texto de respaldo (el resultado puede perder estilos en algunas aplicaciones).
- **Copiar imagen**: copia un PNG al portapapeles para pegar en WhatsApp o correo (Chrome/Edge recientes, contexto HTTPS; depende del permiso del navegador).
- **Descargar imagen PNG**: archivo listo para enviar sin depender del portapapeles.
- **Imprimir / Guardar PDF**: hoja horizontal A4 desde el navegador.
- **S/D** = no informado. Un total se marca parcial (*) si falta alguna cantidad. Nunca se inventan los valores de diciembre 2026.
- **Advertencia**: «Módulo de derivación», «Pendientes de cierre», «Diferencia período anterior» y «Otros pendientes de agendar» son datos globales en el formato actual de almacenamiento. Si se selecciona una fecha antigua, se advierte que esos bloques no tienen historial separado por fecha.
- Los valores nunca identifican pacientes, pero siguen siendo indicadores institucionales. Restringir el acceso de funcionarios según las reglas de tu establecimiento.

### Publicación en la dirección Firebase Hosting

El código se mantiene en GitHub. Los cambios en GitHub **NO se publican automáticamente** en https://telesalud-vh.web.app/ .

En Codex o una terminal con Git y Node.js instalados, autenticándote con la cuenta dueña de Firebase:

\`\`\`bash
git clone https://github.com/fabiancorrear/telesalud-centro-control.git
cd telesalud-centro-control
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting --project telesalud-vh
\`\`\`

También se puede usar \`npm run deploy\` después de iniciar sesión. El script de compilación deja en \`dist/\` **solo** \`index.html\`, \`firebase-sync.js\`, \`resumen-funcionarios.js\` y \`resumen-funcionarios.css\`, evitando publicar respaldos privados, README o reglas.

Antes de desplegar, confirmar que el sitio en Firebase Hosting es este mismo dashboard y que no existen otros recursos que deban conservarse: publicar sobre la misma instancia de Hosting reemplaza su contenido estático. No afecta los documentos almacenados en Cloud Firestore.
