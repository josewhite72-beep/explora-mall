# Explora Mall

**Vanilla JS · Progressive Web App · PanaMentorLabs**  
Busca tiendas y oriéntate dentro de los malls de Panamá.  
Primer mall: **Westland Premium Outlets** (Vista Alegre, Arraiján). Después: Albrook, AltaPlaza y Santiago Mall.

> **Estado de los datos:** las 171 tiendas de Westland vienen de IAs (Grok e IA de Google)
> y **ninguna ubicación está confirmada** (`"verificado": false`). El mapa es esquemático.

---

## Estructura de archivos

```
explora-mall/
├── index.html              ← Página principal
├── manifest.json           ← Configuración PWA
├── sw.js                   ← Service Worker (offline)
├── css/
│   └── styles.css
├── js/
│   └── app.js
├── data/
│   ├── tiendas.json        ← Datos de tiendas
│   └── mapa.svg            ← Mapa esquemático
├── icons/
│   ├── icon.svg            ← Ícono (SVG)
│   ├── icon-192.png
│   └── icon-512.png
└── README.md
```

---

## Cómo probarlo

1. Sirve la carpeta con un servidor local (importante para el Service Worker y fetch):

   ```bash
   # Con Python
   cd explora-mall
   python3 -m http.server 8080

   # O con Node (si tienes npx)
   npx serve .
   ```

2. Abre en el navegador: `http://localhost:8080`

3. En Chrome/Edge (móvil o escritorio) puedes instalarla desde el menú o el botón “Instalar”.

> **Nota:** Abrir el `index.html` directamente con `file://` no funciona bien por restricciones de CORS y Service Worker.

---

## Funcionalidades incluidas

- Búsqueda por nombre / categoría / referencia
- Filtros por planta (PB / PA) y categoría
- Detalle de tienda con orientación (pasillo, entrada, referencia)
- Mapa esquemático interactivo por planta (PB / PA), con pin en la tienda elegida
- Tocar una zona del mapa muestra sus tiendas
- Búsqueda sin acentos y por código de local
- Offline básico (Service Worker + cache)
- Botón de instalación PWA
- Indicador de estado offline
- Diseño responsive (móvil primero)

---

## Próximos pasos sugeridos

1. Confirmar en el mall el color y número de cada entrada (las dos IAs no coinciden) y redibujar el mapa
2. Ubicar las ~120 tiendas que solo dicen "Planta Baja" y marcarlas `"verificado": true`
3. Soporte para varios malls (selector de mall + un JSON y un SVG por mall)
4. Posible modo "contribución" para que usuarios reporten cambios

---

## Notas técnicas

- Sin frameworks (Vanilla JS + CSS moderno)
- Datos en JSON estático (fácil de mantener)
- Service Worker con estrategia Network-first + fallback a cache
- Compatible con iOS (meta tags Apple) y Android

---

## Mapa interactivo (v0.3)

Westland se organiza en **7 sectores de color**, cada uno con **su entrada del mismo color**
(según el mapa público de westlandmall.com.pa, dic. 2026):

| Entrada | Sector | Ancla de referencia |
|---|---|---|
| 1 | Amarillo | El Costo, Arrocha |
| 2 | Turquesa | Titan |
| 3 | Rojo | — |
| 4 | Limón | El Fuerte & La Onda |
| 5 | Celeste | Stevens |
| 6 | Violeta | Conway |
| 7 | Azul | Saks |

- `data/mapa.svg` es un **dibujo propio y esquemático** (no copia el plano oficial).
  Dos plantas (`<g class="piso" data-piso="PB|PA">`) con pestañas.
- Zonas tocables: `<g class="zona" data-zona="ID">`. IDs: `entrada-1`…`entrada-7`,
  `sector-amarillo`…`sector-azul`, anclas (`ancla-el-costo`, `ancla-titan`…) y `food-court-cinepolis`.
- En `tiendas.json` cada tienda tiene `sector` y `zona_mapa` (la primera zona lleva el pin).
- Si una tienda no tiene `zona_mapa`, la app la deduce de `sector`, `pasillo` ("Rojo", "2"…) o `entrada_cercana`.
- Tocar una zona muestra las tiendas registradas ahí.

### Agregar una zona nueva
1. Copia un `<g class="zona">` en el SVG, cambia `data-zona` y la posición del `<rect>`.
2. Agrega el ID a `zonas_mapa` en `tiendas.json`.
3. Úsalo en `zona_mapa` de las tiendas.
4. Sube la versión de `CACHE_NAME` en `sw.js`.

### Fuentes y permisos
Se pidió a Westland (dic. 2026) su plano, directorio y autorización de uso.
Hasta tener respuesta, no se copian sus planos SVG, fotos ni textos.
