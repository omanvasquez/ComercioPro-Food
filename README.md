# 🍔 ComercioPro Food v1.0 — POS Gastronómico, Cocina KDS, Turnos Nocturnos, Despensa y Menú Digital QR

<div align="center">
  <img src="logo.png" alt="ComercioPro Food Logo" width="120" style="border-radius: 24px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); margin-bottom: 12px;" />
  <br />

  [![Version](https://img.shields.io/badge/Version-1.0.0-EA580C?style=for-the-badge)](https://comerciopro-food.web.app)
  [![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
  [![Firebase Spark $0](https://img.shields.io/badge/Firebase-Spark_$0-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
  [![PWA](https://img.shields.io/badge/PWA-Offline--First-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
  [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

  <p align="center">
    <strong>SaaS especializado para comida rápida callejera, perreros, hamburgueserías, pepiterías, areperas, food trucks y restaurantes casuales en Venezuela.</strong>
    <br />
    POS Táctil Multimoneda · Pantalla de Cocina KDS en Vivo · Turnos Nocturnos · Inventario Híbrido (Menú + Despensa) · Liquidación de Motorizados · Menú Digital QR + WhatsApp.
  </p>

  <p align="center">
    🌐 <strong>Aplicación en Producción:</strong> <a href="https://comerciopro-food.web.app" target="_blank"><strong>comerciopro-food.web.app</strong></a>
  </p>
</div>

---

## 🎯 ¿Por qué ComercioPro Food?

Parte del ecosistema **ComercioPro**, esta edición está diseñada desde cero para resolver la operación real de los negocios de comida rápida y restaurantes en economías bimonetarias como **Venezuela**:

1. **Turnos Nocturnos sin partir la noche:** Los perreros y hamburgueserías operan de 6:00 PM a 3:00 AM. El sistema trabaja por **Apertura y Cierre de Turno** con fondo inicial (`$` y `Bs`), sin cortar el arqueo a las `00:00`.
2. **Modificadores y Extras por unidad:** *"Perro especial SIN cebolla, SIN repollo, + tocineta, salsas aparte"* anidados en cada unidad para que plancha/cocina no cometa errores en hora pico.
3. **Pantalla de Cocina (KDS) sin comprar hardware:** Cualquier celular viejo o tablet en la plancha recibe las comandas en vivo vía Firestore (`onSnapshot`) con cronómetro semáforo y campana sonora.
4. **Inventario Híbrido (Cero fricción el Día 1, anti-fugas el Día 2):** Separa el **Menú de Venta** de la **Despensa / Insumos**. Permite empezar solo con costo estimado o activar recetas de insumos críticos (panes, carnes, salchichas, queso) y **empaques automáticos** que solo se descuentan en *Para llevar* y *Delivery*.
5. **Delivery y Motorizados separados de la comida:** El costo de la carrera no infla las ventas ni ganancias de comida, y al cierre del turno calcula cuánto pagar a cada motorizado con botón directo de WhatsApp.
6. **Pagos Venezuela Food:** Efectivo `$`, Efectivo `Bs`, Pago Móvil (**+ últimos dígitos de referencia y check Verificado/Por verificar**), Punto de Venta, **BioPago**, **Zelle**, **Binance / USDT**, más opciones activables de **Cashea**, **Fiado** y **% Propina**.
7. **Menú Digital QR + Pedidos Web & WhatsApp (Plan Spark `$0`):** Cada negocio publica su carta en `/m/tu-local` con descarga de QR PNG. El cliente arma su pedido y al enviarlo se crea una **Pre-orden en vivo** en la bandeja del POS y abre WhatsApp formateado al local.

---

## 🚀 Módulos Principales del Sistema

### 1. 🍔 Punto de Venta Rápido (POS) + Mesas Opcionales
* **Botones táctiles grandes** con emojis o fotos WebP ligeras y bloqueo visual de platos marcados como `AGOTADO (86)`.
* **3 Modalidades de Servicio:**
  * `Para llevar` (flujo ultrarrápido por defecto para puestos de calle y mostrador).
  * `Comer aquí` (por nombre/turno, o con **selector de Mesas** activable en Ajustes).
  * `Delivery` (dirección, teléfono, tarifa de envío separada y motorizado asignado).
* **Prepago y Postpago (Cuentas Abiertas + Dividir Cuenta):**
  * **Prepago:** *Cobrar + Cocina* en un solo paso.
  * **Postpago / Mesas:** *Abrir Cuenta* → enviar a Cocina → **+ Agregar Ronda** (imprime/envía solo lo nuevo) → **Dividir Cuenta** tocando los platos que paga cada cliente.
* **Impresión Térmica Doble (58/80mm):**
  * **Ticket Cliente:** con precios USD/Bs, extras, delivery, tasa aplicada y desglose de pagos.
  * **Comanda de Cocina:** **sin precios**, `# de orden` gigante, modalidad en caja invertida, extras en negrita y exclusiones resaltadas.
* **Comprobantes y Despachos por WhatsApp:** Recibo al cliente y mensaje con dirección/monto al motorizado en 1 clic.

### 2. 🔥 Pantalla de Cocina (KDS) en Tiempo Real
* Tema oscuro de alto contraste para operar de noche en plancha/cocina, con modo **Pantalla Completa**.
* Tarjetas ordenadas por llegada (FIFO), **sin precios**, con extras en verde brillante (`+ EXTRA TOCINETA`) y exclusiones en rojo destacado (`✕ SIN CEBOLLA`).
* **Cronómetro semáforo en vivo:** Verde (`< 8 min`) → Ámbar (`8–15 min`) → Rojo con pulso (`> 15 min`).
* **Alerta sonora automática** (Web Audio API) cuando llega una orden nueva, flujo táctil `Pendiente → En plancha → Listo → Entregado` y aviso verde en vivo en el POS cuando hay pedidos listos.
* **Control Rápido Agotado (86)** accesible desde cocina para pausar platos o extras al instante en Caja y Menú Digital.

### 3. 🌙 Turnos Nocturnos / Jornadas de Caja
* Apertura de turno con nombre sugerido (`Turno Noche · Viernes`), fondo inicial en `$` y `Bs`, tasa aplicada y notas.
* Todas las ventas, gastos, mermas y carreras quedan asociadas al `shiftId`.
* Cierre de turno con conteo físico de gaveta, persistencia del resumen financiero e historial completo de turnos cerrados.

### 4. 📦 Inventario Híbrido: Menú + Despensa + Proveedores
* **Despensa / Insumos (`ingredients`):**
  * Clasificación clara: *Insumo de Receta*, *Bebida / Venta Directa* y *Empaque / Bolsa*.
  * Compras por unidad o **paquete/bulto** con prorrateo automático del costo unitario, botón `+1 Paq` y alertas de stock bajo.
  * Directorio de **Proveedores** con WhatsApp, compras de contado, abono parcial o a crédito.
  * **Mermas gastronómicas:** `Comida del personal`, `Error de cocina`, `Cortesía`, `Dañado`, `Vencido`.
* **Menú de Venta (`menu_items`, `extras`, `categories`):**
  * **3 tipos de artículo:** `Plato Preparado` (receta opcional + empaques solo Llevar/Delivery), `Bebida / Directo` (1:1 con Despensa) y `Combo / Promo`.
  * Doble anclaje de precios (`USD` o `VES` fijo), cálculo en tiempo real de **costo real, margen %**, alerta de margen bajo y **porciones disponibles** según el insumo más escaso.
  * **Compresor de fotos a WebP en el navegador (`< 35 KB`)** + emojis gastronómicos + URL HTTPS opcional (**cero costo de Firebase Storage**).
  * **Plantilla Comida Rápida Venezuela (1 clic):** precarga Perros Calientes, Hamburguesas, Combos, Extras, Bebidas e Insumos para probar el sistema en segundos.

### 5. 📱 Menú Digital Público QR (`/m/:slug`) + Bandeja de Pedidos Web
* Ruta pública ultrarrápida (~5.6 kB gzip) **sin login**, respaldada por la proyección segura `/publicMenus/{slug}` (no expone costos, inventario ni datos privados).
* Generador integrado de **Código QR descargable en PNG** listo para imprimir en el carrito, barra o mesas.
* El cliente personaliza extras y `"Sin..."`, elige *Retirar* o *Delivery* (con zonas y tarifas), selecciona método de pago y envía:
  1. Crea una **Pre-orden en tiempo real** en la pestaña **Pedidos Web** del POS (con alerta sonora).
  2. Abre **WhatsApp** con el pedido estructurado hacia el número del negocio.
* En Caja, el operador revisa y toca **`Aceptar → Cocina 🔥`** en 1 clic sin volver a digitar el pedido.

### 6. 📊 Reportes por Turno, Semanal y Mensual (PDF IA, CSV, WhatsApp)
* Vistas **Por Turno** (activo o histórico), **Semanal (7 días con gráfico de barras)** y **Mensual**.
* **Arqueo por los 9 canales** con desplegable interactivo de tickets por método de pago y alerta de Pagos Móviles `"Por verificar ⏳"`.
* **Liquidación de Motorizados** separada por conductor con botón de WhatsApp para enviarle su resumen de carreras.
* **Top Platos y Top Extras**, distribución por modalidad, reimpresión y anulación de tickets (solo Dueño).
* **Exportación PDF** (`jsPDF` + `jspdf-autotable`, carga lazy, texto seleccionable listo para analizar en IA), **CSV / Excel (UTF-8 BOM)** y **Cierre por WhatsApp**.
* **Privacidad de Cajero:** el rol Cajero nunca ve costos, ganancia bruta/neta ni margen % en pantalla, PDF, CSV o WhatsApp.

### 7. 🔒 Multitenant, 4 Roles y Seguridad Blindada
* **Superadmin (`omanjrvasquez@gmail.com`):** panel global en tiempo real para aprobar locales (`pendiente` / `trial` / `activo` / `inactivo`).
* **4 Roles operativos por local** gestionados por correo Google:
  * `Dueño`: control total.
  * `Cajero`: POS, KDS, Pedidos Web, Turnos, Gastos y Cierre del turno activo (sin ganancias).
  * `Mesonero`: toma pedidos, abre cuentas y agrega rondas (sin cobro ni anulaciones).
  * `Cocina (KDS)`: solo tablero de comandas y switch rápido Agotado (86).
* Reglas [`firestore.rules`](firestore.rules) endurecidas con validación de esquema, tipos, tamaños, inmutabilidad financiera y protección anti-secuestro de `slug`.

---

## 🛠️ Stack Tecnológico (Optimizado para Plan Firebase Spark `$0`)

| Capa | Tecnología | Propósito |
|---|---|---|
| **Frontend** | [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/) | SPA modular con code-splitting (`React.lazy`) |
| **Lenguaje** | [TypeScript 5.6](https://www.typescriptlang.org/) | Tipado estricto en cálculos, recetas y pagos |
| **Estilos** | [Tailwind CSS 3.4](https://tailwindcss.com/) | UI táctil responsiva (Deep Navy + Oro + Naranja Fuego) |
| **Iconos y QR** | [Lucide React](https://lucide.dev/) + [qrcode](https://github.com/soldair/node-qrcode) | Iconografía ligera y generación de QR PNG en cliente |
| **Reportes** | [jsPDF](https://github.com/parallax/jsPDF) + [jspdf-autotable](https://github.com/simonbengtsson/jsPDF-AutoTable) | PDFs descargables/compartibles (lazy) y CSV UTF-8 BOM |
| **PWA Offline** | [Vite Plugin PWA](https://vite-pwa-org.netlify.app/) + Workbox | Instalación nativa móvil/PC y caché offline |
| **Backend Cloud** | [Firebase 10](https://firebase.google.com/) (`comerciopro-food`) | Auth Google, Cloud Firestore Standard (IndexedDB), Hosting CDN |
| **Tasas VE** | [DolarAPI](https://dolarapi.com/) | Tasas BCV, Euro y USDT en vivo + override manual |

---

## 📂 Estructura del Proyecto

```text
ComercioPro-Food/
├── maestro.md                        # Plan Maestro y modelo de datos completo
├── firebase.json                     # Configuración Hosting + Firestore (nam5)
├── firestore.rules                   # Reglas RBAC multitenant + Menú Público + Web Orders
├── firestore.indexes.json            # Índices compuestos para turnos, KDS y ventas
├── public/                           # Logo oficial ComercioPro, favicons e iconos PWA
├── src/
│   ├── components/
│   │   ├── auth/                     # LoginView (Google + Demo 4 roles), Registro y Aprobación
│   │   ├── common/                   # Header (Tasa BCV/Turno), Sidebar, BottomNav, Bloqueo
│   │   ├── kds/                      # KDSView (Pantalla de Cocina en vivo + 86 Agotado)
│   │   ├── menu/                     # MenuView, MenuItemModal (Recetas/WebP), ExtraModal
│   │   ├── pantry/                   # PantryView, IngredientModal, PurchaseModal, WasteModal
│   │   ├── pos/                      # POSView, ItemCustomizeModal, CheckoutModal, OpenOrdersDrawer, Drivers, Expenses
│   │   ├── public-menu/              # PublicMenuView (/m/:slug sin login + carrito + WhatsApp)
│   │   ├── reports/                  # ReportsView (Turno/Semanal/Mensual + Motorizados + PDF/CSV)
│   │   ├── settings/                 # SettingsView (Perfil, Slug, Toggles, Mesas, 4 Roles)
│   │   ├── shifts/                   # ShiftsView (Apertura/Cierre de Turnos Nocturnos)
│   │   ├── superadmin/               # SuperAdminModal (Control SaaS de locales)
│   │   └── web-orders/               # WebOrdersView (Bandeja Pedidos Web + Publicar + QR PNG)
│   ├── context/
│   │   ├── AuthContext.tsx           # Google Auth, Tenants, 4 Roles y Superadmin
│   │   ├── CurrencyContext.tsx       # DolarAPI BCV/Euro/USDT + override sincronizado
│   │   ├── ShiftContext.tsx          # Gestión de Turnos Nocturnos
│   │   ├── PantryContext.tsx         # Despensa, Proveedores, Compras y Mermas
│   │   ├── MenuContext.tsx           # Categorías, Menú Híbrido, Extras, Costos y Margen
│   │   ├── OperationsContext.tsx     # Comandas, Ventas, Descuento Despensa, Motorizados, Gastos
│   │   └── WebOrdersContext.tsx      # Bandeja en vivo de Pre-órdenes del Menú Digital
│   ├── services/
│   │   ├── dolarApi.ts               # Consulta BCV/Euro/USDT con respaldo offline
│   │   ├── firebase.ts               # Inicialización Auth LOCAL + Firestore IndexedDB
│   │   ├── firestoreDates.ts         # Conversión Timestamp <-> epoch ms
│   │   ├── foodAnalytics.ts          # Analítica por turno/semana/mes y liquidación motorizados
│   │   ├── foodPrinter.ts            # Impresión térmica doble (Ticket Cliente + Comanda Cocina)
│   │   ├── foodReportsExport.ts      # Generadores PDF (IA), CSV Excel y WhatsApp
│   │   ├── imageCompressor.ts        # Compresor Canvas a WebP ligero (< 35 KB)
│   │   ├── localDatabase.ts          # Caché local y Plantilla Comida Rápida Venezuela
│   │   ├── publicMenuSync.ts         # Publicación /publicMenus/{slug} y envío de web_orders
│   │   └── whatsappFood.ts           # Mensajes WhatsApp (Recibo, Orden Lista, Despacho Moto)
│   ├── types/index.ts                # Interfaces TypeScript del dominio gastronómico
│   └── App.tsx                       # Enrutamiento (/m/:slug público + Dashboard por rol)
└── vite.config.ts                    # Empaquetado y manifiesto PWA
```

---

## 💻 Puesta en Marcha y Despliegue

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/omanvasquez/ComercioPro-Food.git
   cd ComercioPro-Food
   ```

2. **Configurar Firebase:**
   * Copia `.env.example` a `.env` y coloca tus credenciales de la Web App de Firebase.
   * Habilita **Authentication (Google Sign-In)** y **Cloud Firestore** en tu proyecto Firebase.

3. **Instalar dependencias:**
   ```bash
   npm install
   ```

4. **Ejecutar en desarrollo:**
   ```bash
   npm run dev
   ```

5. **Compilar para producción:**
   ```bash
   npm run build
   ```

6. **Desplegar en Firebase (`comerciopro-food`):**
   ```bash
   npx -y firebase-tools@latest deploy --only firestore --project comerciopro-food
   npx -y firebase-tools@latest deploy --only hosting --project comerciopro-food
   ```

---

## 👨‍💻 Autor y Contacto

<div align="center">
  <h3><strong>Oman Vásquez</strong></h3>
  <p><em>Desarrollador de Software & Creador del Ecosistema ComercioPro</em></p>
  <p>Soluciones SaaS modernas, rápidas y offline-first pensadas para el comercio real en Venezuela y Latinoamérica.</p>

  <p>
    <a href="https://oman-vasquez.web.app" target="_blank"><img src="https://img.shields.io/badge/Sitio_Web-oman--vasquez.web.app-4F46E5?style=for-the-badge&logo=google-chrome&logoColor=white" /></a>
    <a href="https://wa.me/584124169949" target="_blank"><img src="https://img.shields.io/badge/WhatsApp-+58_412--4169949-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" /></a>
    <a href="https://github.com/omanvasquez" target="_blank"><img src="https://img.shields.io/badge/GitHub-omanvasquez-181717?style=for-the-badge&logo=github&logoColor=white" /></a>
    <a href="https://www.linkedin.com/in/omanvasquez/" target="_blank"><img src="https://img.shields.io/badge/LinkedIn-omanvasquez-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" /></a>
    <a href="https://omanvasquez.substack.com/" target="_blank"><img src="https://img.shields.io/badge/Substack-Mi_Blog-FF6719?style=for-the-badge&logo=substack&logoColor=white" /></a>
    <a href="https://x.com/omanvasquez_" target="_blank"><img src="https://img.shields.io/badge/X-@omanvasquez__-000000?style=for-the-badge&logo=x&logoColor=white" /></a>
    <a href="https://www.instagram.com/omanvasquez_/" target="_blank"><img src="https://img.shields.io/badge/Instagram-@omanvasquez__-E4405F?style=for-the-badge&logo=instagram&logoColor=white" /></a>
  </p>
</div>

---

## 📄 Licencia

Este proyecto está bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más información.
