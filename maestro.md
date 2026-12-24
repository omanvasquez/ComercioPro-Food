# Maestro.md — Proyecto ComercioPro Food v1.0

## 1. Visión General del Proyecto
* **Nombre oficial:** **ComercioPro Food**
* **Tipo de producto:** SaaS de Punto de Venta (POS), Comandas en Tiempo Real (KDS), Turnos Nocturnos, Inventario Híbrido (Menú + Despensa), Delivery y Menú Digital QR/WhatsApp.
* **Público objetivo (Venezuela):**
  * **Foco principal:** Comida rápida callejera y locales de comida rápida (perreros, hamburgueserías, pepiterías, areperas, polleras, food trucks, puestos nocturnos).
  * **Soporte opcional activable:** Mesas y cuentas abiertas para locales con salón o restaurante casual.
* **Propiedad e Infraestructura Independiente:**
  * **Desarrollador / Propietario (Superadmin):** Oman Vásquez (`omanjrvasquez@gmail.com`).
  * **Repositorio:** Proyecto independiente de `ComercioPro` (`ComercioPro-Food`).
  * **Proyecto Firebase:** `comerciopro-food` (`https://comerciopro-food.web.app`).
  * **Restricción de costos:** Diseñado 100% para operar en **Firebase Plan Spark (costo $0)** — Auth (Google), Cloud Firestore (`(default)` Standard, región `nam5`, Free Tier), Firebase Hosting y **sin depender de Cloud Functions ni Firebase Storage**.
* **Stack Tecnológico:**
  * **Frontend (Web Desktop + PWA Móvil + KDS Tablet):** React 18 + Vite 5 + TypeScript 5.6 + Tailwind CSS 3.4 + Lucide React.
  * **Reportes:** `jsPDF` + `jspdf-autotable` (carga lazy) + exportación CSV UTF-8 BOM.
  * **Offline-First:** `vite-plugin-pwa` (Workbox) + Firestore IndexedDB Persistence + caché local.
  * **Integraciones:** DolarAPI (BCV, Euro, USDT) con override manual + WhatsApp (`wa.me`) + Impresión Térmica 58/80mm (Ticket Cliente + Comanda Cocina).

---

## 2. Identidad Visual (Familia ComercioPro + ADN Gastronómico)
Mantiene el ADN de marca de **ComercioPro** para reutilizar la misma línea gráfica, publicidad y confianza, diferenciando claramente la vertical gastronómica:
* **Base estructural (heredada de ComercioPro):**
  * Azul Noche / Deep Navy (`#0F172A`) en headers, sidebar, barras oscuras y modo noche.
  * Gris Perla suave (`#F8FAFC`) en fondos de día y tarjetas limpias.
  * Ámbar / Oro Cálido (`#F59E0B`, `#D97706`) para cobros, totales y badges clave.
* **Acento Gastronómico (identidad Food):**
  * **Naranja Fuego / Terracota (`#EA580C`, `#F97316`)** como color de acento principal (en sustitución del Azul Real de ComercioPro retail) para acciones de comanda, botón "Enviar a Cocina", categoría activa y Menú Digital.
  * **Semáforo KDS / Tiempos de espera:** Esmeralda (`#10B981`, < 8 min) → Ámbar (`#F59E0B`, 8–15 min) → Rojo Coral (`#EF4444`, > 15 min).
* **Imágenes livianas (Plan Spark $0):**
  * Selector curado de **iconos/emojis gastronómicos** (`🌭`, `🍔`, `🍟`, `🥖`, `🍗`, `🫓`, `🍕`, `🥤`, `🍺`, `🧀`, `🥓`, `🌶️`, `🥡`, `🛵`).
  * **Foto opcional por plato** mediante **URL externa** o **carga local comprimida en navegador a WebP ligero** (máx. `320×320 px`, calidad `0.65`, tope `~25 KB` en base64 dentro del documento de Firestore) sin requerir Firebase Storage.

---

## 3. Arquitectura Multitenant, Roles y Seguridad

### A. Roles por Tenant
1. **Superadmin (`omanjrvasquez@gmail.com`):** Panel global para consultar locales, activar/desactivar tenants (`pendiente` / `trial` / `activo` / `inactivo`) y gestionar suscripciones.
2. **Dueño (`owner`):** Acceso total a POS, KDS, Menú, Despensa/Insumos, Proveedores, Motorizados, Turnos, Reportes financieros (costos/ganancias/PDF/CSV), Menú Digital QR y Configuración.
3. **Cajero (`cajero`):** Acceso a POS, Pedidos Web, Cuentas Abiertas, KDS, Apertura/Cierre de su Turno (arqueo sin costos ni ganancia neta), Clientes/Fiados (si está activo) y Gastos de caja.
4. **Mesonero / Tomador de pedidos (`mesonero`):** Toma pedidos desde su teléfono (en mesa o en la cola), personaliza extras/"sin...", agrega rondas a cuentas abiertas y envía a Cocina (KDS). **No cobra dinero, no anula tickets ni ve reportes/inventario.**
5. **Cocina / Plancha (`cocina`):** Acceso exclusivo a la vista **Pantalla de Cocina (KDS)** y botón rápido de marcar plato/insumo como `Agotado`. Sin acceso a precios, dinero ni reportes.

### B. Reglas de Seguridad (`firestore.rules`)
* Alta de nuevos tenants siempre en estado `pendiente` (protección estricta de `status`, `trialEndsAt`, `ownerEmail`, `id`, `createdAt`).
* Verificación de permisos granulares por colección según el rol (`owner`, `cajero`, `mesonero`, `cocina`, `superadmin`).
* Acceso público **solo de lectura** a la proyección segura del Menú Digital (`/publicMenus/{slug}` y sus ítems públicos — sin exponer costos, stock interno, ventas ni datos privados del negocio).
* Creación pública controlada de Pre-órdenes (`/tenants/{tenantId}/web_orders/{orderId}`) con validación estricta de esquema, estado inicial forzado en `'pendiente'`, límites de tamaño y verificación de que el tenant tenga `webOrdersEnabled == true` y estado activo/trial.

---

## 4. Módulos Core de Negocio

### A. Inventario Híbrido: `Menú` separado de `Despensa`
Resuelve el mayor dolor de comida rápida en Venezuela con **cero fricción el Día 1** y **control anti-fugas cuando el negocio lo necesite**:

1. **Despensa / Insumos (`ingredients`):**
   * Almacena lo que se compra al proveedor: panes, salchichas, carnes, pollo, queso, tocineta, envases anime, bolsas, y también artículos de reventa directa (refrescos, maltas, agua, cervezas).
   * Soporta compras por unidad o por **bulto/paquete** (despiece automático con costo unitario prorrateado y actualización del último costo de reposición `costUSD`).
   * Unidades gastronómicas: `unidad`, `paquete`, `caja`, `kg`, `g`, `litro`, `ml`, `porcion`.
2. **Menú de Venta (`menu_items`):**
   * Categorías precargadas: *Perros Calientes, Hamburguesas, Pepitos, Parrillas/Raciones, Combos, Bebidas, Extras, Postres/Otros*.
   * **3 tipos de ítem de menú:**
     * `direct_sale` (Venta directa): Vinculado 1 a 1 a un ítem de Despensa (ej. *Coca-Cola 1.5L*, *Malta*).
     * `prepared` (Plato preparado): Tiene precio (doble anclaje `USD` o `VES` fijo), **receta opcional de insumos críticos** (`recipe: [{ ingredientId, qty }]`) y **empaques opcionales** (`packagingRecipe: [{ ingredientId, qty }]` que **solo se descuentan en `Para llevar` y `Delivery`**, nunca en `Comer aquí`). Si no tiene receta configurada, usa `manualCostUSD` estimado.
     * `combo` (Combo/Promo): Agrupa ítems/componentes (ej. *3 Perros x $5*, *2 Hamburguesas + Refresco*) con selección de variantes (ej. sabor de bebida) y cálculo de costo/descuento de insumos consolidado.
   * **Modificadores y Extras:**
     * **Exclusiones rápidas sin costo (`quickRemovals`):** Ej. `Sin cebolla`, `Sin repollo`, `Sin papas`, `Sin salsas`, `Salsas aparte` (personalizables por negocio o categoría).
     * **Extras pagados (`extras`):** Con precio (`priceUSD`/`priceVES`), costo (`costUSD`) y vínculo opcional a insumo de despensa (ej. `+ Huevo` descuenta `1 huevo`; `+ Doble carne` descuenta `1 croqueta`). Van **anidados dentro de cada unidad del plato** para que cocina sepa exactamente en qué perro o hamburguesa va cada extra.
3. **Alertas y Disponibilidad en Vivo:**
   * Al actualizar el costo de un insumo en Compras/Proveedores, se recalcula el costo real de los platos que lo usan y se muestra alerta de margen bajo (`< 25%` configurable).
   * Cálculo automático de porciones disponibles según el insumo más escaso de la receta.
   * **Botón rápido "Agotado" (86):** Switch de 1 toque desde POS, Menú o KDS que marca un plato/extra como no disponible al instante en Caja y en el Menú Digital.

---

### B. Punto de Venta Rápido (POS) + Cuentas Abiertas (Mesas Opcionales)
* **Diseño táctil de alta velocidad:** Botones grandes con color/emoji/foto, sin saturación de código de barras (opcional en ajustes).
* **3 Modalidades de Pedido:**
  * `Para llevar` (modo rápido por defecto — ideal perreros).
  * `Comer aquí` (con nombre/número de turno; o con **selector de Mesas** si el dueño activa *Modo Mesas* en Configuración).
  * `Delivery` (teléfono, dirección/referencia, tarifa de delivery separada de la comida y selector de motorizado).
* **Flujos de Cobro (ambos soportados):**
  * **Prepago rápido (mostrador/calle):** Arma pedido → Cobra → Envía directo a Cocina (KDS) con `# de orden` correlativo del turno.
  * **Postpago / Cuentas Abiertas (`open_orders`):** Abre cuenta por nombre o Mesa → Envía a Cocina → Permite agregar rondas nuevas (mandando a KDS solo los ítems nuevos) → **Dividir cuenta** por ítems o montos al momento de cobrar.
* **Cobro Multimoneda Venezuela Food:**
  * Canales activos por defecto: `Efectivo $`, `Efectivo Bs`, `Pago Móvil` (**+ últimos 4 dígitos de referencia y check Verificado/Por verificar**), `Punto de Venta`, `BioPago`, `Zelle` (+ titular/ref) y `Binance / USDT`.
  * Canales opcionales activables en Configuración: `Cashea`, `Fiado` y `% Servicio / Propina`.
  * Atajo inteligente `Todo` / `Resto` para pagos mixtos en segundos, vueltos en físico o saldo a favor.
  * **Impresión Térmica Doble:** Ticket para el cliente (con precios y desglose de pago) + Comanda para Cocina/Plancha (sin precios, `# de orden` gigante, extras y exclusiones resaltadas).

---

### C. Pantalla de Cocina (KDS) en Tiempo Real
* Sincronización en vivo vía Firestore `onSnapshot` (funciona en cualquier celular viejo, tablet o monitor en cocina).
* **Tarjetas claras para ambiente de plancha/noche:**
  * `# de Orden` grande + etiqueta de color (`PARA LLEVAR`, `COMER AQUÍ / MESA X`, `DELIVERY`).
  * Cronómetro en vivo con cambio automático de color (verde → amarillo → rojo).
  * Lista de platos con **extras en verde/ámbar** y **exclusiones (`SIN CEBOLLA`) en rojo destacado**.
  * Estados táctiles con 1 toque: `Pendiente` → `En plancha` → `Listo` (y `Entregado` desde Caja/Despacho).
  * Alerta sonora al llegar nueva orden y notificación visual/sonora en Caja cuando cocina marca `Listo` (con botón de 1 clic para avisar al cliente por WhatsApp *"¡Hola! Tu orden #14 ya está lista"*).

---

### D. Turnos Nocturnos / Jornadas de Caja (`shifts`)
* Diseñado para horarios nocturnos venezolanos (ej. **6:00 PM a 3:00 AM**) sin partir la noche a la medianoche:
  * **Apertura de Turno:** Registra nombre del turno (ej. *Turno Noche*), responsable y **fondo inicial de caja** (sencillo en `\$` y `Bs`).
  * Todas las ventas, gastos de caja, abonos, carreras de delivery y mermas quedan etiquetadas con `shiftId`.
  * **Cierre de Turno:** Arqueo exacto por canal (`Efectivo $`, `Efectivo Bs`, `Pago Móvil`, `Punto`, `BioPago`, `Zelle`, `Binance`, `Cashea/Fiado`), **desglose de fondo inicial vs. ingresos**, **liquidación por motorizado** (dinero de carreras separado de las ventas de comida), salidas de caja, mermas y ganancia neta real (oculta para rol Cajero).
  * Envío del Cierre de Turno por **WhatsApp** y exportación a **PDF / CSV**.

---

### E. Delivery y Liquidación de Motorizados (`drivers`)
* Directorio de motorizados propios o aliados (nombre, teléfono, WhatsApp, placa/nota).
* Tarifa de delivery registrada aparte (`deliveryFeeUSD` / `deliveryFeeVES`) para **no inflar las ventas ni las ganancias de comida**.
* En el Cierre de Turno se genera el resumen automático de carreras por motorizado para pagarles al final de la noche sin enredos.

---

### F. Menú Digital Público (QR / Link) + Pedidos Web & WhatsApp (Opción B)
* Cada negocio configura su `slug` único (ej. `comerciopro-food.web.app/m/perros-el-gordo`), horario, botón maestro `Abierto / Cerrado`, botón `Aceptar pedidos web` y zonas/tarifas de delivery sugeridas.
* Generador de **Código QR descargable** en Configuración listo para imprimir.
* **Experiencia del Cliente (sin login, ultrarrápida en 4G):**
  * Ve el menú con categorías, emojis/fotos WebP, precios en `\$` y `Bs` actualizados a la tasa activa del local y platos agotados bloqueados.
  * Personaliza cada plato (extras, "sin...", notas), elige `Retirar en local` o `Delivery` (con dirección/ubicación), selecciona método de pago y escribe su nombre y teléfono.
  * Al pulsar **Enviar Pedido**:
    1. Crea automáticamente una **Pre-orden** en Firestore (`tenants/{tenantId}/web_orders`) que suena y aparece en tiempo real en la pestaña **Pedidos Web** del POS.
    2. Abre **WhatsApp** (`wa.me`) con el resumen estructurado del pedido hacia el WhatsApp del negocio (permitiendo que el cliente envíe ahí mismo su capture de Pago Móvil o ubicación GPS).
* **Experiencia en Caja (1 clic):**
  * El cajero revisa la pre-orden entrante, verifica pago si aplica y toca **`Aceptar → Cobrar / Enviar a Cocina`** (o `Rechazar`) sin volver a digitar ni un producto.

---

### G. Gastos, Mermas, Proveedores y Reportes (Adaptados a Comida)
* **Gastos de caja (`ExpenseCategory`):** `gas_bombona`, `hielo`, `mercado_dia`, `empaques`, `motorizados`, `personal`, `proveedor`, `gasolina_planta`, `servicios`, `mantenimiento`, `otro`.
* **Mermas (`WasteReason`):** `comida_personal`, `error_cocina`, `cortesia`, `danado`, `vencido`, `otro`.
* **Proveedores y Compras:** Carga facturas sobre **Despensa / Insumos** (unidad o bulto), actualiza stock + costo unitario + recalcula costos de platos con receta, soporta compras a crédito y abonos parciales.
* **Reportes (Por Turno, Diario, Semanal, Mensual):**
  * PDFs detallados optimizados para subir y analizar en IA + CSV Excel + resumen WhatsApp.
  * Ranking de platos más vendidos, extras más rentables, distribución por modalidad (`Para llevar` vs `Comer aquí` vs `Delivery`) y liquidación de motorizados.

---

## 5. Modelo de Datos en Cloud Firestore (`comerciopro-food`)

```text
/publicMenus/{slug}
  ├── tenantId, businessName, slug, phone, isOpen, webOrdersEnabled,
  │   exchangeRate, currencyUpdatedAt, address, deliveryZones[],
  │   paymentMethodsEnabled[], logoEmoji, accentColor, updatedAt
  └── /items/{itemId}  (proyección pública segura: nombre, categoría, precio,
                        extras, quickRemovals, disponible, emoji, imageWebp)

/tenants/{tenantId}
  ├── name, slug, ownerName, ownerEmail, phone, status, trialEndsAt, createdAt
  ├── staff: [{ id, email, name, role: 'cajero'|'mesonero'|'cocina', active }]
  ├── cashierEmails[], waiterEmails[], kitchenEmails[]
  ├── settings: {
  │     tablesEnabled, tablesList[], fiadoEnabled, casheaEnabled,
  │     tipEnabled, tipPercent, barcodeEnabled, webOrdersEnabled, isOpen,
  │     quickRemovalsDefault[], deliveryZones[], printKitchenCopy,
  │     lowMarginAlertPercent, defaultWhatsAppMsg, exchangeRateConfig
  │   }
  │
  ├── /categories/{catId}          # Categorías del Menú
  ├── /ingredients/{ingId}         # Despensa (Insumos críticos, empaques y bebidas directas)
  ├── /menu_items/{itemId}         # Platos, Combos, Bebidas y Extras configurados
  ├── /extras/{extraId}            # Catálogo reutilizable de Extras/Toppings pagados
  ├── /shifts/{shiftId}            # Turnos / Jornadas de caja (apertura, fondo, cierre)
  ├── /orders/{orderId}            # Comandas activas / Cuentas abiertas / Cola KDS en vivo
  ├── /web_orders/{webOrderId}     # Bandeja de Pre-órdenes entrantes desde el Menú Digital
  ├── /sales/{ticketId}            # Tickets cerrados con snapshot inmutable (costo, tasa, delivery)
  ├── /drivers/{driverId}          # Motorizados de delivery
  ├── /expenses/{expenseId}        # Gastos de caja vinculados al turno
  ├── /wastes/{wasteId}            # Mermas (comida personal, error cocina, cortesía, etc.)
  ├── /suppliers/{supplierId}      # Proveedores de despensa
  ├── /purchases/{purchaseId}      # Compras de insumos (actualizan stock y costo)
  ├── /customers/{customerId}      # Clientes (Delivery frecuente y Fiado/Cashea opcional)
  └── /credit_tx/{txId}            # Ledger inmutable de fiados/Cashea (si está activo)
```

---

## 6. Hoja de Ruta de Desarrollo por Fases

1. **Fase 0 — Plan Maestro y Configuración Firebase (`comerciopro-food`):** *(En curso)*
   * Creación del proyecto independiente `ComercioPro-Food`, `maestro.md`, Web App en `comerciopro-food`, Firestore `(default)` en `nam5`, `firebase.json`, `.firebaserc`, `firestore.indexes.json` y `firestore.rules` blindadas por rol.
2. **Fase 1 — Base Arquitectónica, Auth, Roles, Tasa y Turnos:**
   * Scaffold React + Vite + TypeScript + Tailwind + PWA Offline-First.
   * Login Google, registro de local (`pendiente`), Superadmin, gestión de equipo (`Dueño / Cajero / Mesonero / Cocina`), DolarAPI + override, y módulo de **Apertura/Cierre de Turnos Nocturnos**.
3. **Fase 2 — Despensa + Menú Híbrido (Recetas Opcionales, Extras, Combos, Empaques):**
   * Gestión de Despensa/Insumos (con despiece de bultos), Proveedores/Compras con recálculo de costo y alerta de margen, Menú con emojis + compresor WebP ligero + botón rápido `Agotado`.
4. **Fase 3 — POS Rápido + Cuentas Abiertas (Mesas opcionales) + Delivery + Pagos VE:**
   * Carrito con modificadores por unidad, extras anidados, combos, prepago/postpago, división de cuenta, motorizados, pagos mixtos (`Zelle`, `Binance`, `Pago Móvil + Ref`, `BioPago`, `Punto`, `Efectivo`, `Cashea/Fiado` opcionales), impresión doble térmica y WhatsApp.
5. **Fase 4 — Pantalla de Cocina (KDS) en Tiempo Real:**
   * Vista KDS responsiva con cronómetro semáforo, alertas sonoras, filtros por estación/modalidad y sincronización instantánea con Caja y Mesoneros.
6. **Fase 5 — Menú Digital Público (QR) + Bandeja de Pedidos Web + WhatsApp:**
   * Ruta pública `/m/:slug`, generador de QR descargable, sincronización de proyección pública `/publicMenus/{slug}`, envío dual (WhatsApp + Pre-orden en POS) y aceptación en 1 clic.
7. **Fase 6 — Reportes por Turno / Semanal / Mensual (PDF IA, CSV, Liquidación Motorizados) y Deploy:**
   * Arqueos completos, liquidación de motorizados, exportación PDF/CSV/WhatsApp, auditoría final de `firestore.rules` y despliegue a `https://comerciopro-food.web.app`.
