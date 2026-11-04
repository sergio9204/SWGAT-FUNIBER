# MVP — Sistema Web para la Gestion de Activos Tecnologicos

MVP academico para registrar, consultar, editar y cambiar el estado de activos tecnologicos con React, Express, Firebase Authentication y Cloud Firestore.

## Alcance del MVP
- Inicio de sesion con Firebase Authentication (correo/contraseña).
- Validacion de autorización en el backend: el usuario debe existir en `usuarios`, estar `activo: true` y `accesoAutorizado: true`.
- Listado, búsqueda y filtro de activos.
- Crear y editar activos.
- Estados: Disponible, Asignado, En mantenimiento, De baja.
- Categorías escritas como texto para simplificar el MVP.
- API protegida con token de Firebase.
- La primera cuenta administradora debe crearse manualmente en Firebase Authentication y en Firestore.

> Este MVP no implementa aún gestión visual de usuarios, asignaciones completas con historial, reportes exportables ni permisos detallados por rol. Esos son candidatos para siguientes iteraciones. La autorización de acceso sí se valida en el servidor.

## 1. Requisitos
- Node.js 20 o superior
- Proyecto Firebase
- Firebase Authentication habilitado con proveedor Correo electrónico/Contraseña
- Cloud Firestore creado
- Credenciales de Firebase Admin SDK (cuenta de servicio)

## 2. Estructura
```text
mvp-activos-tecnologicos/
  backend/
    src/server.js
    src/firebase.js
    src/middleware/auth.js
    src/routes/assets.js
    package.json
    .env.example
  frontend/
    src/main.jsx
    src/App.jsx
    src/firebase.js
    src/styles.css
    package.json
    .env.example
    index.html
```

## 3. Configuración de Firebase
1. En Firebase Console, crea un proyecto.
2. En Authentication > Sign-in method, habilita Email/Password.
3. Crea Firestore Database.
4. En Configuración del proyecto > General, registra una aplicación web y copia sus valores a `frontend/.env`.
5. En Configuración del proyecto > Cuentas de servicio, genera una clave privada para Firebase Admin SDK. Copia el JSON fuera del repositorio y configura sus valores en `backend/.env`. No subas la clave a Git.
6. Crea una cuenta de prueba desde Authentication.
7. En Firestore crea la colección `usuarios`, con un documento cuyo ID sea exactamente el UID de Authentication. Campos de ejemplo:

```json
{
  "nombre": "Administrador de prueba",
  "correo": "admin@ejemplo.com",
  "area": "Tecnología",
  "rol": "ADMIN",
  "accesoAutorizado": true,
  "activo": true
}
```

Para usuarios sin permiso, define `accesoAutorizado: false`. La existencia de una cuenta en Authentication no basta para entrar.

## 4. Instalar y ejecutar
Abre dos terminales.

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Completa las variables de entorno
npm run dev
```
Backend en `http://localhost:5000`.

### Frontend
```bash
cd frontend
npm install
cp .env.example .env
# Completa las variables públicas de Firebase y la URL de la API
npm run dev
```
Frontend en `http://localhost:5173`.

## 5. Documento de MVP para la entrega académica
**Producto mínimo viable (MVP):** se propone una aplicación web que permite autenticar usuarios, validar su autorización en el servidor y centralizar el inventario básico de activos tecnológicos. El usuario autorizado puede consultar y buscar activos, registrar nuevos elementos, editar sus datos principales y actualizar su estado. La solución se implementa con React en la capa de presentación, Node.js y Express en la capa lógica, y Firebase Authentication/Cloud Firestore para autenticación y persistencia. El MVP permite validar el flujo principal de inventario antes de ampliar el sistema con asignaciones formales, historial detallado, administración de usuarios y reportes.

**Criterios de aceptación iniciales**
1. Un usuario autenticado y autorizado puede ingresar.
2. Un usuario sin documento habilitado en `usuarios`, inactivo o no autorizado recibe respuesta 403.
3. El inventario muestra los activos guardados en Firestore.
4. Se puede registrar un activo con identificador, categoría y estado.
5. Se puede buscar por identificador, marca, modelo o serial.
6. Se puede editar un activo y cambiar su estado.
7. La API valida los datos obligatorios y requiere token válido.

## 6. Endpoints
- `GET /api/health` — comprobación de servicio.
- `GET /api/assets` — lista activos; acepta `?q=texto` y `?estado=Disponible`.
- `POST /api/assets` — crea activo.
- `PUT /api/assets/:id` — actualiza activo.
- `PATCH /api/assets/:id/status` — cambia estado.

Todos los endpoints `/api/assets` requieren `Authorization: Bearer <Firebase ID token>` y autorización en Firestore.

## 7. Notas de seguridad y límites
- Nunca incluyas el JSON de la cuenta de servicio ni `.env` en Git.
- Las variables `VITE_FIREBASE_*` son configuración pública del cliente; la protección real depende de validar tokens y autorización en backend.
- Para producción, configura reglas de Firestore, validación más estricta, auditoría, copias de seguridad, manejo de errores y roles/permisos revisados con FUNIBER.
- Este código es una base de MVP académico y debe probarse con un proyecto Firebase de prueba antes de usar datos reales.
