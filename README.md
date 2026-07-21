# Libro — Control de gastos e ingresos

Aplicación de gestión de finanzas personales: registrá gastos de **efectivo, servicios, impuestos y tarjeta de crédito**, tus **ingresos**, y llevá el **balance general**. Multiusuario, con login, y datos guardados en la nube (Cloudflare D1) para que puedas entrar desde cualquier dispositivo. 100% gratis en el plan gratuito de Cloudflare Pages.

## Qué incluye

- Login / registro de usuarios (cada uno ve solo sus propios datos)
- Carga de gastos por categoría: Efectivo, Servicios, Impuestos, Tarjeta de crédito, Otro
- Carga de ingresos por categoría: Sueldo, Freelance, Extra, Otro
- Balance del mes y balance general acumulado
- Gráfico de gastos por categoría
- Listado de movimientos con filtros, edición y eliminación
- Backend serverless con Cloudflare Pages Functions + base de datos D1 (SQL, gratis)

## Estructura del proyecto

```
cashflow-app/
├── functions/          # Backend (Cloudflare Pages Functions)
│   ├── api/
│   │   ├── auth/        (register, login, logout, me)
│   │   ├── transactions/ (index.js, [id].js)
│   │   └── summary.js
│   └── utils/auth.js    # helpers de sesión/contraseña
├── public/              # Frontend (HTML/CSS/JS, sin build step)
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── schema.sql            # esquema de la base D1
└── wrangler.toml
```

## Paso a paso para publicarla gratis en Cloudflare Pages

### 1. Crear cuenta y subir el proyecto a GitHub

1. Si no tenés cuenta de Cloudflare, creá una gratis en https://dash.cloudflare.com/sign-up
2. Subí esta carpeta a un repositorio nuevo en GitHub (podés arrastrar los archivos desde https://github.com/new, o usar `git init` / `git push` si preferís línea de comandos).

### 2. Instalar Wrangler (CLI de Cloudflare) — solo para crear la base de datos

En tu computadora, con Node.js instalado:

```bash
npm install -g wrangler
wrangler login
```

Esto abre el navegador para autenticarte con tu cuenta de Cloudflare.

### 3. Crear la base de datos D1

```bash
wrangler d1 create cashflow_db
```

Esto te va a devolver un `database_id`. Copialo y pegalo en `wrangler.toml`, reemplazando `REEMPLAZAR_CON_TU_DATABASE_ID`.

### 4. Cargar el esquema de tablas en la base de datos

```bash
wrangler d1 execute cashflow_db --file=./schema.sql --remote
```

### 5. Crear el proyecto en Cloudflare Pages

1. En el dashboard de Cloudflare, andá a **Workers & Pages → Create → Pages → Connect to Git**.
2. Elegí el repositorio que subiste.
3. En la configuración de build:
   - **Framework preset:** None
   - **Build command:** (dejar vacío)
   - **Build output directory:** `public`
4. Desplegá. Cloudflare va a detectar automáticamente la carpeta `functions/` y crear el backend.

### 6. Conectar la base de datos D1 al proyecto de Pages

1. En el proyecto de Pages recién creado, andá a **Settings → Functions → D1 database bindings**.
2. Agregá un binding:
   - **Variable name:** `DB`
   - **D1 database:** `cashflow_db`
3. Guardá y volvé a desplegar (**Deployments → Retry deployment**) para que tome el binding.

Listo — tu app va a estar disponible en una URL como `https://cashflow-app.pages.dev`, gratis, con HTTPS y sin necesidad de servidor propio.

## Probarlo en tu computadora antes de publicar (opcional)

```bash
npm install -g wrangler
wrangler d1 execute cashflow_db --file=./schema.sql --local
wrangler pages dev public --d1=DB=cashflow_db
```

Esto levanta la app en `http://localhost:8788` con una base de datos local de prueba.

## Notas de seguridad

- Las contraseñas se guardan con hash PBKDF2 (SHA-256, 100.000 iteraciones) + salt aleatorio por usuario — nunca en texto plano.
- Las sesiones usan cookies `HttpOnly`, `Secure` y `SameSite=Lax`, con expiración de 30 días.
- Cada usuario solo puede leer, editar o borrar sus propios movimientos (se valida en cada endpoint del backend).

## Personalización rápida

- **Moneda:** el formato de moneda está en `public/js/app.js`, función `fmtMoney` (actualmente pesos argentinos `ARS`). Cambiá el código de moneda ahí si lo necesitás.
- **Categorías:** se definen en dos lugares que deben coincidir: `public/js/app.js` (objeto `CATEGORIES`) y `functions/api/transactions/index.js` / `[id].js` (arrays `GASTO_CATEGORIES` / `INGRESO_CATEGORIES`).
- **Colores y tipografía:** todo el sistema de diseño está en variables CSS al inicio de `public/css/style.css`.
